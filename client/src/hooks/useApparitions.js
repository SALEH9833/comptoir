// Des blocs qui entrent en fondu quand ils arrivent à l'écran pendant le défilement.
// const ref = useApparitions('.cat > *, .pro > *', [donnees]);  <div ref={ref}> … </div>
// Le crochet marque les blocs (data-apparait) et les observe ; chacun reçoit la classe « vu » en entrant à l'écran.
// Sans IntersectionObserver, rien n'est caché : la classe « apparitions » n'est posée que par ce crochet.
import { useEffect, useRef } from 'react';

export function useApparitions(selecteur = '[data-apparait]', dependances = []) {
  const ref = useRef(null);
  useEffect(() => {
    const racine = ref.current;
    if (!racine || !('IntersectionObserver' in window)) return undefined;
    const observateur = new IntersectionObserver((entrees) => {
      for (const e of entrees) {
        if (e.isIntersecting) { e.target.classList.add('vu'); observateur.unobserve(e.target); }
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    racine.querySelectorAll(selecteur).forEach((el) => {
      if (el.classList.contains('vu')) return;
      el.setAttribute('data-apparait', '');
      observateur.observe(el);
    });
    racine.classList.add('apparitions');
    return () => observateur.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependances);
  return ref;
}
