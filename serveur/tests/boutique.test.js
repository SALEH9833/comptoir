// La boutique : lignes tapées, « M'avertir », annulation par le client, suivi daté.
// Lancer l'API (npm run dev), puis : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navigateur, equipe } from './outils.js';

const unique = Date.now().toString(36);

test('une ligne tapée devient un produit, ou deux pistes proches', async () => {
  const n = navigateur();
  const r = await n('POST', '/boutique/lignes', { texte: '3 cahiers 96 pages grands carreaux\ntrousse licorne pailletée' });
  assert.equal(r.statut, 200, JSON.stringify(r.donnees));
  const [cahier, trousse] = r.donnees;
  assert.equal(cahier.quantite, 3);
  assert.match(cahier.produit.designation, /Cahier 96 pages/);
  assert.equal(trousse.produit, null, 'rien ne ressemble assez');
  assert.ok(trousse.alternatives.length > 0, 'mais Nour propose des pistes');
  assert.equal(cahier.produit.stock, undefined, 'le stock physique reste interne');

  const frais = await n('GET', `/boutique/produits?codes=${cahier.produit.code},Pr-000031`);
  assert.equal(frais.donnees.total, 2, 'Ma liste rafraîchit ses prix par codes');
  const infos = await n('GET', '/boutique/infos');
  assert.equal(infos.donnees.frais_livraison_ttc, 30);
  assert.equal(infos.donnees.livraison_offerte_des_ttc, 500);
});

test('« M’avertir » : l’e-mail part à la réception du produit en rupture', async () => {
  const n = navigateur();
  const email = `attente.${unique}@example.com`;
  const mauvais = await n('POST', '/boutique/produits/Pr-000038/alerte', { email: 'pas-une-adresse' });
  assert.equal(mauvais.statut, 400);
  const ok = await n('POST', '/boutique/produits/Pr-000038/alerte', { email });
  assert.equal(ok.statut, 201, JSON.stringify(ok.donnees));

  // Youssef rentre 5 calques : les personnes qui attendaient sont prévenues
  const youssef = await equipe('youssef@comptoir.example');
  const fiche = (await youssef('GET', '/produits/Pr-000038')).donnees;
  assert.ok(fiche.attentes >= 1, 'la fiche équipe compte les attentes');
  const m = await youssef('POST', '/stock/mouvements', { produit_id: fiche.id, type: 'ENTREE', quantite: 5, document: 'Test retour' });
  assert.equal(m.statut, 201, JSON.stringify(m.donnees));
  const mehdi = await equipe('mehdi@comptoir.example');
  const emails = (await mehdi('GET', '/emails')).donnees;
  assert.ok(emails.some((e) => e.modele === 'RETOUR_STOCK' && e.destinataire === email), 'e-mail de retour envoyé');
  assert.equal((await youssef('GET', '/produits/Pr-000038')).donnees.attentes, 0);
});

test('un client annule sa commande tant qu’elle n’est pas confirmée', async () => {
  const n = navigateur();
  const tel = '06 00 00 12 34';
  const r = await n('POST', '/auth/client/inscription', { nom: 'Nadia Test', telephone: '0600001234', email: `nadia.${unique}@example.com`, ville: 'Safi', mot_de_passe: 'cartable2026' });
  assert.equal(r.statut, 201, JSON.stringify(r.donnees));
  const c = await n('POST', '/boutique/commandes', {
    lignes: [{ code: 'Pr-000021', quantite: 2 }],
    client: { nom: 'Nadia Test', telephone: tel, email: `nadia.${unique}@example.com`, rue: '1 rue des Écoles', ville: 'Safi' },
  });
  assert.equal(c.statut, 201, JSON.stringify(c.donnees));
  const numero = c.donnees.numero;

  const suivi = await n('GET', `/boutique/suivi?numero=${numero}`);
  assert.equal(suivi.statut, 200, 'le client connecté suit sans téléphone');
  assert.equal(suivi.donnees.etapes[0].statut, 'NOUVELLE', 'la frise est datée par le journal');

  const annulee = await n('POST', `/compte/commandes/${numero}/annuler`);
  assert.equal(annulee.statut, 200, JSON.stringify(annulee.donnees));
  const commandes = (await n('GET', '/compte/commandes')).donnees;
  assert.equal(commandes.find((x) => x.numero === numero).statut, 'ANNULEE');
  assert.equal((await n('POST', `/compte/commandes/${numero}/annuler`)).statut, 409, 'pas deux fois');

  const autre = navigateur();
  assert.equal((await autre('GET', `/boutique/suivi?numero=${numero}&telephone=0699999999`)).statut, 404, 'un inconnu ne voit rien');
});
