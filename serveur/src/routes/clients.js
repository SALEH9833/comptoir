// Clients : liste, fiche (chiffres, commandes, factures), création et modification.
import { Router } from 'express';
import { tous, un, transaction } from '../db.js';
import { peut } from '../droits.js';
import { introuvable, valider } from '../utils/erreurs.js';
import { journaliser } from '../services/suivi.js';

const router = Router();

// Les champs du sujet (nom, rue, code postal, ville, type, remise) et ceux de l'application.
const REGLES = {
  nom: { type: 'texte', requis: true, max: 160 },
  rue: { type: 'texte', max: 160 },
  code_postal: { type: 'texte', max: 10 },
  ville: { type: 'texte', requis: true, max: 80 },
  type_client: { type: 'choix', requis: true, valeurs: ['PU', 'PA', 'LI', 'AS', 'DI'] },
  remise_speciale: { type: 'entier', min: 0, max: 100, defaut: 0, message: 'La remise doit être entre 0 et 100.' },
  telephone: { type: 'texte', max: 30 },
  email: { type: 'email' },
  ice: { type: 'texte', motif: /^\d{15}$/, message: "L'ICE compte 15 chiffres." },
  compte_pro: { type: 'booleen', defaut: false },
  plafond_encours: { type: 'nombre', min: 0 },
  contact: { type: 'texte', max: 120 },
  note: { type: 'texte', max: 2000 },
};

// GET /api/clients?q=&type=PU&pro=1&tri=derniere|ca|nom&page=
router.get('/', peut('clients'), async (req, res) => {
  const conditions = ['NOT cl.archive'];
  const valeurs = [];
  const ajouter = (sql, v) => { valeurs.push(v); conditions.push(sql.replaceAll('?', `$${valeurs.length}`)); };
  if (req.query.type) ajouter('cl.type_client = ?', req.query.type);
  if (req.query.pro === '1') conditions.push('cl.compte_pro');
  if (req.query.ville) ajouter('cl.ville = ?', req.query.ville);
  if (req.query.q) ajouter("(cl.nom ILIKE '%' || ? || '%' OR cl.code ILIKE '%' || ? || '%' OR cl.ville ILIKE '%' || ? || '%' OR cl.ice LIKE ? || '%')", req.query.q);
  const where = conditions.join(' AND ');
  const ordres = { derniere: 'derniere DESC NULLS LAST', ca: 'ca_ttc DESC', nom: 'cl.nom' };
  const page = Math.max(Number(req.query.page) || 1, 1);
  const parPage = Math.min(Number(req.query.par) || 20, 100);
  const [{ total }] = await tous(`SELECT count(*)::int AS total FROM client cl WHERE ${where}`, valeurs);
  const clients = await tous(
    `SELECT cl.id, cl.code, cl.nom, cl.type_client, cl.ville, cl.remise_speciale, cl.origine, cl.compte_pro,
            coalesce(v.ca_ttc, 0) AS ca_ttc, coalesce(n.nb, 0) AS nb_commandes, n.derniere,
            coalesce(e.encours, 0) AS encours, coalesce(e.en_retard, 0) AS en_retard
       FROM client cl
       LEFT JOIN (SELECT client_id, sum(ttc) AS ca_ttc FROM v_ca GROUP BY client_id) v ON v.client_id = cl.id -- facturé, avoirs déduits
       LEFT JOIN (SELECT client_id, count(*) FILTER (WHERE statut NOT IN ('BROUILLON', 'ANNULEE')) AS nb,
                         max(date_commande) FILTER (WHERE statut <> 'BROUILLON') AS derniere FROM commande GROUP BY client_id) n ON n.client_id = cl.id
       LEFT JOIN v_encours_client e ON e.client_id = cl.id
      WHERE ${where} ORDER BY ${ordres[req.query.tri] ?? ordres.derniere} LIMIT ${parPage} OFFSET ${(page - 1) * parPage}`, valeurs,
  );
  const parType = await tous('SELECT type_client, count(*)::int AS n FROM client WHERE NOT archive GROUP BY type_client');
  res.json({ total, page, parPage, clients, parType: Object.fromEntries(parType.map((t) => [t.type_client, t.n])) });
});

router.get('/:code', peut('clients'), async (req, res) => {
  const c = await un(
    `SELECT cl.*, tc.libelle AS type_libelle,
            -- le chiffre d'affaires du client : ce qui lui a été facturé, avoirs déduits ; le panier moyen se lit sur ses factures
            (SELECT sum(ttc) FROM v_ca v WHERE v.client_id = cl.id) AS ca_ttc,
            (SELECT count(*) FROM v_ca v WHERE v.client_id = cl.id AND v.type = 'FACTURE') AS nb_ventes,
            (SELECT count(*) FROM commande c WHERE c.client_id = cl.id AND c.statut NOT IN ('BROUILLON', 'ANNULEE')) AS nb_commandes,
            (SELECT count(*) FROM commande c WHERE c.client_id = cl.id AND c.statut NOT IN ('BROUILLON', 'ANNULEE')
                AND c.date_commande >= make_date(extract(year FROM aujourdhui() - 243)::int, 9, 1)) AS nb_annee_scolaire,
            coalesce(e.encours, 0) AS encours, coalesce(e.en_retard, 0) AS en_retard
       FROM client cl JOIN type_client tc ON tc.code = cl.type_client LEFT JOIN v_encours_client e ON e.client_id = cl.id
      WHERE cl.code = $1`, [req.params.code],
  );
  if (!c) throw introuvable('Client');
  delete c.mot_de_passe;
  [c.commandes, c.factures, c.produits, c.activite] = await Promise.all([
    tous(
      `SELECT v.numero, v.date_commande, v.nb_articles, v.total_ttc, v.statut, f.numero AS facture, vf.statut AS facture_statut, f.date_echeance,
              (SELECT max(date_paiement) FROM paiement p WHERE p.facture_id = f.id) AS payee_le
         FROM v_commande_ttc v LEFT JOIN facture f ON f.commande_id = v.id LEFT JOIN v_facture vf ON vf.id = f.id
        WHERE v.client_id = $1 ORDER BY v.date_commande DESC LIMIT 20`, [c.id]),
    tous('SELECT numero, commande_numero, date_facture, date_echeance, montant_ttc, reste, statut, jours_retard FROM v_facture WHERE client_id = $1 ORDER BY date_facture DESC LIMIT 20', [c.id]),
    tous(
      `SELECT p.code, p.designation, sum(l.quantite)::int AS quantite FROM ligne_commande l JOIN commande co ON co.id = l.commande_id JOIN produit p ON p.id = l.produit_id
        WHERE co.client_id = $1 AND co.statut IN ('CONFIRMEE', 'EN_PREPARATION', 'EXPEDIEE', 'LIVREE') GROUP BY p.code, p.designation ORDER BY 3 DESC LIMIT 5`, [c.id]),
    tous(
      `SELECT j.date_action, j.acteur, j.action, j.entite_code, j.details FROM journal j
        WHERE j.entite_code = $2 OR j.entite_code IN (SELECT numero FROM commande WHERE client_id = $1)
           OR j.entite_code IN (SELECT f.numero FROM facture f JOIN commande co ON co.id = f.commande_id WHERE co.client_id = $1)
        ORDER BY j.date_action DESC LIMIT 20`, [c.id, c.code]),
  ]);
  res.json(c);
});

router.post('/', peut('clients', 'modifier'), async (req, res) => {
  const d = valider(req.body, REGLES);
  const demande = req.body.demande_id ? Number(req.body.demande_id) : null;
  const c = await transaction(async (db) => {
    const r = (await db.query(
      `INSERT INTO client (nom, rue, code_postal, ville, type_client, remise_speciale, telephone, email, ice, compte_pro, plafond_encours, contact, note)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING id, code, nom`,
      [d.nom, d.rue, d.code_postal, d.ville, d.type_client, d.remise_speciale, d.telephone, d.email, d.ice, d.compte_pro, d.plafond_encours, d.contact, d.note],
    )).rows[0];
    if (demande) await db.query("UPDATE demande_pro SET statut = 'ACCEPTEE', client_id = $2 WHERE id = $1", [demande, r.id]);
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a créé le client', entite: 'client', code: r.code, details: r.nom });
    return r;
  });
  res.status(201).json(c);
});

router.put('/:code', peut('clients', 'modifier'), async (req, res) => {
  const d = valider(req.body, REGLES);
  const c = await transaction(async (db) => {
    const r = (await db.query(
      `UPDATE client SET nom = $2, rue = $3, code_postal = $4, ville = $5, type_client = $6, remise_speciale = $7, telephone = $8, email = $9,
              ice = $10, compte_pro = $11, plafond_encours = $12, contact = $13, note = $14
        WHERE code = $1 RETURNING id, code, nom`,
      [req.params.code, d.nom, d.rue, d.code_postal, d.ville, d.type_client, d.remise_speciale, d.telephone, d.email, d.ice, d.compte_pro, d.plafond_encours, d.contact, d.note],
    )).rows[0];
    if (!r) throw introuvable('Client');
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a modifié le client', entite: 'client', code: r.code, details: r.nom });
    return r;
  });
  res.json(c);
});

// Les demandes de compte pro arrivées par la boutique
router.get('/demandes/pro', peut('clients'), async (req, res) => {
  res.json(await tous('SELECT * FROM demande_pro ORDER BY date_demande DESC LIMIT 50'));
});

export default router;
