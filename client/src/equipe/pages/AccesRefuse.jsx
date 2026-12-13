// Affiché quand le rôle ne peut pas ouvrir la page. Le serveur refuse aussi la demande (403) :
// masquer l'écran ne suffit jamais, c'est le serveur qui protège les données.
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useEquipe } from '../../contextes/SessionEquipe.jsx';
import { api } from '../../api.js';
import { MENU } from '../menu.js';
import { ROLE } from '../../libelles.js';
import Icone from '../../composants/Icone.jsx';

export default function AccesRefuse() {
  const { utilisateur, peut } = useEquipe();
  const { pathname } = useLocation();
  const [envoye, setEnvoye] = useState(false);
  const page = MENU.flatMap((g) => g.liens).find((l) => l.chemin !== '/equipe' && pathname.startsWith(l.chemin));
  const permis = MENU.flatMap((g) => g.liens).filter((l) => peut(l.module)).slice(0, 6);

  async function demander() {
    await api.post('/notifications/demande-acces', { page: page?.libelle ?? pathname });
    setEnvoye(true);
  }

  return (
    <section className="panel" aria-labelledby="refus" style={{ maxWidth: 620, margin: '70px auto 0', padding: '34px 38px 26px', borderRadius: 28 }}>
      <span style={{ width: 52, height: 52, borderRadius: 16, background: '#F7E1E7', color: '#943457', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icone nom="lock" taille={24} />
      </span>
      <h1 id="refus" className="disp" style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-.03em', lineHeight: 1.15, marginTop: 18 }}>
        {page ? `La page ${page.libelle} ne fait pas partie de votre rôle` : 'Cette page ne fait pas partie de votre rôle'}
      </h1>
      <p style={{ fontSize: 15, marginTop: 10 }}>
        Votre rôle, <b>{ROLE[utilisateur.role].libelle.toLowerCase()}</b>, ne donne pas accès à cette page. Le serveur refuse aussi la demande : ce n’est pas une panne.
      </p>
      <p style={{ display: 'flex', gap: 8, marginTop: 20, flexWrap: 'wrap' }}>
        <Link className="btn b-ink sm" to="/equipe">Retour au tableau de bord</Link>
        <button className="btn b-paper sm" type="button" onClick={demander} disabled={envoye}>
          <Icone nom={envoye ? 'check' : 'mail'} taille={16} />{envoye ? 'Demande envoyée' : 'Demander l’accès à l’administrateur'}
        </button>
      </p>
      <h2 style={{ fontSize: 14, fontWeight: 650, marginTop: 26 }}>Ce que vous pouvez ouvrir</h2>
      <ul style={{ marginTop: 6 }}>
        {permis.map((l) => (
          <li key={l.chemin}>
            <Link to={l.chemin} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 4px', borderTop: '1px solid rgba(28,43,75,.07)', textDecoration: 'none', fontSize: 14.5 }}>
              <Icone nom={l.icone} style={{ color: '#3B4C5A' }} />{l.libelle}<Icone nom="chev" taille={16} style={{ marginLeft: 'auto', color: '#566778' }} />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mut" style={{ fontSize: 12.5, marginTop: 14 }}>Erreur 403.</p>
    </section>
  );
}
