// Mettre en forme les nombres et les dates, à l'heure du Maroc.
// En français par défaut ; la boutique peut passer en arabe ou en anglais (boutique/langue.jsx appelle definirLangue).

const ESPACE = ' '; // espace fine insécable entre les milliers : 12 480,00
let LANGUE = 'fr-FR';

/** 'fr-FR', 'ar-MA' ou 'en-GB' : les nombres et les dates suivent la langue choisie. */
export function definirLangue(locale) {
  LANGUE = locale;
}
export const langueCourante = () => LANGUE;

/** 12480 → « 12 480,00 » ; 12480, 0 → « 12 480 ». Le signe moins est un vrai « − ». */
export function mad(valeur, decimales = 2) {
  const n = Number(valeur ?? 0);
  const texte = Math.abs(n).toLocaleString(LANGUE, { minimumFractionDigits: decimales, maximumFractionDigits: decimales, numberingSystem: 'latn' }).replace(/\s/g, ESPACE);
  return (n < 0 && Math.abs(n) >= 0.5 * 10 ** -decimales ? '−' : '') + texte;
}

/** 12,4 → « +12,4 % » */
export function pct(valeur, signe = true, decimales = 1) {
  const n = Number(valeur ?? 0);
  const texte = Math.abs(n).toLocaleString(LANGUE, { minimumFractionDigits: decimales, maximumFractionDigits: decimales, numberingSystem: 'latn' });
  return `${n < 0 ? '−' : signe && n > 0 ? '+' : ''}${texte}${ESPACE}%`;
}

/** Évolution en % de b vers a (null si b vaut 0). */
export const evolution = (a, b) => (Number(b) ? (Number(a) / Number(b) - 1) * 100 : null);

const FUSEAU = 'Africa/Casablanca';

/** Une date de la base : « 2026-11-05 » (type date) ou « 2026-11-05T09:40:00.000Z » (timestamptz). */
function lireDate(valeur) {
  if (!valeur) return null;
  if (valeur instanceof Date) return valeur;
  if (/^\d{4}-\d{2}-\d{2}$/.test(valeur)) return new Date(`${valeur}T12:00:00Z`); // midi : jamais de décalage de jour
  return new Date(valeur);
}

// Un formateur par langue et par forme, gardé en mémoire (en créer un coûte cher)
const formateurs = new Map();
function fmt(options) {
  const cle = `${LANGUE}|${JSON.stringify(options)}`;
  if (!formateurs.has(cle)) formateurs.set(cle, new Intl.DateTimeFormat(LANGUE, { timeZone: FUSEAU, numberingSystem: 'latn', ...options }));
  return formateurs.get(cle);
}
const formater = (options) => (v) => (lireDate(v) ? fmt(options).format(lireDate(v)) : '');

/** « 05/11/2026 » */
export const dateCourte = formater({ day: '2-digit', month: '2-digit', year: 'numeric' });
/** « 5 novembre » */
export const jour = formater({ day: 'numeric', month: 'long' });
/** « 5 nov. » */
export const jourCourt = formater({ day: 'numeric', month: 'short' });
/** « 5 novembre 2026 » */
export const dateLongue = formater({ day: 'numeric', month: 'long', year: 'numeric' });
/** « jeudi 5 novembre 2026 » */
export const jourLong = formater({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
/** « samedi 7 novembre » */
export const jourSemaine = formater({ weekday: 'long', day: 'numeric', month: 'long' });
/** « 09:40 » */
export const heure = formater({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** « novembre 2026 » */
export const mois = formater({ month: 'long', year: 'numeric' });

// Les quelques mots que les dates écrivent elles-mêmes, dans chaque langue
const MOTS = {
  fr: { a: 'à', aujourdhui: 'Aujourd’hui', hier: 'Hier' },
  ar: { a: 'على الساعة', aujourdhui: 'اليوم', hier: 'أمس' },
  en: { a: 'at', aujourdhui: 'Today', hier: 'Yesterday' },
};
const mots = () => MOTS[LANGUE.slice(0, 2)] ?? MOTS.fr;

/** « 05/11/2026 à 09:40 » */
export const dateHeure = (v) => (lireDate(v) ? `${dateCourte(v)} ${mots().a} ${heure(v)}` : '');

export const MOIS_COURTS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
export const MOIS_LONGS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** Le jour (AAAA-MM-JJ) d'une date, à l'heure du Maroc. */
export function cleJour(v) {
  const d = lireDate(v);
  if (!d) return '';
  const p = Object.fromEntries(fmt({ year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/** « Aujourd'hui », « Hier », sinon « 3 novembre », par rapport au jour de référence (la date de démonstration). */
export function jourRelatif(v, aujourdhui) {
  const j = cleJour(v);
  if (!j) return '';
  if (aujourdhui && j === aujourdhui) return mots().aujourdhui;
  if (aujourdhui) {
    const hier = new Date(`${aujourdhui}T12:00:00Z`);
    hier.setUTCDate(hier.getUTCDate() - 1);
    if (j === hier.toISOString().slice(0, 10)) return mots().hier;
  }
  return jour(v);
}

/** Nombre de jours entre deux dates AAAA-MM-JJ (b − a). */
export function joursEntre(a, b) {
  return Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / 86_400_000);
}

/** « Lycée Ibn Khaldoun » → « LI » ; « Sara Bennani » → « SB » */
export function initiales(nom) {
  const mots = String(nom ?? '').replace(/[«»"']/g, ' ').split(/\s+/).filter((m) => m && !/^(de|du|des|la|le|les|et|d|l|al|el)$/i.test(m));
  return ((mots[0]?.[0] ?? '') + (mots[1]?.[0] ?? mots[0]?.[1] ?? '')).toUpperCase();
}

/** 1 → « 1 produit », 3 → « 3 produits » */
export const pluriel = (n, mot, motPluriel = `${mot}s`) => `${mad(n, 0)} ${Number(n) > 1 ? motPluriel : mot}`;

/** Un numéro marocain saisi avec ou sans +212 → « 06 12 34 56 78 » (la forme enregistrée en base). */
export function telephoneNational(t) {
  let c = String(t ?? '').replace(/\D/g, '');
  if (c.startsWith('212')) c = c.slice(3);
  if (c.length === 9) c = `0${c}`;
  return c.length === 10 ? c.replace(/(\d{2})(?=\d)/g, '$1 ').trim() : String(t ?? '').trim();
}

/** Téléphone lisible : 0612345678 → « 06 12 34 56 78 » */
export function telephone(t) {
  const c = String(t ?? '').replace(/\D/g, '');
  return c.length === 10 ? c.replace(/(\d{2})(?=\d)/g, '$1 ').trim() : t ?? '';
}
