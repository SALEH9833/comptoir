// Pied de tableau : « 1 à 20 sur 1 206 » et les numéros de page.
import Icone from './Icone.jsx';
import { mad } from '../format.js';

export default function Pagination({ page, parPage, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / parPage));
  const debut = total ? (page - 1) * parPage + 1 : 0;
  const fin = Math.min(page * parPage, total);
  // 1 2 3 … 61, en gardant la page courante visible
  const numeros = [...new Set([1, 2, 3, page - 1, page, page + 1, pages].filter((n) => n >= 1 && n <= pages))].sort((a, b) => a - b);
  return (
    <div className="pied-tableau">
      <span className="num">{mad(debut, 0)} à {mad(fin, 0)} sur {mad(total, 0)}</span>
      {pages > 1 && (
        <nav className="pages" aria-label="Pages">
          <button className="btn b-paper xs" type="button" aria-label="Page précédente" disabled={page <= 1} onClick={() => onPage(page - 1)}><Icone nom="back" taille={15} /></button>
          {numeros.map((n, i) => (
            <span key={n} style={{ display: 'contents' }}>
              {i > 0 && n - numeros[i - 1] > 1 && <span className="mut" style={{ padding: '0 4px' }}>…</span>}
              <button className={`btn xs ${n === page ? 'b-ink' : 'b-ghost'}`} type="button" aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{mad(n, 0)}</button>
            </span>
          ))}
          <button className="btn b-paper xs" type="button" aria-label="Page suivante" disabled={page >= pages} onClick={() => onPage(page + 1)}><Icone nom="chev" taille={15} /></button>
        </nav>
      )}
    </div>
  );
}
