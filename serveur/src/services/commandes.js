// La vie d'une commande : création, puis passage d'un statut à l'autre.
// Toutes ces fonctions reçoivent `db`, le client d'une transaction : si une étape échoue, rien n'est enregistré.
import { ErreurHttp, conflit, introuvable } from '../utils/erreurs.js';
import { journaliser, notifier, parametre } from './suivi.js';
import { envoyer, modeles } from './emails.js';
import { manquesDe, surveillerStock } from './stock.js';
import { viderCache } from './catalogue.js';
import { prevenirRetours } from './approvisionnement.js';
import { mad } from '../utils/format.js';

export const LIBELLES = {
  BROUILLON: 'brouillon', NOUVELLE: 'nouvelle', CONFIRMEE: 'confirmée', EN_PREPARATION: 'en préparation',
  EXPEDIEE: 'expédiée', LIVREE: 'livrée', ANNULEE: 'annulée',
};

// Le cycle de vie : depuis chaque statut, les statuts possibles.
export const TRANSITIONS = {
  BROUILLON: ['CONFIRMEE', 'ANNULEE'],
  NOUVELLE: ['CONFIRMEE', 'ANNULEE'],
  CONFIRMEE: ['EN_PREPARATION', 'ANNULEE'],
  EN_PREPARATION: ['EXPEDIEE', 'ANNULEE'],
  EXPEDIEE: ['LIVREE'],
  LIVREE: [],
  ANNULEE: [],
};

// Ce que le journal écrit à chaque étape (le suivi de la boutique relit ces lignes pour dater la frise)
export const VERBES = {
  NOUVELLE: 'a reçu une commande web', CONFIRMEE: 'a confirmé la commande', EN_PREPARATION: 'a passé la commande en préparation',
  EXPEDIEE: 'a expédié la commande', LIVREE: 'a noté la commande livrée', ANNULEE: 'a annulé la commande',
};

// Le droit nécessaire pour atteindre chaque statut (voir droits.js).
export const DROIT_POUR = { CONFIRMEE: 'modifier', ANNULEE: 'modifier', EN_PREPARATION: 'preparer', EXPEDIEE: 'preparer', LIVREE: 'preparer' };

/**
 * Crée une commande et ses lignes.
 * lignes = [{ produitId, quantite }] ; le prix n'est jamais envoyé par le navigateur : il vient du produit (règle R5).
 */
export async function creerCommande(db, { clientId, condition = 'LIV', canal = 'COMPTOIR', statut = 'BROUILLON', lignes, adresse = null, note = null, creePar = null }) {
  if (!lignes?.length) throw new ErreurHttp(400, 'Une commande contient au moins un produit.'); // R3

  const client = (await db.query('SELECT id, nom, remise_speciale, compte_pro, type_client FROM client WHERE id = $1 AND NOT archive', [clientId])).rows[0];
  if (!client) throw introuvable('Client'); // R2 : un seul client, et il doit exister

  // Regrouper les lignes du même produit
  const quantites = new Map();
  for (const l of lignes) {
    const q = Number(l.quantite);
    if (!Number.isInteger(q) || q <= 0) throw new ErreurHttp(400, 'Chaque quantité doit être un entier positif.');
    quantites.set(Number(l.produitId), (quantites.get(Number(l.produitId)) ?? 0) + q);
  }
  const produits = (await db.query(
    'SELECT id, prix_unitaire, taux_tva FROM produit WHERE id = ANY($1::int[]) AND NOT archive', [[...quantites.keys()]],
  )).rows;
  if (produits.length !== quantites.size) throw new ErreurHttp(400, 'Un produit de la commande n’existe pas ou n’est plus vendu.');

  // Frais de livraison : commande web d'un particulier sous le seuil de gratuité
  let frais = 0;
  if (canal === 'WEB' && !client.compte_pro) {
    const remise = (100 - client.remise_speciale) / 100;
    const ttc = produits.reduce((s, p) => s + quantites.get(p.id) * p.prix_unitaire * (1 + p.taux_tva / 100) * remise, 0);
    const seuil = Number(await parametre(db, 'livraison_offerte_des_ttc', '500'));
    if (ttc < seuil) frais = Number(await parametre(db, 'frais_livraison_ht', '25'));
  }

  const commande = (await db.query(
    `INSERT INTO commande (condition, client_id, canal, statut, remise_appliquee, frais_livraison_ht, adresse_livraison, date_livraison_prevue, note, cree_par)
     VALUES ($1, $2, $3, $4, $5, $6, $7, aujourdhui() + 2, $8, $9)
     RETURNING id, numero`,
    [condition, client.id, canal, statut, client.remise_speciale, frais, adresse, note, creePar],
  )).rows[0];

  for (const [produitId, quantite] of quantites) {
    await db.query('INSERT INTO ligne_commande (commande_id, produit_id, quantite) VALUES ($1, $2, $3)', [commande.id, produitId, quantite]);
  }
  return commande;
}

/** Remplace les lignes d'un brouillon (la commande au comptoir que l'on modifie). */
export async function remplacerLignes(db, commandeId, lignes) {
  await db.query('DELETE FROM ligne_commande WHERE commande_id = $1', [commandeId]);
  for (const l of lignes) {
    await db.query('INSERT INTO ligne_commande (commande_id, produit_id, quantite) VALUES ($1, $2, $3) ON CONFLICT (commande_id, produit_id) DO UPDATE SET quantite = ligne_commande.quantite + EXCLUDED.quantite',
      [commandeId, l.produitId, l.quantite]);
  }
}

/**
 * Fait passer une commande d'un statut à l'autre, avec les effets de chaque étape :
 *  CONFIRMEE  : vérifie le stock libre, réserve les quantités, prévient le magasin si un produit passe sous son seuil
 *  EXPEDIEE   : vérifie le stock physique, le sort du magasin, crée la facture, prévient le client
 *  LIVREE     : enregistre le paiement à la livraison
 */
export async function changerStatut(db, numero, nouveau, utilisateur, options = {}) {
  const c = (await db.query(
    `SELECT c.*, cl.nom AS client_nom, cl.email AS client_email, cl.ville AS client_ville
       FROM commande c JOIN client cl ON cl.id = c.client_id
      WHERE c.numero = $1 FOR UPDATE OF c`, [numero],
  )).rows[0];
  if (!c) throw introuvable('Commande');
  if (!TRANSITIONS[c.statut].includes(nouveau)) {
    throw conflit(`Une commande ${LIBELLES[c.statut]} ne peut pas passer à « ${LIBELLES[nouveau]} ».`);
  }

  let details = null;
  const lignes = (await db.query('SELECT produit_id, quantite FROM ligne_commande WHERE commande_id = $1', [c.id])).rows;
  const quantites = new Map(lignes.map((l) => [l.produit_id, l.quantite]));

  if (nouveau === 'CONFIRMEE') {
    // Une commande web compte déjà ses quantités dans « attente » : elle ne se gêne pas elle-même.
    const manques = await manquesDe(db, quantites, c.statut === 'NOUVELLE' ? quantites : new Map());
    if (manques.length && !options.forcer) {
      throw conflit('Stock insuffisant pour certains produits.', { manques });
    }
    await db.query(
      `INSERT INTO mouvement_stock (produit_id, type, quantite, document, utilisateur_id)
       SELECT produit_id, 'RESERVATION', -quantite, $2, $3 FROM ligne_commande WHERE commande_id = $1`,
      [c.id, c.numero, utilisateur?.id ?? null],
    );
    const n = lignes.reduce((t, l) => t + l.quantite, 0);
    details = `${n} articles réservés en stock`;
    if (manques.length) {
      // Confirmée quand même : le magasin doit commander ce qui manque avant de pouvoir expédier.
      details += `, ${manques.length} produit${manques.length > 1 ? 's' : ''} en manque`;
      await notifier(db, {
        role: 'MAGASINIER', type: 'STOCK', titre: `${c.numero} confirmée avec ${manques.length} produit${manques.length > 1 ? 's' : ''} en manque`,
        texte: manques.map((m) => `${m.designation} : ${m.quantite - m.disponible} manquant${m.quantite - m.disponible > 1 ? 's' : ''}`).join(' · '),
        lien: '/equipe/approvisionnements',
      });
    }
    await surveillerStock(db, [...quantites.keys()], { cause: `la commande ${c.numero}` });
  }

  if (nouveau === 'EXPEDIEE') {
    const restantes = (await db.query('SELECT count(*) AS n FROM ligne_commande WHERE commande_id = $1 AND NOT prepare', [c.id])).rows[0].n;
    if (restantes > 0) {
      if (!options.toutPreparer) throw conflit(`${restantes} ligne${restantes > 1 ? 's ne sont pas préparées' : ' n’est pas préparée'}.`, { nonPreparees: Number(restantes) });
      await db.query('UPDATE ligne_commande SET prepare = true WHERE commande_id = $1', [c.id]);
    }
    // On ne sort du magasin que ce qui y est : une commande confirmée « quand même » attend le fournisseur.
    const ruptures = (await db.query(
      `SELECT p.code, p.designation, l.quantite, p.stock FROM ligne_commande l JOIN produit p ON p.id = l.produit_id
        WHERE l.commande_id = $1 AND p.stock < l.quantite ORDER BY p.designation`, [c.id],
    )).rows;
    if (ruptures.length) {
      throw conflit(`Le magasin n’a pas de quoi expédier ${ruptures.length > 1 ? `${ruptures.length} produits` : ruptures[0].designation}. Réceptionnez d’abord le bon fournisseur.`, { ruptures });
    }
    await db.query(
      `UPDATE produit p SET stock = p.stock - l.quantite FROM ligne_commande l WHERE l.commande_id = $1 AND p.id = l.produit_id`, [c.id],
    );
    await db.query(
      `INSERT INTO mouvement_stock (produit_id, type, quantite, document, utilisateur_id)
       SELECT produit_id, 'SORTIE', -quantite, $2, $3 FROM ligne_commande WHERE commande_id = $1`,
      [c.id, c.numero, utilisateur?.id ?? null],
    );
    const facture = await facturer(db, c.id);
    details = `facture ${facture.numero}, ${mad(facture.montant_ttc)} MAD`;
    const v = (await db.query('SELECT v.*, c.date_livraison_prevue FROM v_commande_ttc v JOIN commande c ON c.id = v.id WHERE v.id = $1', [c.id])).rows[0];
    const m = modeles.expedition({ ...v, client_ville: c.client_ville });
    await envoyer(db, { a: c.client_email, ...m, code: c.numero });
  }

  if (nouveau === 'LIVREE' && c.condition === 'LIV' && options.paiement) {
    const f = (await db.query('SELECT id, numero, reste FROM v_facture WHERE commande_id = $1', [c.id])).rows[0];
    if (f && f.reste > 0) {
      await db.query('INSERT INTO paiement (facture_id, montant, mode, reference, saisi_par) VALUES ($1, $2, $3, $4, $5)',
        [f.id, f.reste, options.paiement.mode ?? 'ESPECES', options.paiement.reference ?? 'Payé à la livraison', utilisateur?.id ?? null]);
      details = `paiement à la livraison, ${mad(f.reste)} MAD`;
    }
  }

  await db.query('UPDATE commande SET statut = $2 WHERE id = $1', [c.id, nouveau]);
  await journaliser(db, { utilisateur, acteur: utilisateur ? null : 'Nour', action: VERBES[nouveau], entite: 'commande', code: c.numero, details: details ?? options.motif ?? null });
  // Une commande annulée rend ses articles : alertes de stock réglées, clients « M'avertir » prévenus
  if (nouveau === 'ANNULEE') await prevenirRetours(db, [...quantites.keys()]);
  viderCache(); // le stock vendable a changé : la recherche de la boutique et Nour relisent les chiffres
  return { numero: c.numero, statut: nouveau };
}

/** Crée la facture d'une commande : les montants sont figés au moment de l'émission. */
export async function facturer(db, commandeId) {
  return (await db.query(
    `INSERT INTO facture (commande_id, date_facture, date_echeance, montant_ht, montant_tva, montant_ttc)
     SELECT v.id, aujourdhui(),
            CASE WHEN v.condition = 'T30' THEN aujourdhui() + 30 ELSE greatest(coalesce(c.date_livraison_prevue, aujourdhui()), aujourdhui()) END,
            v.net_ht, v.tva, v.total_ttc
       FROM v_commande_ttc v JOIN commande c ON c.id = v.id WHERE v.id = $1
     RETURNING id, numero, montant_ttc, date_echeance`, [commandeId],
  )).rows[0];
}

/** Après une commande web : e-mail au client et notification à la commerciale. */
export async function annoncerCommandeWeb(db, commandeId, email) {
  const v = (await db.query('SELECT v.*, c.date_livraison_prevue FROM v_commande_ttc v JOIN commande c ON c.id = v.id WHERE v.id = $1', [commandeId])).rows[0];
  await envoyer(db, { a: email, ...modeles.confirmationCommande(v), code: v.numero });
  await notifier(db, { role: 'COMMERCIAL', type: 'COMMANDE', titre: `Nouvelle commande web ${v.numero}`, texte: `${v.client_nom}, ${v.client_ville}, ${mad(v.total_ttc)} MAD`, lien: `/equipe/commandes/${v.numero}` });
  await journaliser(db, { acteur: 'Boutique', action: VERBES.NOUVELLE, entite: 'commande', code: v.numero, details: v.client_nom });
  return v;
}
