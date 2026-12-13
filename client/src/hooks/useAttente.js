// useAttente(valeur, 300) : la valeur, mais seulement quand elle n'a plus bougé depuis 300 ms.
// Sert aux champs de recherche : on n'interroge pas l'API à chaque lettre tapée.
import { useEffect, useState } from 'react';

export function useAttente(valeur, delai = 300) {
  const [stable, setStable] = useState(valeur);
  useEffect(() => {
    const minuterie = setTimeout(() => setStable(valeur), delai);
    return () => clearTimeout(minuterie);
  }, [valeur, delai]);
  return stable;
}
