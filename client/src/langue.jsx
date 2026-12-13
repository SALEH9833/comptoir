// La langue de la boutique : français (par défaut), arabe (écrit de droite à gauche) ou anglais.
// L'espace équipe reste en français : sans LangueProvider autour, useLangue() renvoie le français.
//
//   const { t, langue, changerLangue } = useLangue();
//   t('Ajouter à ma liste')                   → « أضف إلى قائمتي » en arabe, « Add to my list » en anglais
//   t('Plus que {n} en stock', { n: 3 })      → les {accolades} reçoivent les valeurs
//   t.p(3, '{n} article', '{n} articles')     → choisit le singulier ou le pluriel, puis traduit
//
// Le français sert de clé : une phrase sans traduction reste en français, rien ne casse.
// Les traductions sont dans traductions/ar.js et traductions/en.js. Le choix est gardé dans le navigateur.
// Les noms des produits restent en français, comme sur les étiquettes du magasin.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { definirLangue, mad } from './format.js';
import AR from './traductions/ar.js';
import EN from './traductions/en.js';

export const LANGUES = {
  fr: { nom: 'Français', locale: 'fr-FR', sens: 'ltr' },
  ar: { nom: 'العربية', locale: 'ar-MA', sens: 'rtl' },
  en: { nom: 'English', locale: 'en-GB', sens: 'ltr' },
};
const DICTIONNAIRES = { fr: {}, ar: AR, en: EN };
const CLE = 'comptoir.langue';

function lire() {
  try {
    const l = localStorage.getItem(CLE);
    return LANGUES[l] ? l : 'fr';
  } catch {
    return 'fr';
  }
}

/** Remplace {n}, {nom}… par les valeurs données. */
export function remplir(texte, valeurs) {
  if (!valeurs) return texte;
  return texte.replace(/\{(\w+)\}/g, (m, cle) => (valeurs[cle] ?? m));
}

// Les messages du serveur arrivent déjà remplis (« Calculatrice collège : il n’en reste que 2. ») :
// chaque phrase à {accolades} du dictionnaire devient aussi un motif qui retrouve les valeurs.
const uniforme = (s) => s.replace(/[  ]/g, ' ').replace(/'/g, '’');
const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PREPARES = {};

function preparer(langue) {
  if (PREPARES[langue]) return PREPARES[langue];
  const dico = DICTIONNAIRES[langue];
  const index = new Map();
  const motifs = [];
  for (const [cle, valeur] of Object.entries(dico)) {
    const u = uniforme(cle);
    index.set(u, valeur);
    if (!cle.includes('{') || typeof valeur !== 'string') continue;
    const noms = [];
    const source = u.split(/(\{\w+\})/).map((bout) => {
      const m = bout.match(/^\{(\w+)\}$/);
      if (!m) return echapper(bout);
      noms.push(m[1]);
      return '(.+?)';
    }).join('');
    motifs.push({ re: new RegExp(`^${source}$`, 's'), noms, valeur, poids: u.replace(/\{\w+\}/g, '').length });
  }
  motifs.sort((a, b) => b.poids - a.poids); // le motif le plus précis d'abord
  PREPARES[langue] = { index, motifs, vus: new Map(), regles: new Intl.PluralRules(LANGUES[langue].locale) };
  return PREPARES[langue];
}

/** La traduction d'un texte qui n'est pas une clé exacte : espaces ou apostrophes différents, ou message rempli par le serveur. */
function retrouver(prep, texte) {
  if (prep.vus.has(texte)) return prep.vus.get(texte);
  const u = uniforme(texte);
  let trouve = prep.index.has(u) ? [prep.index.get(u), null] : null;
  if (!trouve) {
    for (const { re, noms, valeur } of prep.motifs) {
      const m = u.match(re);
      if (m) { trouve = [valeur, Object.fromEntries(noms.map((n, i) => [n, m[i + 1]]))]; break; }
    }
  }
  if (prep.vus.size > 2000) prep.vus.clear();
  prep.vus.set(texte, trouve);
  if (!trouve && import.meta.env.DEV) (window.__traductionsManquantes ??= new Set()).add(texte); // pour la relecture
  return trouve;
}

/** La fonction t d'une langue (avec t.p pour les pluriels). */
function traducteur(langue) {
  const dico = DICTIONNAIRES[langue];
  const prep = langue === 'fr' ? null : preparer(langue);
  const regles = prep?.regles ?? new Intl.PluralRules('fr-FR');
  const t = (texte, valeurs) => {
    if (typeof texte !== 'string' || !texte) return texte ?? '';
    if (!prep) return remplir(texte, valeurs);
    if (Object.hasOwn(dico, texte) && typeof dico[texte] === 'string') return remplir(dico[texte], valeurs);
    const trouve = retrouver(prep, texte);
    if (!trouve || typeof trouve[0] !== 'string') return remplir(texte, valeurs);
    return remplir(trouve[0], trouve[1] ? { ...trouve[1], ...valeurs } : valeurs);
  };
  // Un singulier, un pluriel en français ; l'arabe peut donner ses six formes : { one, two, few, many, other, zero }
  t.p = (n, un, plusieurs, valeurs = {}) => {
    const v = { ...valeurs, n: mad(n, 0) };
    const formes = Object.hasOwn(dico, plusieurs) ? dico[plusieurs] : null;
    const categorie = regles.select(Number(n));
    if (formes && typeof formes === 'object') return remplir(formes[categorie] ?? formes.other, v);
    return t(categorie === 'one' ? un : plusieurs, v);
  };
  t.langue = langue;
  return t;
}

const Contexte = createContext({ langue: 'fr', t: traducteur('fr'), changerLangue: () => {} });

export function LangueProvider({ children }) {
  const [langue, setLangue] = useState(() => {
    const l = lire();
    definirLangue(LANGUES[l].locale); // avant le premier affichage : les dates sortent déjà dans la bonne langue
    return l;
  });

  const changerLangue = useCallback((l) => {
    if (!LANGUES[l]) return;
    definirLangue(LANGUES[l].locale);
    setLangue(l);
    try { localStorage.setItem(CLE, l); } catch { /* navigation privée */ }
  }, []);

  // La page entière suit la langue : lang pour les lecteurs d'écran et les polices, dir pour l'arabe
  useEffect(() => {
    const html = document.documentElement;
    definirLangue(LANGUES[langue].locale);
    html.lang = langue;
    html.dir = LANGUES[langue].sens;
    return () => { html.lang = 'fr'; html.dir = 'ltr'; definirLangue('fr-FR'); }; // l'espace équipe reste en français
  }, [langue]);

  const valeur = useMemo(() => ({ langue, t: traducteur(langue), changerLangue, sens: LANGUES[langue].sens }), [langue, changerLangue]);
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export const useLangue = () => useContext(Contexte);
