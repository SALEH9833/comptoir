// Petits blocs réutilisés par les pages de l'équipe : section de formulaire, règles de la base, onglets.
import { useEffect, useRef, useState } from 'react';
import Icone from '../composants/Icone.jsx';

/** Une carte de formulaire : titre, sous-titre, champs espacés. */
export function Section({ titre, sous, children, style, droite }) {
  return (
    <section className="panel" style={{ padding: '20px 22px 22px', ...style }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <h2 style={{ fontSize: 16, fontWeight: 650 }}>{titre}</h2>{droite}
      </div>
      {sous && <p className="mut" style={{ fontSize: 13, marginTop: 2 }}>{sous}</p>}
      <div style={{ display: 'grid', gap: 14, marginTop: 16 }}>{children}</div>
    </section>
  );
}

/** « Ce que vérifie la base » : les contraintes SQL qui protègent les données, même si le formulaire se trompe. */
export function Regles({ titre = 'Ce que vérifie la base', items }) {
  return (
    <section className="panel" style={{ padding: '18px 20px 10px' }}>
      <h2 style={{ fontSize: 15, fontWeight: 650 }}>{titre}</h2>
      <ul style={{ marginTop: 8 }}>
        {items.map(([regle, comment]) => (
          <li key={regle} style={{ display: 'flex', gap: 10, padding: '9px 0', borderTop: '1px solid rgba(28,43,75,.07)', fontSize: 13.5, lineHeight: 1.4 }}>
            <span style={{ color: '#1C7A63', marginTop: 2 }}><Icone nom="shield" taille={16} /></span>
            <span><b style={{ fontWeight: 600 }}>{regle}</b><span className="mut" style={{ display: 'block', fontSize: 12.5 }}>{comment}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Une ligne « libellé … valeur » dans une carte. */
export function Ligne({ libelle, children, style }) {
  return (
    <p style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 14, padding: '5px 0', ...style }}>
      <span className="mut">{libelle}</span><span className="num" style={{ fontWeight: 600, textAlign: 'right' }}>{children}</span>
    </p>
  );
}

/** Puces de choix (type de client, rôle) : <Puces options={[['PU', 'Secteur public']]} valeur={…} onChange={…} /> */
export function Puces({ options, valeur, onChange, label, suffixe = true }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} role="radiogroup" aria-label={label}>
      {options.map(([v, texte]) => (
        <button key={v} type="button" role="radio" aria-checked={v === valeur} className={`btn xs ${v === valeur ? 'b-ink' : 'b-paper'}`} onClick={() => onChange(v)}>
          {texte}{suffixe && <span style={{ opacity: 0.6 }}>{v}</span>}
        </button>
      ))}
    </div>
  );
}

/**
 * Le bouton « Imprimer » d'un écran et la liste de ses documents : [[titre, adresse du PDF, à quoi il sert], …].
 * Chaque document s'ouvre dans un nouvel onglet, prêt à imprimer ou à enregistrer.
 */
export function Imprimer({ documents, libelle = 'Imprimer' }) {
  const [ouvert, setOuvert] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!ouvert) return undefined;
    const fermer = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOuvert(false);
    };
    document.addEventListener('mousedown', fermer);
    document.addEventListener('keydown', fermer);
    return () => { document.removeEventListener('mousedown', fermer); document.removeEventListener('keydown', fermer); };
  }, [ouvert]);
  const liste = documents.filter(Boolean);
  if (!liste.length) return null;
  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex' }}>
      <button type="button" className="btn b-paper sm" aria-haspopup="menu" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>
        <Icone nom="print" taille={17} />{libelle}<Icone nom="chevd" taille={15} />
      </button>
      {ouvert && (
        <div role="menu" className="flottant menu-docs" aria-label="Documents à imprimer">
          {liste.map(([titre, href, sous]) => (
            <a key={href} role="menuitem" href={href} target="_blank" rel="noreferrer" onClick={() => setOuvert(false)}>
              <Icone nom="file" taille={18} />
              <span><b>{titre}</b>{sous && <span className="mut">{sous}</span>}</span>
            </a>
          ))}
        </div>
      )}
    </span>
  );
}
