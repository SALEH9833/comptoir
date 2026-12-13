// La session d'un client de la boutique. Un visiteur sans compte peut tout faire sauf voir son espace.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';

const Contexte = createContext(null);

export function SessionClientProvider({ children }) {
  const [client, setClient] = useState(undefined); // undefined : chargement ; null : visiteur

  useEffect(() => {
    api.get('/auth/client/moi').then(setClient).catch(() => setClient(null));
    const expiree = () => setClient(null);
    window.addEventListener('comptoir:session-expiree', expiree);
    return () => window.removeEventListener('comptoir:session-expiree', expiree);
  }, []);

  const connexion = useCallback(async (identifiant, motDePasse) => {
    const c = await api.post('/auth/client/connexion', { identifiant, mot_de_passe: motDePasse });
    setClient(c);
    return c;
  }, []);

  /** Renvoie { verification: true } quand l'adresse a déjà servi sans compte : un lien part par e-mail. */
  const inscription = useCallback(async (donnees) => {
    const r = await api.post('/auth/client/inscription', donnees);
    if (!r.verification) setClient(r);
    return r;
  }, []);

  const deconnexion = useCallback(async () => {
    await api.post('/auth/client/deconnexion');
    setClient(null);
  }, []);

  const valeur = useMemo(() => ({ client, setClient, connexion, inscription, deconnexion }), [client, connexion, inscription, deconnexion]);
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export const useClient = () => useContext(Contexte);
