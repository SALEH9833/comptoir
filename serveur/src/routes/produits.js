// Produits (équipe) : liste filtrée, fiche, création, modification, archivage. Et les listes de référence.
import { Router } from 'express';
import { pool, tous, un, transaction } from '../db.js';
import { peut } from '../droits.js';
import { introuvable, valider } from '../utils/erreurs.js';
import { journaliser } from '../services/suivi.js';
import { viderCache } from '../services/catalogue.js';

const router = Router();

// GET /api/references : types de client, familles, conditions, rayons, fournisseurs (pour les listes déroulantes)
export async function references(req, res) {
  const [types, familles, conditions, rayons, fournisseurs] = await Promise.all([
    tous('SELECT code, libelle FROM type_client ORDER BY code'),
    tous('SELECT code, libelle FROM famille ORDER BY code'),
    tous('SELECT code, libelle FROM condition_paiement ORDER BY code'),
    tous('SELECT DISTINCT famille, rayon FROM produit WHERE rayon IS NOT NULL ORDER BY famille, rayon'),
    tous('SELECT id, code, nom, delai_jours FROM fournisseur WHERE actif ORDER BY nom'),
  ]);
  res.json({ types, familles, conditions, rayons, fournisseurs });
}

const REGLES = {
  designation: { type: 'texte', requis: true, max: 160 },
  prix_unitaire: { type: 'nombre', requis: true, min: 0.01, message: 'Le prix doit être supérieur à 0.' },   // R5 : un prix, non négociable
  famille: { type: 'choix', requis: true, valeurs: ['PA', 'BU', 'FO', 'LI'] },
  fournisseur_id: { type: 'entier', requis: true, message: 'Choisissez le fournisseur.' },                    // R6 : un seul fournisseur
  rayon: { type: 'texte', max: 80 },
  description: { type: 'texte', max: 2000 },
  image: { type: 'texte', max: 200 },
  taux_tva: { type: 'nombre', min: 0, max: 30, defaut: 20 },
  // Ce que le produit coûte chez le fournisseur : il donne la marge et la valeur du stock (la réception d'un bon le met à jour)
  prix_achat_ht: { type: 'nombre', min: 0.01, message: 'Le prix d’achat doit être supérieur à 0.' },
  seuil_alerte: { type: 'entier', min: 0, defaut: 0 },
  retour_prevu: { type: 'date' },
};

// GET /api/produits?q=&famille=&rayon=&etat=alerte|rupture|ok&archives=1&page=
router.get('/', peut('produits'), async (req, res) => {
  const conditions = [req.query.archives === '1' ? 'TRUE' : 'NOT p.archive'];
  const valeurs = [];
  const ajouter = (sql, v) => { valeurs.push(v); conditions.push(sql.replaceAll('?', `$${valeurs.length}`)); };
  if (req.query.famille) ajouter('p.famille = ?', req.query.famille);
  if (req.query.rayon) ajouter('p.rayon = ?', req.query.rayon);
  if (req.query.fournisseur) ajouter('f.code = ?', req.query.fournisseur);
  if (req.query.q) ajouter("(p.designation ILIKE '%' || ? || '%' OR p.code ILIKE '%' || ? || '%')", req.query.q);
  // L'état se lit sur le stock libre (ce qui n'est promis à aucune commande), comme les alertes
  if (req.query.etat === 'rupture') conditions.push('s.vendable = 0');
  if (req.query.etat === 'alerte') conditions.push('s.vendable > 0 AND s.vendable < p.seuil_alerte');
  if (req.query.etat === 'ok') conditions.push('s.vendable >= p.seuil_alerte');
  const where = conditions.join(' AND ');
  const page = Math.max(Number(req.query.page) || 1, 1);
  const parPage = Math.min(Number(req.query.par) || 24, 100);
  const [{ total }] = await tous(`SELECT count(*)::int AS total FROM produit p JOIN fournisseur f ON f.id = p.fournisseur_id JOIN v_stock s ON s.id = p.id WHERE ${where}`, valeurs);
  const produits = await tous(
    `SELECT p.id, p.code, p.designation, p.famille, p.rayon, p.image, p.prix_unitaire, round(p.prix_unitaire * (1 + p.taux_tva / 100), 2) AS prix_ttc,
            p.stock, p.seuil_alerte, s.reserve, s.attente, s.disponible, s.vendable, p.retour_prevu, p.archive, f.code AS fournisseur_code, f.nom AS fournisseur
       FROM produit p JOIN fournisseur f ON f.id = p.fournisseur_id JOIN v_stock s ON s.id = p.id
      WHERE ${where} ORDER BY p.archive, (s.vendable < p.seuil_alerte) DESC, p.designation LIMIT ${parPage} OFFSET ${(page - 1) * parPage}`, valeurs,
  );
  const compteurs = await un(
    `SELECT count(*) FILTER (WHERE NOT archive) AS actifs, count(*) FILTER (WHERE NOT archive AND vendable = 0) AS ruptures,
            count(*) FILTER (WHERE NOT archive AND vendable > 0 AND vendable < seuil_alerte) AS alertes FROM v_stock`,
  );
  res.json({ total, page, parPage, produits, compteurs });
});

router.get('/:code', peut('produits'), async (req, res) => {
  const p = await un(
    `SELECT p.*, s.reserve, s.attente, s.disponible, s.vendable, f.code AS fournisseur_code, f.nom AS fournisseur,
            (SELECT count(*)::int FROM alerte_retour a WHERE a.produit_id = p.id AND a.prevenu_le IS NULL) AS attentes
       FROM produit p JOIN v_stock s ON s.id = p.id JOIN fournisseur f ON f.id = p.fournisseur_id WHERE p.code = $1`, [req.params.code],
  );
  if (!p) throw introuvable('Produit');
  p.mouvements = await tous(
    `SELECT m.date_mouvement, m.type, m.quantite, m.document, u.nom AS utilisateur FROM mouvement_stock m LEFT JOIN utilisateur u ON u.id = m.utilisateur_id
      WHERE m.produit_id = $1 ORDER BY m.date_mouvement DESC LIMIT 12`, [p.id],
  );
  p.ventes_12_mois = (await un(
    `SELECT coalesce(sum(quantite), 0)::int AS quantite, coalesce(sum(montant_ht), 0) AS montant FROM v_ligne_vente WHERE produit_id = $1 AND date_commande > aujourdhui() - 365`, [p.id],
  ));
  // Le chiffre d'affaires facturé et la marge réelle sur 12 mois (prix et coûts du jour de chaque vente, avoirs déduits)
  p.marge_12_mois = (await un(
    `SELECT round(coalesce(sum(montant_ht), 0), 2) AS ca_ht, round(coalesce(sum(montant_ht - cout_ht), 0), 2) AS marge_ht
       FROM v_ca_ligne WHERE produit_id = $1 AND date > aujourdhui() - 365`, [p.id],
  ));
  res.json(p);
});

router.post('/', peut('produits', 'modifier'), async (req, res) => {
  const d = valider(req.body, { ...REGLES, stock: { type: 'entier', min: 0, defaut: 0 } });
  const p = await transaction(async (db) => {
    const r = (await db.query(
      `INSERT INTO produit (designation, prix_unitaire, famille, fournisseur_id, rayon, description, image, taux_tva, stock, seuil_alerte, retour_prevu, prix_achat_ht)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id, code, designation`,
      [d.designation, d.prix_unitaire, d.famille, d.fournisseur_id, d.rayon, d.description, d.image, d.taux_tva, d.stock, d.seuil_alerte, d.retour_prevu, d.prix_achat_ht],
    )).rows[0];
    if (d.stock > 0) {
      await db.query("INSERT INTO mouvement_stock (produit_id, type, quantite, document, utilisateur_id) VALUES ($1, 'ENTREE', $2, 'Stock initial', $3)", [r.id, d.stock, req.utilisateur.id]);
    }
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a créé le produit', entite: 'produit', code: r.code, details: r.designation });
    return r;
  });
  viderCache();
  res.status(201).json(p);
});

// Le stock ne se modifie pas ici : uniquement par des mouvements (réception, vente, inventaire).
router.put('/:code', peut('produits', 'modifier'), async (req, res) => {
  const d = valider(req.body, REGLES);
  const p = await transaction(async (db) => {
    const r = (await db.query(
      `UPDATE produit SET designation = $2, prix_unitaire = $3, famille = $4, fournisseur_id = $5, rayon = $6, description = $7, image = coalesce($8, image),
              taux_tva = $9, seuil_alerte = $10, retour_prevu = $11, prix_achat_ht = coalesce($12, prix_achat_ht)
        WHERE code = $1 RETURNING id, code, designation`,
      [req.params.code, d.designation, d.prix_unitaire, d.famille, d.fournisseur_id, d.rayon, d.description, d.image, d.taux_tva, d.seuil_alerte, d.retour_prevu, d.prix_achat_ht],
    )).rows[0];
    if (!r) throw introuvable('Produit');
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a modifié le produit', entite: 'produit', code: r.code, details: r.designation });
    return r;
  });
  viderCache();
  res.json(p);
});

// Un produit déjà commandé ne se supprime pas (les anciennes commandes en ont besoin) : on l'archive.
router.patch('/:code/archive', peut('produits', 'modifier'), async (req, res) => {
  const archive = req.body?.archive !== false;
  const p = await un('UPDATE produit SET archive = $2 WHERE code = $1 RETURNING code, designation, archive', [req.params.code, archive]);
  if (!p) throw introuvable('Produit');
  await journaliser(pool, { utilisateur: req.utilisateur, action: archive ? 'a archivé le produit' : 'a remis en vente le produit', entite: 'produit', code: p.code });
  viderCache();
  res.json(p);
});

export default router;
