// Le stock pendant la vie des commandes : vérifier qu'une commande peut être servie, et prévenir le magasin.
// Les nombres viennent de la vue v_stock (db/schema.sql) : stock, réservé, en attente, libre, vendable.
import { notifier } from './suivi.js';

/**
 * Les lignes qui demandent plus que le stock libre.
 *   quantites    Map(produitId → quantité demandée)
 *   dejaComptees Map(produitId → quantité) : ce que la commande elle-même compte déjà dans « attente »
 *                (une commande web qu'on confirme ne doit pas se gêner elle-même)
 * Les produits sont verrouillés (SELECT … FOR UPDATE) jusqu'à la fin de la transaction :
 * deux commandes passées à la même seconde ne peuvent pas promettre le même dernier article.
 */
export async function manquesDe(db, quantites, dejaComptees = new Map()) {
  const ids = [...quantites.keys()];
  if (!ids.length) return [];
  await db.query('SELECT id FROM produit WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE', [ids]);
  const { rows } = await db.query('SELECT id, code, designation, libre FROM v_stock WHERE id = ANY($1::int[])', [ids]);
  return rows
    .map((p) => ({ ...p, demande: quantites.get(p.id), libre: p.libre + (dejaComptees.get(p.id) ?? 0) }))
    .filter((p) => p.demande > p.libre)
    .map((p) => ({ code: p.code, designation: p.designation, quantite: p.demande, disponible: Math.max(p.libre, 0) }));
}

/**
 * Le stock est revenu au-dessus du seuil (réception, retour, commande annulée) : les alertes de ces produits
 * sont réglées. Elles passent en « lues » pour toute l'équipe, avec la mention « Réglé », au lieu de rester dans la cloche.
 */
export async function leverAlertes(db, produitIds) {
  if (!produitIds.length) return 0;
  const { rows } = await db.query('SELECT code, vendable FROM v_stock WHERE id = ANY($1::int[]) AND vendable >= seuil_alerte', [produitIds]);
  let reglees = 0;
  for (const p of rows) {
    const notes = (await db.query(
      `UPDATE notification SET texte = concat_ws(' ', texte, $2::text)
        WHERE type = 'STOCK' AND lien = $1 AND coalesce(texte, '') NOT LIKE '%Réglé :%' RETURNING id`,
      [`/equipe/produits/${p.code}`, `Réglé : ${p.vendable} à vendre.`],
    )).rows.map((n) => n.id);
    if (!notes.length) continue;
    await db.query(
      'INSERT INTO notification_lue (notification_id, utilisateur_id) SELECT n, u.id FROM unnest($1::int[]) n CROSS JOIN utilisateur u ON CONFLICT DO NOTHING',
      [notes],
    );
    reglees += notes.length;
  }
  return reglees;
}

/**
 * Après un changement de stock (commande, mouvement, inventaire) : prévenir le magasinier quand un produit
 * passe sous son seuil d'alerte, ou n'a plus rien à vendre. Une seule notification par produit et par jour.
 */
export async function surveillerStock(db, produitIds, { cause = null } = {}) {
  if (!produitIds.length) return 0;
  const { rows } = await db.query(
    `SELECT id, code, designation, stock, vendable, seuil_alerte FROM v_stock
      WHERE id = ANY($1::int[]) AND NOT archive AND vendable < seuil_alerte`, [produitIds],
  );
  let envoyees = 0;
  for (const p of rows) {
    const rupture = p.vendable === 0;
    const titre = `${rupture ? 'Rupture' : 'Stock bas'} : ${p.designation}`;
    const lien = `/equipe/produits/${p.code}`;
    const deja = await db.query(
      `SELECT 1 FROM notification WHERE type = 'STOCK' AND lien = $1 AND titre = $2 AND date_notif > maintenant() - interval '1 day'`, [lien, titre],
    );
    if (deja.rowCount) continue;
    const texte = rupture
      ? (p.stock > 0 ? `Les ${p.stock} articles du magasin sont tous promis à des commandes.` : 'Plus un seul article en magasin.')
      : `Plus que ${p.vendable} à vendre pour un seuil de ${p.seuil_alerte}.`;
    await notifier(db, { role: 'MAGASINIER', type: 'STOCK', titre, texte: `${texte}${cause ? ` Après ${cause}.` : ''} À recommander au fournisseur.`, lien });
    envoyees += 1;
  }
  return envoyees;
}
