// Le classeur Excel du chiffre d'affaires et de la TVA : une feuille par tableau, et le détail complet
// (chaque facture, chaque avoir, chaque achat) pour le comptable ou la déclaration de TVA.
import ExcelJS from 'exceljs';
import { dateFr } from '../utils/format.js';

const MONTANT = '#,##0.00';
const ENCRE = 'FF1C2B4B';

function feuille(classeur, nom, colonnes, lignes, total) {
  const f = classeur.addWorksheet(nom);
  f.columns = colonnes.map(([cle, titre, largeur = 16, montant = false]) => ({ header: titre, key: cle, width: largeur, style: montant ? { numFmt: MONTANT } : {} }));
  f.addRows(lignes);
  f.getRow(1).font = { bold: true, color: { argb: ENCRE } };
  f.getRow(1).border = { bottom: { style: 'thin', color: { argb: ENCRE } } };
  f.views = [{ state: 'frozen', ySplit: 1 }];
  if (total) {
    const r = f.addRow(total);
    r.font = { bold: true };
    r.border = { top: { style: 'thin', color: { argb: ENCRE } } };
  }
  return f;
}

const somme = (lignes, cle) => Math.round(lignes.reduce((s, l) => s + Number(l[cle] ?? 0), 0) * 100) / 100;

export async function classeurCa(res, d) {
  const c = new ExcelJS.Workbook();
  c.creator = 'Comptoir';
  const periode = `du ${dateFr(d.du)} au ${dateFr(d.au)}`;

  // 1. La synthèse : ce qu'il faut retenir de la période
  const s = c.addWorksheet('Synthèse');
  s.columns = [{ width: 46 }, { width: 18, style: { numFmt: MONTANT } }, { width: 60 }];
  s.addRow([`Comptoir · Chiffre d'affaires et TVA, ${periode}`]).font = { bold: true, size: 14, color: { argb: ENCRE } };
  s.addRow([]);
  const lignes = [
    ['Factures émises (HT)', d.synthese.factures_ht, `${d.synthese.nb_factures} factures`],
    ['Avoirs (HT)', -d.synthese.avoirs_ht, `${d.synthese.nb_avoirs} avoirs, déduits du chiffre d'affaires`],
    ["Chiffre d'affaires HT", d.synthese.ca_ht, 'factures moins avoirs, à la date du document'],
    ['TVA collectée', d.synthese.tva, ''],
    ["Chiffre d'affaires TTC", d.synthese.ca_ttc, ''],
    ['TVA déductible (achats reçus)', d.totalTva.tva_deductible, `sur ${d.totalTva.base_achats_ht.toLocaleString('fr-FR')} MAD d'achats HT`],
    [d.totalTva.tva_due >= 0 ? 'TVA due' : 'Crédit de TVA', Math.abs(d.totalTva.tva_due), 'collectée moins déductible (régime des débits)'],
    ['Encaissé (TTC)', d.encaisse.encaisse_ttc, 'paiements reçus dans la période'],
    ['Remboursé aux clients (TTC)', d.encaisse.rembourse_ttc, 'avoirs remboursés en espèces, virement ou chèque'],
    ['TVA sur les encaissements', d.encaisse.tva_encaissee - d.encaisse.tva_remboursee, "régime de l'encaissement : la TVA comprise dans l'argent reçu"],
    ['TVA des achats payés', d.encaisse.tva_achats_payes, "régime de l'encaissement : la TVA des fournisseurs payés"],
    ['Ventes de produits HT', d.marge.ventes_produits_ht, 'hors frais de livraison'],
    ['Coût d’achat des produits vendus', d.marge.cout_ht, "prix d'achat du jour de chaque vente"],
    ['Marge brute', d.marge.marge_ht, d.marge.ventes_produits_ht ? `${(d.marge.marge_ht / d.marge.ventes_produits_ht * 100).toFixed(1).replace('.', ',')} % des ventes de produits` : ''],
  ];
  for (const l of lignes) s.addRow(l);
  s.getRow(5).font = { bold: true };

  // 2. Mois par mois (ou jour par jour)
  const serie = d.serie.map((x) => ({ ...x, debut: d.pas === 'month' ? x.debut.slice(0, 7) : dateFr(x.debut) }));
  feuille(c, d.pas === 'month' ? 'Par mois' : 'Par jour', [
    ['debut', d.pas === 'month' ? 'Mois' : 'Jour', 12], ['nb_factures', 'Factures', 10], ['ca_ht', 'CA HT', 16, true], ['tva', 'TVA collectée', 16, true],
    ['tva_deductible', 'TVA déductible', 16, true], ['tva_due', 'TVA due', 16, true], ['ca_ttc', 'CA TTC', 16, true], ['encaisse', 'Encaissé', 16, true],
  ], serie, { debut: 'Total', nb_factures: somme(serie, 'nb_factures'), ca_ht: somme(serie, 'ca_ht'), tva: somme(serie, 'tva'), tva_deductible: somme(serie, 'tva_deductible'),
    tva_due: somme(serie, 'tva_due'), ca_ttc: somme(serie, 'ca_ttc'), encaisse: somme(serie, 'encaisse') });

  // 3. La TVA taux par taux
  feuille(c, 'TVA par taux', [
    ['taux', 'Taux %', 10], ['base_ventes_ht', 'Base HT ventes', 18, true], ['tva_collectee', 'TVA collectée', 16, true],
    ['base_achats_ht', 'Base HT achats', 18, true], ['tva_deductible', 'TVA déductible', 16, true], ['tva_due', 'TVA due', 16, true],
  ], d.tva, { taux: 'Total', ...d.totalTva });

  // 4. Le journal des ventes : chaque facture et chaque avoir
  feuille(c, 'Journal des ventes', [
    ['date', 'Date', 12], ['type', 'Document', 10], ['numero', 'Numéro', 13], ['commande_numero', 'Commande', 13], ['client_code', 'Code client', 12],
    ['client_nom', 'Client', 32], ['ice', 'ICE', 18], ['canal', 'Canal', 11], ['ht', 'HT', 14, true], ['tva', 'TVA', 13, true], ['ttc', 'TTC', 14, true],
  ], [...d.documents].reverse().map((x) => ({ ...x, date: dateFr(x.date), type: x.type === 'AVOIR' ? 'Avoir' : 'Facture' })),
  { date: 'Total', ht: somme(d.documents, 'ht'), tva: somme(d.documents, 'tva'), ttc: somme(d.documents, 'ttc') });

  // 5. Les achats reçus (TVA déductible)
  feuille(c, 'Achats', [
    ['date', 'Reçu le', 12], ['numero', 'Bon', 13], ['fournisseur', 'Fournisseur', 30], ['taux', 'Taux %', 9], ['base_ht', 'HT', 15, true], ['tva', 'TVA', 13, true],
    ['ttc', 'TTC', 15, true], ['date_paiement', 'Payé le', 12],
  ], (d.achats ?? []).map((x) => ({ ...x, date: dateFr(x.date), date_paiement: x.date_paiement ? dateFr(x.date_paiement) : 'à payer' })),
  { date: 'Total', base_ht: somme(d.achats ?? [], 'base_ht'), tva: somme(d.achats ?? [], 'tva'), ttc: somme(d.achats ?? [], 'ttc') });

  // 6. Par famille, avec la marge
  feuille(c, 'Familles', [['nom', 'Famille', 24], ['ca_ht', 'CA HT', 16, true], ['cout_ht', 'Coût d’achat', 16, true], ['marge', 'Marge', 16, true]],
    d.familles.map((x) => ({ ...x, marge: Math.round((x.ca_ht - x.cout_ht) * 100) / 100 })),
    { nom: 'Total', ca_ht: somme(d.familles, 'ca_ht'), cout_ht: somme(d.familles, 'cout_ht'), marge: Math.round((somme(d.familles, 'ca_ht') - somme(d.familles, 'cout_ht')) * 100) / 100 });

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="chiffre-affaires-tva-${d.du}-${d.au}.xlsx"`);
  await c.xlsx.write(res);
  res.end();
}
