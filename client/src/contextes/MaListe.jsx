// « Ma liste » : le panier de la boutique. Elle vit dans le navigateur (localStorage),
// ainsi un visiteur la retrouve même sans compte, et elle survit à un rechargement de la page.
//
// Une liste contient des lignes (des produits du catalogue) et parfois des « introuvables » :
// ce que la personne a écrit sans que le catalogue le reconnaisse (« compas de précision »),
// avec deux produits proches proposés par Nour. Les introuvables ne partent jamais en commande.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const CLE = 'comptoir.liste';
const Contexte = createContext(null);
const VIDE = { titre: '', sousTitre: '', source: 'SAISIE', lignes: [], introuvables: [], listeId: null };

function lire() {
  try {
    const sauve = JSON.parse(localStorage.getItem(CLE));
    return {
      ...VIDE,
      titre: sauve?.titre ?? '', sousTitre: sauve?.sousTitre ?? '', source: sauve?.source ?? 'SAISIE', listeId: sauve?.listeId ?? null,
      lignes: Array.isArray(sauve?.lignes) ? sauve.lignes : [],
      introuvables: Array.isArray(sauve?.introuvables) ? sauve.introuvables : [],
    };
  } catch {
    return VIDE; // navigation privée, stockage bloqué : la liste vit en mémoire
  }
}

// Ce qu'on garde d'un produit : de quoi afficher la ligne sans recharger le catalogue.
const ligneDe = (p, quantite) => ({
  code: p.code, designation: p.designation, prix_ttc: Number(p.prix_ttc), image: p.image ?? null, disponible: p.disponible ?? null, quantite,
});

/** Le stock connu d'un produit (Infinity quand on ne le connaît pas : la page Ma liste le relira). */
export const stockDe = (p) => (p?.disponible === null || p?.disponible === undefined || Number.isNaN(Number(p.disponible)) ? Infinity : Math.max(Number(p.disponible), 0));

/**
 * Ajoute (ou cumule) des quantités dans les lignes, sans toucher à l'original.
 * Jamais plus que le stock : on ne met pas sur la liste ce que le magasin ne peut pas livrer.
 * Renvoie { lignes, limites } : limites liste les produits dont la quantité a été réduite.
 */
function cumuler(lignes, elements) {
  let suite = [...lignes];
  const limites = [];
  for (const { produit, quantite } of elements) {
    const i = suite.findIndex((x) => x.code === produit.code);
    const deja = i >= 0 ? suite[i].quantite : 0;
    const max = stockDe(produit);
    const voulu = deja + quantite;
    const garde = Math.min(voulu, max);
    if (garde < voulu) limites.push({ code: produit.code, designation: produit.designation, demande: quantite, ajoute: Math.max(garde - deja, 0), stock: max });
    if (garde <= deja) continue;
    if (i >= 0) suite[i] = { ...suite[i], quantite: garde, disponible: produit.disponible ?? suite[i].disponible };
    else suite = [...suite, ligneDe(produit, garde)];
  }
  return { lignes: suite, limites };
}

export function MaListeProvider({ children }) {
  const [liste, setListe] = useState(lire);
  // La liste telle qu'elle est maintenant : ajouter() calcule tout de suite ce qui a pu entrer (et le dit)
  const courante = useRef(liste);
  courante.current = liste;

  useEffect(() => {
    try { localStorage.setItem(CLE, JSON.stringify(liste)); } catch { /* stockage indisponible */ }
  }, [liste]);

  /** Ajoute un produit ; renvoie la quantité vraiment ajoutée (moins que demandé si le stock ne suit pas). */
  const ajouter = useCallback((produit, quantite = 1) => {
    const { lignes, limites } = cumuler(courante.current.lignes, [{ produit, quantite }]);
    courante.current = { ...courante.current, lignes };
    setListe((l) => ({ ...l, lignes: cumuler(l.lignes, [{ produit, quantite }]).lignes }));
    return limites.length ? limites[0].ajoute : quantite;
  }, []);

  /**
   * Plusieurs produits d'un coup : une liste remplie par Nour, une liste enregistrée, la liste de l'accueil.
   * infos = { titre, sousTitre, source: 'PHOTO' | 'NOUR' | 'SAISIE', introuvables: [{ texte, quantite, alternatives }] }
   */
  const ajouterPlusieurs = useCallback((elements, infos = {}) => {
    const { limites } = cumuler(courante.current.lignes, elements);
    setListe((l) => {
      const neuve = l.lignes.length === 0 && l.introuvables.length === 0; // une liste vide prend le nom de celle qu'on y verse
      const textes = new Set(l.introuvables.map((x) => x.texte));
      return {
        ...l,
        titre: neuve ? infos.titre ?? '' : l.titre || infos.titre || '',
        sousTitre: neuve ? infos.sousTitre ?? '' : l.sousTitre,
        source: neuve ? infos.source ?? 'SAISIE' : l.source,
        lignes: cumuler(l.lignes, elements).lignes,
        introuvables: [...l.introuvables, ...(infos.introuvables ?? []).filter((x) => !textes.has(x.texte))],
      };
    });
    return limites; // les produits que le stock a limités : l'appelant le dit à la personne
  }, []);

  const changerQuantite = useCallback((code, quantite) => {
    setListe((l) => ({
      ...l,
      lignes: quantite <= 0 ? l.lignes.filter((x) => x.code !== code) : l.lignes.map((x) => (x.code === code ? { ...x, quantite: Math.min(quantite, Math.max(stockDe(x), x.quantite)) } : x)),
    }));
  }, []);

  /** Ramène chaque ligne au stock du jour (Map code → disponible) ; une ligne sans stock quitte la liste. */
  const ajusterAuStock = useCallback((disponibles) => {
    setListe((l) => ({
      ...l,
      lignes: l.lignes
        .map((x) => (disponibles.has(x.code) ? { ...x, disponible: disponibles.get(x.code), quantite: Math.min(x.quantite, Math.max(disponibles.get(x.code), 0)) } : x))
        .filter((x) => x.quantite > 0),
    }));
  }, []);

  const retirer = useCallback((code) => setListe((l) => ({ ...l, lignes: l.lignes.filter((x) => x.code !== code) })), []);

  /** Une ligne écrite que le catalogue n'a pas reconnue. */
  const ajouterIntrouvable = useCallback((ligne) => {
    setListe((l) => (l.introuvables.some((x) => x.texte === ligne.texte) ? l : { ...l, introuvables: [...l.introuvables, ligne] }));
  }, []);
  const retirerIntrouvable = useCallback((texte) => setListe((l) => ({ ...l, introuvables: l.introuvables.filter((x) => x.texte !== texte) })), []);
  /** « Choisir » une des pistes de Nour : l'introuvable devient une vraie ligne, avec la quantité écrite. */
  const choisir = useCallback((texte, produit) => {
    setListe((l) => {
      const ligne = l.introuvables.find((x) => x.texte === texte);
      return { ...l, introuvables: l.introuvables.filter((x) => x.texte !== texte), lignes: cumuler(l.lignes, [{ produit, quantite: ligne?.quantite ?? 1 }]).lignes };
    });
  }, []);

  /** Les prix et les stocks rafraîchis depuis le serveur (la liste a pu attendre plusieurs jours dans le navigateur). */
  const rafraichir = useCallback((produits) => {
    const frais = new Map(produits.map((p) => [p.code, p]));
    setListe((l) => {
      let change = false;
      const lignes = l.lignes.map((x) => {
        const p = frais.get(x.code);
        if (!p || (Number(p.prix_ttc) === x.prix_ttc && p.disponible === x.disponible && p.designation === x.designation && (p.image ?? null) === x.image)) return x;
        change = true;
        return { ...x, prix_ttc: Number(p.prix_ttc), disponible: p.disponible, designation: p.designation, image: p.image ?? null };
      });
      return change ? { ...l, lignes } : l;
    });
  }, []);

  const renommer = useCallback((titre) => setListe((l) => ({ ...l, titre })), []);
  const lier = useCallback((listeId) => setListe((l) => ({ ...l, listeId })), []);
  const vider = useCallback(() => setListe(VIDE), []);
  /** Après une commande : les produits sont partis, les lignes introuvables restent sur la liste. */
  const garderIntrouvables = useCallback(() => setListe((l) => ({ ...VIDE, titre: l.introuvables.length ? l.titre : '', introuvables: l.introuvables })), []);

  const valeur = useMemo(() => {
    const articles = liste.lignes.reduce((s, l) => s + l.quantite, 0);
    const totalTtc = Math.round(liste.lignes.reduce((s, l) => s + l.quantite * l.prix_ttc, 0) * 100) / 100;
    return {
      ...liste, articles, totalTtc,
      ajouter, ajouterPlusieurs, changerQuantite, ajusterAuStock, retirer, ajouterIntrouvable, retirerIntrouvable, choisir, rafraichir, renommer, lier, vider, garderIntrouvables,
    };
  }, [liste, ajouter, ajouterPlusieurs, changerQuantite, ajusterAuStock, retirer, ajouterIntrouvable, retirerIntrouvable, choisir, rafraichir, renommer, lier, vider, garderIntrouvables]);

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export const useMaListe = () => useContext(Contexte);
