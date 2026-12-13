// Ce que la boutique déduit d'un produit : son nom court, ses caractéristiques, l'état de son stock.
// Tout vient de la base (désignation, rayon, stock disponible) : aucune donnée n'est inventée.
// t : la fonction de traduction de la boutique (langue.jsx) ; sans elle, le français.
import { jour } from '../format.js';

const francais = (texte, valeurs) => (valeurs ? texte.replace(/\{(\w+)\}/g, (m, k) => valeurs[k] ?? m) : texte);

/** « Ramette A4 75 g, 500 feuilles » → ['Ramette A4 75 g', '500 feuilles']. Sans virgule, le rayon sert de détail. */
export function nomEtDetail(p) {
  const i = p.designation.indexOf(', ');
  return i > 0 ? [p.designation.slice(0, i), p.designation.slice(i + 2)] : [p.designation, p.rayon ?? ''];
}

const FORMATS = { A3: '29,7 × 42 cm', A4: '21 × 29,7 cm', A5: '14,8 × 21 cm', A6: '10,5 × 14,8 cm' };
const COULEURS = /\b(blanc|blanche|blanches|blancs|bleu|bleus|noir|noirs|rouge|rouges|vert|verts|jaune|rose|pastel|kraft|vif|métallisé|assortis|assorties)\b/i;

/**
 * Les caractéristiques, lues dans la désignation avec des expressions régulières :
 * « Cahier 96 pages grands carreaux » → Pages 96, Réglure Seyès.
 * Renvoie une liste de paires [libellé, valeur].
 */
export function caracteristiques(p, t = francais) {
  const d = p.designation;
  const c = [];
  const format = d.match(/\b(A[3-6])\b/);
  if (format) c.push([t('Format'), `${format[1]}, ${FORMATS[format[1]]}`]);
  else {
    const dim = d.match(/(\d+(?:,\d+)?)\s*×\s*(\d+(?:,\d+)?)/);
    if (dim) c.push([t('Format'), `${dim[1]} × ${dim[2]}${/mm|cm/.test(d) ? '' : (Number(dim[1]) > 40 ? ' mm' : ' cm')}`]);
  }
  const g = d.match(/(\d+)\s*g\b/);
  if (g) c.push(p.famille === 'PA' ? [t('Grammage'), `${g[1]} g/m²`] : [t('Poids'), `${g[1]} g`]);
  const feuilles = d.match(/(\d+)\s*feuilles/);
  if (feuilles) c.push([t('Feuilles'), feuilles[1]]);
  const pages = d.match(/(\d+)\s*pages/);
  if (pages) c.push([t('Pages'), pages[1]]);
  if (/grands carreaux/.test(d)) c.push([t('Réglure'), t('Seyès, grands carreaux')]);
  else if (/petits carreaux/.test(d)) c.push([t('Réglure'), t('petits carreaux 5 × 5 mm')]);
  else if (/lignée?s?\b/.test(d)) c.push([t('Réglure'), t('lignée')]);
  const longueur = d.match(/(\d+)\s*cm\b/);
  if (longueur && !d.includes('×')) c.push([t('Longueur'), `${longueur[1]} cm`]);
  const lot = d.match(/\b(lot|boîte|bloc|paquet|rouleau|kit) de (\d+(?:,\d+)?\s*\w*)/i);
  if (lot) c.push([t('Conditionnement'), t(`${lot[1].toLowerCase()} de {n}`, { n: lot[2] })]);
  const couleur = d.match(COULEURS);
  if (couleur) c.push([t('Couleur'), t(couleur[1].toLowerCase())]);
  c.push([t('Rayon'), t(p.rayon ?? p.famille_libelle)]);
  c.push([t('Référence'), p.code]);
  c.push([t('TVA'), `${Number(p.taux_tva ?? 20)} %`]);
  return c;
}

/** L'état du stock tel que le client le voit : en stock, bientôt épuisé, en rupture (avec la date de retour). */
export function etatStock(p, t = francais) {
  const n = Number(p.disponible ?? 0);
  if (n <= 0) return { ton: 'rupture', texte: p.retour_prevu ? t('De retour le {date}', { date: jour(p.retour_prevu) }) : t('Bientôt de retour') };
  if (n <= 15) return { ton: 'bas', texte: t('Plus que {n} en stock', { n }) };
  return { ton: 'ok', texte: t('En stock, {n} disponibles', { n }) };
}

/** Une rotation stable pour chaque produit (le même angle à chaque affichage), comme posé à la main sur le bureau. */
export function angle(p, amplitude = 6) {
  const n = Number(String(p.code).replace(/\D/g, '')) || 1;
  return ((n * 37) % (amplitude * 2 + 1)) - amplitude;
}

/** Les images allongées (stylo, règle) se posent en biais pour tenir dans un cadre carré. */
export const ALLONGEES = new Set(['stylo.svg', 'regle.svg', 'crayons.svg', 'agrafeuse.svg', 'surligneurs.svg', 'gomme.svg']);

/** La couleur de la bande d'une étiquette, par famille. */
export const BANDE = { PA: '#8DBDE8', FO: '#7FD9BE', BU: '#B5B3EE', LI: '#EDB3C8' };
