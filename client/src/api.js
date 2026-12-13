// Toutes les requêtes vers l'API Express passent par ici.
// En développement, Vite transmet /api à http://localhost:3001 (voir vite.config.js).
import { signalerChangement } from './direct.js';

// Ces POST ne changent rien en base (une recherche, un message à Nour) : inutile de tout recharger après.
const LECTURES = [/^\/boutique\/lignes/, /^\/nour\/(boutique|equipe|photo)$/, /^\/auth\/.*\/(connexion|deconnexion)$/];

export class ErreurApi extends Error {
  constructor(statut, message, details) {
    super(message);
    this.statut = statut;
    this.details = details;
  }
  /** Les messages par champ renvoyés par valider() côté serveur : { email: 'Adresse e-mail invalide.' } */
  get champs() {
    return this.details?.champs ?? {};
  }
}

async function requete(methode, chemin, corps) {
  let reponse;
  try {
    reponse = await fetch('/api' + chemin, {
      method: methode,
      headers: corps === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: corps === undefined ? undefined : JSON.stringify(corps),
    });
  } catch {
    throw new ErreurApi(0, 'Le serveur ne répond pas. Vérifiez que l’API est lancée.');
  }
  const json = (reponse.headers.get('content-type') ?? '').includes('application/json');
  const donnees = json ? await reponse.json() : null;
  if (!reponse.ok) {
    // Session expirée pendant le travail : on prévient l'application (voir contextes/SessionEquipe.jsx)
    if (reponse.status === 401 && !chemin.startsWith('/auth')) window.dispatchEvent(new CustomEvent('comptoir:session-expiree'));
    throw new ErreurApi(reponse.status, donnees?.erreur ?? `Erreur ${reponse.status}`, donnees?.details);
  }
  // Une écriture a réussi : les listes, les compteurs et la cloche se mettent à jour (voir direct.js)
  if (methode !== 'GET' && !LECTURES.some((r) => r.test(chemin))) signalerChangement({ methode, chemin });
  return donnees;
}

export const api = {
  get: (chemin) => requete('GET', chemin),
  post: (chemin, corps = {}) => requete('POST', chemin, corps),
  put: (chemin, corps = {}) => requete('PUT', chemin, corps),
  patch: (chemin, corps = {}) => requete('PATCH', chemin, corps),
  supprimer: (chemin) => requete('DELETE', chemin),
};

/** Construit « /commandes?statut=NOUVELLE&q=lycee » en ignorant les valeurs vides. */
export function avecParametres(chemin, parametres) {
  const p = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(parametres)) {
    if (valeur !== undefined && valeur !== null && valeur !== '' && valeur !== false) p.set(cle, valeur);
  }
  const texte = p.toString();
  return texte ? `${chemin}?${texte}` : chemin;
}
