// Mise en forme française des montants et des dates (e-mails, PDF, exports).
const deuxDecimales = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

/** 2501.28 → « 2 501,28 » (espace fine insécable entre les milliers) */
export const mad = (v) => deuxDecimales.format(Number(v ?? 0)).replace(/\s/g, ' ');

/** Même chose avec une espace ordinaire, pour les polices PDF de base. */
export const madPdf = (v) => deuxDecimales.format(Number(v ?? 0)).replace(/\s/g, ' ');

/** '2026-11-05' ou Date → '05/11/2026' */
export function dateFr(d) {
  if (!d) return '';
  const t = typeof d === 'string' ? d.slice(0, 10) : enLocal(d);
  const [a, m, j] = t.split('-');
  return `${j}/${m}/${a}`;
}

/** '2026-11-07' → 'samedi 7 novembre' */
export function jourLong(d) {
  const [a, m, j] = (typeof d === 'string' ? d.slice(0, 10) : enLocal(d)).split('-').map(Number);
  const date = new Date(Date.UTC(a, m - 1, j));
  return `${JOURS[date.getUTCDay()]} ${j} ${MOIS[m - 1]}`;
}

/** Date JS → 'AAAA-MM-JJ' à l'heure du Maroc */
export function enLocal(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function heureFr(date) {
  return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Africa/Casablanca', hour: '2-digit', minute: '2-digit' }).format(date);
}

export const prenom = (nom) => (nom ?? '').split(' ')[0];
