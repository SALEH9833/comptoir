// Exports CSV, Excel et PDF de chaque table. Chaque export est noté dans la table export.
import { Router } from 'express';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { pool, tous } from '../db.js';
import { peut } from '../droits.js';
import { ErreurHttp } from '../utils/erreurs.js';
import { journaliser } from '../services/suivi.js';
import { madPdf } from '../utils/format.js';

const router = Router();

// Chaque jeu : un titre, une requête (avec un filtre de période facultatif) et ses colonnes.
const JEUX = {
  commandes: {
    titre: 'Commandes', date: 'v.date_commande',
    sql: `SELECT v.numero, to_char(v.date_commande, 'DD/MM/YYYY HH24:MI') AS date, v.client_code, v.client_nom, v.canal, v.condition, v.statut,
                 v.nb_articles, v.sous_total_ht, v.remise_ht, v.net_ht, v.tva, v.total_ttc FROM v_commande_ttc v`,
    colonnes: [['numero', 'Numéro'], ['date', 'Date'], ['client_code', 'Code client'], ['client_nom', 'Client'], ['canal', 'Canal'], ['condition', 'Condition'], ['statut', 'Statut'],
      ['nb_articles', 'Articles'], ['sous_total_ht', 'Sous-total HT'], ['remise_ht', 'Remise HT'], ['net_ht', 'Net HT'], ['tva', 'TVA'], ['total_ttc', 'Total TTC']],
  },
  lignes: {
    titre: 'Lignes de commande', date: 'c.date_commande',
    sql: `SELECT c.numero, p.code, p.designation, l.quantite, l.prix_unitaire_ht AS prix_unitaire, l.taux_tva, round(l.quantite * l.prix_unitaire_ht, 2) AS total_ht
            FROM ligne_commande l JOIN commande c ON c.id = l.commande_id JOIN produit p ON p.id = l.produit_id`,
    colonnes: [['numero', 'Commande'], ['code', 'Produit'], ['designation', 'Désignation'], ['quantite', 'Quantité'], ['prix_unitaire', 'Prix unitaire HT'], ['taux_tva', 'TVA %'], ['total_ht', 'Total HT']],
  },
  clients: {
    titre: 'Clients', date: 'cl.cree_le',
    sql: `SELECT cl.code, cl.nom, cl.rue, cl.code_postal, cl.ville, cl.type_client, cl.remise_speciale, cl.telephone, cl.email, cl.ice, cl.compte_pro FROM client cl`,
    colonnes: [['code', 'Code'], ['nom', 'Nom'], ['rue', 'Rue'], ['code_postal', 'Code postal'], ['ville', 'Ville'], ['type_client', 'Type'], ['remise_speciale', 'Remise %'],
      ['telephone', 'Téléphone'], ['email', 'E-mail'], ['ice', 'ICE'], ['compte_pro', 'Compte pro']],
  },
  produits: {
    titre: 'Produits', date: null,
    sql: `SELECT p.code, p.designation, p.famille, p.rayon, p.prix_unitaire, p.prix_achat_ht, p.taux_tva, p.stock, p.seuil_alerte, f.code AS fournisseur, p.archive FROM produit p JOIN fournisseur f ON f.id = p.fournisseur_id`,
    colonnes: [['code', 'Code'], ['designation', 'Désignation'], ['famille', 'Famille'], ['rayon', 'Rayon'], ['prix_unitaire', 'Prix HT'], ['prix_achat_ht', 'Prix d’achat HT'], ['taux_tva', 'TVA %'],
      ['stock', 'Stock'], ['seuil_alerte', 'Seuil'], ['fournisseur', 'Fournisseur'], ['archive', 'Archivé']],
  },
  ventes: {
    titre: 'Journal des ventes (factures et avoirs)', date: 'v.date',
    sql: `SELECT v.numero, to_char(v.date, 'DD/MM/YYYY') AS date, CASE v.type WHEN 'AVOIR' THEN 'Avoir' ELSE 'Facture' END AS document, v.commande_numero,
                 v.client_code, v.client_nom, v.canal, v.ht, v.tva, v.ttc FROM v_ca v`,
    colonnes: [['numero', 'Numéro'], ['date', 'Date'], ['document', 'Document'], ['commande_numero', 'Commande'], ['client_code', 'Code client'], ['client_nom', 'Client'],
      ['canal', 'Canal'], ['ht', 'HT'], ['tva', 'TVA'], ['ttc', 'TTC']],
  },
  achats: {
    titre: 'Achats aux fournisseurs (TVA déductible)', date: 'a.date',
    sql: `SELECT a.numero, a.fournisseur, to_char(a.date, 'DD/MM/YYYY') AS date, a.taux, a.base_ht, a.tva, a.base_ht + a.tva AS ttc,
                 coalesce(to_char(a.date_paiement, 'DD/MM/YYYY'), 'à payer') AS paye_le FROM v_achat_tva a`,
    colonnes: [['numero', 'Bon'], ['fournisseur', 'Fournisseur'], ['date', 'Reçu le'], ['taux', 'TVA %'], ['base_ht', 'HT'], ['tva', 'TVA'], ['ttc', 'TTC'], ['paye_le', 'Payé le']],
  },
  fournisseurs: {
    titre: 'Fournisseurs', date: null,
    sql: 'SELECT code, nom, ville, contact, telephone, email, delai_jours, actif FROM fournisseur',
    colonnes: [['code', 'Code'], ['nom', 'Nom'], ['ville', 'Ville'], ['contact', 'Contact'], ['telephone', 'Téléphone'], ['email', 'E-mail'], ['delai_jours', 'Délai (jours)'], ['actif', 'Actif']],
  },
  factures: {
    titre: 'Factures', date: 'f.date_facture',
    sql: `SELECT f.numero, f.commande_numero, f.client_nom, to_char(f.date_facture, 'DD/MM/YYYY') AS date, to_char(f.date_echeance, 'DD/MM/YYYY') AS echeance,
                 f.montant_ht, f.montant_tva, f.montant_ttc, f.montant_paye, f.reste, f.statut FROM v_facture f`,
    colonnes: [['numero', 'Numéro'], ['commande_numero', 'Commande'], ['client_nom', 'Client'], ['date', 'Date'], ['echeance', 'Échéance'], ['montant_ht', 'Montant HT'],
      ['montant_tva', 'TVA'], ['montant_ttc', 'Montant TTC'], ['montant_paye', 'Payé'], ['reste', 'Reste'], ['statut', 'Statut']],
  },
  paiements: {
    titre: 'Paiements', date: 'p.date_paiement',
    sql: `SELECT f.numero AS facture, to_char(p.date_paiement, 'DD/MM/YYYY') AS date, p.montant, p.mode, p.reference FROM paiement p JOIN facture f ON f.id = p.facture_id`,
    colonnes: [['facture', 'Facture'], ['date', 'Date'], ['montant', 'Montant'], ['mode', 'Mode'], ['reference', 'Référence']],
  },
  mouvements: {
    titre: 'Mouvements de stock', date: 'm.date_mouvement',
    sql: `SELECT to_char(m.date_mouvement, 'DD/MM/YYYY HH24:MI') AS date, p.code, p.designation, m.type, m.quantite, m.document FROM mouvement_stock m JOIN produit p ON p.id = m.produit_id`,
    colonnes: [['date', 'Date'], ['code', 'Produit'], ['designation', 'Désignation'], ['type', 'Type'], ['quantite', 'Quantité'], ['document', 'Document']],
  },
  journal: {
    titre: "Journal d'activité", date: 'j.date_action',
    sql: `SELECT to_char(j.date_action, 'DD/MM/YYYY HH24:MI') AS date, j.acteur, j.action, j.entite, j.entite_code, j.details FROM journal j`,
    colonnes: [['date', 'Date'], ['acteur', 'Qui'], ['action', 'Action'], ['entite', 'Élément'], ['entite_code', 'Numéro'], ['details', 'Détails']],
  },
};

// GET /api/exports : les jeux disponibles (avec leur nombre de lignes) et l'historique
router.get('/', peut('exports'), async (req, res) => {
  const comptes = await tous(`SELECT 'commandes' AS jeu, count(*)::int AS n FROM commande UNION ALL SELECT 'lignes', count(*) FROM ligne_commande
    UNION ALL SELECT 'clients', count(*) FROM client UNION ALL SELECT 'produits', count(*) FROM produit UNION ALL SELECT 'fournisseurs', count(*) FROM fournisseur
    UNION ALL SELECT 'factures', count(*) FROM facture UNION ALL SELECT 'paiements', count(*) FROM paiement UNION ALL SELECT 'mouvements', count(*) FROM mouvement_stock
    UNION ALL SELECT 'journal', count(*) FROM journal UNION ALL SELECT 'ventes', count(*) FROM v_ca UNION ALL SELECT 'achats', count(*) FROM v_achat_tva`);
  const historique = await tous(
    `SELECT e.date_export, u.nom AS utilisateur, e.jeu, e.format, e.periode, e.nb_lignes, e.planifie FROM export e LEFT JOIN utilisateur u ON u.id = e.utilisateur_id ORDER BY e.date_export DESC LIMIT 30`,
  );
  res.json({
    jeux: Object.entries(JEUX).map(([cle, j]) => ({ cle, titre: j.titre, colonnes: j.colonnes.map(([c, l]) => ({ cle: c, libelle: l })), periode: Boolean(j.date), lignes: comptes.find((c) => c.jeu === cle)?.n ?? 0 })),
    historique,
  });
});

const valeurCsv = (v) => {
  if (v === null || v === undefined) return '';
  const t = typeof v === 'number' ? String(v).replace('.', ',') : typeof v === 'boolean' ? (v ? 'oui' : 'non') : String(v);
  return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

// GET /api/exports/factures?format=csv|xlsx|pdf&du=2026-10-01&au=2026-10-31
router.get('/:jeu', peut('exports'), async (req, res) => {
  const jeu = JEUX[req.params.jeu];
  if (!jeu) throw new ErreurHttp(404, 'Ce jeu de données n’existe pas.');
  const format = String(req.query.format ?? 'csv').toLowerCase();
  if (!['csv', 'xlsx', 'pdf'].includes(format)) throw new ErreurHttp(400, 'Format : csv, xlsx ou pdf.');
  const valeurs = [];
  const conditions = [];
  if (jeu.date && req.query.du) { valeurs.push(req.query.du); conditions.push(`${jeu.date} >= $${valeurs.length}::date`); }
  if (jeu.date && req.query.au) { valeurs.push(req.query.au); conditions.push(`${jeu.date} < $${valeurs.length}::date + 1`); }
  const lignes = await tous(`${jeu.sql}${conditions.length ? ` WHERE ${conditions.join(' AND ')}` : ''} ORDER BY 1`, valeurs);
  const periode = req.query.du || req.query.au ? `${req.query.du ?? '…'} au ${req.query.au ?? '…'}` : 'tout';
  const nom = `${req.params.jeu}${req.query.du ? '-' + req.query.du : ''}`;
  // ?colonnes=numero,client,reste : seulement les colonnes cochées (toutes par défaut)
  const choisies = String(req.query.colonnes ?? '').split(',').filter(Boolean);
  const colonnes = choisies.length ? jeu.colonnes.filter(([cle]) => choisies.includes(cle)) : jeu.colonnes;
  if (!colonnes.length) throw new ErreurHttp(400, 'Choisissez au moins une colonne.');

  await pool.query('INSERT INTO export (utilisateur_id, jeu, format, periode, nb_lignes) VALUES ($1, $2, $3, $4, $5)', [req.utilisateur.id, req.params.jeu, format.toUpperCase(), periode, lignes.length]);
  await journaliser(pool, { utilisateur: req.utilisateur, action: 'a exporté', entite: 'export', details: `${jeu.titre}, ${format.toUpperCase()}, ${lignes.length} lignes` });

  if (format === 'csv') {
    // Séparateur point-virgule et BOM : Excel en français ouvre le fichier correctement
    const texte = [colonnes.map((c) => c[1]).join(';'), ...lignes.map((l) => colonnes.map(([cle]) => valeurCsv(l[cle])).join(';'))].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${nom}.csv"`);
    return res.send('﻿' + texte);
  }
  if (format === 'xlsx') {
    const classeur = new ExcelJS.Workbook();
    const feuille = classeur.addWorksheet(jeu.titre.slice(0, 30));
    feuille.columns = colonnes.map(([cle, titre]) => ({ header: titre, key: cle, width: Math.max(12, titre.length + 4) }));
    feuille.addRows(lignes);
    feuille.getRow(1).font = { bold: true };
    feuille.views = [{ state: 'frozen', ySplit: 1 }];
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${nom}.xlsx"`);
    await classeur.xlsx.write(res);
    return res.end();
  }
  // PDF : un tableau simple, en paysage
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${nom}.pdf"`);
  doc.pipe(res);
  doc.font('Helvetica-Bold').fontSize(16).fillColor('#1C2B4B').text(`Comptoir · ${jeu.titre}`);
  doc.font('Helvetica').fontSize(9).fillColor('#4A5560').text(`${lignes.length} lignes, période : ${periode}`);
  const largeur = (doc.page.width - 72) / colonnes.length;
  let y = doc.y + 12;
  const ecrireLigne = (cellules, gras) => {
    doc.font(gras ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.5).fillColor('#1C2B4B');
    cellules.forEach((t, i) => doc.text(String(t ?? ''), 36 + i * largeur, y, { width: largeur - 4, height: 11, ellipsis: true }));
    y += 13;
    if (y > doc.page.height - 40) { doc.addPage(); y = 36; }
  };
  ecrireLigne(colonnes.map((c) => c[1]), true);
  for (const l of lignes.slice(0, 2000)) ecrireLigne(colonnes.map(([cle]) => (typeof l[cle] === 'number' && !Number.isInteger(l[cle]) ? madPdf(l[cle]) : l[cle])), false);
  doc.end();
});

export default router;
