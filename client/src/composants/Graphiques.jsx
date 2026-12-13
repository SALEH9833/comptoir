// Les graphiques de Comptoir, dessinés en SVG à la main : pas de bibliothèque, chaque trait se lit dans le code.
// Couleurs : Comptoir (bleu) #2F5F9E, Web (vert) #2A9D80, année précédente #B4C3CE, l'encre #1C2B4B.
import { useState } from 'react';
import { mad } from '../format.js';

const MUT = '#566778';
const GRILLE = 'rgba(28,43,75,.07)';

/** Un pas « rond » pour la grille : 100 000, 50 000, 20 000… */
function pasRond(max, nbLignes = 4) {
  const brut = max / nbLignes;
  const p = 10 ** Math.floor(Math.log10(brut || 1));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= brut) ?? brut;
}

const kilo = (v) => (v >= 1000 ? `${mad(v / 1000, 0)} k` : mad(v, 0));

/**
 * Courbe avec aire : le chiffre d'affaires mois par mois.
 * points = [{ etiquette: 'N', titre: 'novembre 2025', valeur: 81234 }]
 */
export function Courbe({ points, hauteur = 240, label, unite = 'MAD', marque }) {
  const [survol, setSurvol] = useState(null);
  const L = 700, H = hauteur, PX = 10, PY = 14;
  const max = Math.max(...points.map((p) => p.valeur), 1);
  const pas = pasRond(max * 1.1);
  const haut = Math.ceil((max * 1.08) / pas) * pas;
  const x = (i) => PX + (i * (L - 2 * PX)) / Math.max(points.length - 1, 1);
  const y = (v) => PY + (1 - v / haut) * (H - 2 * PY);
  const trace = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.valeur).toFixed(1)}`).join(' ');
  const aire = `${trace} L${x(points.length - 1).toFixed(1)} ${H} L${x(0).toFixed(1)} ${H} Z`;
  const pic = points.reduce((m, p, i) => (p.valeur > points[m].valeur ? i : m), 0);
  const actif = survol ?? marque ?? pic;
  const grilles = [];
  for (let g = pas; g <= haut; g += pas) grilles.push(g);

  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${L + 34} ${H + 30}`} role="img" aria-label={label} style={{ display: 'block', width: '100%', height: 'auto', overflow: 'visible' }}
        onMouseLeave={() => setSurvol(null)}>
        <defs>
          <linearGradient id="aire-ca" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2BAA8A" stopOpacity=".18" /><stop offset="1" stopColor="#2BAA8A" stopOpacity="0" />
          </linearGradient>
        </defs>
        {grilles.map((g) => (
          <g key={g}>
            <path d={`M0 ${y(g).toFixed(1)}H${L}`} stroke={GRILLE} />
            <text x={L + 6} y={y(g) + 4} fontSize="11" fill={MUT}>{kilo(g)}</text>
          </g>
        ))}
        <path d={`M0 ${H}.5H${L}`} stroke="rgba(28,43,75,.14)" />
        <path className="aire-courbe" d={aire} fill="url(#aire-ca)" />
        {/* pathLength="1" : la longueur du trait vaut 1, l'animation « mv-trace » le dessine de 0 à 1 (mouvement.css) */}
        <path className="trace-courbe" pathLength="1" d={trace} fill="none" stroke="#1C2B4B" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {survol !== null && <path d={`M${x(survol).toFixed(1)} ${PY}V${H}`} stroke="rgba(28,43,75,.18)" strokeDasharray="3 3" />}
        <circle cx={x(actif)} cy={y(points[actif].valeur)} r="5" fill="#FBFDFD" stroke="#1C2B4B" strokeWidth="2" />
        {points.map((p, i) => (
          <text key={i} x={x(i)} y={H + 22} textAnchor="middle" fontSize="12" fill={MUT}>{p.etiquette}</text>
        ))}
        {/* zones invisibles pour le survol, une par point */}
        {points.map((p, i) => (
          <rect key={`z${i}`} x={x(i) - (L - 2 * PX) / (2 * Math.max(points.length - 1, 1))} y="0" width={(L - 2 * PX) / Math.max(points.length - 1, 1)} height={H}
            fill="transparent" onMouseEnter={() => setSurvol(i)}>
            <title>{`${p.titre} : ${mad(p.valeur)} ${unite}`}</title>
          </rect>
        ))}
      </svg>
      <p aria-hidden="true" style={{
        position: 'absolute', left: `${(x(actif) / (L + 34)) * 100}%`, top: `${(y(points[actif].valeur) / (H + 30)) * 100}%`,
        transform: `translate(${actif > points.length * 0.7 ? '-100%' : '-50%'}, calc(-100% - 12px))`,
        padding: '6px 10px', borderRadius: 10, background: '#1C2B4B', color: '#fff', fontSize: 12.5, lineHeight: 1.3, whiteSpace: 'nowrap', pointerEvents: 'none',
      }}>
        {points[actif].titre}<br /><b className="num">{mad(points[actif].valeur)} {unite}</b>
      </p>
    </div>
  );
}

/**
 * Barres par mois, l'année en cours à côté de l'année précédente.
 * mois = [{ etiquette: 'Janv.', valeur: 92000, precedent: 81000 }]
 */
export function BarresComparees({ mois, hauteur = 230, label, couleur = '#1C2B4B', nomActuel, nomPrecedent }) {
  const [survol, setSurvol] = useState(null);
  const L = 720, H = hauteur, BAS = 26;
  const max = Math.max(...mois.flatMap((m) => [m.valeur, m.precedent ?? 0]), 1);
  const pas = pasRond(max * 1.05);
  const haut = Math.ceil((max * 1.05) / pas) * pas;
  const larg = (L - 40) / mois.length;
  const b = Math.min(18, larg * 0.32);
  const y = (v) => (1 - v / haut) * (H - BAS);
  const grilles = [];
  for (let g = pas; g <= haut; g += pas) grilles.push(g);
  // Barre au sommet arrondi (4 px), posée sur l'axe
  const barre = (x0, v, fill, i = 0) => {
    const h = (H - BAS) - y(v);
    if (h <= 0) return null;
    const r = Math.min(4, h, b / 2);
    return <path className="barre-svg" style={{ animationDelay: `${i * 35}ms` }} d={`M${x0} ${H - BAS}V${y(v) + r}Q${x0} ${y(v)} ${x0 + r} ${y(v)}H${x0 + b - r}Q${x0 + b} ${y(v)} ${x0 + b} ${y(v) + r}V${H - BAS}Z`} fill={fill} />;
  };
  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-label={label} style={{ display: 'block', width: '100%', height: 'auto' }} onMouseLeave={() => setSurvol(null)}>
        {grilles.map((g) => (
          <g key={g}><path d={`M40 ${y(g).toFixed(1)}H${L}`} stroke={GRILLE} /><text x="34" y={y(g) + 4} textAnchor="end" fontSize="11" fill={MUT}>{kilo(g)}</text></g>
        ))}
        <path d={`M40 ${H - BAS}.5H${L}`} stroke="rgba(28,43,75,.14)" />
        {mois.map((m, i) => {
          const cx = 40 + larg * i + larg / 2;
          return (
            <g key={i} onMouseEnter={() => setSurvol(i)}>
              <rect x={cx - larg / 2} y="0" width={larg} height={H - BAS} fill={survol === i ? 'rgba(155,232,211,.16)' : 'transparent'} />
              {m.precedent != null && barre(cx - b - 1.5, m.precedent, '#B4C3CE', i)}
              {barre(m.precedent != null ? cx + 1.5 : cx - b / 2, m.valeur, couleur, i)}
              <text x={cx} y={H - 8} textAnchor="middle" fontSize="11.5" fill={MUT}>{m.etiquette}</text>
            </g>
          );
        })}
      </svg>
      {survol !== null && (
        <p aria-hidden="true" style={{ position: 'absolute', left: `${((40 + larg * survol + larg / 2) / L) * 100}%`, top: 0, transform: `translateX(${survol > mois.length * 0.6 ? '-100%' : '-10%'})`, padding: '6px 10px', borderRadius: 10, background: '#1C2B4B', color: '#fff', fontSize: 12.5, lineHeight: 1.35, whiteSpace: 'nowrap', pointerEvents: 'none' }}>
          {mois[survol].titre ?? mois[survol].etiquette}<br />
          {nomActuel ?? 'Cette année'} : <b className="num">{mad(mois[survol].valeur, 0)}</b>
          {mois[survol].precedent != null && <><br />{nomPrecedent ?? 'Année précédente'} : <b className="num">{mad(mois[survol].precedent, 0)}</b></>}
        </p>
      )}
    </div>
  );
}

/** Une ligne de barre horizontale avec son libellé et sa valeur. */
export function BarreH({ libelle, valeur, max, detail, couleur = '#1C2B4B', format = (v) => mad(v) }) {
  return (
    <div style={{ padding: '10px 0', borderTop: '1px solid rgba(28,43,75,.07)' }}>
      <p style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, fontSize: 14 }}>
        <span className="ell" style={{ fontWeight: 600 }}>{libelle}</span>
        <span className="num" style={{ whiteSpace: 'nowrap' }}><b>{format(valeur)}</b>{detail && <span className="mut" style={{ fontSize: 12.5, marginLeft: 6 }}>{detail}</span>}</span>
      </p>
      <div className="bar" style={{ marginTop: 8 }}><span style={{ width: `${max ? (valeur / max) * 100 : 0}%`, background: couleur }} /></div>
    </div>
  );
}

/** Une jauge empilée (âge des créances, répartition web / comptoir). parts = [{ libelle, valeur, couleur }] */
export function Empile({ parts, hauteur = 12, label }) {
  const total = parts.reduce((s, p) => s + p.valeur, 0) || 1;
  return (
    <div role="img" aria-label={label} style={{ display: 'flex', gap: 2, height: hauteur, borderRadius: hauteur / 2, overflow: 'hidden', background: 'rgba(28,43,75,.06)' }}>
      {parts.filter((p) => p.valeur > 0).map((p) => (
        <span key={p.libelle} title={`${p.libelle} : ${mad(p.valeur)}`} style={{ width: `${(p.valeur / total) * 100}%`, background: p.couleur }} />
      ))}
    </div>
  );
}

/** Carte de chaleur jours × heures : à quels moments arrivent les commandes. cellules = [{ jour: 1..7, heure: 0..23, n }] */
export function Chaleur({ cellules, heures = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21], label }) {
  const JOURS = ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.', 'Dim.'];
  const RAMPE = ['#E6F3EF', '#BFE3D7', '#8FCDB9', '#5BB298', '#2E8F75', '#16624F'];
  const n = (j, h) => cellules.find((c) => c.jour === j && c.heure === h)?.n ?? 0;
  const max = Math.max(...cellules.map((c) => c.n), 1);
  const couleur = (v) => (v === 0 ? 'rgba(28,43,75,.04)' : RAMPE[Math.min(RAMPE.length - 1, Math.floor((v / max) * RAMPE.length))]);
  return (
    <div role="img" aria-label={label} style={{ display: 'grid', gridTemplateColumns: `42px repeat(${heures.length}, minmax(0, 1fr))`, gap: 3, fontSize: 11.5, color: MUT }}>
      <span />
      {heures.map((h) => <span key={h} style={{ textAlign: 'center' }}>{h % 2 === 0 ? `${h} h` : ''}</span>)}
      {JOURS.map((j, i) => (
        <div key={j} style={{ display: 'contents' }}>
          <span style={{ alignSelf: 'center' }}>{j}</span>
          {heures.map((h) => <span key={h} title={`${j} ${h} h : ${n(i + 1, h)} commandes`} style={{ height: 22, borderRadius: 5, background: couleur(n(i + 1, h)) }} />)}
        </div>
      ))}
    </div>
  );
}

/**
 * Deux courbes : la période (encre) et la période précédente (gris clair), avec leurs noms en bout de ligne.
 * points = [{ etiquette: 'Nov.', titre: 'novembre 2025', valeur, precedent }]
 */
export function DeuxCourbes({ points, nom, nomPrecedent, label, hauteur = 250 }) {
  const [survol, setSurvol] = useState(null);
  const L = 960, H = hauteur, PL = 44, PR = 92, PT = 16;
  const max = Math.max(...points.flatMap((p) => [p.valeur, p.precedent ?? 0]), 1);
  const pas = pasRond(max * 1.1);
  const haut = Math.ceil((max * 1.1) / pas) * pas;
  const x = (i) => PL + (i * (L - PL - PR)) / Math.max(points.length - 1, 1);
  const y = (v) => PT + (1 - v / haut) * (H - PT);
  const ligne = (cle) => points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[cle]).toFixed(1)}`).join(' ');
  const der = points.length - 1;
  let ya = y(points[der].valeur) + 4;
  let yb = y(points[der].precedent) + 4;
  if (Math.abs(ya - yb) < 15) { const m = (ya + yb) / 2; [ya, yb] = points[der].valeur >= points[der].precedent ? [m - 8, m + 8] : [m + 8, m - 8]; }
  const pic = points.reduce((m, p, i) => (p.valeur > points[m].valeur ? i : m), 0);
  const grilles = [];
  for (let g = pas; g <= haut; g += pas) grilles.push(g);
  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${L} ${H + 30}`} role="img" aria-label={label} style={{ display: 'block', width: '100%', height: 'auto', overflow: 'visible' }} onMouseLeave={() => setSurvol(null)}>
        {grilles.map((g) => <g key={g}><path d={`M${PL} ${y(g).toFixed(1)}H${L - PR + 10}`} stroke={GRILLE} /><text x="0" y={y(g) + 4} fontSize="11" fill={MUT}>{kilo(g)}</text></g>)}
        <path d={`M${PL} ${H}.5H${L - PR + 10}`} stroke="rgba(28,43,75,.18)" />
        <path className="trace-courbe" pathLength="1" d={ligne('precedent')} fill="none" stroke="#B4C3CE" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <path className="aire-courbe" d={`${ligne('valeur')} L${x(der).toFixed(1)} ${H} L${x(0).toFixed(1)} ${H} Z`} fill="#1C2B4B" opacity=".06" />
        <path className="trace-courbe" pathLength="1" style={{ animationDelay: '.35s' }} d={ligne('valeur')} fill="none" stroke="#1C2B4B" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.valeur)} r={survol === i ? 5.5 : 4} fill="#1C2B4B" stroke="#FBFDFD" strokeWidth="2" />)}
        <text x={x(der) + 10} y={ya} fontSize="12" fontWeight="650" fill="#1C2B4B">{nom}</text>
        <text x={x(der) + 10} y={yb} fontSize="12" fill={MUT}>{nomPrecedent}</text>
        {survol === null && <text x={x(pic)} y={y(points[pic].valeur) - 12} textAnchor="middle" fontSize="12" fontWeight="650" fill="#1C2B4B">{mad(points[pic].valeur, 0)}</text>}
        {points.map((p, i) => <text key={`m${i}`} x={x(i)} y={H + 22} textAnchor="middle" fontSize="12" fill={MUT}>{p.etiquette}</text>)}
        {points.map((p, i) => (
          <rect key={`z${i}`} x={x(i) - (L - PL - PR) / (2 * der)} y="0" width={(L - PL - PR) / der} height={H} fill="transparent" onMouseEnter={() => setSurvol(i)} />
        ))}
      </svg>
      {survol !== null && (
        <p aria-hidden="true" style={{ position: 'absolute', left: `${(x(survol) / L) * 100}%`, top: `${(y(points[survol].valeur) / (H + 30)) * 100}%`, transform: `translate(${survol > der * 0.7 ? '-100%' : '-50%'}, calc(-100% - 12px))`, padding: '6px 10px', borderRadius: 10, background: '#1C2B4B', color: '#fff', fontSize: 12.5, lineHeight: 1.35, whiteSpace: 'nowrap', pointerEvents: 'none' }}>
          {points[survol].titre}<br /><b className="num">{mad(points[survol].valeur)}</b> <span style={{ opacity: 0.7 }}>contre {mad(points[survol].precedent, 0)}</span>
        </p>
      )}
    </div>
  );
}
