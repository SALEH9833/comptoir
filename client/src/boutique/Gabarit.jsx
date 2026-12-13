// Le gabarit de la boutique : l'en-tête (recherche, Nour, compte, Ma liste), la page, le pied de page.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { SessionClientProvider, useClient } from '../contextes/SessionClient.jsx';
import { MaListeProvider, useMaListe } from '../contextes/MaListe.jsx';
import { ToastProvider } from '../contextes/Toast.jsx';
import { useApi } from '../hooks/useApi.js';
import { mad } from '../format.js';
import Icone from '../composants/Icone.jsx';
import { Logo, Nour } from '../composants/Marque.jsx';
import NourBoutique from './NourBoutique.jsx';
import { LANGUES, LangueProvider, useLangue } from '../langue.jsx';
import '../styles/boutique.css';

const Contexte = createContext(null);
/**
 * Ouvrir Nour depuis n'importe quelle page de la boutique : const { ouvrirNour } = useBoutique();
 * ouvrirNour() ; ouvrirNour({ brouillon: 'À propos de…' }) pour préremplir la question ; ouvrirNour({ photo: true }) pour la photo d'une liste.
 */
export const useBoutique = () => useContext(Contexte);

/** Tout ce qui est commun aux pages publiques : la langue, la session client, Ma liste, les messages, Nour. */
export function EspaceBoutique() {
  return (
    <LangueProvider>
      <SessionClientProvider>
        <MaListeProvider>
          <ToastProvider>
            <Boutique />
          </ToastProvider>
        </MaListeProvider>
      </SessionClientProvider>
    </LangueProvider>
  );
}

function Boutique() {
  const [nour, setNour] = useState(null); // null : fermée ; sinon les options d'ouverture
  const ouvrirNour = useCallback((options) => setNour({ ...options, cle: Date.now() }), []);
  // La date de la boutique et les règles de livraison, chargées une fois pour toutes les pages
  const infos = useApi('/boutique/infos').donnees;
  const valeur = useMemo(() => ({ ouvrirNour, infos }), [ouvrirNour, infos]);
  const { pathname } = useLocation();
  const { langue, sens, changerLangue } = useLangue();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]); // chaque nouvelle page s'ouvre en haut
  // Une langue retirée par l'administrateur (Équipe › Paramètres) : la boutique revient au français
  useEffect(() => { if (infos?.langues && !infos.langues.includes(langue)) changerLangue('fr'); }, [infos, langue, changerLangue]);
  return (
    <Contexte.Provider value={valeur}>
      <div className="ct" lang={langue} dir={sens}>
        <Outlet />
        {nour && <NourBoutique key={nour.cle} brouillon={nour.brouillon} photo={nour.photo} onFermer={() => setNour(null)} />}
      </div>
    </Contexte.Provider>
  );
}

export function GabaritBoutique({ pied = true, enTete = true }) {
  const { pathname } = useLocation();
  return (
    <>
      {enTete && <EnTete />}
      {/* La clé change à chaque adresse : la page entre en fondu (mouvement.css, .entree-page) */}
      <div key={pathname} className="entree-page"><Outlet /></div>
      {pied && <PiedDePage />}
      <OngletsBoutique />
    </>
  );
}

/** Sur téléphone, la barre d'onglets vitrée en bas de l'écran (comme une application). */
function OngletsBoutique() {
  const { articles } = useMaListe();
  const { client } = useClient();
  const { ouvrirNour } = useBoutique();
  const { t } = useLangue();
  return (
    <nav className="onglets-boutique glass" aria-label={t('Navigation principale')}>
      <NavLink to="/" end><Icone nom="home" />{t('Accueil')}</NavLink>
      <NavLink to="/catalogue"><Icone nom="layers" />{t('Catalogue')}</NavLink>
      <button type="button" onClick={() => ouvrirNour()}><Nour taille={40} />Nour</button>
      <NavLink to="/liste">
        <span style={{ position: 'relative', display: 'flex' }}><Icone nom="list" />{articles > 0 && <span key={articles} className="num pastille-liste bond">{articles}</span>}</span>
        {t('Ma liste')}<span className="sr">, {t.p(articles, '{n} article', '{n} articles')}</span>
      </NavLink>
      <NavLink to={client ? '/compte' : '/connexion'}><Icone nom="user" />{t('Compte')}</NavLink>
    </nav>
  );
}

/** L'en-tête de la boutique. flottant : posé par-dessus le haut de la page d'accueil. */
export function EnTete({ flottant = false }) {
  const { articles } = useMaListe();
  const { client } = useClient();
  const { ouvrirNour } = useBoutique();
  const { t } = useLangue();
  const naviguer = useNavigate();
  const [texte, setTexte] = useState('');

  function chercher(e) {
    e.preventDefault();
    naviguer(texte.trim() ? `/catalogue?q=${encodeURIComponent(texte.trim())}` : '/catalogue');
  }

  return (
    <header className={`top ${flottant ? 'flottante' : ''}`}>
      <Link className="marque nl" to="/"><Logo />Comptoir</Link>
      <p className="hs mut" style={{ fontSize: 13, lineHeight: 1.3, flex: 'none' }}>{t('Fournitures de bureau')}<br />{t('et scolaires, à Safi')}</p>
      <span style={{ flex: 1 }} />
      <Link className="btn b-paper mo ib" to="/catalogue" aria-label={t('Chercher un article')} style={{ width: 44, height: 44 }}><Icone nom="search" /></Link>
      <button className="btn b-paper mo nour-mo ib" type="button" aria-label={t('Demander à Nour')} onClick={() => ouvrirNour()} style={{ width: 44, height: 44, padding: 0 }}><Nour taille={30} /></button>
      <form className="glass hs cherche" role="search" onSubmit={chercher}>
        <Icone nom="search" style={{ color: '#566778' }} />
        <input type="search" aria-label={t('Chercher un article')} placeholder={t('Chercher un article')} value={texte} onChange={(e) => setTexte(e.target.value)} />
        <button type="button" onClick={() => ouvrirNour({ brouillon: texte })} aria-label={t('Demander à Nour')} title={t('Demander à Nour')} style={{ width: 32, height: 32, border: 0, padding: 0, borderRadius: '50%', background: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
          <Nour taille={28} />
        </button>
      </form>
      <nav className="hs navp" aria-label={t('Navigation principale')}>
        <NavLink className="nl" to="/catalogue">{t('Catalogue')}</NavLink>
        <NavLink className="nl" to="/professionnels">{t('Professionnels')}</NavLink>
        <NavLink className="nl" to="/suivi">{t('Suivre une commande')}</NavLink>
      </nav>
      <div className="boutons">
        <Link className="btn b-paper ib" to={client ? '/compte' : '/connexion'} aria-label={client ? t('Mon compte, {nom}', { nom: client.nom }) : t('Se connecter')} style={{ width: 44, height: 44 }}><Icone nom="user" /></Link>
        <Link className="btn b-ink liste-btn" to="/liste" aria-label={`${t('Ma liste')}, ${t.p(articles, '{n} article', '{n} articles')}`}>
          <Icone nom="list" className="ml-icone" /><span className="ml-texte">{t('Ma liste')}</span> <span key={articles} className={`num compteur ${articles ? 'bond' : ''}`} aria-hidden="true">{articles}</span>
        </Link>
      </div>
    </header>
  );
}

/** Français · العربية · English : le choix est gardé dans le navigateur (langue.jsx). */
export function ChoixLangue({ style }) {
  const { langue, changerLangue, t } = useLangue();
  const { infos } = useBoutique();
  const proposees = Object.entries(LANGUES).filter(([code]) => !infos?.langues || infos.langues.includes(code));
  if (proposees.length < 2) return null; // le français seul : rien à choisir
  return (
    <p className="choix-langue" role="group" aria-label={t('Langue')} style={style}>
      {proposees.map(([code, l]) => (
        <button key={code} type="button" className="flink" lang={code} aria-pressed={langue === code} onClick={() => changerLangue(code)}>{l.nom}</button>
      ))}
    </p>
  );
}

function PiedDePage() {
  const naviguer = useNavigate();
  const { infos } = useBoutique();
  const { t } = useLangue();
  const [numero, setNumero] = useState('');
  return (
    <footer className="fwrap">
      <div className="foot">
        <div>
          <p style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 18, fontWeight: 700, letterSpacing: '-.01em' }}><Logo taille={28} />Comptoir</p>
          <p className="mut" style={{ marginTop: 12, maxWidth: 340 }}>{t('Comptoir prépare vos commandes à Safi et les livre partout au Maroc. Vous payez à la réception.')}</p>
          <ChoixLangue style={{ marginTop: 18 }} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); naviguer(`/suivi?numero=${encodeURIComponent(numero.trim())}`); }}>
          <label htmlFor="suivi-num" style={{ display: 'block', fontWeight: 600 }}>{t('Suivre une commande')}</label>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <input id="suivi-num" type="text" dir="ltr" placeholder={t('Par exemple Com-001206')} value={numero} onChange={(e) => setNumero(e.target.value)}
              style={{ flex: 1, minWidth: 0, height: 46, borderRadius: 12, border: '1px solid rgba(28,43,75,.2)', background: '#FBFDFD', padding: '0 14px', fontSize: 15 }} />
            <button className="btn b-ink" type="submit">{t('Suivre')}</button>
          </div>
          <p className="mut" style={{ fontSize: 13, marginTop: 8 }}>{t('Le numéro figure dans l’e-mail de confirmation.')}</p>
        </form>
        <nav aria-label={t('Aide')}>
          <ul style={{ display: 'grid', gap: 9 }}>
            <li><Link className="flink" to="/professionnels">{t('Comptes professionnels')}</Link></li>
            <li><Link className="flink" to="/livraison">{t('Livraison et retours')}</Link></li>
            <li><Link className="flink" to="/compte">{t('Mon espace client')}</Link></li>
            <li><Link className="flink" to="/equipe">{t('Espace équipe')}</Link></li>
          </ul>
        </nav>
      </div>
      <div className="mut" style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', marginTop: 48, fontSize: 13 }}>
        <p>{t('© 2026 Comptoir. Projet LP-ISIR, EST Safi.')}</p>
        <p>{t('Paiement à la livraison partout au Maroc. Livraison offerte dès {seuil} MAD.', { seuil: mad(infos?.livraison_offerte_des_ttc ?? 500, 0) })}</p>
      </div>
    </footer>
  );
}
