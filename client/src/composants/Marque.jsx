// Le logo de Comptoir et l'avatar de Nour, l'assistante.

export function Logo({ taille = 30 }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 30 30" aria-hidden="true" style={{ flex: 'none' }}>
      <rect width="30" height="30" rx="9" fill="#1C2B4B" />
      <path d="M19.4 10.2a6.6 6.6 0 1 0 0 9.6" fill="none" stroke="#9BE8D3" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="21" cy="15" r="1.7" fill="#9BE8D3" />
    </svg>
  );
}

export function Nour({ taille = 28, label }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 36 36" style={{ flex: 'none' }} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <circle cx="18" cy="18" r="18" fill="#1C2B4B" />
      <path d="M12.5 24v-12l11 12v-12" fill="none" stroke="#9BE8D3" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Pastille ronde avec les initiales : <Avatar texte="SB" fond="#D5EFF0" encre="#155F63" /> */
export function Avatar({ texte, fond = '#E6ECEF', encre = '#4C5D69', taille = 34 }) {
  return (
    <span className="av" style={{ width: taille, height: taille, background: fond, color: encre, fontSize: Math.round(taille * 0.38) }}>
      {texte}
    </span>
  );
}
