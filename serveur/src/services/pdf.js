// Documents PDF : facture, avoir, bon de livraison, bon de préparation, bon de commande (client et fournisseur),
// rapport du chiffre d'affaires et de la TVA. pdfkit écrit directement dans la réponse HTTP.
// Les tableaux passent à la page suivante d'eux-mêmes, en répétant leur ligne de titres.
import PDFDocument from 'pdfkit';
import { tous, un } from '../db.js';
import { introuvable } from '../utils/erreurs.js';
import { madPdf, dateFr } from '../utils/format.js';
import { enLettres } from '../utils/lettres.js';

const ENCRE = '#1C2B4B';
const GRIS = '#4A5560';
const FILET = '#DDE3E6';
const BAS = 740; // au-delà, la ligne suivante part sur une nouvelle page (le pied de page commence à 770)

async function entreprise() {
  const p = Object.fromEntries((await tous("SELECT cle, valeur FROM parametre WHERE cle LIKE 'entreprise_%'")).map((r) => [r.cle, r.valeur]));
  return {
    nom: p.entreprise_nom ?? 'Comptoir SARL', adresse: p.entreprise_adresse ?? '12, avenue des Artisans, 46000 Safi',
    ice: p.entreprise_ice ?? '', if: p.entreprise_if ?? '', rc: p.entreprise_rc ?? '',
  };
}

function nouveau(res, nomFichier) {
  const doc = new PDFDocument({ size: 'A4', margin: 50, bufferPages: true, info: { Title: nomFichier, Author: 'Comptoir' } });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${nomFichier}.pdf"`);
  doc.pipe(res);
  return doc;
}

function entete(doc, e, titre, numero, infos) {
  doc.roundedRect(50, 50, 26, 26, 7).fill(ENCRE);
  doc.fillColor('#9BE8D3').font('Helvetica-Bold').fontSize(15).text('C', 50, 56, { width: 26, align: 'center' });
  doc.fillColor(ENCRE).fontSize(16).text(e.nom, 84, 55);
  doc.font('Helvetica').fontSize(9).fillColor(GRIS).text(`Fournitures de bureau et scolaires\n${e.adresse}\n05 12 34 56 78`, 50, 86);
  doc.fillColor(ENCRE).font('Helvetica-Bold').fontSize(titre.length > 22 ? 16 : titre.length > 18 ? 19 : 24).text(titre, 270, 50, { width: 275, align: 'right', lineBreak: false });
  doc.fontSize(11).text(numero, 290, 80, { width: 255, align: 'right' });
  let y = 98;
  doc.font('Helvetica').fontSize(9);
  for (const [cle, valeur] of infos) {
    doc.fillColor(GRIS).text(cle, 350, y, { width: 90 });
    doc.fillColor(ENCRE).text(valeur, 430, y, { width: 115, align: 'right' });
    y += 13;
  }
  doc.moveTo(50, 152).lineTo(545, 152).lineWidth(1.5).strokeColor(ENCRE).stroke();
}

/** Le pied de chaque page, avec « page 2 sur 3 » quand le document en a plusieurs. */
function pieds(doc, e) {
  const { start, count } = doc.bufferedPageRange();
  for (let i = start; i < start + count; i++) {
    doc.switchToPage(i);
    doc.moveTo(50, 770).lineTo(545, 770).lineWidth(0.5).strokeColor(FILET).stroke();
    doc.font('Helvetica').fontSize(7.5).fillColor('#5E6A75').text(
      `${e.nom}, Safi. ICE ${e.ice}, IF ${e.if}, RC ${e.rc}. Document de démonstration, projet LP-ISIR, EST Safi.${count > 1 ? `   Page ${i - start + 1} sur ${count}` : ''}`,
      50, 778, { width: 495, align: 'center', lineBreak: false },
    );
  }
}

function blocs(doc, gauche, droite) {
  doc.font('Helvetica').fontSize(8.5).fillColor(GRIS).text(gauche.titre, 50, 168);
  doc.font('Helvetica-Bold').fontSize(11).fillColor(ENCRE).text(gauche.nom, 50, 181, { width: 240 });
  doc.font('Helvetica').fontSize(9).fillColor(GRIS).text(gauche.lignes.filter(Boolean).join('\n'), 50, 197, { width: 230 });
  doc.font('Helvetica').fontSize(8.5).fillColor(GRIS).text(droite.titre, 310, 168);
  doc.fillColor(ENCRE).fontSize(9).text(droite.lignes.filter(Boolean).join('\n'), 310, 181, { width: 235 });
}

/** Une nouvelle page si moins de `hauteur` points restent avant le bas ; renvoie le y où écrire. */
function place(doc, y, hauteur) {
  if (y + hauteur <= BAS) return y;
  doc.addPage();
  return 60;
}

/**
 * colonnes = [{ titre, largeur, align }] ; lignes = tableaux de textes ; options.gras(ligne) pour une ligne en gras (un total).
 * Le tableau continue sur la page suivante si besoin, avec ses titres répétés. Renvoie le y sous la dernière ligne.
 */
function tableau(doc, y, colonnes, lignes, { taille = 9.5, gras } = {}) {
  const titres = (yy) => {
    let x = 50;
    doc.font('Helvetica').fontSize(8.5).fillColor(GRIS);
    for (const c of colonnes) {
      doc.text(c.titre, x + (c.align === 'right' ? 0 : 2), yy, { width: c.largeur - 4, align: c.align ?? 'left' });
      x += c.largeur;
    }
    yy += 14;
    doc.moveTo(50, yy).lineTo(545, yy).lineWidth(1).strokeColor(ENCRE).stroke();
    return yy;
  };
  y = titres(place(doc, y, 40));
  for (const ligne of lignes) {
    doc.font(gras?.(ligne) ? 'Helvetica-Bold' : 'Helvetica').fontSize(taille);
    const haut = Math.max(...ligne.map((t, i) => doc.heightOfString(String(t ?? ''), { width: colonnes[i].largeur - 6 })));
    if (y + 7 + haut + 6 > BAS) { doc.addPage(); y = titres(60); }
    y += 7;
    let x = 50;
    doc.font(gras?.(ligne) ? 'Helvetica-Bold' : 'Helvetica').fontSize(taille).fillColor(ENCRE);
    ligne.forEach((t, i) => {
      const c = colonnes[i];
      doc.text(String(t ?? ''), x + 2, y, { width: c.largeur - 6, align: c.align ?? 'left' });
      x += c.largeur;
    });
    y += haut + 6;
    doc.moveTo(50, y).lineTo(545, y).lineWidth(0.5).strokeColor(FILET).stroke();
  }
  return y;
}

/** Les totaux alignés à droite (libellé, montant) ; le dernier en gras si `final` est donné. */
function totaux(doc, y, lignes, final) {
  y = place(doc, y + 14, lignes.length * 15 + (final ? 40 : 10));
  doc.font('Helvetica').fontSize(9.5);
  for (const [a, b] of lignes) {
    doc.fillColor(GRIS).text(a, 345, y, { width: 120 });
    doc.fillColor(ENCRE).text(b, 465, y, { width: 80, align: 'right' });
    y += 15;
  }
  if (final) {
    doc.moveTo(345, y + 2).lineTo(545, y + 2).lineWidth(1).strokeColor(ENCRE).stroke();
    doc.font('Helvetica-Bold').fontSize(12).fillColor(ENCRE).text(final[0], 345, y + 9);
    doc.text(final[1], 425, y + 9, { width: 120, align: 'right' });
    y += 30;
  }
  return y;
}

function cachet(doc, x, y, lignes) {
  doc.save().rotate(-12, { origin: [x + 70, y + 35] });
  doc.roundedRect(x, y, 140, 70, 10).lineWidth(2.2).strokeColor('#1B7A73').stroke();
  doc.fillColor('#1B7A73').font('Helvetica-Bold').fontSize(20).text(lignes[0], x, y + 12, { width: 140, align: 'center' });
  doc.font('Helvetica').fontSize(8.5).text(lignes.slice(1).join('\n'), x, y + 38, { width: 140, align: 'center' });
  doc.restore();
}

/** Deux cadres de signature côte à côte. */
function signatures(doc, y, gauche, droite) {
  y = place(doc, y + 20, 110);
  doc.roundedRect(50, y, 235, 92, 3).lineWidth(0.8).strokeColor('#C9D2D8').stroke();
  doc.roundedRect(310, y, 235, 92, 3).stroke();
  doc.font('Helvetica').fontSize(8.5).fillColor(GRIS).text(gauche, 60, y + 10).text(droite, 320, y + 10);
  return y + 100;
}

const pct = (t) => `${String(Number(t)).replace('.', ',')} %`;

// ------------------------------------------------------------------ factures et avoirs

export async function pdfFacture(res, numero, clientId = null) {
  const f = await un(
    `SELECT vf.*, f.annulee, v.sous_total_ht, v.remise_ht, v.remise_appliquee, v.frais_livraison_ht, v.net_ht, v.tva, c.id AS cmd_id, c.date_commande,
            cl.nom, cl.rue, cl.code_postal, cl.ville, cl.ice, cl.contact, cl.code AS code_client, tc.libelle AS type_libelle,
            (SELECT max(date_paiement) FROM paiement p WHERE p.facture_id = f.id) AS payee_le
       FROM v_facture vf JOIN facture f ON f.id = vf.id JOIN v_commande v ON v.id = f.commande_id JOIN commande c ON c.id = f.commande_id
       JOIN client cl ON cl.id = c.client_id JOIN type_client tc ON tc.code = cl.type_client
      WHERE vf.numero = $1 AND ($2::int IS NULL OR cl.id = $2)`, [numero, clientId],
  );
  if (!f) throw introuvable('Facture');
  // Les prix et les taux du jour de la commande, figés dans chaque ligne
  const [lignes, parTaux] = await Promise.all([
    tous(`SELECT p.code, p.designation, l.quantite, l.prix_unitaire_ht, l.taux_tva FROM ligne_commande l JOIN produit p ON p.id = l.produit_id WHERE l.commande_id = $1 ORDER BY p.id`, [f.cmd_id]),
    tous('SELECT taux, base_ht, tva FROM v_commande_tva WHERE commande_id = $1 ORDER BY taux DESC', [f.cmd_id]),
  ]);
  const e = await entreprise();
  const doc = nouveau(res, f.numero);
  entete(doc, e, 'Facture', f.numero, [['Date', dateFr(f.date_facture)], ['Échéance', dateFr(f.date_echeance)], ['Commande', f.commande_numero]]);
  blocs(doc,
    { titre: 'Facturé à', nom: f.nom, lignes: [f.contact, f.rue, `${f.code_postal ?? ''} ${f.ville}`.trim(), f.ice ? `ICE ${f.ice}` : null, `Code client ${f.code_client}`] },
    { titre: 'Conditions', lignes: [f.condition === 'T30' ? 'Paiement à 30 jours, date de facture' : 'Paiement à la livraison', f.remise_appliquee ? `Remise client ${f.remise_appliquee} %, ${f.type_libelle.toLowerCase()}` : null] });
  let y = tableau(doc, 270,
    [{ titre: 'Réf.', largeur: 70 }, { titre: 'Désignation', largeur: 215 }, { titre: 'Qté', largeur: 40, align: 'right' }, { titre: 'P.U. HT', largeur: 65, align: 'right' }, { titre: 'TVA', largeur: 40, align: 'right' }, { titre: 'Total HT', largeur: 65, align: 'right' }],
    lignes.map((l) => [l.code, l.designation, l.quantite, madPdf(l.prix_unitaire_ht), pct(l.taux_tva), madPdf(l.quantite * l.prix_unitaire_ht)]));
  const lignesTotaux = [['Sous-total HT', madPdf(f.sous_total_ht)]];
  if (f.remise_appliquee) lignesTotaux.push([`Remise client ${f.remise_appliquee} %`, madPdf(-f.remise_ht)]);
  if (f.frais_livraison_ht > 0) lignesTotaux.push(['Livraison HT', madPdf(f.frais_livraison_ht)]);
  lignesTotaux.push(['Net HT', madPdf(f.montant_ht)]);
  // La TVA taux par taux, comme l'exige une facture
  for (const t of parTaux) lignesTotaux.push([`TVA ${pct(t.taux)} sur ${madPdf(t.base_ht)}`, madPdf(t.tva)]);
  y = totaux(doc, y, lignesTotaux, ['Total TTC', `${madPdf(f.montant_ttc)} MAD`]);
  if (f.statut === 'PAYEE') cachet(doc, 70, y - 90, ['PAYÉE', dateFr(f.payee_le), 'Merci']);
  y = place(doc, y + 12, 50);
  doc.font('Helvetica').fontSize(9.5).fillColor(ENCRE).text(`Arrêtée la présente facture à la somme de ${enLettres(f.montant_ttc)} toutes taxes comprises.`, 50, y, { width: 495 });
  if (f.montant_avoirs > 0) doc.fillColor(GRIS).text(`Avoirs déduits : ${madPdf(f.montant_avoirs)} MAD.`, 50, y + 28);
  pieds(doc, e);
  doc.end();
}

export async function pdfAvoir(res, numero) {
  const a = await un(
    `SELECT a.*, f.numero AS facture, vf.client_nom, cl.rue, cl.code_postal, cl.ville, cl.ice FROM avoir a
       JOIN facture f ON f.id = a.facture_id JOIN v_facture vf ON vf.id = f.id JOIN client cl ON cl.id = vf.client_id WHERE a.numero = $1`, [numero],
  );
  if (!a) throw introuvable('Avoir');
  const lignes = await tous('SELECT p.code, p.designation, l.quantite, l.prix_unitaire_ht, l.taux_tva FROM ligne_avoir l JOIN produit p ON p.id = l.produit_id WHERE l.avoir_id = $1', [a.id]);
  const e = await entreprise();
  const doc = nouveau(res, a.numero);
  const MOTIFS = { RETOUR: 'Retour', CASSE: 'Casse', ERREUR: 'Erreur', GESTE: 'Geste commercial' };
  entete(doc, e, 'Avoir', a.numero, [['Date', dateFr(a.date_avoir)], ['Facture', a.facture], ['Motif', MOTIFS[a.motif]]]);
  blocs(doc, { titre: 'Client', nom: a.client_nom, lignes: [a.rue, `${a.code_postal ?? ''} ${a.ville}`.trim(), a.ice ? `ICE ${a.ice}` : null] },
    { titre: 'Commentaire', lignes: [a.commentaire ?? ''] });
  const y = tableau(doc, 270,
    [{ titre: 'Réf.', largeur: 70 }, { titre: 'Désignation', largeur: 215 }, { titre: 'Qté', largeur: 40, align: 'right' }, { titre: 'P.U. HT', largeur: 65, align: 'right' }, { titre: 'TVA', largeur: 40, align: 'right' }, { titre: 'Total HT', largeur: 65, align: 'right' }],
    lignes.map((l) => [l.code, l.designation, l.quantite, madPdf(l.prix_unitaire_ht), pct(l.taux_tva), madPdf(l.quantite * l.prix_unitaire_ht)]));
  const taux = [...new Set(lignes.map((l) => Number(l.taux_tva)))];
  totaux(doc, y, [['Montant HT', madPdf(a.montant_ht)], [`TVA ${taux.map(pct).join(', ')}`, madPdf(a.montant_tva)]], ['Avoir TTC', `${madPdf(a.montant_ttc)} MAD`]);
  pieds(doc, e);
  doc.end();
}

// ------------------------------------------------------------------ les bons d'une commande client

async function commandePourBon(numero) {
  const c = await un(
    `SELECT c.id, c.numero, c.statut, c.canal, c.condition, c.date_commande, c.date_livraison_prevue, c.adresse_livraison, c.note,
            cl.nom, cl.code AS code_client, cl.rue, cl.code_postal, cl.ville, cl.contact, cl.telephone, cl.ice,
            v.sous_total_ht, v.remise_ht, v.remise_appliquee, v.frais_livraison_ht, v.net_ht, v.tva, v.total_ttc, v.nb_articles,
            (SELECT nom FROM utilisateur u WHERE u.id = c.cree_par) AS saisie_par,
            (SELECT nom FROM utilisateur u WHERE u.id = (SELECT utilisateur_id FROM journal j WHERE j.entite_code = c.numero AND j.action LIKE '%préparation%' ORDER BY j.date_action DESC LIMIT 1)) AS preparateur
       FROM commande c JOIN client cl ON cl.id = c.client_id JOIN v_commande_ttc v ON v.id = c.id WHERE c.numero = $1`, [numero],
  );
  if (!c) throw introuvable('Commande');
  c.lignes = await tous(
    `SELECT p.code, p.designation, coalesce(p.rayon, '') AS rayon, l.quantite, l.prix_unitaire_ht, l.taux_tva, l.prepare
       FROM ligne_commande l JOIN produit p ON p.id = l.produit_id WHERE l.commande_id = $1 ORDER BY p.rayon, p.designation`, [c.id],
  );
  return c;
}

const adresse = (c) => c.adresse_livraison ?? [c.rue, `${c.code_postal ?? ''} ${c.ville}`.trim()].filter(Boolean).join(', ');

export async function pdfBonLivraison(res, numero) {
  const c = await commandePourBon(numero);
  const e = await entreprise();
  const doc = nouveau(res, `BL-${c.numero.slice(4)}`);
  entete(doc, e, 'Bon de livraison', `BL-${c.numero.slice(4)}`, [['Commande', c.numero], ['Livraison', dateFr(c.date_livraison_prevue)], ['Préparé par', c.preparateur ?? '']]);
  blocs(doc,
    { titre: 'Livrer à', nom: c.nom, lignes: [adresse(c), [c.contact, c.telephone].filter(Boolean).join(', ')] },
    { titre: 'Consignes', lignes: [c.note ?? 'Aucune'] });
  const y = tableau(doc, 270,
    [{ titre: 'Réf.', largeur: 75 }, { titre: 'Désignation', largeur: 220 }, { titre: 'Rayon', largeur: 110 }, { titre: 'Quantité', largeur: 55, align: 'right' }, { titre: 'Reçu', largeur: 35, align: 'right' }],
    c.lignes.map((l) => [l.code, l.designation, l.rayon, l.quantite, '[  ]']));
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor(ENCRE).text(`${c.lignes.length} produits, ${c.nb_articles} articles. Sans prix : la facture suit par e-mail.`, 50, place(doc, y + 12, 20));
  signatures(doc, doc.y, 'Livré par, date et heure', 'Reçu par, nom, signature et cachet');
  pieds(doc, e);
  doc.end();
}

/** Le bon de préparation d'une commande, sur la page courante du document. */
function pagePreparation(doc, e, c) {
  entete(doc, e, 'Bon de préparation', c.numero, [['Commande du', dateFr(c.date_commande)], ['Livraison', c.date_livraison_prevue ? dateFr(c.date_livraison_prevue) : 'à fixer'], ['Canal', c.canal === 'WEB' ? 'Boutique en ligne' : 'Comptoir']]);
  blocs(doc,
    { titre: 'Client', nom: c.nom, lignes: [adresse(c), [c.contact, c.telephone].filter(Boolean).join(', ')] },
    { titre: 'Consignes', lignes: [c.note ?? 'Aucune', c.saisie_par ? `Saisie par ${c.saisie_par}` : null] });
  // Rangé par rayon, dans l'ordre du magasin : on coche chaque ligne en la posant dans le carton
  const y = tableau(doc, 270,
    [{ titre: 'Fait', largeur: 34 }, { titre: 'Rayon', largeur: 110 }, { titre: 'Réf.', largeur: 70 }, { titre: 'Désignation', largeur: 226 }, { titre: 'Quantité', largeur: 55, align: 'right' }],
    c.lignes.map((l) => [l.prepare ? '[x]' : '[  ]', l.rayon, l.code, l.designation, l.quantite]));
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor(ENCRE).text(`${c.lignes.length} produits, ${c.nb_articles} articles à préparer.`, 50, place(doc, y + 12, 20));
  signatures(doc, doc.y, 'Préparé par, date et heure', 'Contrôlé par, avant expédition');
}

/** Un ou plusieurs bons de préparation (une commande par page) : la tournée du magasinier. */
export async function pdfBonsPreparation(res, numeros, nomFichier) {
  const commandes = [];
  for (const n of numeros) commandes.push(await commandePourBon(n));
  const e = await entreprise();
  const doc = nouveau(res, nomFichier);
  commandes.forEach((c, i) => {
    if (i) doc.addPage();
    pagePreparation(doc, e, c);
  });
  if (!commandes.length) doc.font('Helvetica').fontSize(12).fillColor(ENCRE).text('Aucune commande à préparer.', 50, 80);
  pieds(doc, e);
  doc.end();
}

/** Le bon de commande du client : ce qu'il a commandé, aux prix du jour de la commande, avec les totaux. */
export async function pdfBonCommandeClient(res, numero) {
  const c = await commandePourBon(numero);
  const parTaux = await tous('SELECT taux, base_ht, tva FROM v_commande_tva WHERE commande_id = $1 ORDER BY taux DESC', [c.id]);
  const e = await entreprise();
  const doc = nouveau(res, `Bon-${c.numero}`);
  entete(doc, e, 'Bon de commande', c.numero, [['Date', dateFr(c.date_commande)], ['Livraison', c.date_livraison_prevue ? dateFr(c.date_livraison_prevue) : 'à fixer'], ['Paiement', c.condition === 'T30' ? 'à 30 jours' : 'à la livraison']]);
  blocs(doc,
    { titre: 'Client', nom: c.nom, lignes: [adresse(c), [c.contact, c.telephone].filter(Boolean).join(', '), c.ice ? `ICE ${c.ice}` : null, `Code client ${c.code_client}`] },
    { titre: 'Commande', lignes: [c.canal === 'WEB' ? 'Passée sur la boutique en ligne' : `Saisie au comptoir${c.saisie_par ? ` par ${c.saisie_par}` : ''}`, c.note ? `Note : ${c.note}` : null] });
  const y = tableau(doc, 270,
    [{ titre: 'Réf.', largeur: 70 }, { titre: 'Désignation', largeur: 215 }, { titre: 'Qté', largeur: 40, align: 'right' }, { titre: 'P.U. HT', largeur: 65, align: 'right' }, { titre: 'TVA', largeur: 40, align: 'right' }, { titre: 'Total HT', largeur: 65, align: 'right' }],
    c.lignes.map((l) => [l.code, l.designation, l.quantite, madPdf(l.prix_unitaire_ht), pct(l.taux_tva), madPdf(l.quantite * l.prix_unitaire_ht)]));
  const lignes = [['Sous-total HT', madPdf(c.sous_total_ht)]];
  if (c.remise_appliquee) lignes.push([`Remise client ${c.remise_appliquee} %`, madPdf(-c.remise_ht)]);
  if (c.frais_livraison_ht > 0) lignes.push(['Livraison HT', madPdf(c.frais_livraison_ht)]);
  lignes.push(['Net HT', madPdf(c.net_ht)]);
  for (const t of parTaux) lignes.push([`TVA ${pct(t.taux)} sur ${madPdf(t.base_ht)}`, madPdf(t.tva)]);
  const fin = totaux(doc, y, lignes, ['Total TTC', `${madPdf(c.total_ttc)} MAD`]);
  signatures(doc, fin, 'Bon pour commande, le client : date et signature', 'Pour Comptoir : visa et cachet');
  pieds(doc, e);
  doc.end();
}

// ------------------------------------------------------------------ le bon de commande fournisseur

export async function pdfBonFournisseur(res, numero) {
  const b = await un(
    `SELECT b.*, f.nom AS fournisseur, f.ville, f.contact, f.telephone, f.email, f.conditions, f.delai_jours, u.nom AS cree_par_nom
       FROM bon_commande b JOIN fournisseur f ON f.id = b.fournisseur_id LEFT JOIN utilisateur u ON u.id = b.cree_par WHERE b.numero = $1`, [numero],
  );
  if (!b) throw introuvable('Bon de commande');
  const lignes = await tous(
    `SELECT p.code, p.designation, lb.quantite, lb.quantite_recue, lb.prix_achat_ht, lb.taux_tva FROM ligne_bon_commande lb JOIN produit p ON p.id = lb.produit_id
      WHERE lb.bon_id = $1 ORDER BY p.designation`, [b.id],
  );
  const recu = ['RECU', 'PAYE'].includes(b.statut) || lignes.some((l) => l.quantite_recue > 0);
  const e = await entreprise();
  const doc = nouveau(res, b.numero);
  const ETATS = { BROUILLON: 'Brouillon', ENVOYE: 'Envoyé', RECU: 'Reçu', PAYE: 'Payé', ANNULE: 'Annulé' };
  entete(doc, e, recu ? 'Bon de réception' : 'Bon de commande', b.numero, [
    ['Date', dateFr(b.date_bon)], [recu ? 'Reçu le' : 'Livraison', dateFr(recu ? b.date_reception ?? b.date_reception_prevue : b.date_reception_prevue)], ['État', ETATS[b.statut]],
  ]);
  blocs(doc,
    { titre: 'Fournisseur', nom: b.fournisseur, lignes: [b.ville, [b.contact, b.telephone].filter(Boolean).join(', '), b.email] },
    { titre: 'Livrer à', lignes: [`${e.nom}, magasin`, e.adresse, b.conditions ? `Conditions : ${b.conditions}` : null, b.cree_par_nom ? `Commandé par ${b.cree_par_nom}` : null] });
  const colonnes = recu
    ? [{ titre: 'Réf.', largeur: 70 }, { titre: 'Désignation', largeur: 190 }, { titre: 'Commandé', largeur: 55, align: 'right' }, { titre: 'Reçu', largeur: 45, align: 'right' }, { titre: 'P.U. HT', largeur: 65, align: 'right' }, { titre: 'Total HT', largeur: 70, align: 'right' }]
    : [{ titre: 'Réf.', largeur: 70 }, { titre: 'Désignation', largeur: 235 }, { titre: 'Quantité', largeur: 55, align: 'right' }, { titre: 'P.U. HT', largeur: 65, align: 'right' }, { titre: 'Total HT', largeur: 70, align: 'right' }];
  const q = (l) => (recu ? l.quantite_recue : l.quantite);
  const y = tableau(doc, 270, colonnes, lignes.map((l) => (recu
    ? [l.code, l.designation, l.quantite, l.quantite_recue, madPdf(l.prix_achat_ht), madPdf(q(l) * l.prix_achat_ht)]
    : [l.code, l.designation, l.quantite, madPdf(l.prix_achat_ht), madPdf(l.quantite * l.prix_achat_ht)])));
  // Totaux : HT, TVA taux par taux, TTC (ce qui sera payé au fournisseur)
  const parTaux = new Map();
  for (const l of lignes) parTaux.set(Number(l.taux_tva), (parTaux.get(Number(l.taux_tva)) ?? 0) + q(l) * l.prix_achat_ht);
  const cts = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
  const ht = cts([...parTaux.values()].reduce((s, v) => s + cts(v), 0));
  const tvas = [...parTaux].map(([t, base]) => [t, cts(base), cts(cts(base) * t / 100)]);
  const tva = cts(tvas.reduce((s, x) => s + x[2], 0));
  const fin = totaux(doc, y, [['Total HT', madPdf(ht)], ...tvas.map(([t, base, montant]) => [`TVA ${pct(t)} sur ${madPdf(base)}`, madPdf(montant)])], ['Total TTC', `${madPdf(cts(ht + tva))} MAD`]);
  signatures(doc, fin, recu ? 'Réceptionné par, date et signature' : 'Pour Comptoir : bon pour commande', recu ? 'Livreur du fournisseur' : 'Le fournisseur : accord, date et cachet');
  pieds(doc, e);
  doc.end();
}

// ------------------------------------------------------------------ le rapport du chiffre d'affaires et de la TVA

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export async function pdfRapportCa(res, d) {
  const e = await entreprise();
  const doc = nouveau(res, `chiffre-affaires-tva-${d.du}-${d.au}`);
  const periode = `du ${dateFr(d.du)} au ${dateFr(d.au)}`;
  const { jour } = await un('SELECT aujourdhui() AS jour'); // la date de l'application (figée en démonstration)
  entete(doc, e, "Chiffre d'affaires et TVA", d.libelle ?? 'Période choisie', [['Du', dateFr(d.du)], ['Au', dateFr(d.au)], ['Imprimé le', dateFr(jour)]]);
  const s = d.synthese;
  const sousTitre = (texte, y) => {
    y = place(doc, y, 60);
    doc.font('Helvetica-Bold').fontSize(12).fillColor(ENCRE).text(texte, 50, y);
    return y + 20;
  };

  let y = sousTitre(`Synthèse, ${periode}`, 168);
  const evol = (a, b) => (b ? `${a >= b ? '+' : ''}${((a - b) / Math.abs(b) * 100).toFixed(1).replace('.', ',')} %` : '');
  y = tableau(doc, y, [{ titre: '', largeur: 235 }, { titre: 'Montant (MAD)', largeur: 110, align: 'right' }, { titre: d.code === 'total' ? '' : 'Un an plus tôt', largeur: 90, align: 'right' }, { titre: '', largeur: 60, align: 'right' }], [
    [`Factures émises HT (${s.nb_factures})`, madPdf(s.factures_ht), d.code === 'total' ? '' : madPdf(d.comparaison.factures_ht), ''],
    [`Avoirs HT (${s.nb_avoirs})`, madPdf(0 - s.avoirs_ht), d.code === 'total' ? '' : madPdf(0 - d.comparaison.avoirs_ht), ''],
    ["Chiffre d'affaires HT", madPdf(s.ca_ht), d.code === 'total' ? '' : madPdf(d.comparaison.ca_ht), d.code === 'total' ? '' : evol(s.ca_ht, d.comparaison.ca_ht)],
    ['TVA collectée', madPdf(s.tva), d.code === 'total' ? '' : madPdf(d.comparaison.tva), ''],
    ["Chiffre d'affaires TTC", madPdf(s.ca_ttc), d.code === 'total' ? '' : madPdf(d.comparaison.ca_ttc), ''],
    ['Marge brute sur les produits', madPdf(d.marge.marge_ht), d.code === 'total' ? '' : madPdf(d.comparaison.marge_ht), d.marge.ventes_produits_ht ? `${(d.marge.marge_ht / d.marge.ventes_produits_ht * 100).toFixed(1).replace('.', ',')} %` : ''],
    ['Encaissé (paiements reçus, TTC)', madPdf(d.encaisse.encaisse_ttc), '', ''],
  ], { gras: (l) => l[0].startsWith("Chiffre d'affaires HT") });

  y = sousTitre('TVA de la période, taux par taux (régime des débits)', y + 22);
  const t = d.totalTva;
  y = tableau(doc, y, [{ titre: 'Taux', largeur: 55 }, { titre: 'Base HT ventes', largeur: 90, align: 'right' }, { titre: 'TVA collectée', largeur: 85, align: 'right' }, { titre: 'Base HT achats', largeur: 90, align: 'right' }, { titre: 'TVA déductible', largeur: 85, align: 'right' }, { titre: 'TVA due', largeur: 90, align: 'right' }], [
    ...d.tva.map((x) => [pct(x.taux), madPdf(x.base_ventes_ht), madPdf(x.tva_collectee), madPdf(x.base_achats_ht), madPdf(x.tva_deductible), madPdf(x.tva_due)]),
    ['Total', madPdf(t.base_ventes_ht), madPdf(t.tva_collectee), madPdf(t.base_achats_ht), madPdf(t.tva_deductible), madPdf(t.tva_due)],
  ], { gras: (l) => l[0] === 'Total' });
  y = place(doc, y + 10, 50);
  doc.font('Helvetica-Bold').fontSize(10.5).fillColor(ENCRE).text(t.tva_due >= 0 ? `TVA à payer pour la période : ${madPdf(t.tva_due)} MAD.` : `Crédit de TVA : ${madPdf(-t.tva_due)} MAD, reporté sur la période suivante.`, 50, y);
  const enc = d.encaisse.tva_encaissee - d.encaisse.tva_remboursee - d.encaisse.tva_achats_payes;
  doc.font('Helvetica').fontSize(8.5).fillColor(GRIS).text(
    `Collectée : la TVA des factures émises moins celle des avoirs. Déductible : la TVA des achats reçus des fournisseurs. En régime de l'encaissement, `
    + `la TVA suit l'argent : ${madPdf(d.encaisse.tva_encaissee - d.encaisse.tva_remboursee)} MAD comprise dans les paiements reçus, ${madPdf(d.encaisse.tva_achats_payes)} MAD dans les achats payés, soit ${madPdf(enc)} MAD.`,
    50, y + 16, { width: 495 },
  );
  y = doc.y + 6;

  y = sousTitre(d.pas === 'month' ? 'Mois par mois' : 'Jour par jour', y + 16);
  const libellePas = (x) => (d.pas === 'month' ? `${MOIS[Number(x.debut.slice(5, 7)) - 1]} ${x.debut.slice(0, 4)}` : dateFr(x.debut));
  const somme = (k) => d.serie.reduce((a, x) => a + x[k], 0);
  y = tableau(doc, y, [{ titre: d.pas === 'month' ? 'Mois' : 'Jour', largeur: 95 }, { titre: 'Factures', largeur: 45, align: 'right' }, { titre: 'CA HT', largeur: 75, align: 'right' }, { titre: 'TVA collectée', largeur: 70, align: 'right' }, { titre: 'TVA déductible', largeur: 70, align: 'right' }, { titre: 'TVA due', largeur: 65, align: 'right' }, { titre: 'Encaissé', largeur: 75, align: 'right' }], [
    ...d.serie.map((x) => [libellePas(x), x.nb_factures, madPdf(x.ca_ht), madPdf(x.tva), madPdf(x.tva_deductible), madPdf(x.tva_due), madPdf(x.encaisse)]),
    ['Total', somme('nb_factures'), madPdf(somme('ca_ht')), madPdf(somme('tva')), madPdf(somme('tva_deductible')), madPdf(somme('tva_due')), madPdf(somme('encaisse'))],
  ], { taille: 8.5, gras: (l) => l[0] === 'Total' });

  y = sousTitre('Par famille, avec la marge', y + 22);
  const totalFam = d.familles.reduce((a, x) => a + x.ca_ht, 0) || 1;
  y = tableau(doc, y, [{ titre: 'Famille', largeur: 150 }, { titre: 'CA HT', largeur: 95, align: 'right' }, { titre: 'Part', largeur: 60, align: 'right' }, { titre: "Coût d'achat", largeur: 95, align: 'right' }, { titre: 'Marge', largeur: 95, align: 'right' }],
    d.familles.map((x) => [x.nom, madPdf(x.ca_ht), `${(x.ca_ht / totalFam * 100).toFixed(1).replace('.', ',')} %`, x.nom === 'Livraison' ? '' : madPdf(x.cout_ht), x.nom === 'Livraison' ? '' : madPdf(x.ca_ht - x.cout_ht)]));

  y = sousTitre('Meilleurs clients de la période', y + 22);
  y = tableau(doc, y, [{ titre: 'Client', largeur: 250 }, { titre: 'Ville', largeur: 110 }, { titre: 'Factures', largeur: 50, align: 'right' }, { titre: 'CA HT', largeur: 85, align: 'right' }],
    d.clients.map((x) => [`${x.client_nom} (${x.client_code})`, x.client_ville, x.nb, madPdf(x.ca_ht)]));

  // Le journal des ventes en annexe : chaque facture et chaque avoir de la période
  if (d.documents.length && d.documents.length < 400) {
    doc.addPage();
    y = sousTitre(`Journal des ventes, ${periode}`, 60);
    y = tableau(doc, y, [{ titre: 'Date', largeur: 58 }, { titre: 'Document', largeur: 68 }, { titre: 'Client', largeur: 179 }, { titre: 'HT', largeur: 65, align: 'right' }, { titre: 'TVA', largeur: 60, align: 'right' }, { titre: 'TTC', largeur: 65, align: 'right' }],
      [...d.documents].reverse().map((x) => [dateFr(x.date), x.numero, x.client_nom, madPdf(x.ht), madPdf(x.tva), madPdf(x.ttc)]), { taille: 8 });
  } else if (d.documents.length) {
    y = place(doc, y + 16, 20);
    doc.font('Helvetica').fontSize(9).fillColor(GRIS).text(`${s.nb_factures + s.nb_avoirs} documents dans la période : leur liste complète est dans le classeur Excel du même rapport.`, 50, y, { width: 495 });
  }
  pieds(doc, e);
  doc.end();
}
