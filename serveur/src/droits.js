// Qui peut faire quoi : la même table que l'écran « Utilisateurs et rôles ».
// Le serveur vérifie ces droits à chaque requête ; masquer un bouton côté React ne suffit pas.
import { interdit } from './utils/erreurs.js';

const TOUS = ['ADMIN', 'COMMERCIAL', 'MAGASINIER', 'COMPTABLE'];

export const DROITS = {
  tableau: { lire: TOUS },
  commandes: { lire: TOUS, modifier: ['ADMIN', 'COMMERCIAL'], preparer: ['ADMIN', 'MAGASINIER'] },
  clients: { lire: ['ADMIN', 'COMMERCIAL', 'COMPTABLE'], modifier: ['ADMIN', 'COMMERCIAL'] },
  produits: { lire: TOUS, modifier: ['ADMIN', 'MAGASINIER'] },
  stock: { lire: ['ADMIN', 'COMMERCIAL', 'MAGASINIER'], modifier: ['ADMIN', 'MAGASINIER'] },
  factures: { lire: ['ADMIN', 'COMMERCIAL', 'COMPTABLE'], modifier: ['ADMIN', 'COMPTABLE'] },
  rapports: { lire: ['ADMIN', 'COMMERCIAL', 'COMPTABLE'] },
  exports: { lire: ['ADMIN', 'COMPTABLE'] },
  administration: { lire: ['ADMIN'], modifier: ['ADMIN'] },
};

/** Les droits d'un rôle, envoyés à React pour afficher le bon menu. */
export function droitsDuRole(role) {
  const resultat = {};
  for (const [module, actions] of Object.entries(DROITS)) {
    resultat[module] = Object.keys(actions).filter((action) => actions[action].includes(role));
  }
  return resultat;
}

export function aLeDroit(role, module, action = 'lire') {
  return DROITS[module]?.[action]?.includes(role) ?? false;
}

/** Middleware : router.post('/', peut('commandes', 'modifier'), …) */
export function peut(module, action = 'lire') {
  return (req, res, next) => {
    if (!aLeDroit(req.utilisateur?.role, module, action)) throw interdit();
    next();
  };
}
