// Les filtres d'une liste vivent dans l'adresse (?statut=NOUVELLE&page=2) : on peut partager le lien,
// et le bouton « retour » du navigateur retrouve la même vue.
import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

export function useFiltres(defauts = {}) {
  const [params, setParams] = useSearchParams();
  const filtres = { ...defauts, ...Object.fromEntries(params) };

  /** changer({ statut: 'NOUVELLE' }) : remet la page à 1, sauf si on change justement de page. */
  const changer = useCallback((modifs) => {
    setParams((p) => {
      const suite = new URLSearchParams(p);
      for (const [cle, valeur] of Object.entries(modifs)) {
        if (valeur === '' || valeur === null || valeur === undefined || valeur === defauts[cle]) suite.delete(cle);
        else suite.set(cle, valeur);
      }
      if (!('page' in modifs)) suite.delete('page');
      return suite;
    }, { replace: true });
  }, [setParams]); // eslint-disable-line react-hooks/exhaustive-deps

  return [filtres, changer];
}
