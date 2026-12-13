// Les notifications de l'équipe : pour mon rôle, pour moi, ou pour tout le monde.
import { Link, useNavigate } from 'react-router';
import { api } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import { useEquipe } from '../contextes/SessionEquipe.jsx';
import { useGabarit } from './Gabarit.jsx';
import { heure, jourRelatif } from '../format.js';
import { ROLE } from '../libelles.js';
import Icone from '../composants/Icone.jsx';
import { Chargement } from '../composants/Etats.jsx';

const PICTO = {
  COMMANDE: ['orders', 'p-new'], STOCK: ['layers', 'p-warn'], FACTURE: ['invoice', 'p-late'],
  NOUR: ['chat', 'p-conf'], DEMANDE_PRO: ['user', 'p-prep'], SYSTEME: ['settings', 'p-draft'],
};

export default function Notifications({ onFermer }) {
  const { donnees, recharger } = useApi('/notifications');
  const { utilisateur } = useEquipe();
  const { compteurs, rechargerCompteurs } = useGabarit();
  const naviguer = useNavigate();

  async function toutLire() {
    await api.post('/notifications/lues');
    recharger();
    rechargerCompteurs();
  }

  async function ouvrir(n) {
    if (!n.lue) await api.post(`/notifications/${n.id}/lue`);
    rechargerCompteurs();
    onFermer();
    if (n.lien) naviguer(n.lien);
  }

  return (
    <>
      <div style={{ position: 'fixed', inset: 0, zIndex: 110 }} onMouseDown={onFermer} aria-hidden="true" />
      <div role="dialog" aria-labelledby="titre-notif" className="flottant" style={{ top: 82, right: 24, width: 400, maxWidth: 'calc(100vw - 32px)', overflow: 'hidden' }}>
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '16px 16px 12px' }}>
          <h2 id="titre-notif" style={{ fontSize: 16, fontWeight: 700 }}>
            Notifications {donnees?.non_lues > 0 && <span className="pl nd p-new" style={{ height: 22, fontSize: 12, marginLeft: 4 }}>{donnees.non_lues} nouvelles</span>}
          </h2>
          {donnees?.non_lues > 0 && <button className="lk" type="button" style={{ fontSize: 13 }} onClick={toutLire}>Tout marquer comme lu</button>}
        </header>
        {!donnees ? <Chargement /> : (
          <ul style={{ maxHeight: '60vh', overflowY: 'auto' }}>
            {donnees.notifications.length === 0 && <li className="vide">Rien de nouveau.</li>}
            {donnees.notifications.map((n) => {
              const [icone, classe] = PICTO[n.type] ?? PICTO.SYSTEME;
              const quand = jourRelatif(n.date_notif, compteurs?.aujourdhui);
              return (
                <li key={n.id}>
                  <button type="button" onClick={() => ouvrir(n)} style={{ display: 'flex', gap: 12, width: '100%', padding: '12px 16px', border: 0, borderTop: '1px solid rgba(28,43,75,.07)', textAlign: 'left', background: n.lue ? 'transparent' : 'rgba(225,238,251,.45)' }}>
                    <span className={`pl nd ${classe}`} style={{ width: 34, height: 34, padding: 0, justifyContent: 'center', borderRadius: 10, flex: 'none' }}><Icone nom={icone} taille={17} /></span>
                    <span style={{ flex: 1, minWidth: 0, lineHeight: 1.35 }}>
                      <b style={{ display: 'block', fontSize: 14, fontWeight: n.lue ? 500 : 650 }}>{n.titre}</b>
                      {n.texte && <span className="mut" style={{ fontSize: 12.5 }}>{n.texte}</span>}
                    </span>
                    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                      <span className="mut num" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{quand === 'Aujourd’hui' ? heure(n.date_notif) : `${quand.toLowerCase()}, ${heure(n.date_notif)}`}</span>
                      {!n.lue && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#2B6CB0' }} />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <footer style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderTop: '1px solid rgba(28,43,75,.07)', fontSize: 13 }}>
          <Link className="lk" to="/equipe/profil" onClick={onFermer}>Choisir ce que je reçois</Link>
          <span className="mut">Pour {utilisateur.nom.split(' ')[0]}, {ROLE[utilisateur.role].libelle.toLowerCase()}</span>
        </footer>
      </div>
    </>
  );
}
