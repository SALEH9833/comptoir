// Trouver le bon produit à partir d'un texte libre : « 8 cahiers 96 pages grands carreaux ».
// Utilisé par la recherche de la boutique, « Ma liste » et Nour.
import { tous } from '../db.js';
import { versFrancais } from './glossaire.js';

let cache = { quand: 0, produits: [] };

export async function catalogueActif() {
  if (Date.now() - cache.quand < 60_000) return cache.produits;
  const produits = await tous(
    `SELECT p.id, p.code, p.designation, p.famille, p.rayon, p.image, p.prix_unitaire,
            round(p.prix_unitaire * (1 + p.taux_tva / 100), 2) AS prix_ttc, s.vendable AS disponible, s.stock, p.seuil_alerte,
            (SELECT count(*) FROM ligne_commande l WHERE l.produit_id = p.id)::int AS ventes
       FROM produit p JOIN v_stock s ON s.id = p.id WHERE NOT p.archive`,
  );
  const record = Math.max(1, ...produits.map((p) => p.ventes));
  // populaire : de 0 à 1, pour départager deux produits aussi proches du texte (le plus vendu passe devant)
  cache = { quand: Date.now(), produits: produits.map(({ ventes, ...p }) => ({ ...p, mots: mots(p.designation), populaire: ventes / record })) };
  return cache.produits;
}

export function viderCache() {
  cache.quand = 0;
}

const VIDES = new Set(['de', 'des', 'du', 'la', 'le', 'les', 'un', 'une', 'et', 'en', 'a', 'au', 'aux', 'pour', 'avec', 'lot', 'boite', 'paquet', 'x']);
const NOMBRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, quinze: 15, vingt: 20, trente: 30 };

export const normaliser = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ');

function mots(t) {
  return normaliser(t).split(/\s+/).filter((m) => m && !VIDES.has(m)).map((m) => (m.length > 3 ? m.replace(/s$/, '') : m));
}

/** « 8 cahiers 96 pages » → { quantite: 8, texte: 'cahiers 96 pages' } */
export function lireQuantite(ligne) {
  const t = versFrancais(ligne).trim().replace(/^[-•*]\s*/, ''); // « ثلاثة دفاتر », « two pens » : la quantité aussi
  const m = t.match(/^(\d+)\s*(x\s+)?(.*)$/i);
  if (m && m[3]) return { quantite: Number(m[1]), texte: m[3].trim() };
  const premier = normaliser(t).split(/\s+/)[0];
  if (NOMBRES[premier]) return { quantite: NOMBRES[premier], texte: t.split(/\s+/).slice(1).join(' ') };
  return { quantite: 1, texte: t };
}

/** Au-dessus de ce score, on considère que le produit est bien celui qui est écrit (sinon : deux pistes proches). */
export const SEUIL_CONFIANCE = 0.5;

/** Les produits les plus proches d'un texte, du meilleur au moins bon. */
export async function chercher(texte, limite = 6) {
  const cherches = mots(versFrancais(texte)); // « دفتر 96 صفحة » ou « notebook 96 pages » cherchent « cahier 96 pages »
  if (!cherches.length) return [];
  const produits = await catalogueActif();
  const notes = [];
  for (const p of produits) {
    let note = 0;
    let trouves = 0;
    for (const m of cherches) {
      if (p.mots.includes(m)) { note += /^\d+$/.test(m) ? 3 : 2; trouves += 1; } // les nombres (96 pages, 30 cm) départagent
      else if (p.mots.some((pm) => pm.startsWith(m) || m.startsWith(pm))) { note += 1; trouves += 0.5; }
    }
    // couverture : la part des mots cherchés que le produit contient (« compas de précision » ≠ « compas de tableau »)
    const couverture = trouves / cherches.length;
    if (note > 0) notes.push({ p, note: (note / (cherches.length + p.mots.length * 0.1)) * couverture * (1 + 0.1 * p.populaire) });
  }
  return notes.sort((a, b) => b.note - a.note).slice(0, limite).map(({ p, note }) => ({ ...sansMots(p), score: Math.round(note * 100) / 100 }));
}

/** Associe chaque ligne d'une liste à un produit (ou à rien, si rien ne ressemble assez). */
export async function remplirListe(lignes) {
  const resultat = [];
  for (const ligne of lignes) {
    const { quantite, texte } = lireQuantite(ligne.texte ?? ligne);
    const [meilleur] = await chercher(texte, 1);
    resultat.push({ texte: ligne.texte ?? ligne, quantite: ligne.quantite ?? quantite, produit: meilleur && meilleur.score >= SEUIL_CONFIANCE ? meilleur : null });
  }
  return resultat;
}

function sansMots(p) {
  const { mots: _m, populaire: _p, ...reste } = p;
  return reste;
}
