// Un nombre qui défile jusqu'à sa valeur, comme un compteur : <Nombre valeur={143848.77} format={mad} />
// Au premier affichage il part de zéro ; quand la valeur change (une commande arrive), il glisse de l'ancienne à la nouvelle.
// Avec « Réduire les animations », la valeur s'affiche tout de suite.
import { useEffect, useRef, useState } from 'react';

const reduit = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export default function Nombre({ valeur, format = (v) => String(Math.round(v)), duree = 900 }) {
  const cible = Number(valeur) || 0;
  const [affiche, setAffiche] = useState(() => (reduit() ? cible : 0));
  const depart = useRef(reduit() ? cible : 0);

  useEffect(() => {
    if (reduit()) { setAffiche(cible); depart.current = cible; return undefined; }
    const de = depart.current;
    const debut = performance.now();
    let image;
    const pas = (t) => {
      const k = Math.min((t - debut) / duree, 1);
      const v = de + (cible - de) * (1 - (1 - k) ** 3); // ralentit à l'arrivée
      setAffiche(v);
      depart.current = v;
      if (k < 1) image = requestAnimationFrame(pas);
    };
    image = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(image);
  }, [cible, duree]);

  return <>{format(affiche)}</>;
}
