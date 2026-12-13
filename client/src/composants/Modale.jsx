// Une fenêtre par-dessus la page. Échap, la croix ou un clic sur le voile la ferment.
// En fermant, elle joue sa petite sortie (mouvement.css) avant de disparaître.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Icone from './Icone.jsx';
import { useLangue } from '../langue.jsx';

const SORTIE_MS = 170;

export default function Modale({ titre, sousTitre, onFermer, children, largeur = 480 }) {
  const id = useId();
  const { t } = useLangue();
  const [sortie, setSortie] = useState(false);
  const minuteur = useRef();
  const fermer = useCallback(() => {
    if (minuteur.current) return;
    setSortie(true);
    minuteur.current = setTimeout(onFermer, SORTIE_MS);
  }, [onFermer]);
  useEffect(() => () => clearTimeout(minuteur.current), []);
  useEffect(() => {
    const touche = (e) => e.key === 'Escape' && fermer();
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [fermer]);

  return (
    <div className={`voile ${sortie ? 'sort' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && fermer()}>
      <div className="modale" role="dialog" aria-modal="true" aria-labelledby={id} style={{ width: largeur }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 id={id} className="disp" style={{ fontSize: 21, fontWeight: 700, letterSpacing: '-.02em' }}>{titre}</h2>
            {sousTitre && <p className="mut" style={{ fontSize: 14, marginTop: 4 }}>{sousTitre}</p>}
          </div>
          <button type="button" className="btn b-ghost ib" onClick={fermer} aria-label={t('Fermer')} style={{ width: 34, height: 34 }}>
            <Icone nom="x" taille={17} />
          </button>
        </div>
        <div style={{ marginTop: 18 }}>{children}</div>
      </div>
    </div>
  );
}
