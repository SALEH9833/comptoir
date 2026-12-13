// useApi('/commandes?statut=NOUVELLE') : charge une ressource et la recharge quand le chemin change.
// Renvoie { donnees, erreur, chargement, recharger }.
// Les données restent à jour toutes seules : après une écriture n'importe où dans l'application (direct.js),
// et quand on revient sur l'onglet après l'avoir quitté plus de 20 secondes.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { surChangement } from '../direct.js';

export function useApi(chemin) {
  const [etat, setEtat] = useState({ donnees: null, erreur: null, chargement: Boolean(chemin) });
  const [version, setVersion] = useState(0);
  const silencieux = useRef(false); // un rechargement automatique ne montre pas de « Chargement… »
  const dernier = useRef(0);

  useEffect(() => {
    if (!chemin) return undefined;
    let abandonne = false; // si le composant change de chemin avant la réponse, on ignore l'ancienne réponse
    const discret = silencieux.current;
    silencieux.current = false;
    if (!discret) setEtat((e) => ({ ...e, chargement: true, erreur: null })); // on garde les anciennes données à l'écran
    api.get(chemin)
      .then((donnees) => { if (!abandonne) { dernier.current = Date.now(); setEtat({ donnees, erreur: null, chargement: false }); } })
      .catch((erreur) => { if (!abandonne && !discret) setEtat({ donnees: null, erreur, chargement: false }); });
    return () => { abandonne = true; };
  }, [chemin, version]);

  // Rester à jour : une écriture ailleurs dans l'application, ou le retour sur l'onglet
  useEffect(() => {
    if (!chemin) return undefined;
    const rafraichir = () => { silencieux.current = true; setVersion((v) => v + 1); };
    const retour = () => { if (document.visibilityState === 'visible' && Date.now() - dernier.current > 20_000) rafraichir(); };
    const fin = surChangement(rafraichir);
    document.addEventListener('visibilitychange', retour);
    return () => { fin(); document.removeEventListener('visibilitychange', retour); };
  }, [chemin]);

  const recharger = useCallback(() => setVersion((v) => v + 1), []);
  return { ...etat, recharger };
}
