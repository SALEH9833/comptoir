// Chiffres du tableau de bord, des rapports, des statistiques et de la page « Chiffre d'affaires et TVA ».
// Tout est calculé par SQL, à partir des vues. Une règle pour que les chiffres se recoupent d'une page à l'autre :
//   le chiffre d'affaires vient des factures, moins les avoirs (v_ca, v_ca_ligne), à la date du document ;
//   le nombre de commandes et le panier moyen viennent des commandes confirmées (v_vente), à la date de la commande.
import { Router } from 'express';
import { pool, tous, un } from '../db.js';
import { aLeDroit, peut } from '../droits.js';
import { chiffres, lirePeriode } from '../services/chiffres.js';
import { pdfRapportCa } from '../services/pdf.js';
import { classeurCa } from '../services/classeurs.js';
import { journaliser } from '../services/suivi.js';

const router = Router();

// GET /api/stats/compteurs : les pastilles du menu (commandes à confirmer, stock en alerte, factures en retard, notifications)
router.get('/compteurs', async (req, res) => {
  res.json(await un(
    `SELECT (SELECT count(*) FROM commande WHERE statut = 'NOUVELLE')::int AS nouvelles,
            (SELECT count(*) FROM v_stock_alerte)::int AS alertes,
            (SELECT count(*) FROM v_facture WHERE statut = 'EN_RETARD')::int AS retards,
            (SELECT count(*) FROM bon_commande WHERE statut = 'BROUILLON' AND propose_par_nour)::int AS bons_nour,
            (SELECT count(*) FROM notification n WHERE (n.role IS NULL OR n.role = $2) AND (n.utilisateur_id IS NULL OR n.utilisateur_id = $1)
                AND NOT EXISTS (SELECT 1 FROM notification_lue l WHERE l.notification_id = n.id AND l.utilisateur_id = $1))::int AS notifications,
            aujourdhui() AS aujourdhui`, [req.utilisateur.id, req.utilisateur.role],
  ));
});

// GET /api/stats/tableau-de-bord
router.get('/tableau-de-bord', peut('tableau'), async (req, res) => {
  const [kpi, mois, jours, familles, produits, activite, aTraiter] = await Promise.all([
    un(`WITH b AS (SELECT aujourdhui() AS j),
             v AS (SELECT net_ht, date_commande::date AS d FROM v_vente),
             c AS (SELECT canal, date_commande::date AS d FROM commande WHERE statut NOT IN ('BROUILLON', 'ANNULEE'))
        SELECT (SELECT coalesce(sum(ht), 0) FROM v_ca, b WHERE date > j - 30)                   AS ca30,
               (SELECT coalesce(sum(ht), 0) FROM v_ca, b WHERE date > j - 395 AND date <= j - 365) AS ca30_an_passe,
               (SELECT count(*) FROM v, b WHERE d > j - 30)                                      AS ventes30,
               (SELECT round(avg(net_ht), 2) FROM v, b WHERE d > j - 30)                         AS panier30,
               (SELECT round(avg(net_ht), 2) FROM v, b WHERE d > j - 395 AND d <= j - 365)       AS panier30_an_passe,
               (SELECT count(*) FROM c, b WHERE d > j - 30)                                      AS commandes30,
               (SELECT count(*) FROM c, b WHERE d > j - 30 AND canal = 'WEB')                    AS commandes30_web,
               (SELECT count(*) FROM c, b WHERE d > j - 30 AND canal = 'COMPTOIR')               AS commandes30_comptoir,
               (SELECT sum(reste) FROM v_facture WHERE statut = 'EN_RETARD')                     AS retard_montant,
               (SELECT count(*) FROM v_facture WHERE statut = 'EN_RETARD')                       AS retard_nb,
               (SELECT max(jours_retard) FROM v_facture WHERE statut = 'EN_RETARD')              AS retard_max_jours,
               (SELECT aujourdhui())                                                              AS aujourdhui`),
    // 25 mois : les 12 derniers mois complets, les 12 d'avant pour comparer, et le mois en cours
    tous(`SELECT to_char(m, 'YYYY-MM') AS mois, coalesce(c.ca_ht, 0) AS ca_ht
            FROM generate_series(date_trunc('month', aujourdhui()) - interval '24 months', date_trunc('month', aujourdhui()), interval '1 month') m
            LEFT JOIN v_ca_mensuel c ON c.mois = m::date ORDER BY m`),
    tous(`SELECT to_char(j, 'YYYY-MM-DD') AS jour, coalesce(sum(v.ht), 0) AS ca_ht
            FROM generate_series(aujourdhui() - 29, aujourdhui(), interval '1 day') j
            LEFT JOIN v_ca v ON v.date = j::date GROUP BY j ORDER BY j`),
    // Les ventes facturées des 30 derniers jours, par famille (la livraison à part) et par produit
    tous(`SELECT coalesce(l.famille, 'LV') AS famille, coalesce(f.libelle, 'Livraison') AS libelle, round(sum(l.montant_ht), 2) AS montant
            FROM v_ca_ligne l LEFT JOIN famille f ON f.code = l.famille
           WHERE l.date > aujourdhui() - 30 GROUP BY 1, 2 ORDER BY 3 DESC`),
    tous(`SELECT produit_id, code, designation, (SELECT image FROM produit p WHERE p.id = produit_id) AS image, sum(quantite)::int AS quantite, round(sum(montant_ht), 2) AS montant
            FROM v_ca_ligne WHERE produit_id IS NOT NULL AND date > aujourdhui() - 30 GROUP BY 1, 2, 3 ORDER BY montant DESC LIMIT 5`),
    tous(`SELECT date_action, acteur, action, entite, entite_code, details FROM journal WHERE entite <> 'session' ORDER BY date_action DESC LIMIT 6`),
    un(`SELECT (SELECT count(*) FROM commande WHERE statut = 'NOUVELLE') AS nouvelles,
               (SELECT min(date_commande) FROM commande WHERE statut = 'NOUVELLE') AS nouvelle_plus_ancienne,
               (SELECT count(*) FROM v_stock_alerte) AS alertes, (SELECT count(*) FROM v_stock_alerte WHERE rupture) AS ruptures,
               (SELECT count(DISTINCT fournisseur_id) FROM v_stock_alerte) AS fournisseurs_en_alerte,
               (SELECT count(*) FROM v_facture WHERE statut IN ('EMISE', 'PARTIELLE') AND date_echeance BETWEEN aujourdhui() AND aujourdhui() + 6) AS echeances_semaine,
               (SELECT sum(reste) FROM v_facture WHERE statut IN ('EMISE', 'PARTIELLE') AND date_echeance BETWEEN aujourdhui() AND aujourdhui() + 6) AS echeances_semaine_montant,
               (SELECT json_agg(b) FROM (SELECT bc.numero, f.nom AS fournisseur, bc.date_reception_prevue FROM bon_commande bc JOIN fournisseur f ON f.id = bc.fournisseur_id
                                          WHERE bc.statut = 'ENVOYE' ORDER BY bc.date_reception_prevue) b) AS receptions,
               (SELECT count(*) FROM bon_commande WHERE statut = 'BROUILLON' AND propose_par_nour) AS bons_nour,
               (SELECT count(*) FROM commande WHERE statut IN ('CONFIRMEE', 'EN_PREPARATION')) AS a_preparer,
               (SELECT count(*) FROM commande WHERE statut = 'EN_PREPARATION') AS en_preparation,
               (SELECT json_agg(c) FROM (SELECT c.numero, c.statut, cl.nom AS client_nom, c.date_livraison_prevue,
                                                (SELECT sum(quantite)::int FROM ligne_commande l WHERE l.commande_id = c.id) AS articles
                                           FROM commande c JOIN client cl ON cl.id = c.client_id
                                          WHERE c.statut IN ('CONFIRMEE', 'EN_PREPARATION')
                                          ORDER BY c.date_livraison_prevue NULLS LAST, c.date_commande LIMIT 6) c) AS preparer`),
  ]);
  // Le serveur ne montre que ce que le rôle a le droit de lire : le magasinier n'ouvre ni les rapports ni les factures,
  // son tableau de bord parle donc de quantités (à préparer, en alerte, à recevoir), pas de chiffre d'affaires.
  const role = req.utilisateur.role;
  const ventes = aLeDroit(role, 'rapports');
  if (!ventes) for (const k of ['ca30', 'ca30_an_passe', 'panier30', 'panier30_an_passe']) kpi[k] = null;
  if (!aLeDroit(role, 'factures')) {
    for (const k of ['retard_montant', 'retard_nb', 'retard_max_jours']) kpi[k] = null;
    aTraiter.echeances_semaine = null;
    aTraiter.echeances_semaine_montant = null;
  }
  res.json({
    kpi, activite, aTraiter,
    mois: ventes ? mois : [], jours: ventes ? jours : [], familles: ventes ? familles : [],
    produits: ventes ? produits : produits.map(({ montant, ...p }) => p), // eslint-disable-line no-unused-vars
  });
});

// GET /api/stats/rapports?annee=2026 : l'année jusqu'au dernier mois complet, comparée à l'année d'avant
router.get('/rapports', peut('rapports'), async (req, res) => {
  const annees = (await tous("SELECT DISTINCT extract(year FROM date)::int AS a FROM v_ca ORDER BY 1 DESC")).map((x) => x.a);
  const courante = Number((await un('SELECT extract(year FROM aujourdhui())::int AS a')).a);
  const annee = annees.includes(Number(req.query.annee)) ? Number(req.query.annee) : courante;
  // L'année en cours s'arrête au dernier mois complet ; une année passée va jusqu'en décembre
  const dernierMois = Number((await un('SELECT CASE WHEN extract(year FROM aujourdhui()) = $1 THEN extract(month FROM aujourdhui())::int - 1 ELSE 12 END AS m', [annee])).m) || 12;
  const P = 'extract(month FROM date) <= $2::int';
  const [mois, produits, retards, inactifs, villes, familles, types, fournisseurs] = await Promise.all([
    tous(`SELECT extract(year FROM mois)::int AS annee, extract(month FROM mois)::int AS mois, ca_ht, nb_factures FROM v_ca_mensuel
           WHERE extract(year FROM mois) IN ($1::int, $1::int - 1) AND extract(month FROM mois) <= $2::int ORDER BY 1, 2`, [annee, dernierMois]),
    tous(`SELECT designation, round(sum(montant_ht), 2) AS montant, sum(quantite)::int AS quantite FROM v_ca_ligne
           WHERE produit_id IS NOT NULL AND extract(year FROM date) = $1::int AND ${P} GROUP BY produit_id, designation ORDER BY montant DESC LIMIT 5`, [annee, dernierMois]),
    tous(`SELECT client_code, client_nom, numero, jours_retard, reste FROM v_facture WHERE statut = 'EN_RETARD' ORDER BY jours_retard DESC LIMIT 3`),
    tous(`SELECT cl.code, cl.nom, max(c.date_commande) AS derniere, (SELECT sum(ht) FROM v_ca v WHERE v.client_id = cl.id) AS ca_ht
            FROM client cl JOIN commande c ON c.client_id = cl.id
           WHERE cl.type_client <> 'PA' GROUP BY cl.id HAVING max(c.date_commande) < aujourdhui() - 120
           ORDER BY 4 DESC NULLS LAST LIMIT 3`),
    tous(`SELECT v.client_ville AS ville, (SELECT count(*) FROM client c2 WHERE c2.ville = v.client_ville)::int AS clients,
                 (count(*) FILTER (WHERE v.type = 'FACTURE' AND extract(year FROM v.date) = $1::int))::int AS commandes,
                 coalesce(sum(v.ht) FILTER (WHERE extract(year FROM v.date) = $1::int), 0) AS ca,
                 coalesce(sum(v.ht) FILTER (WHERE extract(year FROM v.date) = $1::int - 1), 0) AS ca_avant
            FROM v_ca v WHERE ${P} GROUP BY v.client_ville ORDER BY ca DESC LIMIT 8`, [annee, dernierMois]),
    // Les mêmes ventes facturées, regroupées autrement : famille, type de client, fournisseur (année choisie et année d'avant)
    tous(`SELECT coalesce(f.libelle, 'Livraison') AS nom, round(coalesce(sum(l.montant_ht) FILTER (WHERE extract(year FROM l.date) = $1::int), 0), 2) AS ca,
                 round(coalesce(sum(l.montant_ht) FILTER (WHERE extract(year FROM l.date) = $1::int - 1), 0), 2) AS ca_avant
            FROM v_ca_ligne l LEFT JOIN famille f ON f.code = l.famille WHERE extract(month FROM l.date) <= $2::int GROUP BY 1 ORDER BY ca DESC`, [annee, dernierMois]),
    tous(`SELECT t.libelle AS nom, coalesce(sum(v.ht) FILTER (WHERE extract(year FROM v.date) = $1::int), 0) AS ca,
                 coalesce(sum(v.ht) FILTER (WHERE extract(year FROM v.date) = $1::int - 1), 0) AS ca_avant
            FROM v_ca v JOIN type_client t ON t.code = v.type_client WHERE extract(month FROM v.date) <= $2::int GROUP BY t.libelle ORDER BY ca DESC`, [annee, dernierMois]),
    tous(`SELECT fo.nom, round(coalesce(sum(l.montant_ht) FILTER (WHERE extract(year FROM l.date) = $1::int), 0), 2) AS ca,
                 round(coalesce(sum(l.montant_ht) FILTER (WHERE extract(year FROM l.date) = $1::int - 1), 0), 2) AS ca_avant
            FROM v_ca_ligne l JOIN fournisseur fo ON fo.id = l.fournisseur_id
           WHERE extract(month FROM l.date) <= $2::int GROUP BY fo.nom ORDER BY ca DESC LIMIT 10`, [annee, dernierMois]),
  ]);
  res.json({ annee, annees, dernierMois, mois, produits, retards, inactifs, villes, familles, types, fournisseurs });
});

// GET /api/stats/statistiques : les 12 derniers mois complets
router.get('/statistiques', peut('rapports'), async (req, res) => {
  const P = "date_commande >= date_trunc('month', aujourdhui()) - interval '12 months' AND date_commande < date_trunc('month', aujourdhui())";
  const PF = "date >= date_trunc('month', aujourdhui()) - interval '12 months' AND date < date_trunc('month', aujourdhui())";
  const [mois, canal, types, familles, clients, heures, divers] = await Promise.all([
    tous(`SELECT to_char(m, 'YYYY-MM') AS mois, coalesce(c.ca_ht, 0) AS ca_ht
            FROM generate_series(date_trunc('month', aujourdhui()) - interval '24 months', date_trunc('month', aujourdhui()) - interval '1 month', interval '1 month') m
            LEFT JOIN v_ca_mensuel c ON c.mois = m::date ORDER BY m`),
    // Pour chaque canal : les commandes passées (date de commande) et le chiffre d'affaires facturé (date de facture)
    tous(`SELECT x.canal, coalesce(n.commandes, 0)::int AS commandes, coalesce(x.ca_ht, 0) AS ca_ht
            FROM (SELECT canal, sum(ht) AS ca_ht FROM v_ca WHERE ${PF} GROUP BY canal) x
            LEFT JOIN (SELECT canal, count(*) AS commandes FROM v_vente WHERE ${P} GROUP BY canal) n ON n.canal = x.canal ORDER BY ca_ht DESC`),
    tous(`SELECT x.type_client, t.libelle, coalesce(n.commandes, 0)::int AS commandes, x.ca_ht
            FROM (SELECT type_client, sum(ht) AS ca_ht FROM v_ca WHERE ${PF} GROUP BY type_client) x JOIN type_client t ON t.code = x.type_client
            LEFT JOIN (SELECT type_client, count(*) AS commandes FROM v_vente WHERE ${P} GROUP BY type_client) n ON n.type_client = x.type_client ORDER BY ca_ht DESC`),
    tous(`SELECT coalesce(l.famille, 'LV') AS famille, coalesce(f.libelle, 'Livraison') AS libelle, sum(l.quantite)::int AS quantite, round(sum(l.montant_ht), 2) AS montant
            FROM v_ca_ligne l LEFT JOIN famille f ON f.code = l.famille
           WHERE l.date >= date_trunc('month', aujourdhui()) - interval '12 months' AND l.date < date_trunc('month', aujourdhui()) GROUP BY 1, 2 ORDER BY montant DESC`),
    tous(`SELECT x.client_code, x.client_nom, x.type_client, x.client_ville, coalesce(n.commandes, 0)::int AS commandes, x.ca_ht
            FROM (SELECT client_id, client_code, client_nom, type_client, client_ville, sum(ht) AS ca_ht FROM v_ca WHERE ${PF} GROUP BY 1, 2, 3, 4, 5) x
            LEFT JOIN (SELECT client_id, count(*) AS commandes FROM v_vente WHERE ${P} GROUP BY client_id) n ON n.client_id = x.client_id
           ORDER BY x.ca_ht DESC LIMIT 8`),
    tous(`SELECT extract(isodow FROM date_commande)::int AS jour, extract(hour FROM date_commande)::int AS heure, count(*)::int AS n FROM commande WHERE ${P} GROUP BY 1, 2`),
    un(`SELECT (SELECT count(*) FROM commande WHERE ${P} AND statut <> 'BROUILLON') AS commandes,
               (SELECT count(*) FROM commande WHERE ${P} AND statut = 'ANNULEE') AS annulees,
               (SELECT round(avg(net_ht), 2) FROM v_vente WHERE ${P} AND canal = 'WEB') AS panier_web,
               (SELECT round(avg(net_ht), 2) FROM v_vente WHERE ${P} AND canal = 'COMPTOIR') AS panier_comptoir,
               -- le délai moyen entre la facture et son paiement complet, pour les factures à 30 jours soldées dans la période
               (SELECT round(avg(p.payee_le - f.date_facture), 1) FROM facture f
                  JOIN (SELECT facture_id, max(date_paiement) AS payee_le FROM paiement GROUP BY facture_id) p ON p.facture_id = f.id
                  JOIN v_facture vf ON vf.id = f.id
                 WHERE vf.condition = 'T30' AND vf.statut = 'PAYEE' AND p.payee_le >= date_trunc('month', aujourdhui()) - interval '12 months') AS delai_paiement_t30,
               (SELECT count(*) FROM client WHERE cree_le >= date_trunc('month', aujourdhui()) - interval '12 months' AND cree_le < date_trunc('month', aujourdhui())) AS nouveaux_clients,
               (SELECT count(DISTINCT client_id) FROM v_vente WHERE ${P}) AS clients_actifs,
               (SELECT count(*) FROM client WHERE NOT archive) AS clients`),
  ]);
  res.json({ mois, canal, types, familles, clients, heures, divers });
});

// GET /api/stats/ca?periode=annee | ?du=2026-01-01&au=2026-03-31 : le chiffre d'affaires et la TVA d'une période
router.get('/ca', peut('rapports'), async (req, res) => {
  const p = await lirePeriode(req.query);
  res.json({ ...p, ...(await chiffres(p)) });
});

// Le même rapport en PDF (imprimable, à joindre à la déclaration) et en classeur Excel (avec chaque facture et chaque achat)
router.get('/ca.pdf', peut('rapports'), async (req, res) => {
  const p = await lirePeriode(req.query);
  const d = await chiffres(p, { documents: 400 });
  await journaliser(pool, { utilisateur: req.utilisateur, action: 'a imprimé le rapport', entite: 'export', details: `Chiffre d'affaires et TVA, ${p.du} au ${p.au}` });
  await pdfRapportCa(res, { ...p, ...d });
});

router.get('/ca.xlsx', peut('rapports'), async (req, res) => {
  const p = await lirePeriode(req.query);
  const d = await chiffres(p, { documents: null, achats: true });
  await journaliser(pool, { utilisateur: req.utilisateur, action: 'a exporté', entite: 'export', details: `Chiffre d'affaires et TVA, Excel, ${p.du} au ${p.au}` });
  await classeurCa(res, { ...p, ...d });
});

export default router;
