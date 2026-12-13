// Les règles du stock : la boutique ne vend pas ce que le magasin n'a plus, et le magasin est prévenu.
// Lancer l'API (npm run dev), puis : npm test (sur une base fraîche : npm run db:init)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navigateur, equipe } from './outils.js';

const visiteur = navigateur();
const coordonnees = { nom: 'Test Stock', telephone: '06 00 00 00 77', rue: '3 rue du Stock', ville: 'Safi' };
let produit, sara, youssef;

test('on choisit un produit presque épuisé', async () => {
  sara = await equipe('sara@comptoir.example');
  youssef = await equipe('youssef@comptoir.example');
  const r = await sara('GET', '/produits?etat=alerte&par=100');
  produit = r.donnees.produits.find((p) => p.vendable >= 2 && p.vendable <= 5);
  assert.ok(produit, 'un produit avec 2 à 5 articles libres');
});

test('la boutique refuse une commande au-delà du stock libre', async () => {
  const fiche = await visiteur('GET', `/boutique/produits/${produit.code}`);
  assert.equal(fiche.donnees.disponible, produit.vendable);
  const r = await visiteur('POST', '/boutique/commandes', { lignes: [{ code: produit.code, quantite: produit.vendable + 1 }], client: coordonnees });
  assert.equal(r.statut, 409);
  assert.deepEqual(r.donnees.details.manques.map((m) => [m.code, m.disponible]), [[produit.code, produit.vendable]]);
});

test('une commande web prend le stock libre, et le magasinier est prévenu', async () => {
  const r = await visiteur('POST', '/boutique/commandes', { lignes: [{ code: produit.code, quantite: produit.vendable }], client: coordonnees });
  assert.equal(r.statut, 201, JSON.stringify(r.donnees));
  const fiche = await visiteur('GET', `/boutique/produits/${produit.code}`);
  assert.equal(fiche.donnees.disponible, 0, 'plus rien à vendre');
  const notifications = await youssef('GET', '/notifications');
  const liste = notifications.donnees.notifications ?? notifications.donnees;
  assert.ok(liste.some((n) => n.titre === `Rupture : ${produit.designation}`), 'une notification de rupture');
});

test('au comptoir : confirmer au-delà du stock demande « forcer », puis la commande attend le fournisseur', async () => {
  const sans = await sara('POST', '/commandes', { client_id: 31, lignes: [{ produit_id: produit.id, quantite: 3 }], confirmer: true });
  assert.equal(sans.statut, 409);
  assert.ok(sans.donnees.details.manques.length === 1);

  const force = await sara('POST', '/commandes', { client_id: 31, lignes: [{ produit_id: produit.id, quantite: produit.stock + 3 }], confirmer: true, forcer: true });
  assert.equal(force.statut, 201, JSON.stringify(force.donnees));
  const numero = force.donnees.numero;

  const detail = await sara('GET', `/commandes/${numero}`);
  assert.equal(detail.donnees.lignes[0].manque, 3, 'il manque 3 articles en magasin');

  assert.equal((await youssef('PATCH', `/commandes/${numero}/statut`, { statut: 'EN_PREPARATION' })).statut, 200);
  const expedition = await youssef('PATCH', `/commandes/${numero}/statut`, { statut: 'EXPEDIEE', toutPreparer: true });
  assert.equal(expedition.statut, 409);
  assert.equal(expedition.donnees.details.ruptures[0].code, produit.code);
});

test('le stock revient : l’alerte est réglée et quitte la cloche du magasinier', async () => {
  const entree = await youssef('POST', '/stock/mouvements', { produit_id: produit.id, type: 'ENTREE', quantite: produit.stock + produit.seuil_alerte * 3 + 20, document: 'Essai de réception' });
  assert.ok(entree.statut < 300, JSON.stringify(entree.donnees));
  const notifications = await youssef('GET', '/notifications');
  const alerte = notifications.donnees.notifications.find((n) => n.titre === `Rupture : ${produit.designation}`);
  assert.ok(alerte, 'la notification de rupture existe toujours (historique)');
  assert.ok(alerte.lue, 'elle est marquée comme lue');
  assert.match(alerte.texte, /Réglé : \d+ à vendre\./);
});
