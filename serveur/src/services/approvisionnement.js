// Préparer les bons de commande fournisseur à partir des produits sous le seuil d'alerte.
// Utilisé par le bouton « Créer les bons de commande » (routes/stock.js) et par Nour (services/nour.js).
// Les bons sont créés en BROUILLON : rien ne part chez le fournisseur avant qu'une personne les envoie.
import { envoyer, modeles } from './emails.js';
import { leverAlertes } from './stock.js';

/**
 * Le prix d'achat proposé pour un produit : celui de sa fiche, sinon le dernier payé au fournisseur.
 * Un produit jamais acheté et sans prix d'achat reste à 62 % du prix de vente HT : une estimation, à corriger sur le bon.
 */
export const PRIX_ACHAT_SQL = `coalesce(p.prix_achat_ht,
  (SELECT lb.prix_achat_ht FROM ligne_bon_commande lb JOIN bon_commande b ON b.id = lb.bon_id WHERE lb.produit_id = p.id AND b.statut <> 'ANNULE' ORDER BY b.id DESC LIMIT 1),
  round(p.prix_unitaire * 0.62, 2))`;

/** Quantité proposée : de quoi remonter le stock libre à trois fois le seuil. */
export async function preparerBons(db, { utilisateurId = null, parNour = false } = {}) {
  const besoins = (await db.query(
    `SELECT a.id, a.fournisseur_id, greatest(a.seuil_alerte * 3 - a.vendable, 1) AS quantite, ${PRIX_ACHAT_SQL} AS prix, p.taux_tva
       FROM v_stock_alerte a JOIN produit p ON p.id = a.id
      WHERE NOT EXISTS (SELECT 1 FROM ligne_bon_commande lb JOIN bon_commande b ON b.id = lb.bon_id
                         WHERE lb.produit_id = a.id AND b.statut IN ('BROUILLON', 'ENVOYE'))`,
  )).rows;
  const parFournisseur = Map.groupBy(besoins, (b) => b.fournisseur_id);
  const crees = [];
  for (const [fournisseurId, lignes] of parFournisseur) {
    const b = (await db.query(
      `INSERT INTO bon_commande (fournisseur_id, date_bon, date_reception_prevue, propose_par_nour, cree_par)
       SELECT id, aujourdhui(), aujourdhui() + coalesce(delai_jours, 3), $3, $2 FROM fournisseur WHERE id = $1 RETURNING id, numero`,
      [fournisseurId, utilisateurId, parNour],
    )).rows[0];
    for (const l of lignes) {
      await db.query('INSERT INTO ligne_bon_commande (bon_id, produit_id, quantite, prix_achat_ht, taux_tva) VALUES ($1, $2, $3, $4, $5)', [b.id, l.id, l.quantite, l.prix, l.taux_tva]);
    }
    crees.push(b.numero);
  }
  return crees;
}

/**
 * « M'avertir » : après une entrée en stock, prévient les personnes qui attendaient ces produits.
 * Appelée dans la transaction de la réception d'un bon et des entrées manuelles (routes/stock.js).
 */
export async function prevenirRetours(db, produitIds) {
  await leverAlertes(db, produitIds); // le magasinier n'a plus à s'en occuper
  const attentes = (await db.query(
    `SELECT a.id, a.email, p.code, p.designation, round(p.prix_unitaire * (1 + p.taux_tva / 100), 2) AS prix_ttc
       FROM alerte_retour a JOIN produit p ON p.id = a.produit_id JOIN v_stock s ON s.id = p.id
      WHERE a.prevenu_le IS NULL AND a.produit_id = ANY($1::int[]) AND s.vendable > 0`,
    [produitIds],
  )).rows;
  for (const a of attentes) {
    await envoyer(db, { a: a.email, ...modeles.retourStock(a), code: a.code });
    await db.query('UPDATE alerte_retour SET prevenu_le = maintenant() WHERE id = $1', [a.id]);
  }
  if (produitIds.length) await db.query('UPDATE produit SET retour_prevu = NULL WHERE id = ANY($1::int[]) AND stock > 0', [produitIds]);
  return attentes.length;
}
