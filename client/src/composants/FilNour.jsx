// Le fil de discussion avec Nour et la barre de saisie, partagés par la boutique et l'équipe.
import { useEffect, useRef, useState } from 'react';
import Icone from './Icone.jsx';
import CarteNour from './CartesNour.jsx';
import { useLangue } from '../langue.jsx';

export function Fil({ messages, attente, espace, actions, suggestions, onSuggestion }) {
  const fin = useRef();
  const { t } = useLangue();
  useEffect(() => { fin.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [messages.length, attente]);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} aria-live="polite">
      {messages.map((m, i) => (m.role === 'user'
        ? <p key={i} style={{ alignSelf: 'flex-end', maxWidth: '86%', padding: '10px 14px', borderRadius: '18px 18px 6px 18px', background: '#1C2B4B', color: '#fff', fontSize: 14, whiteSpace: 'pre-line' }}>{m.texte}</p>
        : (
          <div key={i} style={{ display: 'grid', gap: 10 }}>
            <p style={{ fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-line', color: m.erreur ? '#943457' : undefined }}>{m.erreur ? t(m.texte) : m.texte}</p>
            {m.cartes?.map((c, j) => <CarteNour key={j} carte={c} espace={espace} {...actions} />)}
          </div>
        )))}
      {attente && <p className="mut" style={{ fontSize: 13.5 }}>{t('Nour cherche…')}</p>}
      {suggestions && messages.length <= 1 && !attente && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {suggestions.map((s) => <button key={s} type="button" className="btn b-paper xs" onClick={() => onSuggestion(t(s))}>{t(s)}</button>)}
        </div>
      )}
      <span ref={fin} />
    </div>
  );
}

export function Saisie({ onEnvoyer, attente, placeholder, avant, initial = '' }) {
  const [texte, setTexte] = useState(initial);
  const { t } = useLangue();
  const champ = useRef();
  // Une question préparée (« À propos de la ramette A4 : ») : le curseur se place à la fin, prêt à écrire.
  useEffect(() => {
    if (!initial) return;
    champ.current?.focus();
    champ.current?.setSelectionRange(initial.length, initial.length);
  }, [initial]);
  function envoyer(e) {
    e.preventDefault();
    if (!texte.trim()) return;
    onEnvoyer(texte);
    setTexte('');
  }
  return (
    <form onSubmit={envoyer} style={{ display: 'flex', alignItems: 'center', gap: 4, minHeight: 48, padding: '4px 5px', borderRadius: 24, background: '#FBFDFD', boxShadow: '0 0 0 1px rgba(28,43,75,.12)' }}>
      {avant}
      <textarea ref={champ} aria-label={t('Message pour Nour')} placeholder={placeholder ?? t('Écrire à Nour')} value={texte} rows={1}
        onChange={(e) => setTexte(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) envoyer(e); }}
        style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: 'transparent', fontSize: 14.5, paddingBlock: 8, paddingInlineStart: 12, resize: 'none', maxHeight: 120, fieldSizing: 'content' }} />
      <button className="btn b-ink ib" type="submit" aria-label={t('Envoyer')} disabled={attente || !texte.trim()} style={{ width: 38, height: 38 }}>
        <Icone nom="arrowup" taille={17} />
      </button>
    </form>
  );
}
