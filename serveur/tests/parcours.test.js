// Le parcours complet d'une commande, de la boutique au paiement, appelé comme le ferait React.
// Lancer l'API (npm run dev), puis : npm test
// Le test écrit dans la base : relancez « npm run db:init » pour retrouver les données de départ.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navigateur, equipe } from './outils.js';

const visiteur = navigateur();
let sara, youssef, nadia, mehdi;
let commande, facture, produit;

test('connexions de l’équipe', async () => {
  sara = await equipe('sara@comptoir.example');
  youssef = await equipe('youssef@comptoir.example');
  nadia = await equipe('nadia@comptoir.example');
  mehdi = await equipe('mehdi@comptoir.example');
  const mauvais = await navigateur()('POST', '/auth/equipe/connexion', { email: 'sara@comptoir.example', mot_de_passe: 'faux-mot' });
  assert.equal(mauvais.statut, 401);
});

test('la boutique : rayons, recherche, fiche produit', async () => {
  const rayons = await visiteur('GET', '/boutique/rayons');
  assert.ok(rayons.donnees.length > 0);
  const r = await visiteur('GET', '/boutique/produits?q=cahier%2096%20pages');
  assert.equal(r.statut, 200);
  produit = r.donnees.produits.find((p) => p.disponible > 20);
  assert.ok(produit, 'un cahier disponible');
  const fiche = await visiteur('GET', `/boutique/produits/${produit.code}`);
  assert.equal(fiche.donnees.code, produit.code);
});

test('un visiteur commande sans compte, puis suit sa commande', async () => {
  const r = await visiteur('POST', '/boutique/commandes', {
    lignes: [{ code: produit.code, quantite: 12 }],
    client: { nom: 'Salma Test', telephone: '06 00 00 00 99', email: 'salma.test@example.com', rue: '12 rue des Écoles', code_postal: '46000', ville: 'Safi' },
  });
  assert.equal(r.statut, 201, JSON.stringify(r.donnees));
  commande = r.donnees.numero;
  assert.match(commande, /^Com-\d{6}$/);
  const suivi = await navigateur()('GET', `/boutique/suivi?numero=${commande}&telephone=0600000099`);
  assert.equal(suivi.statut, 200, JSON.stringify(suivi.donnees));
  assert.equal(suivi.donnees.statut, 'NOUVELLE');
  const autre = await navigateur()('GET', `/boutique/suivi?numero=${commande}&telephone=0611111111`);
  assert.equal(autre.statut, 404, 'un autre téléphone ne voit rien');
});

test('les droits : le magasinier ne confirme pas, la commerciale ne prépare pas', async () => {
  assert.equal((await youssef('PATCH', `/commandes/${commande}/statut`, { statut: 'CONFIRMEE' })).statut, 403);
  assert.equal((await youssef('GET', '/factures')).statut, 403);
  assert.equal((await sara('GET', '/utilisateurs')).statut, 403);
  assert.equal((await visiteur('GET', '/commandes')).statut, 401);
});

test('Sara confirme : le stock est réservé, pas encore sorti', async () => {
  const avant = (await sara('GET', `/produits/${produit.code}`)).donnees;
  const r = await sara('PATCH', `/commandes/${commande}/statut`, { statut: 'CONFIRMEE' });
  assert.equal(r.statut, 200, JSON.stringify(r.donnees));
  const apres = (await sara('GET', `/produits/${produit.code}`)).donnees;
  assert.equal(apres.stock, avant.stock, 'le stock physique ne bouge pas');
  assert.equal(apres.disponible, avant.disponible - 12, 'le disponible baisse de 12');
});

test('Youssef prépare et expédie : sortie de stock et facture', async () => {
  assert.equal((await youssef('PATCH', `/commandes/${commande}/statut`, { statut: 'EN_PREPARATION' })).statut, 200);
  const sansPreparation = await youssef('PATCH', `/commandes/${commande}/statut`, { statut: 'EXPEDIEE' });
  assert.equal(sansPreparation.statut, 409, 'il faut d’abord cocher les lignes');
  assert.equal((await youssef('PATCH', `/commandes/${commande}/lignes/${produit.code}`, { prepare: true })).statut, 200);
  const r = await youssef('PATCH', `/commandes/${commande}/statut`, { statut: 'EXPEDIEE' });
  assert.equal(r.statut, 200, JSON.stringify(r.donnees));
  const detail = (await sara('GET', `/commandes/${commande}`)).donnees;
  facture = detail.facture?.numero ?? detail.facture;
  assert.match(String(facture), /^Fac-\d{6}$/);
  const bl = await youssef('GET', `/commandes/${commande}/bon-livraison.pdf`);
  assert.equal(bl.type, 'application/pdf');
});

test('livraison avec paiement à la porte, puis avoir pour un cahier abîmé', async () => {
  const r = await youssef('PATCH', `/commandes/${commande}/statut`, { statut: 'LIVREE', paiement: { mode: 'ESPECES' } });
  assert.equal(r.statut, 200, JSON.stringify(r.donnees));
  const f = (await nadia('GET', `/factures/${facture}`)).donnees;
  assert.equal(f.statut, 'PAYEE');
  const pdf = await nadia('GET', `/factures/${facture}/pdf`);
  assert.equal(pdf.type, 'application/pdf');

  const deduit = await nadia('POST', '/avoirs', { facture, motif: 'CASSE', lignes: [{ code: produit.code, quantite: 1 }] });
  assert.equal(deduit.statut, 400, 'facture payée : il faut un remboursement');
  const a = await nadia('POST', '/avoirs', { facture, motif: 'CASSE', lignes: [{ code: produit.code, quantite: 1 }], remboursement: 'ESPECES' });
  assert.equal(a.statut, 201, JSON.stringify(a.donnees));
  assert.match(a.donnees.numero, /^Av-\d{6}$/);
  const trop = await nadia('POST', '/avoirs', { facture, motif: 'RETOUR', lignes: [{ code: produit.code, quantite: 12 }], remboursement: 'ESPECES' });
  assert.equal(trop.statut, 400, 'on ne reprend pas plus que facturé');
});

test('une facture en retard : paiement partiel puis solde', async () => {
  const retard = (await nadia('GET', '/factures?statut=EN_RETARD')).donnees.factures[0];
  assert.ok(retard, 'au moins une facture en retard');
  const trop = await nadia('POST', `/factures/${retard.numero}/paiements`, { montant: retard.reste + 100, mode: 'VIREMENT' });
  assert.equal(trop.statut, 400);
  const p1 = await nadia('POST', `/factures/${retard.numero}/paiements`, { montant: 100, mode: 'CHEQUE', reference: 'Chèque 0042' });
  assert.equal(p1.donnees.statut, 'EN_RETARD', 'payée en partie, l’échéance reste dépassée');
  assert.equal(Math.round((retard.reste - 100) * 100), Math.round(p1.donnees.reste * 100));
  const p2 = await nadia('POST', `/factures/${retard.numero}/paiements`, { montant: p1.donnees.reste, mode: 'VIREMENT' });
  assert.equal(p2.donnees.statut, 'PAYEE');
});

test('réception d’un bon fournisseur (BC-000042 sur une base neuve)', async () => {
  const envoyes = (await youssef('GET', '/bons?statut=ENVOYE')).donnees;
  const numero = envoyes.bons?.[0]?.numero ?? envoyes[0]?.numero;
  assert.ok(numero, 'un bon envoyé attend sa réception');
  const bon = (await youssef('GET', `/bons/${numero}`)).donnees;
  const r = await youssef('POST', `/bons/${numero}/reception`, { lignes: bon.lignes.map((l) => ({ produit_id: l.produit_id, quantite_recue: l.quantite - l.quantite_recue })) });
  assert.equal(r.statut, 200, JSON.stringify(r.donnees));
  assert.equal(r.donnees.statut, 'RECU');
});

test('inventaire d’un rayon : un écart devient un ajustement', async () => {
  const rayon = (await youssef('GET', '/references')).donnees.rayons[0];
  const nom = rayon.rayon ?? rayon.nom ?? rayon;
  const i = await youssef('POST', '/inventaires', { rayon: nom });
  assert.equal(i.statut, 201, JSON.stringify(i.donnees));
  const detail = (await youssef('GET', `/inventaires/${i.donnees.numero}`)).donnees;
  const l = detail.lignes[0];
  await youssef('PATCH', `/inventaires/${i.donnees.numero}/lignes/${l.code}`, { stock_compte: l.stock_theorique + 2 });
  const v = await youssef('POST', `/inventaires/${i.donnees.numero}/valider`);
  assert.equal(v.donnees.ajustements, 1);
});

test('exports CSV, Excel et PDF', async () => {
  for (const format of ['csv', 'xlsx', 'pdf']) {
    const r = await nadia('GET', `/exports/factures?format=${format}&du=2026-10-01&au=2026-11-05`);
    assert.equal(r.statut, 200, format);
    assert.ok(r.donnees.byteLength > 200, format);
  }
});

test('Nour : propose des bons de commande, une personne confirme', async () => {
  const r = await youssef('POST', '/nour/equipe', { messages: [{ role: 'user', texte: 'Prépare les bons de commande pour les produits en alerte' }] });
  assert.equal(r.statut, 200, JSON.stringify(r.donnees));
  const carte = r.donnees.cartes.find((c) => c.type === 'bons');
  assert.ok(carte?.action?.id, 'une proposition à confirmer');
  const ok = await youssef('POST', `/nour/propositions/${carte.action.id}`, { decision: 'CONFIRMEE' });
  assert.equal(ok.statut, 200, JSON.stringify(ok.donnees));
  const visiteurNour = await visiteur('POST', '/nour/boutique', { messages: [{ role: 'user', texte: 'Prépare les bons de commande pour les alertes' }] });
  assert.ok(!visiteurNour.donnees.cartes.some((c) => c.type === 'bons'), 'un visiteur ne touche pas aux bons');
});

test('mot de passe oublié : le lien de l’e-mail permet d’en choisir un nouveau', async () => {
  const n = navigateur();
  const r = await n('POST', '/auth/mot-de-passe/oubli', { email: 'sara@comptoir.example', espace: 'equipe' });
  assert.equal(r.statut, 200);
  const dernier = (await mehdi('GET', '/emails')).donnees.find((e) => e.modele === 'MOT_DE_PASSE');
  const email = (await mehdi('GET', `/emails/${dernier.id}`)).donnees;
  const jeton = email.html.match(/jeton=([a-f0-9]+)/)[1];
  const ok = await n('POST', '/auth/mot-de-passe/nouveau', { jeton, mot_de_passe: 'comptoir2026' });
  assert.equal(ok.statut, 200, JSON.stringify(ok.donnees));
  const deuxFois = await n('POST', '/auth/mot-de-passe/nouveau', { jeton, mot_de_passe: 'comptoir2026' });
  assert.equal(deuxFois.statut, 400, 'un lien ne sert qu’une fois');
});
