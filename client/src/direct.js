// Garder l'écran à jour, sans recharger la page.
// Après chaque écriture réussie (POST, PUT, PATCH, DELETE), api.js appelle signalerChangement() :
// toutes les données affichées par useApi se rechargent (les listes, les compteurs du menu, la cloche).
// Les autres onglets du même navigateur sont prévenus par un BroadcastChannel :
// la commande passée dans l'onglet de la boutique apparaît tout de suite dans l'onglet de l'équipe.
const EVENEMENT = 'comptoir:donnees-changees';

let canal = null;
try {
  canal = new BroadcastChannel('comptoir');
  canal.onmessage = (e) => {
    if (e.data?.type !== 'changement') return;
    dernier = Date.now();
    window.dispatchEvent(new CustomEvent(EVENEMENT, { detail: e.data }));
  };
} catch {
  // Navigateur sans BroadcastChannel : seul l'onglet courant se met à jour
}

let minuteur = null;
let dernier = 0;

/** L'heure du dernier changement signalé (pour ne pas recharger deux fois la même chose). */
export const dernierChangement = () => dernier;

/**
 * Une écriture vient de réussir : les pages rechargent leurs données.
 * Plusieurs écritures de suite (cocher dix lignes) ne déclenchent qu'un seul rechargement.
 * local : true pour ne pas prévenir les autres onglets (un changement vu par le serveur, chacun le verra seul).
 */
export function signalerChangement({ local = false, ...detail } = {}) {
  clearTimeout(minuteur);
  dernier = Date.now();
  minuteur = setTimeout(() => {
    window.dispatchEvent(new CustomEvent(EVENEMENT, { detail }));
    if (!local) {
      try { canal?.postMessage({ type: 'changement', ...detail }); } catch { /* onglet en cours de fermeture */ }
    }
  }, 120);
}

/** S'abonner aux changements ; renvoie la fonction de désabonnement (à rendre depuis useEffect). */
export function surChangement(rappel) {
  window.addEventListener(EVENEMENT, rappel);
  return () => window.removeEventListener(EVENEMENT, rappel);
}
