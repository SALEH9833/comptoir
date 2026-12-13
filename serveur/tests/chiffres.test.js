// Les chiffres se recoupent : chiffre d'affaires, TVA, marge, prix figés, documents imprimables.
// Lancer l'API (npm run dev), puis : npm test (sur une base fraîche : npm run db:init)
// Les autres fichiers de tests tournent en même temps et facturent « aujourd'hui » : les comparaisons
// portent donc sur des périodes passées, ou sur le document créé ici, retrouvé dans les exports du jour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { equipe } from './outils.js';

const mehdi = await equipe('mehdi@comptoir.example');
const nadia = await equipe('nadia@comptoir.example');
const youssef = await equipe('youssef@comptoir.example');
const sara = await equipe('sara@comptoir.example');
const centimes = (x) => Math.round(x * 100);
const somme = (lignes, cle) => lignes.reduce((s, l) => s + Number(l[cle]), 0);
const jour = (await mehdi('GET', '/stats/compteurs')).donnees.aujourdhui;
const decaler = (d, n) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
const hier = decaler(jour, -1);

/** Les lignes d'un export CSV du jour (séparateur « ; », virgule décimale), indexées par la première colonne. */
async function exportDuJour(jeu) {
  const r = await nadia('GET', `/exports/${jeu}?format=csv&du=${jour}&au=${jour}`);
  assert.equal(r.statut, 200);
  const [entete, ...lignes] = new TextDecoder().decode(r.donnees).replace(/^﻿/, '').trim().split(/\r\n/).map((l) => l.split(';'));
  return new Map(lignes.map((l) => [l[0], Object.fromEntries(entete.map((c, i) => [c, l[i]]))]));
}
const nombre = (t) => Number(String(t).replace(',', '.'));

test('depuis l’ouverture : le chiffre d’affaires, la TVA et les mois se recoupent au centime', async () => {
  const { statut, donnees: d } = await nadia('GET', `/stats/ca?du=2024-01-01&au=${hier}`);
  assert.equal(statut, 200, JSON.stringify(d));
  const s = d.synthese;
  assert.ok(s.nb_factures > 1000, 'toutes les factures de démonstration');
  assert.equal(centimes(s.ca_ht), centimes(s.factures_ht - s.avoirs_ht), 'chiffre d’affaires = factures moins avoirs');
  assert.equal(centimes(somme(d.serie, 'ca_ht')), centimes(s.ca_ht), 'la somme des mois fait le total');
  assert.equal(centimes(somme(d.serie, 'tva')), centimes(s.tva));
  assert.equal(centimes(d.totalTva.tva_collectee), centimes(s.tva), 'la TVA taux par taux fait la TVA des factures');
  assert.equal(centimes(d.totalTva.base_ventes_ht), centimes(s.ca_ht));
  assert.equal(centimes(d.totalTva.tva_due), centimes(d.totalTva.tva_collectee - d.totalTva.tva_deductible));
  assert.ok(d.totalTva.tva_deductible > 0, 'les achats aux fournisseurs ont une TVA déductible');
  assert.ok(d.marge.marge_ht > 0 && d.marge.cout_ht > 0, 'une marge calculée sur de vrais prix d’achat');
  // La répartition par famille (livraison comprise) retombe sur le chiffre d'affaires, à l'arrondi près
  assert.ok(Math.abs(somme(d.familles, 'ca_ht') - s.ca_ht) < 1, `familles ${somme(d.familles, 'ca_ht')} / CA ${s.ca_ht}`);
});

test('le tableau de bord, les rapports et la page CA et TVA donnent les mêmes chiffres', async () => {
  const tableau = (await mehdi('GET', '/stats/tableau-de-bord')).donnees;
  // Les 29 jours avant aujourd'hui, jour par jour
  const jours = (await mehdi('GET', `/stats/ca?du=${decaler(jour, -29)}&au=${hier}`)).donnees;
  assert.equal(centimes(somme(tableau.jours.slice(0, -1), 'ca_ht')), centimes(jours.synthese.ca_ht), 'la courbe des 30 jours');
  // Le dernier mois complet
  const moisPasse = tableau.mois.at(-2).mois;
  const finMois = decaler(`${tableau.mois.at(-1).mois}-01`, -1);
  const mois = (await mehdi('GET', `/stats/ca?du=${moisPasse}-01&au=${finMois}`)).donnees;
  assert.equal(centimes(tableau.mois.at(-2).ca_ht), centimes(mois.synthese.ca_ht), `le mois ${moisPasse}`);
  // L'année 2025 dans les rapports
  const rapports = (await nadia('GET', '/stats/rapports?annee=2025')).donnees;
  const an = (await nadia('GET', '/stats/ca?du=2025-01-01&au=2025-12-31')).donnees;
  assert.equal(rapports.annees.at(-1), 2024, 'les années viennent des données');
  assert.equal(centimes(somme(rapports.mois.filter((m) => m.annee === 2025), 'ca_ht')), centimes(an.synthese.ca_ht), 'les rapports 2025');
});

test('un changement de prix ne réécrit pas les commandes ni les factures passées', async () => {
  const commande = (await sara('GET', '/commandes/Com-001195')).donnees;
  const ligne = commande.lignes[0];
  const produit = (await youssef('GET', `/produits/${ligne.code}`)).donnees;
  const corps = { designation: produit.designation, prix_unitaire: Number(produit.prix_unitaire) + 10, famille: produit.famille, fournisseur_id: produit.fournisseur_id,
    rayon: produit.rayon, description: produit.description, taux_tva: produit.taux_tva, seuil_alerte: produit.seuil_alerte, retour_prevu: produit.retour_prevu };
  assert.equal((await youssef('PUT', `/produits/${ligne.code}`, corps)).statut, 200);
  const apres = (await sara('GET', '/commandes/Com-001195')).donnees;
  assert.equal(apres.total_ttc, commande.total_ttc, 'le total de la commande ne bouge pas');
  assert.equal(apres.lignes.find((l) => l.code === ligne.code).prix_unitaire, ligne.prix_unitaire, 'la ligne garde son prix');
  const facture = (await nadia('GET', `/factures/${commande.facture}`)).donnees;
  assert.equal(facture.montant_ttc, commande.total_ttc, 'la facture et la commande restent d’accord');
  // Remettre le prix
  assert.equal((await youssef('PUT', `/produits/${ligne.code}`, { ...corps, prix_unitaire: produit.prix_unitaire })).statut, 200);
});

test('un avoir entre au journal des ventes du jour, en négatif, avec la TVA de sa ligne', async () => {
  const f = (await nadia('GET', `/factures/${(await nadia('GET', '/factures?statut=EMISE')).donnees.factures[0].numero}`)).donnees;
  const l = f.lignes[0];
  const r = await nadia('POST', '/avoirs', { facture: f.numero, motif: 'GESTE', lignes: [{ code: l.code, quantite: 1 }], remboursement: 'DEDUIT' });
  assert.equal(r.statut, 201, JSON.stringify(r.donnees));
  const ht = Math.round(l.prix_net_ht * 100) / 100;
  const tva = Math.round(ht * l.taux_tva) / 100;
  assert.equal(centimes(r.donnees.montant_ttc), centimes(ht + tva));
  const ventes = await exportDuJour('ventes');
  const ligneAvoir = ventes.get(r.donnees.numero);
  assert.ok(ligneAvoir, 'l’avoir est dans le journal des ventes du jour');
  assert.equal(centimes(nombre(ligneAvoir.HT)), -centimes(ht), 'le chiffre d’affaires baisse du montant de l’avoir');
  assert.equal(centimes(nombre(ligneAvoir.TVA)), -centimes(tva), 'la TVA collectée aussi');
});

test('un bon fournisseur prend le prix d’achat du produit ; la réception date l’achat et sa TVA déductible', async () => {
  const fournisseurs = (await youssef('GET', '/fournisseurs')).donnees;
  const f = fournisseurs.find((x) => x.code === 'Fr-000008') ?? fournisseurs[0];
  const fiche = (await youssef('GET', `/fournisseurs/${f.code}`)).donnees;
  const p = (await youssef('GET', `/produits/${fiche.produits.at(-1).code}`)).donnees;
  assert.ok(p.prix_achat_ht > 0 && p.prix_achat_ht < p.prix_unitaire, 'un vrai prix d’achat, sous le prix de vente');
  const cree = await youssef('POST', '/bons', { fournisseur_id: f.id, lignes: [{ produit_id: p.id, quantite: 10 }] });
  assert.equal(cree.statut, 201, JSON.stringify(cree.donnees));
  const bon = (await youssef('GET', `/bons/${cree.donnees.numero}`)).donnees;
  assert.equal(bon.lignes[0].prix_achat_ht, p.prix_achat_ht);
  assert.equal((await youssef('PATCH', `/bons/${bon.numero}/statut`, { statut: 'ENVOYE' })).statut, 200);
  const r = await youssef('POST', `/bons/${bon.numero}/reception`, { lignes: [{ produit_id: p.id, quantite_recue: 10 }] });
  assert.equal(r.donnees.statut, 'RECU');
  const achat = (await exportDuJour('achats')).get(bon.numero);
  assert.ok(achat, 'l’achat est daté du jour de la réception');
  assert.equal(centimes(nombre(achat.HT)), Math.round(10 * p.prix_achat_ht * 100));
  assert.equal(centimes(nombre(achat.TVA)), Math.round(10 * p.prix_achat_ht * p.taux_tva), 'la TVA déductible de l’achat');
  assert.equal((await youssef('GET', `/bons/${bon.numero}`)).donnees.date_reception, jour);
  assert.equal((await youssef('PATCH', `/bons/${bon.numero}/statut`, { statut: 'PAYE' })).statut, 200);
  assert.equal((await youssef('GET', `/bons/${bon.numero}`)).donnees.date_paiement, jour);
});

test('chaque document s’imprime : bons, rapport en PDF, classeur Excel', async () => {
  const pdf = 'application/pdf';
  for (const [qui, chemin, type] of [
    [sara, '/commandes/Com-001195/bon-commande.pdf', pdf],
    [sara, '/commandes/Com-001195/bon-preparation.pdf', pdf],
    [youssef, '/commandes/bons-preparation.pdf', pdf],
    [sara, '/commandes/Com-001195/bon-livraison.pdf', pdf],
    [youssef, '/bons/BC-000146/pdf', pdf],
    [nadia, '/factures/Fac-001176/pdf', pdf],
    [nadia, '/stats/ca.pdf?periode=mois-dernier', pdf],
    [nadia, '/stats/ca.xlsx?periode=annee', 'spreadsheetml'],
  ]) {
    const r = await qui('GET', chemin);
    assert.equal(r.statut, 200, `${chemin} : ${r.statut}`);
    assert.ok(r.type.includes(type), `${chemin} : ${r.type}`);
    assert.ok(r.donnees.byteLength > 1500, `${chemin} : document vide`);
  }
  assert.equal((await youssef('GET', '/stats/ca?periode=annee')).statut, 403, 'le magasinier ne voit pas le chiffre d’affaires');
});
