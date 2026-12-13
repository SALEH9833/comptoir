// Le gabarit de l'espace équipe : la barre latérale, la page (Outlet), Nour, la recherche et les notifications.
import { Suspense, createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router';
import { SessionEquipeProvider, useEquipe } from '../contextes/SessionEquipe.jsx';
import { ToastProvider } from '../contextes/Toast.jsx';
import { useApi } from '../hooks/useApi.js';
import { dernierChangement, signalerChangement } from '../direct.js';
import { MENU, ONGLETS_TELEPHONE } from './menu.js';
import { ROLE } from '../libelles.js';
import { initiales } from '../format.js';
import Icone from '../composants/Icone.jsx';
import { Avatar, Logo, Nour } from '../composants/Marque.jsx';
import { Chargement } from '../composants/Etats.jsx';
import NourPanneau from './NourPanneau.jsx';
import Recherche from './Recherche.jsx';
import Notifications from './Notifications.jsx';
import AccesRefuse from './pages/AccesRefuse.jsx';
import '../styles/equipe.css';

const Contexte = createContext(null);
/** Ce que les pages de l'équipe partagent : les compteurs du menu et l'ouverture des panneaux. */
export const useGabarit = () => useContext(Contexte);

/** /equipe/* : la session équipe enveloppe la page de connexion et le back-office. */
export function EspaceEquipe() {
  return (
    <SessionEquipeProvider>
      <ToastProvider>
        <div className="ct">
          <Suspense fallback={<Chargement />}>
            <Outlet />
          </Suspense>
        </div>
      </ToastProvider>
    </SessionEquipeProvider>
  );
}

export function GabaritEquipe() {
  const { utilisateur, peut } = useEquipe();
  const { pathname } = useLocation();
  const compteurs = useApi(utilisateur ? '/stats/compteurs' : null);
  const [panneau, setPanneau] = useState(null); // 'nour' | 'recherche' | 'notifications' | 'menu' | null

  const basculer = useCallback((nom) => setPanneau((p) => (p === nom ? null : nom)), []);
  const fermer = useCallback(() => setPanneau(null), []);

  // ⌘K : recherche ; ⌘J : Nour ; Échap : tout fermer
  useEffect(() => {
    const touche = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); basculer('recherche'); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); basculer('nour'); }
      if (e.key === 'Escape') fermer();
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [basculer, fermer]);

  // En changeant de page, on ferme la recherche, les notifications et le menu du téléphone (Nour reste ouverte).
  useEffect(() => { setPanneau((p) => (p === 'nour' ? p : null)); }, [pathname]);

  // Le serveur bouge aussi sans nous : une commande web arrive, une collègue confirme, Nour prépare des bons.
  // Toutes les 20 secondes, on relit les compteurs ; s'ils ont changé, les données affichées se rechargent.
  const { recharger: rechargerCompteurs } = compteurs;
  useEffect(() => {
    if (!utilisateur) return undefined;
    const id = setInterval(() => { if (document.visibilityState === 'visible') rechargerCompteurs(); }, 20_000);
    return () => clearInterval(id);
  }, [utilisateur, rechargerCompteurs]);
  const empreinte = useRef(null);
  useEffect(() => {
    if (!compteurs.donnees) return;
    const e = JSON.stringify(compteurs.donnees);
    // Un changement venu d'ailleurs (pas de notre dernière action, déjà rechargée) : on rafraîchit l'écran
    if (empreinte.current && empreinte.current !== e && Date.now() - dernierChangement() > 3000) signalerChangement({ local: true, source: 'serveur' });
    empreinte.current = e;
  }, [compteurs.donnees]);

  if (utilisateur === undefined) return <Chargement texte="Ouverture de votre session…" />;
  if (utilisateur === null) return <Navigate to="/equipe/connexion" replace state={{ depuis: pathname }} />;

  const valeur = { compteurs: compteurs.donnees, rechargerCompteurs: compteurs.recharger, basculer, fermer, panneau };
  return (
    <Contexte.Provider value={valeur}>
      <div className="shell">
        <BarreLaterale compteurs={compteurs.donnees} peut={peut} utilisateur={utilisateur} onRecherche={() => basculer('recherche')} />
        <main className={`main ${panneau === 'nour' ? 'avec-panneau' : ''}`}>
          <Suspense fallback={<Chargement />}>
            <div key={pathname} className="entree-page"><Outlet /></div>
          </Suspense>
        </main>
      </div>
      <OngletsTelephone utilisateur={utilisateur} onPlus={() => basculer('menu')} />
      {panneau === 'menu' && <MenuTelephone peut={peut} compteurs={compteurs.donnees} onFermer={fermer} utilisateur={utilisateur} />}
      {panneau === 'nour' && <NourPanneau onFermer={fermer} />}
      {panneau === 'recherche' && <Recherche onFermer={fermer} />}
      {panneau === 'notifications' && <Notifications onFermer={fermer} />}
    </Contexte.Provider>
  );
}

function LiensMenu({ peut, compteurs }) {
  return MENU.map(({ groupe, liens }) => {
    const visibles = liens.filter((l) => peut(l.module));
    if (!visibles.length) return null;
    return (
      <div key={groupe}>
        <p className="grp">{groupe}</p>
        {visibles.map((l) => (
          <NavLink key={l.chemin} to={l.chemin} end={l.fin} className="it">
            <Icone nom={l.icone} />{l.libelle}
            {l.pastille && compteurs?.[l.pastille] > 0 && <span key={compteurs[l.pastille]} className={`bd ${l.ton} bond`}>{compteurs[l.pastille]}</span>}
          </NavLink>
        ))}
      </div>
    );
  });
}

function BarreLaterale({ compteurs, peut, utilisateur, onRecherche }) {
  const role = ROLE[utilisateur.role];
  return (
    <nav className="sb" aria-label="Espace équipe">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 6px 0 8px' }}>
        <Logo taille={28} />
        <p style={{ fontSize: 17, fontWeight: 700, letterSpacing: '-.02em' }}>Comptoir</p>
        <span className="mut" style={{ fontSize: 12.5, marginLeft: 'auto' }}>Équipe</span>
      </div>
      <button type="button" className="cherche" onClick={onRecherche}>
        <Icone nom="search" taille={17} />Rechercher<span className="kbd" style={{ marginLeft: 'auto' }}>⌘K</span>
      </button>
      <div className="sbn liens"><LiensMenu peut={peut} compteurs={compteurs} /></div>
      <Link to="/equipe/profil" className="moi">
        <Avatar texte={initiales(utilisateur.nom)} fond={role.fond} encre={role.encre} />
        <span style={{ lineHeight: 1.25, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 14, fontWeight: 600 }}>{utilisateur.nom}</span>
          <span className="mut" style={{ display: 'block', fontSize: 12.5 }}>{role.libelle}</span>
        </span>
        <Icone nom="chev" taille={16} style={{ marginLeft: 'auto', color: '#566778' }} />
      </Link>
    </nav>
  );
}

function OngletsTelephone({ utilisateur, onPlus }) {
  const onglets = ONGLETS_TELEPHONE[utilisateur.role] ?? ONGLETS_TELEPHONE.AUTRES;
  return (
    <nav className="onglets-bas" aria-label="Navigation équipe">
      {onglets.map((o) => (
        <NavLink key={o.chemin} to={o.chemin} end={o.fin}><Icone nom={o.icone} taille={24} />{o.libelle}</NavLink>
      ))}
      <button type="button" onClick={onPlus}><Icone nom="more" taille={24} />Plus</button>
    </nav>
  );
}

function MenuTelephone({ peut, compteurs, onFermer, utilisateur }) {
  return (
    <div className="voile" onMouseDown={(e) => e.target === e.currentTarget && onFermer()} style={{ alignItems: 'flex-end' }}>
      <nav className="modale" aria-label="Menu" style={{ display: 'flex', flexDirection: 'column', maxHeight: '86vh', width: 560, padding: '16px 14px 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Avatar texte={initiales(utilisateur.nom)} fond={ROLE[utilisateur.role].fond} encre={ROLE[utilisateur.role].encre} />
          <Link to="/equipe/profil" style={{ fontWeight: 650, textDecoration: 'none' }}>{utilisateur.nom}</Link>
          <button type="button" className="btn b-ghost ib" onClick={onFermer} aria-label="Fermer le menu" style={{ marginLeft: 'auto', width: 34, height: 34 }}><Icone nom="x" taille={17} /></button>
        </div>
        <div className="liens" style={{ marginTop: 6, overflowY: 'auto' }}><LiensMenu peut={peut} compteurs={compteurs} /></div>
      </nav>
    </div>
  );
}

/**
 * La barre de titre d'une page : fil d'Ariane, titre, sous-titre, puis Nour, les notifications et les actions de la page.
 * <Barre titre="Commandes" sousTitre="…" fil={[['Commandes', '/equipe/commandes'], ['Com-001205']]}>{boutons}</Barre>
 */
export function Barre({ titre, sousTitre, fil, children }) {
  const { compteurs, basculer } = useGabarit();
  return (
    <div className="tb">
      <div style={{ minWidth: 0 }}>
        {fil && (
          <p className="crumb">
            {fil.map(([texte, lien], i) => (
              <span key={texte} style={{ display: 'contents' }}>
                {i > 0 && <span aria-hidden="true">/</span>}
                {lien ? <Link to={lien}>{texte}</Link> : <span>{texte}</span>}
              </span>
            ))}
          </p>
        )}
        <h1 className="disp">{titre}</h1>
        {sousTitre && <p className="mut" style={{ fontSize: 14.5, marginTop: 6 }}>{sousTitre}</p>}
      </div>
      <div className="actions">
        <button type="button" className="nourb glass" onClick={() => basculer('nour')}><Nour taille={28} />Nour<span className="kbd">⌘J</span></button>
        <button type="button" className="btn b-paper ib" aria-label={`Notifications${compteurs?.notifications ? `, ${compteurs.notifications} non lues` : ''}`} onClick={() => basculer('notifications')} style={{ position: 'relative' }}>
          <Icone nom="bell" />
          {compteurs?.notifications > 0 && <span style={{ position: 'absolute', top: 9, right: 10, width: 8, height: 8, borderRadius: '50%', background: '#2BAA8A', boxShadow: '0 0 0 2px #FBFDFD' }} />}
        </button>
        {children}
      </div>
    </div>
  );
}

/** Affiche la page seulement si le rôle a le droit ; sinon l'écran « Accès refusé ». */
export function Protege({ module, action = 'lire', children }) {
  const { peut } = useEquipe();
  return peut(module, action) ? children : <AccesRefuse />;
}
