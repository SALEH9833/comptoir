// Les icônes de la maquette : un trait de 1,6 px sur une grille de 24 px.
// <Icone nom="orders" /> ; la couleur suit le texte (stroke: currentColor).
const TRACES = {
  home: <><path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z"/></>,
  orders: <><path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z"/><path d="M9 8.5h6M9 12h6M9 15.5h3.5"/></>,
  clients: <><circle cx="9" cy="8.5" r="3.3"/><path d="M3 19.5a6 6 0 0 1 12 0"/><path d="M15.5 5.6a3.2 3.2 0 0 1 0 6M17.5 14.2a5.9 5.9 0 0 1 3.5 5.3"/></>,
  box: <><path d="m12 3.5 8 4.2v8.6l-8 4.2-8-4.2V7.7z"/><path d="m4 7.7 8 4.3 8-4.3M12 12v8.5"/></>,
  truck: <><path d="M3 6.5h11v9.5H3zM14 9.5h4l3 3.5v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/></>,
  layers: <><path d="m12 4 8.5 4.5L12 13 3.5 8.5z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5M3.5 16.5 12 21l8.5-4.5"/></>,
  restock: <><path d="M4 8.5h16v11H4zM8 4.5h8l2 4H6z"/><path d="M12 11.5v5M9.6 14.2 12 16.6l2.4-2.4"/></>,
  invoice: <><path d="M6.5 3.5h8l3.5 3.5v13.5h-11.5z"/><path d="M14.5 3.5V7H18M9.5 11h5M9.5 14.5h5M9.5 18h3"/></>,
  reports: <><path d="M4.5 19.5h15"/><path d="M7 16v-5M11 16V7.5M15 16v-3.5M19 16V9"/></>,
  journal: <><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M20.5 12h-2.2M5.7 12H3.5M18 6l-1.6 1.6M7.6 16.4 6 18M18 18l-1.6-1.6M7.6 7.6 6 6"/></>,
  search: <><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></>,
  bell: <><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z"/><path d="M10 20.5h4"/></>,
  plus: <><path d="M12 5.5v13M5.5 12h13"/></>,
  minus: <><path d="M6 12h12"/></>,
  chev: <><path d="m9.5 6 6 6-6 6"/></>,
  chevd: <><path d="m7 10 5 5 5-5"/></>,
  back: <><path d="M14.5 5.5 8 12l6.5 6.5"/></>,
  more: <><circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/></>,
  phone: <><path d="M6.5 4h3l1.5 4-2 1.3a10 10 0 0 0 5.7 5.7l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4.5 6.2 2 2 0 0 1 6.5 4z"/></>,
  mail: <><rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4 7 8 6 8-6"/></>,
  map: <><path d="M12 21s6.5-6.1 6.5-11.2A6.5 6.5 0 0 0 5.5 9.8C5.5 14.9 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.3"/></>,
  print: <><path d="M7 8.5V4h10v4.5M7 17H4.5v-8.5h15V17H17"/><path d="M7 14h10v6H7z"/></>,
  download: <><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19.5h14"/></>,
  send: <><path d="M20 4 3.5 11l6.5 2.5L12.5 20z"/><path d="m10 13.5 4-4"/></>,
  check: <><path d="m5 12.5 4.5 4.5L19 7.5"/></>,
  lock: <><rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></>,
  filter: <><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></>,
  cal: <><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></>,
  edit: <><path d="M5 19h3.5L19 8.5 15.5 5 5 15.5z"/><path d="m13.5 7 3.5 3.5"/></>,
  archive: <><path d="M4 5h16v4H4zM5.5 9v10.5h13V9"/><path d="M10 13h4"/></>,
  user: <><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></>,
  camera: <><path d="M4 8.5h3.2l1.6-2.5h6.4l1.6 2.5H20v10H4z"/><circle cx="12" cy="13.3" r="3.3"/></>,
  mic: <><rect x="9" y="3.5" width="6" height="10.5" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></>,
  arrowup: <><path d="M12 19V5.5M6.5 11 12 5.5l5.5 5.5"/></>,
  x: <><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></>,
  list: <><path d="M6 4.5h12v15.5H6z"/><path d="M9 9h6M9 12.5h6M9 16h3.5"/></>,
  logout: <><path d="M14 4.5H6v15h8"/><path d="M17 8.5 20.5 12 17 15.5M20.5 12H10"/></>,
  pin: <><path d="M12 21s6.5-6.1 6.5-11.2A6.5 6.5 0 0 0 5.5 9.8C5.5 14.9 12 21 12 21z"/></>,
  card: <><rect x="3.5" y="6" width="17" height="12" rx="2.5"/><path d="M3.5 10h17M7 14.5h3"/></>,
  cash: <><rect x="3.5" y="6.5" width="17" height="11" rx="2"/><circle cx="12" cy="12" r="2.5"/></>,
  school: <><path d="m12 4 9 4.5-9 4.5-9-4.5z"/><path d="M6.5 10.5v4.5c1.5 1.5 3.4 2.2 5.5 2.2s4-.7 5.5-2.2v-4.5M21 8.5v5"/></>,
  building: <><path d="M5 20.5V4.5h9v16M14 9.5h5v11"/><path d="M8 8h3M8 11.5h3M8 15h3M3.5 20.5h17"/></>,
  tag: <><path d="M4 4h7.5l8.5 8.5-7.5 7.5L4 11.5z"/><circle cx="8" cy="8" r="1.4"/></>,
  clock: <><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></>,
  upload: <><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M5 19.5h14"/></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></>,
  globe: <><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5c-2.4-2.4-3.6-5.2-3.6-8.5S9.6 5.9 12 3.5z"/></>,
  key: <><circle cx="8" cy="14" r="3.8"/><path d="M10.7 11.3 19 3M16 6l2.5 2.5M14 8l2 2"/></>,
  sliders: <><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></>,
  percent: <><path d="m6 18 12-12"/><circle cx="7.5" cy="7.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/></>,
  hash: <><path d="M9.5 4 8 20M16 4l-1.5 16M4.5 9h15M4 15h15"/></>,
  swap: <><path d="M5 8.5h13M14.5 5 18 8.5 14.5 12M19 15.5H6M9.5 12 6 15.5 9.5 19"/></>,
  moon: <><path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z"/></>,
  chat: <><path d="M5 5.5h14v10H10l-4 3.5v-3.5H5z"/></>,
  book: <><path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v13H7.5A2.5 2.5 0 0 1 5 17.5z"/><path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H19M9 8.5h6"/></>,
  chart: <><path d="M4.5 4.5v15h15"/><path d="m8 14.5 3.5-4 3 2.5 4.5-6"/></>,
  db: <><ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/></>,
  code: <><path d="m8.5 7.5-5 4.5 5 4.5M15.5 7.5l5 4.5-5 4.5M13.5 5l-3 14"/></>,
  shield: <><path d="M12 3.5 19 6v5.5c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6z"/></>,
  file: <><path d="M6.5 3.5h8l3.5 3.5v13.5h-11.5z"/><path d="M14.5 3.5V7H18"/></>,
  repeat: <><path d="M17 4.5 19.5 7 17 9.5"/><path d="M4.5 12V10a3 3 0 0 1 3-3h12M7 19.5 4.5 17 7 14.5"/><path d="M19.5 12v2a3 3 0 0 1-3 3h-12"/></>,
};

// Les icônes qui montrent un sens de lecture : en arabe (de droite à gauche), elles se retournent (mouvement.css, [dir=rtl] .i-sens)
const SENS = new Set(['chev', 'back', 'send', 'logout']);

export default function Icone({ nom, taille = 18, epaisseur, style, className = '', ...reste }) {
  return (
    <svg className={`i ${SENS.has(nom) ? 'i-sens' : ''} ${className}`.trim()} viewBox="0 0 24 24" aria-hidden="true" {...reste}
      style={{ width: taille, height: taille, ...(epaisseur ? { strokeWidth: epaisseur } : {}), ...style }}>
      {TRACES[nom] ?? TRACES.box}
    </svg>
  );
}
