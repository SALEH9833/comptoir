// La session de l'équipe : qui est connecté, et ce que son rôle permet.
// Le serveur renvoie les droits avec l'utilisateur (GET /api/auth/equipe/moi) ; React s'en sert
// pour afficher le bon menu. Le serveur, lui, revérifie chaque droit à chaque requête.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';

const Contexte = createContext(null);

export function SessionEquipeProvider({ children }) {
  // undefined : on ne sait pas encore ; null : personne ; sinon { id, nom, role, droits }
  const [utilisateur, setUtilisateur] = useState(undefined);

  useEffect(() => {
    api.get('/auth/equipe/moi').then(setUtilisateur).catch(() => setUtilisateur(null));
    const expiree = () => setUtilisateur(null);
    window.addEventListener('comptoir:session-expiree', expiree);
    return () => window.removeEventListener('comptoir:session-expiree', expiree);
  }, []);

  const connexion = useCallback(async (email, motDePasse) => {
    const u = await api.post('/auth/equipe/connexion', { email, mot_de_passe: motDePasse });
    setUtilisateur(u);
    return u;
  }, []);

  const deconnexion = useCallback(async () => {
    await api.post('/auth/equipe/deconnexion');
    setUtilisateur(null);
  }, []);

  /** peut('factures', 'modifier') → true pour Nadia (comptable), false pour Youssef (magasinier) */
  const peut = useCallback((module, action = 'lire') => Boolean(utilisateur?.droits?.[module]?.includes(action)), [utilisateur]);

  const valeur = useMemo(() => ({ utilisateur, setUtilisateur, connexion, deconnexion, peut }), [utilisateur, connexion, deconnexion, peut]);
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export const useEquipe = () => useContext(Contexte);
