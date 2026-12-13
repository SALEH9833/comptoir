// Le chiffre d'affaires et la TVA d'une période : un seul calcul, pour la page « Chiffre d'affaires et TVA »,
// son PDF et son classeur Excel. Tout vient des vues v_ca, v_ca_tva, v_ca_ligne et v_achat_tva (db/schema.sql) :
//   chiffre d'affaires  = factures émises dans la période, moins les avoirs de la période (montants figés) ;
//   TVA collectée       = la TVA de ces factures et avoirs, taux par taux ;
//   TVA déductible      = la TVA des achats reçus des fournisseurs dans la période ;
//   TVA due             = collectée − déductible (négative : un crédit de TVA, reporté sur la période suivante).
import { tous, un } from '../db.js';
import { ErreurHttp } from '../utils/erreurs.js';

// Les raccourcis de période, calculés à partir de la date du jour de l'application (aujourdhui())
export const PERIODES = {
  mois: ['Ce mois-ci', "date_trunc('month', j)", 'j'],
  'mois-dernier': ['Le mois dernier', "date_trunc('month', j) - interval '1 month'", "date_trunc('month', j) - interval '1 day'"],
  trimestre: ['Ce trimestre', "date_trunc('quarter', j)", 'j'],
  'trimestre-dernier': ['Le trimestre dernier', "date_trunc('quarter', j) - interval '3 months'", "date_trunc('quarter', j) - interval '1 day'"],
  annee: ['Cette année', "date_trunc('year', j)", 'j'],
  'annee-derniere': ['L’année dernière', "date_trunc('year', j) - interval '1 year'", "date_trunc('year', j) - interval '1 day'"],
  '12-mois': ['Les 12 derniers mois', "j - interval '1 year' + interval '1 day'", 'j'],
  total: ['Depuis l’ouverture', '(SELECT least(coalesce(min(date), j), j) FROM v_ca)', 'j'],
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** La période demandée : un raccourci (?periode=annee) ou deux dates (?du=2026-01-01&au=2026-03-31). */
export async function lirePeriode(query) {
  if (query.du || query.au) {
    if (!DATE.test(query.du ?? '') || !DATE.test(query.au ?? '')) throw new ErreurHttp(400, 'Indiquez les deux dates de la période.');
    if (query.du > query.au) throw new ErreurHttp(400, 'La date de début doit précéder la date de fin.');
    return { code: 'perso', libelle: null, du: query.du, au: query.au };
  }
  const code = PERIODES[query.periode] ? query.periode : 'annee';
  const [libelle, debut, fin] = PERIODES[code];
  const r = await un(`SELECT to_char((${debut})::date, 'YYYY-MM-DD') AS du, to_char((${fin})::date, 'YYYY-MM-DD') AS au FROM (SELECT aujourdhui() AS j) x`);
  return { code, libelle, ...r };
}

/** Les mêmes dates, un an plus tôt (pour comparer une saison à la même saison). */
function anPasse(d) {
  const [a, m, j] = d.split('-').map(Number);
  const jour = Math.min(j, new Date(Date.UTC(a - 1, m, 0)).getUTCDate()); // le 29 février devient le 28
  return `${a - 1}-${String(m).padStart(2, '0')}-${String(jour).padStart(2, '0')}`;
}

const SYNTHESE = `
  SELECT count(*) FILTER (WHERE type = 'FACTURE')::int AS nb_factures, count(*) FILTER (WHERE type = 'AVOIR')::int AS nb_avoirs,
         coalesce(sum(ht) FILTER (WHERE type = 'FACTURE'), 0) AS factures_ht, coalesce(-sum(ht) FILTER (WHERE type = 'AVOIR'), 0) AS avoirs_ht,
         coalesce(sum(ht), 0) AS ca_ht, coalesce(sum(tva), 0) AS tva, coalesce(sum(ttc), 0) AS ca_ttc
    FROM v_ca WHERE date BETWEEN $1::date AND $2::date`;

const MARGE = `
  SELECT round(coalesce(sum(montant_ht) FILTER (WHERE produit_id IS NOT NULL), 0), 2) AS ventes_produits_ht,
         round(coalesce(sum(cout_ht), 0), 2)                                           AS cout_ht,
         round(coalesce(sum(montant_ht) FILTER (WHERE produit_id IS NULL), 0), 2)      AS livraison_ht
    FROM v_ca_ligne WHERE date BETWEEN $1::date AND $2::date`;

/**
 * Tous les chiffres d'une période. documents : combien de factures et d'avoirs détailler (null : tous).
 * achats : true pour joindre la liste des achats (classeur Excel).
 */
export async function chiffres({ du, au }, { documents = 15, achats = false } = {}) {
  const jours = Math.round((Date.parse(au) - Date.parse(du)) / 86400000) + 1;
  const pas = jours > 62 ? 'month' : 'day';
  const p = [du, au];
  const [synthese, marge, encaisse, serie, tva, familles, canaux, types, clients, docs, listeAchats, avantSynthese, avantMarge] = await Promise.all([
    un(SYNTHESE, p),
    un(MARGE, p),
    un(`SELECT (SELECT coalesce(sum(montant), 0) FROM paiement WHERE date_paiement BETWEEN $1::date AND $2::date) AS encaisse_ttc,
               (SELECT coalesce(sum(round(pa.montant * f.montant_tva / nullif(f.montant_ttc, 0), 2)), 0)
                  FROM paiement pa JOIN facture f ON f.id = pa.facture_id WHERE pa.date_paiement BETWEEN $1::date AND $2::date) AS tva_encaissee,
               (SELECT coalesce(sum(montant_ttc), 0) FROM avoir WHERE remboursement <> 'DEDUIT' AND date_avoir BETWEEN $1::date AND $2::date) AS rembourse_ttc,
               (SELECT coalesce(sum(montant_tva), 0) FROM avoir WHERE remboursement <> 'DEDUIT' AND date_avoir BETWEEN $1::date AND $2::date) AS tva_remboursee,
               (SELECT coalesce(sum(tva), 0) FROM v_achat_tva WHERE date_paiement BETWEEN $1::date AND $2::date) AS tva_achats_payes`, p),
    // Mois par mois (ou jour par jour pour une période courte) : de quoi remplir chaque déclaration de TVA
    tous(`SELECT to_char(d, 'YYYY-MM-DD') AS debut,
                 coalesce(c.nb, 0)::int AS nb_factures, coalesce(c.ht, 0) AS ca_ht, coalesce(c.tva, 0) AS tva, coalesce(c.ttc, 0) AS ca_ttc,
                 coalesce(a.tva, 0) AS tva_deductible, coalesce(c.tva, 0) - coalesce(a.tva, 0) AS tva_due, coalesce(e.montant, 0) AS encaisse
            FROM generate_series(date_trunc($3, $1::date), $2::date, ('1 ' || $3)::interval) d
            LEFT JOIN (SELECT date_trunc($3, date) AS k, count(*) FILTER (WHERE type = 'FACTURE') AS nb, sum(ht) AS ht, sum(tva) AS tva, sum(ttc) AS ttc
                         FROM v_ca WHERE date BETWEEN $1::date AND $2::date GROUP BY 1) c ON c.k = d
            LEFT JOIN (SELECT date_trunc($3, date) AS k, sum(tva) AS tva FROM v_achat_tva WHERE date BETWEEN $1::date AND $2::date GROUP BY 1) a ON a.k = d
            LEFT JOIN (SELECT date_trunc($3, date_paiement) AS k, sum(montant) AS montant FROM paiement WHERE date_paiement BETWEEN $1::date AND $2::date GROUP BY 1) e ON e.k = d
           ORDER BY d`, [du, au, pas]),
    tous(`SELECT taux, sum(base_ventes) AS base_ventes_ht, sum(tva_collectee) AS tva_collectee, sum(base_achats) AS base_achats_ht,
                 sum(tva_deductible) AS tva_deductible, sum(tva_collectee) - sum(tva_deductible) AS tva_due
            FROM (SELECT taux, base_ht AS base_ventes, tva AS tva_collectee, 0 AS base_achats, 0 AS tva_deductible FROM v_ca_tva WHERE date BETWEEN $1::date AND $2::date
                  UNION ALL
                  SELECT taux, 0, 0, base_ht, tva FROM v_achat_tva WHERE date BETWEEN $1::date AND $2::date) x
           GROUP BY taux ORDER BY taux DESC`, p),
    tous(`SELECT coalesce(f.libelle, 'Livraison') AS nom, round(sum(l.montant_ht), 2) AS ca_ht, round(sum(l.cout_ht), 2) AS cout_ht
            FROM v_ca_ligne l LEFT JOIN famille f ON f.code = l.famille WHERE l.date BETWEEN $1::date AND $2::date GROUP BY 1 ORDER BY 2 DESC`, p),
    tous(`SELECT canal AS nom, sum(ht) AS ca_ht, (count(*) FILTER (WHERE type = 'FACTURE'))::int AS nb FROM v_ca
           WHERE date BETWEEN $1::date AND $2::date GROUP BY 1 ORDER BY 2 DESC`, p),
    tous(`SELECT t.libelle AS nom, sum(v.ht) AS ca_ht, (count(*) FILTER (WHERE v.type = 'FACTURE'))::int AS nb FROM v_ca v JOIN type_client t ON t.code = v.type_client
           WHERE v.date BETWEEN $1::date AND $2::date GROUP BY 1 ORDER BY 2 DESC`, p),
    tous(`SELECT client_code, client_nom, client_ville, sum(ht) AS ca_ht, (count(*) FILTER (WHERE type = 'FACTURE'))::int AS nb FROM v_ca
           WHERE date BETWEEN $1::date AND $2::date GROUP BY 1, 2, 3 ORDER BY 4 DESC LIMIT 10`, p),
    tous(`SELECT v.type, v.numero, to_char(v.date, 'YYYY-MM-DD') AS date, v.commande_numero, v.client_code, v.client_nom, cl.ice, v.canal, v.ht, v.tva, v.ttc
            FROM v_ca v JOIN client cl ON cl.id = v.client_id WHERE v.date BETWEEN $1::date AND $2::date
           ORDER BY v.date DESC, v.numero DESC ${documents ? `LIMIT ${Number(documents)}` : ''}`, p),
    achats
      ? tous(`SELECT numero, fournisseur, to_char(date, 'YYYY-MM-DD') AS date, to_char(date_paiement, 'YYYY-MM-DD') AS date_paiement, taux, base_ht, tva,
                     base_ht + tva AS ttc FROM v_achat_tva WHERE date BETWEEN $1::date AND $2::date ORDER BY date, numero`, p)
      : null,
    un(SYNTHESE, [anPasse(du), anPasse(au)]),
    un(MARGE, [anPasse(du), anPasse(au)]),
  ]);
  const totalTva = tva.reduce((t, x) => ({
    base_ventes_ht: t.base_ventes_ht + x.base_ventes_ht, tva_collectee: t.tva_collectee + x.tva_collectee,
    base_achats_ht: t.base_achats_ht + x.base_achats_ht, tva_deductible: t.tva_deductible + x.tva_deductible, tva_due: t.tva_due + x.tva_due,
  }), { base_ventes_ht: 0, tva_collectee: 0, base_achats_ht: 0, tva_deductible: 0, tva_due: 0 });
  const arrondi = (x) => Math.round(x * 100) / 100;
  for (const k of Object.keys(totalTva)) totalTva[k] = arrondi(totalTva[k]);
  marge.marge_ht = arrondi(marge.ventes_produits_ht - marge.cout_ht);
  avantMarge.marge_ht = arrondi(avantMarge.ventes_produits_ht - avantMarge.cout_ht);
  return {
    du, au, jours, pas,
    synthese, marge, encaisse, serie, tva, totalTva, familles, canaux, types, clients,
    documents: docs, achats: listeAchats,
    // la même période un an plus tôt (rien à comparer quand on remonte à l'ouverture)
    comparaison: { du: anPasse(du), au: anPasse(au), ...avantSynthese, ...avantMarge },
  };
}
