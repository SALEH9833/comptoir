// Comptes clients, listes, demandes pro, fiches produit et administration.
// Lancer l'API (npm run dev), puis : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navigateur, equipe } from './outils.js';

const unique = Date.now().toString(36);

test('un client s’inscrit, enregistre une liste et la retrouve', async () => {
  const n = navigateur();
  assert.equal((await n('GET', '/auth/client/moi')).donnees, null, 'visiteur : pas de compte');
  const faible = await n('POST', '/auth/client/inscription', { nom: 'Imane Test', telephone: '0600000077', email: `imane.${unique}@example.com`, ville: 'Safi', mot_de_passe: 'court' });
  assert.equal(faible.statut, 400);
  assert.ok(faible.donnees.details.champs.mot_de_passe);

  const r = await n('POST', '/auth/client/inscription', { nom: 'Imane Test', telephone: '0600000077', email: `imane.${unique}@example.com`, ville: 'Safi', mot_de_passe: 'cartable2026' });
  assert.equal(r.statut, 201, JSON.stringify(r.donnees));
  assert.equal((await n('GET', '/auth/client/moi')).donnees.nom, 'Imane Test');

  const liste = await n('POST', '/compte/listes', { titre: 'Rentrée CE2', lignes: [{ texte: '6 cahiers 96 pages' }, { texte: 'une gomme' }, { texte: 'trousse licorne pailletée' }] });
  assert.equal(liste.statut, 201, JSON.stringify(liste.donnees));
  const listes = (await n('GET', '/compte/listes')).donnees;
  assert.equal(listes[0].titre, 'Rentrée CE2');
  assert.equal(listes[0].lignes[0].quantite, 6);
  assert.ok(listes[0].lignes[0].code, 'le cahier est reconnu');
  assert.equal((await n('DELETE', `/compte/listes/${liste.donnees.id}`)).statut, 200);

  await n('POST', '/auth/client/deconnexion');
  assert.equal((await n('GET', '/compte')).statut, 401);
  const c = await n('POST', '/auth/client/connexion', { identifiant: '06 00 00 00 77', mot_de_passe: 'cartable2026' });
  assert.equal(c.statut, 200, 'connexion par téléphone');
});

test('une adresse déjà utilisée sans compte doit être vérifiée par e-mail', async () => {
  const n = navigateur();
  await n('POST', '/boutique/commandes', {
    lignes: [{ code: 'Pr-000001', quantite: 1 }],
    client: { nom: 'Invité Test', telephone: '0600000055', email: `invite.${unique}@example.com`, rue: '3 rue de la Plage', ville: 'Safi' },
  });
  const r = await n('POST', '/auth/client/inscription', { nom: 'Quelqu’un', telephone: '0600000056', email: `invite.${unique}@example.com`, ville: 'Safi', mot_de_passe: 'motdepasse1' });
  assert.equal(r.statut, 202, JSON.stringify(r.donnees));
  assert.equal((await n('GET', '/auth/client/moi')).donnees, null, 'aucune session ouverte');
});

test('une école demande un compte pro, Sara crée le client', async () => {
  const sara = await equipe('sara@comptoir.example');
  const d = await navigateur()('POST', '/boutique/demandes-pro', {
    type_etablissement: 'École primaire', raison_sociale: `École Les Oliviers ${unique}`, ville: 'Safi', contact: 'Mme Bennani',
    telephone: '0524000000', email: `direction.${unique}@example.com`, ice: '001234567000089',
  });
  assert.equal(d.statut, 201, JSON.stringify(d.donnees));
  const demandes = (await sara('GET', '/clients/demandes/pro')).donnees;
  const demande = demandes.find((x) => x.raison_sociale.endsWith(unique));
  assert.ok(demande);
  const c = await sara('POST', '/clients', { nom: demande.raison_sociale, ville: 'Safi', type_client: 'PU', remise_speciale: 8, compte_pro: true, ice: '001234567000089', demande_id: demande.id });
  assert.equal(c.statut, 201, JSON.stringify(c.donnees));
  const mauvais = await sara('POST', '/clients', { nom: 'Sans ville', type_client: 'PU', remise_speciale: 140 });
  assert.equal(mauvais.statut, 400);
  assert.deepEqual(Object.keys(mauvais.donnees.details.champs).sort(), ['remise_speciale', 'ville']);
});

test('Youssef crée un produit : un seul fournisseur, un prix positif', async () => {
  const youssef = await equipe('youssef@comptoir.example');
  const ref = (await youssef('GET', '/references')).donnees;
  const sansFournisseur = await youssef('POST', '/produits', { designation: 'Surligneur test', prix_unitaire: 9.5, famille: 'BU' });
  assert.equal(sansFournisseur.statut, 400);
  const p = await youssef('POST', '/produits', { designation: `Surligneur pastel ${unique}`, prix_unitaire: 9.5, famille: 'BU', fournisseur_id: ref.fournisseurs[0].id, stock: 40, seuil_alerte: 10 });
  assert.equal(p.statut, 201, JSON.stringify(p.donnees));
  const fiche = (await youssef('GET', `/produits/${p.donnees.code}`)).donnees;
  assert.equal(fiche.stock, 40);
  assert.equal(fiche.mouvements[0].type, 'ENTREE');
});

test('Mehdi invite une personne et règle les paramètres', async () => {
  const mehdi = await equipe('mehdi@comptoir.example');
  const u = await mehdi('POST', '/utilisateurs', { nom: 'Rachid Test', email: `rachid.${unique}@comptoir.example`, role: 'MAGASINIER' });
  assert.equal(u.statut, 201, JSON.stringify(u.donnees));
  const soi = await mehdi('PATCH', '/utilisateurs/1', { role: 'COMMERCIAL' });
  assert.equal(soi.statut, 409, 'on ne retire pas ses propres droits');
  assert.equal((await mehdi('PUT', '/parametres', { frais_livraison_ht: '25' })).statut, 200);
  const r = await mehdi('GET', '/recherche?q=Benjelloun');
  assert.ok(r.donnees.clients.length > 0);
});

test('Nour dans la boutique : une liste tapée devient des produits', async () => {
  const n = navigateur();
  const r = await n('POST', '/nour/boutique', { messages: [{ role: 'user', texte: '8 cahiers 96 pages\n1 règle 30 cm\n2 stylos bleus' }] });
  assert.equal(r.statut, 200, JSON.stringify(r.donnees));
  const carte = r.donnees.cartes.find((c) => c.type === 'liste');
  assert.equal(carte.lignes.length, 3);
  assert.equal(carte.lignes[0].quantite, 8);
  const photo = await n('POST', '/nour/photo', { image: 'data:image/png;base64,iVBORw0KGgo=' });
  assert.equal(photo.statut, 200);
  assert.ok(photo.donnees.lignes.length > 0);
});
