// La page d'accueil de la boutique : « Une liste suffit. »
// Le bureau (décor), la vraie liste de démonstration lue par Nour, le catalogue en classeur, la lettre aux professionnels.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useApi } from '../../hooks/useApi.js';
import { useApparitions } from '../../hooks/useApparitions.js';
import { useMaListe } from '../../contextes/MaListe.jsx';
import { useToast } from '../../contextes/Toast.jsx';
import { useBoutique, EnTete } from '../Gabarit.jsx';
import { mad, jourLong, heure, dateLongue } from '../../format.js';
import Icone from '../../composants/Icone.jsx';
import { Logo, Nour } from '../../composants/Marque.jsx';
import { imageProduit } from '../../composants/Vignette.jsx';
import { messageLimites, useAjout } from '../Article.jsx';
import { useLangue } from '../../langue.jsx';
import '../../styles/accueil.css';

// Le décor du bureau : image, position, largeur, rotation, ombre, plan, délai d'apparition
const BUREAU = [
  ['regle', -150, 948, 860, -2.4, 's1', 1, 0.12], ['stylo', 64, 760, 330, -13, 's1', 2, 0.22], ['stylo', 92, 800, 330, -7, 's1', 2, 0.28],
  ['gomme', 300, 872, 104, 17, 's1', 3, 0.5], ['cahier-menthe', 1004, 744, 236, 17, 's1', 1, 0.3], ['cahier-bleu', 948, 690, 236, 8, 's2', 2, 0.36],
  ['calculatrice', 1166, 622, 206, -10, 's3', 4, 0.44], ['surligneurs', 1258, 300, 290, 64, 's2', 3, 0.4], ['crayons', 1080, 66, 410, -19, 's1', 3, 0.18],
];

const FAMILLES = {
  PA: { couleur: ['#FBFDFD', '#1C2B4B'], texte: 'Ramettes, cahiers, blocs, enveloppes et bristol. Tout ce qui s’écrit, s’imprime ou se glisse dans un cartable.', images: [['cahier-menthe', 168, 92, 142, 15, 's1'], ['cahier-bleu', 136, 50, 142, 6, 's1'], ['ramette', 0, 4, 172, -8, 's2']] },
  FO: { couleur: ['#D9F2E9', '#16624F'], texte: 'Stylos, crayons, géométrie, classement et petit matériel : la trousse complète, et le bureau qui va avec.', images: [['crayons', 120, 120, 200, -14, 's1'], ['stylo', 10, 60, 250, -22, 's1'], ['gomme', 40, 170, 80, 12, 's1']] },
  BU: { couleur: ['#E5E4FA', '#474DA6'], texte: 'Calculatrices, agrafeuses, perforatrices et consommables pour les bureaux et les administrations.', images: [['calculatrice', 150, 40, 150, -8, 's2'], ['agrafeuse', 0, 120, 220, 12, 's1'], ['trombone', 120, 10, 40, 20, 's1']] },
  LI: { couleur: ['#F5E2EA', '#943457'], texte: 'Dictionnaires, atlas, cahiers de vacances et livres scolaires, de la maternelle au lycée.', images: [['fiches', 140, 70, 150, 10, 's1'], ['bloc-notes', 20, 40, 150, -9, 's1'], ['carnet-dessin', 90, 140, 140, 4, 's2']] },
};

/** La feuille de papier Seyès avec la liste de Yasmine, telle que Nour l'a lue. */
function ListeExemple({ liste }) {
  const { ajouterPlusieurs } = useMaListe();
  const { ouvrirNour, infos } = useBoutique();
  const toast = useToast();
  const { t } = useLangue();
  const naviguer = useNavigate();
  const trouvees = liste.lignes.filter((l) => l.code);
  const seuil = infos?.livraison_offerte_des_ttc ?? 500;
  const total = trouvees.reduce((s, l) => s + l.quantite * l.prix_ttc, 0);
  const tva = total - total / 1.2;
  const [ajout, setAjout] = useState('');

  function commander() {
    const limites = ajouterPlusieurs(trouvees.map((l) => ({ produit: l, quantite: l.quantite })), {
      titre: liste.titre, sousTitre: liste.sous_titre, source: 'PHOTO',
      introuvables: liste.lignes.filter((l) => !l.code).map((l) => ({ texte: l.texte.replace(/^\d+\s*/, ''), quantite: l.quantite, alternatives: l.alternatives })),
    });
    const message = messageLimites(limites, t);
    if (message) toast(message);
    naviguer('/liste');
  }

  return (
    <>
      <section className="sheet seyes paper" aria-labelledby="liste-titre" style={{ position: 'absolute', left: 404, top: 320, width: 520, height: 588, borderRadius: 3, transform: 'rotate(-1.4deg)', zIndex: 5 }}>
        <div className="ln" aria-hidden="true"><span className="mg" /></div>
        <div className="ln"><span className="mg" /><span className="mut nm" style={{ fontSize: 13.5 }}>{jourLong(liste.cree_le).replace(/^./, (c) => c.toUpperCase())}</span></div>
        <div className="ln"><span className="mg" /><h2 id="liste-titre" style={{ fontSize: 21, fontWeight: 700, letterSpacing: '-.012em', whiteSpace: 'nowrap' }}>{liste.titre}</h2><span className="mut nm hs2" style={{ fontSize: 15, marginInlineStart: 10 }}>{liste.sous_titre}</span></div>
        <div className="ln"><span className="mg"><Nour taille={18} /></span><span className="mut nm" style={{ fontSize: 13 }}>{t('Photo reçue à {heure}, lue par Nour en 6 secondes.', { heure: heure(liste.cree_le) })}</span></div>
        <div className="ln" aria-hidden="true"><span className="mg" /></div>
        <ol aria-label={t('Articles de la liste')}>
          {liste.lignes.map((l, i) => (
            <li key={i} className="ln" style={{ '--n': i }}>
              {l.code ? (
                <>
                  <span className="mg"><Icone nom="check" className="coche" /></span>
                  <span className="qt">{l.quantite}</span>
                  <Link className="nm" to={`/produits/${l.code}`} style={{ textDecoration: 'none' }}>{l.designation}</Link>
                  <span className="ld" />
                  <span className="pr">{mad(l.quantite * l.prix_ttc)}</span>
                </>
              ) : (
                <>
                  <span className="mg"><span aria-hidden="true" style={{ width: 17, height: 17, borderRadius: '50%', boxShadow: 'inset 0 0 0 1.5px #1C2B4B', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>?</span></span>
                  <span className="qt">{l.quantite}</span>
                  <span className="nm" style={{ textDecoration: 'underline wavy rgba(43,170,138,.95)', textDecorationThickness: 1.5, textUnderlineOffset: 5 }}><span className="sr">{t('Introuvable :')} </span>{l.texte.replace(/^\d+\s*/, '').replace(/^./, (c) => c.toUpperCase())}</span>
                  <span className="ld" style={{ borderColor: 'transparent' }} />
                  <Link to={`/catalogue?q=${encodeURIComponent(l.texte.replace(/^\d+\s*/, ''))}`} style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' }}>{t.p(l.alternatives?.length ?? 0, '{n} alternative', '{n} alternatives')}</Link>
                </>
              )}
            </li>
          ))}
        </ol>
        <form className="ln" onSubmit={(e) => { e.preventDefault(); if (ajout.trim()) naviguer(`/catalogue?q=${encodeURIComponent(ajout.trim())}`); }}>
          <span className="mg"><Icone nom="plus" taille={16} /></span>
          <input type="text" aria-label={t('Ajouter un article à la liste')} placeholder={t('Ajouter un article, par exemple « 2 gommes »')} value={ajout} onChange={(e) => setAjout(e.target.value)}
            style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: 'transparent', padding: 0, fontSize: 15, lineHeight: 1 }} />
        </form>
        <div className="ln" aria-hidden="true"><span className="mg" /></div>
        <div className="ln"><span className="mg" /><span style={{ fontWeight: 600 }}>{t('Total TTC')}</span><span className="ld" style={{ borderColor: 'transparent' }} /><span className="pr" style={{ fontSize: 19, fontWeight: 700, borderBottom: '3px double #1C2B4B', paddingBottom: 1 }}>{mad(total)} {t('MAD')}</span></div>
        <div className="ln" style={{ height: 'auto', minHeight: 28 }}><span className="mg" /><span className="mut" style={{ fontSize: 12.5, lineHeight: 1.4 }}>{total >= seuil ? t('dont {tva} MAD de TVA. Livraison offerte.', { tva: mad(tva) }) : t('dont {tva} MAD de TVA. Livraison {frais} MAD, offerte dès {seuil} MAD.', { tva: mad(tva), frais: mad(infos?.frais_livraison_ttc ?? 30), seuil: mad(seuil, 0) })}</span></div>
      </section>
      <div className="acts" style={{ position: 'absolute', left: 496, top: 884, zIndex: 8, display: 'flex', gap: 10 }}>
        <button className="btn b-paper" type="button" onClick={() => ouvrirNour({ photo: true })}><Icone nom="camera" />{t('Photographier une liste')}</button>
        <button className="btn b-ink" type="button" onClick={commander}>{t('Commander la liste')}</button>
      </div>
    </>
  );
}

/** Le classeur du catalogue : un onglet par famille, les produits les plus demandés de ses deux premiers rayons. */
function Classeur({ rayons }) {
  const [famille, setFamille] = useState('PA');
  const { donnees } = useApi(`/boutique/produits?famille=${famille}&tri=populaire&par=40`);
  const { lignes } = useMaListe();
  const ajouterEtDire = useAjout();
  const naviguer = useNavigate();
  const { t } = useLangue();
  const [texte, setTexte] = useState('');
  const info = FAMILLES[famille];
  const fam = rayons.find((r) => r.famille === famille);
  const total = rayons.reduce((s, r) => s + r.nombre, 0);
  // Les produits rangés par rayon (sans Map.groupBy, encore absent des anciens Safari)
  const parRayon = new Map();
  for (const p of donnees?.produits ?? []) parRayon.set(p.rayon, [...(parRayon.get(p.rayon) ?? []), p]);
  const groupes = [...parRayon].slice(0, 2).map(([rayon, ps]) => [rayon, ps.slice(0, 5)]);
  const dansListe = (code) => lignes.find((l) => l.code === code)?.quantite ?? 0;

  return (
    <section id="catalogue" className="cat" aria-labelledby="cat-titre" style={{ position: 'relative', maxWidth: 1440, margin: '0 auto', padding: '132px 72px 104px' }}>
      <div className="binder" style={{ position: 'relative', zIndex: 0, marginRight: 60 }}>
        <div aria-hidden="true" className="paper stack" style={{ position: 'absolute', top: 14, right: -10, bottom: -16, left: 10, borderRadius: 6, background: '#E8EFF1', transform: 'rotate(1deg)', zIndex: 0 }} />
        <div aria-hidden="true" className="paper stack" style={{ position: 'absolute', top: 8, right: -5, bottom: -9, left: 6, borderRadius: 6, background: '#EFF4F5', transform: 'rotate(.5deg)', zIndex: 0 }} />
        <div className="onglets" role="tablist" aria-label={t('Familles')}>
          {rayons.map((r, i) => {
            const actif = r.famille === famille;
            const [fond, encre] = FAMILLES[r.famille]?.couleur ?? ['#FBFDFD', '#1C2B4B'];
            return (
              <button key={r.famille} className="onglet" type="button" role="tab" aria-selected={actif} onClick={() => setFamille(r.famille)}
                style={{ top: 52 + i * 172, background: actif ? '#FBFDFD' : fond, color: actif ? '#1C2B4B' : encre, zIndex: actif ? 3 : 1, boxShadow: actif ? '10px 12px 24px -12px rgba(18,46,58,.3)' : '8px 10px 20px -12px rgba(18,46,58,.3)' }}>
                {t(r.libelle)} <span>{r.nombre}</span>
              </button>
            );
          })}
        </div>
        <div className="paper pagein" role="tabpanel" aria-label={t(fam?.libelle ?? '')} style={{ position: 'relative', zIndex: 2, borderRadius: 6, padding: '56px 64px 52px 104px' }}>
          <span className="hole" aria-hidden="true" style={{ top: '22%' }} />
          <span className="hole" aria-hidden="true" style={{ top: '74%' }} />
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap', paddingBottom: 24, borderBottom: '1px solid rgba(28,43,75,.12)' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 18, flexWrap: 'wrap' }}>
              <h2 id="cat-titre" className="serif" style={{ fontSize: 54, fontWeight: 400, letterSpacing: '-.02em', lineHeight: 1 }}>{t('Le catalogue')}</h2>
              <p className="mut num" style={{ fontSize: 15 }}>{t('{n} références, prix TTC', { n: total })}</p>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); naviguer(`/catalogue?q=${encodeURIComponent(texte)}`); }}
              style={{ display: 'flex', alignItems: 'center', gap: 10, width: 340, maxWidth: '100%', height: 44, borderBottom: '1.5px solid rgba(28,43,75,.3)' }}>
              <Icone nom="search" style={{ color: '#566778' }} />
              <input type="search" aria-label={t('Chercher dans le catalogue')} placeholder={t('Chercher un article ou une référence')} value={texte} onChange={(e) => setTexte(e.target.value)}
                style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: 'transparent', fontSize: 15 }} />
            </form>
          </div>
          <div className="cgrid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 340px) minmax(0, 1fr)', gap: 72, paddingTop: 40 }}>
            <div>
              <h3 className="serif" style={{ fontSize: 80, fontStyle: 'italic', fontWeight: 400, letterSpacing: '-.035em', lineHeight: 0.95 }}>{t(fam?.libelle ?? '')}</h3>
              <p className="mut num" style={{ fontSize: 15, marginTop: 12 }}>{t('{n} références', { n: fam?.nombre ?? 0 })}</p>
              <p style={{ fontSize: 16.5, lineHeight: 1.55, marginTop: 18, maxWidth: 300 }}>{t(info.texte)}</p>
              <div aria-hidden="true" style={{ position: 'relative', height: 290, marginTop: 30 }}>
                {info.images.map(([img, x, y, l, r, ombre]) => <img key={img} className={`obj ${ombre}`} src={imageProduit(`${img}.svg`)} alt="" style={{ left: x, top: y, width: l, transform: `rotate(${r}deg)` }} />)}
              </div>
              <Link to={`/catalogue?famille=${famille}`} style={{ fontSize: 15, fontWeight: 600 }}>{t('Voir les {n} références de {famille}', { n: fam?.nombre ?? 0, famille: t(fam?.libelle ?? '') })}</Link>
            </div>
            <div>
              {groupes.map(([rayon, produits], g) => (
                <div key={rayon}>
                  <h4 className="serif" style={{ fontSize: 23, fontStyle: 'italic', fontWeight: 400, paddingBottom: 4, marginTop: g ? 32 : 0 }}>{t(rayon)}</h4>
                  <ul>
                    {produits.map((p) => {
                      const q = dansListe(p.code);
                      return (
                        <li key={p.code} className="tr">
                          <Link className="tn" to={`/produits/${p.code}`}>{p.designation}</Link>
                          <span className="tc">{p.code}</span>
                          <span className="pointille" />
                          <span className="tp">{mad(p.prix_ttc)}</span>
                          {q > 0
                            ? <span className="onq" role="img" aria-label={t('{n} sur votre liste', { n: q })} title={t('{n} sur votre liste', { n: q })}>{q}</span>
                            : <button className="ta" type="button" aria-label={t('Ajouter {nom} à ma liste', { nom: p.designation })} disabled={p.disponible <= 0} title={p.disponible <= 0 ? t('Plus en stock') : undefined}
                                onClick={() => ajouterEtDire(p, 1)}><Icone nom="plus" taille={16} epaisseur={2} /></button>}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
              <p className="mut" style={{ fontSize: 13.5, marginTop: 22 }}>{t('Prix en dirhams TTC. Un chiffre en vert indique la quantité déjà sur votre liste. La remise des comptes professionnels s’applique au total.')}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Tampon() {
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label="Cachet de Comptoir, Safi" style={{ position: 'absolute', right: -8, top: 14, width: 138, height: 138, transform: 'rotate(-14deg)', mixBlendMode: 'multiply', opacity: 0.86 }}>
      <defs>
        <path id="tampon-arc" d="M100 100m-73 0a73 73 0 1 1 146 0a73 73 0 1 1-146 0" />
        <filter id="tampon-encre" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 1.3" result="m" />
          <feComposite in="SourceGraphic" in2="m" operator="in" />
        </filter>
      </defs>
      <g filter="url(#tampon-encre)" fill="none" stroke="#1B7A73">
        <circle cx="100" cy="100" r="94" strokeWidth="4" />
        <circle cx="100" cy="100" r="88" strokeWidth="1.2" />
        <circle cx="100" cy="100" r="56" strokeWidth="1.6" />
        <text fill="#1B7A73" stroke="none" fontFamily="-apple-system, 'Helvetica Neue', Arial, sans-serif" fontSize="15" fontWeight="700" letterSpacing="2"><textPath href="#tampon-arc">COMPTOIR SARL ★ FOURNITURES ★ SAFI ★</textPath></text>
        <text x="100" y="98" textAnchor="middle" fill="#1B7A73" stroke="none" fontFamily="-apple-system, 'Helvetica Neue', Arial, sans-serif" fontSize="21" fontWeight="700">Comptoir</text>
        <text x="100" y="117" textAnchor="middle" fill="#1B7A73" stroke="none" fontFamily="-apple-system, 'Helvetica Neue', Arial, sans-serif" fontSize="10" fontWeight="600" letterSpacing="2.2">MAROC</text>
      </g>
    </svg>
  );
}

function LettrePro() {
  const { t } = useLangue();
  const { infos } = useBoutique();
  return (
    <section id="pro" className="pro" aria-labelledby="pro-titre" style={{ position: 'relative', maxWidth: 1440, margin: '0 auto', padding: '96px 72px 150px', display: 'flex', flexWrap: 'wrap', gap: 96, alignItems: 'flex-start' }}>
      <img className="obj s2" src={imageProduit('classeur.svg')} alt="" style={{ left: -110, top: 560, width: 290, transform: 'rotate(-16deg)', zIndex: 0 }} />
      <img className="obj s3" src={imageProduit('agrafeuse.svg')} alt="" style={{ left: 600, top: 50, width: 360, transform: 'rotate(-28deg)', zIndex: 3 }} />
      <img className="obj s1" src={imageProduit('stylo.svg')} alt="" style={{ left: 640, top: 820, width: 330, transform: 'rotate(-62deg)', zIndex: 3 }} />
      <img className="obj s2" src={imageProduit('ramette.svg')} alt="" style={{ left: 1130, top: 700, width: 220, transform: 'rotate(10deg)', zIndex: 1 }} />
      <article className="lettre paper" aria-label={t('Lettre aux professionnels')} style={{ flex: '0 1 640px', minWidth: 0, zIndex: 2, borderRadius: 3, transform: 'rotate(-1.2deg)', padding: '64px 68px 56px 76px' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', fontFamily: 'var(--police)' }}>
          <Logo taille={34} />
          <div style={{ lineHeight: 1.3 }}>
            <p style={{ fontSize: 18, fontWeight: 700, color: '#1C2B4B', letterSpacing: '-.01em' }}>Comptoir</p>
            <p style={{ fontSize: 12.5, color: '#566778' }}>{t('Fournitures de bureau et scolaires, Safi')}</p>
          </div>
        </div>
        <p style={{ textAlign: 'end', marginTop: 44 }}>{t('Safi, le {date}', { date: infos ? dateLongue(infos.aujourdhui) : '' })}</p>
        <p className="rcp" style={{ margin: '26px 0 0', marginInlineStart: '50%', lineHeight: 1.45 }}>{t('Aux écoles, administrations')}<br />{t('et entreprises du Maroc')}</p>
        <p style={{ marginTop: 34 }}><b style={{ fontWeight: 600 }}>{t('Objet :')}</b> {t('ouverture d’un compte professionnel')}</p>
        <p style={{ marginTop: 24 }}>{t('Madame, Monsieur,')}</p>
        <p>{t('Votre établissement commande chaque mois les mêmes fournitures. Avec un compte professionnel Comptoir, vous bénéficiez :')}</p>
        <ul style={{ marginTop: 10 }}>
          {['d’une remise spéciale, appliquée à chaque commande ;', 'du paiement à 30 jours, sur facture ;', 'de factures conformes avec ICE, envoyées en PDF ;', 'd’un interlocuteur unique, à Safi.'].map((ligne) => (
            <li key={ligne} style={{ display: 'flex', gap: 12 }}><span aria-hidden="true">–</span><span>{t(ligne)}</span></li>
          ))}
        </ul>
        <p style={{ marginTop: 14 }}>{t('L’ouverture du compte est gratuite et sans engagement.')}</p>
        <p>{t('Veuillez agréer, Madame, Monsieur, l’expression de nos salutations distinguées.')}</p>
        <div className="sig" style={{ position: 'relative', height: 168, maxWidth: 290, margin: '22px 0 0', marginInlineStart: '46%' }}>
          <p style={{ fontStyle: 'italic' }}>{t('Le service commercial')}</p>
          <svg viewBox="0 0 220 90" aria-hidden="true" style={{ position: 'absolute', left: -4, top: 40, width: 196, height: 80 }}>
            <path d="M8 58c14-30 30-44 36-34s-14 40-6 42 22-34 30-30-6 26 2 26 16-26 24-22 2 20 10 18 12-16 20-14 6 10 14 8 18-16 30-18" fill="none" stroke="#2A4A86" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M30 76c40-6 96-8 170-14" fill="none" stroke="#2A4A86" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <Tampon />
        </div>
      </article>
      <div style={{ flex: '1 1 360px', minWidth: 0, maxWidth: 470, paddingTop: 72, position: 'relative', zIndex: 2 }}>
        <h2 id="pro-titre" className="disp" style={{ fontSize: 44, fontWeight: 700, letterSpacing: '-.035em', lineHeight: 1.05, textWrap: 'balance' }}>{t('Un compte pour les écoles et les entreprises')}</h2>
        <p style={{ fontSize: 17, marginTop: 18, maxWidth: 430 }}>{t('Une remise spéciale sur chaque commande, le paiement à 30 jours et des factures avec ICE. L’ouverture est gratuite et sans engagement.')}</p>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 26, alignItems: 'center' }}>
          <Link className="btn b-ink" to="/professionnels">{t('Demander un compte pro')}</Link>
          <Link to="/connexion" style={{ fontSize: 15, fontWeight: 600 }}>{t('J’ai déjà un compte pro')}</Link>
        </div>
        <ol style={{ marginTop: 44, borderTop: '1px solid rgba(28,43,75,.15)' }}>
          {['Vous nous envoyez le nom de l’établissement et son ICE.', 'Nous fixons votre remise et vos conditions de paiement.', 'Vous commandez, et vous réglez à 30 jours sur facture.'].map((etape, i) => (
            <li key={etape} style={{ display: 'flex', gap: 16, padding: '16px 0', borderBottom: '1px solid rgba(28,43,75,.15)' }}><span className="num" style={{ fontWeight: 700, width: 18, flex: 'none' }}>{i + 1}</span><span>{t(etape)}</span></li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default function Accueil() {
  const exemple = useApi('/boutique/liste-exemple');
  const rayons = useApi('/boutique/rayons');
  const premier = exemple.donnees?.lignes.find((l) => l.code);
  const { t } = useLangue();
  // Le classeur et la lettre aux professionnels entrent en fondu quand on y arrive en défilant
  const page = useApparitions('.cat > *, .pro > *', [rayons.donnees]);

  return (
    <div className="accueil" ref={page}>
      <section className="hero" aria-label={t('Accueil')} style={{ position: 'relative', maxWidth: 1440, height: 1010, margin: '0 auto' }}>
        <EnTete flottant />
        <h1 className="h1 disp" style={{ position: 'absolute', left: 64, top: 104, zIndex: 2, fontSize: 'clamp(56px, 11.4vw, 164px)', lineHeight: 0.98, fontWeight: 700, letterSpacing: '-.056em', whiteSpace: 'nowrap' }}>{t('Une liste suffit.')}</h1>
        {BUREAU.map(([img, x, y, l, r, ombre, z, d], i) => (
          <img key={i} className={`obj ${ombre}`} src={imageProduit(`${img}.svg`)} alt="" style={{ left: x, top: y, width: l, transform: `rotate(${r}deg)`, zIndex: z, '--d': `${d}s` }} />
        ))}
        <div className="note" style={{ position: 'absolute', left: 72, top: 340, width: 272, zIndex: 3 }}>
          <p style={{ fontSize: 17, lineHeight: 1.5 }}>{t('Écrivez-la, collez-la ou prenez-la en photo. Comptoir retrouve chaque article, prépare le colis à Safi et le livre partout au Maroc.')}</p>
          <dl style={{ marginTop: 26, fontSize: 14, lineHeight: 1.35 }}>
            {[['Livraison', t('48 à 72 h')], ['Paiement', t('à la réception')], ['Facture', t('PDF, avec ICE')], ['Écoles et entreprises', <Link key="pro" to="/professionnels">{t('compte pro')}</Link>]].map(([dt, dd], i, tout) => (
              <div key={dt} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '11px 0', borderTop: '1px solid rgba(28,43,75,.15)', borderBottom: i === tout.length - 1 ? '1px solid rgba(28,43,75,.15)' : 0 }}>
                <dt className="mut">{t(dt)}</dt><dd style={{ fontWeight: 600, textAlign: 'end' }}>{dd}</dd>
              </div>
            ))}
          </dl>
          <a href="#catalogue" style={{ display: 'inline-block', marginTop: 22, fontSize: 15, fontWeight: 600 }}>{t('Parcourir le catalogue')}</a>
        </div>
        {exemple.donnees && <ListeExemple liste={exemple.donnees} />}
        <figure className="photo" style={{ left: 846, top: 236, width: 172, transform: 'rotate(6deg)' }}>
          <img src="/images/liste-photo.svg" alt={t('Photo de la liste de fournitures écrite à la main')} style={{ display: 'block', width: 154, height: 192, objectFit: 'cover' }} />
        </figure>
        <img className="obj s1" src={imageProduit('trombone.svg')} alt="" style={{ left: 884, top: 270, width: 30, transform: 'rotate(6deg)', zIndex: 8, '--d': '.95s' }} />
        <div className="postit wide" style={{ left: 1050, top: 470, width: 204, height: 190, transform: 'rotate(3.5deg)' }}>
          <p style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.35 }}>{t('Commandé avant 16 h, livré en 48 à 72 heures.')}</p>
          <p style={{ fontSize: 13.5, lineHeight: 1.4, color: '#2F5A4E', marginTop: 10 }}>{t('Vous payez à la réception, en espèces ou par carte.')}</p>
        </div>
        {premier && (
          <>
            <span className="pin wide" aria-hidden="true" style={{ left: 1090, top: 792, height: 112 }} />
            <Link className="tag glass wide" to={`/produits/${premier.code}`} style={{ left: 1000, top: 904, textDecoration: 'none' }}>
              <span style={{ lineHeight: 1.35 }}><b style={{ fontWeight: 600 }}>{premier.designation.split(' ').slice(0, 3).join(' ')}</b><br /><span className="mut num">{t('{prix} MAD l’unité, {n} sur la liste', { prix: mad(premier.prix_ttc), n: premier.quantite })}</span></span>
            </Link>
          </>
        )}
      </section>
      {rayons.donnees && <Classeur rayons={rayons.donnees} />}
      <LettrePro />
    </div>
  );
}
