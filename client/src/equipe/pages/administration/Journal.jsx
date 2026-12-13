// Le journal d'activité : qui a fait quoi, et quand. Les propositions de Nour y figurent aussi, confirmées ou non.
// Le journal ne se modifie pas : chaque route du serveur y écrit avec journaliser() (services/suivi.js).
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { avecParametres } from '../../../api.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAttente } from '../../../hooks/useAttente.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { useGabarit, Barre } from '../../Gabarit.jsx';
import { heure, jourLong, jourRelatif, cleJour, initiales } from '../../../format.js';
import { ROLE } from '../../../libelles.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import { Avatar, Nour } from '../../../composants/Marque.jsx';
import { Chargement, Vide } from '../../../composants/Etats.jsx';

const ENTITE = { commande: 'Commande', bon_commande: 'Approvisionnement', facture: 'Facture', stock: 'Stock', produit: 'Produit', nour: 'Nour', session: 'Connexion', client: 'Client', utilisateur: 'Utilisateur', parametre: 'Paramètres', export: 'Export' };
const OUTIL = {
  signaler_alertes: 'a vérifié le stock', remplir_liste: 'a rempli une liste', preparer_bon_approvisionnement: 'a préparé des bons de commande',
  creer_brouillon_commande: 'a préparé un brouillon de commande', envoyer_relance: 'a préparé des relances',
};
const FILTRES = [['tout', 'Tout'], ['equipe', 'Équipe'], ['nour', 'Nour'], ['boutique', 'Boutique'], ['systeme', 'Système']];

export default function Journal() {
  const [params] = useSearchParams();
  const [texte, setTexte] = useState('');
  const [filtre, setFiltre] = useState('tout');
  const [sessions, setSessions] = useState(false);
  const q = useAttente(texte);
  const utilisateurId = params.get('utilisateur');
  const { donnees } = useApi(avecParametres('/journal', { q, utilisateur: utilisateurId, sessions: sessions ? '1' : '' }));
  const equipe = useApi('/utilisateurs');
  const { peut } = useEquipe();
  const { compteurs } = useGabarit();
  const personnes = Object.fromEntries((equipe.donnees ?? []).map((u) => [u.nom.split(' ')[0], u]));

  // On mélange les événements et les actions de Nour, puis on les range par jour.
  const jours = useMemo(() => {
    if (!donnees) return [];
    const evts = donnees.evenements.filter((e) => e.acteur !== 'Nour').map((e) => ({ ...e, type: e.acteur === 'Boutique' ? 'boutique' : e.acteur === 'Système' ? 'systeme' : 'equipe' }));
    const nour = utilisateurId ? [] : donnees.nour.map((n) => ({
      date_action: n.date_action, acteur: 'Nour', action: OUTIL[n.outil] ?? n.outil, entite: 'nour', type: 'nour', statut: n.statut,
      details: `Pour ${n.utilisateur ? n.utilisateur.split(' ')[0] : n.client ?? 'un visiteur'} : « ${n.demande} »${n.resultat ? `, ${n.resultat.toLowerCase()}` : ''}`,
    }));
    const tous = [...evts, ...nour].filter((e) => filtre === 'tout' || e.type === filtre)
      .filter((e) => !q || e.type !== 'nour' || e.details.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => new Date(b.date_action) - new Date(a.date_action));
    return [...Map.groupBy(tous, (e) => cleJour(e.date_action))];
  }, [donnees, filtre, q, utilisateurId]);

  const enAttente = donnees?.nour.filter((n) => n.statut === 'PROPOSEE') ?? [];
  const avatar = (e) => {
    if (e.acteur === 'Nour') return <Nour taille={34} />;
    const u = personnes[e.acteur];
    if (u) return <Avatar texte={initiales(u.nom)} fond={ROLE[u.role].fond} encre={ROLE[u.role].encre} />;
    return <span className="av" style={{ width: 34, height: 34, background: '#E6ECEF', color: '#4C5D69' }}><Icone nom={e.acteur === 'Boutique' ? 'globe' : 'settings'} taille={16} /></span>;
  };

  return (
    <>
      <Barre titre="Journal d’activité" sousTitre="Qui a fait quoi, et quand. Les propositions de Nour y figurent aussi, confirmées ou non.">
        {peut('exports') && <a className="btn b-paper sm" href="/api/exports/journal?format=xlsx" download><Icone nom="download" taille={17} />Exporter</a>}
      </Barre>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        <span className="in" style={{ width: 260, height: 38 }}><Icone nom="search" taille={17} style={{ color: '#566778' }} /><input type="search" aria-label="Chercher dans le journal" placeholder="Numéro, client ou personne" value={texte} onChange={(e) => setTexte(e.target.value)} /></span>
        {FILTRES.map(([v, t]) => <button key={v} className={`btn xs ${filtre === v ? 'b-ink' : 'b-paper'}`} type="button" aria-pressed={filtre === v} onClick={() => setFiltre(v)}>{t}</button>)}
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, marginLeft: 'auto' }}><input type="checkbox" checked={sessions} onChange={(e) => setSessions(e.target.checked)} />Afficher les connexions</label>
        {utilisateurId && <Link className="btn b-paper xs" to="/equipe/journal">Toute l’équipe</Link>}
      </div>

      <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: 16 }}>
        <section className="panel" aria-label="Événements" style={{ padding: '4px 0 8px' }}>
          {!donnees ? <Chargement /> : jours.length === 0 ? <Vide icone="journal" titre="Rien dans le journal pour ces filtres" /> : jours.map(([jour, evts]) => {
            const relatif = jourRelatif(jour, compteurs?.aujourdhui);
            return (
              <div key={jour}>
                <p className="mut" style={{ fontSize: 13, fontWeight: 600, padding: '14px 20px 8px' }}>
                  {relatif === 'Aujourd’hui' || relatif === 'Hier' ? `${relatif}, ${jourLong(jour).replace(/ \d{4}$/, '')}` : jourLong(jour).replace(/^./, (c) => c.toUpperCase())}
                </p>
                <ul>
                  {evts.map((e, i) => (
                    <li key={i} style={{ display: 'flex', gap: 14, padding: '13px 20px', borderTop: '1px solid rgba(28,43,75,.07)' }}>
                      <span className="mut num" style={{ width: 42, flex: 'none', fontSize: 13, paddingTop: 7 }}>{heure(e.date_action)}</span>
                      {avatar(e)}
                      <span style={{ flex: 1, minWidth: 0, lineHeight: 1.4 }}>
                        <span style={{ display: 'block', fontSize: 14 }}>
                          <b style={{ fontWeight: 650 }}>{{ Boutique: 'La boutique en ligne', Système: 'Le système' }[e.acteur] ?? e.acteur}</b> {e.action}
                          {e.entite_code && <span className="ch num" style={{ marginLeft: 6 }}>{e.entite_code}</span>}
                        </span>
                        {e.details && <span className="mut" style={{ display: 'block', fontSize: 13 }}>{e.details}</span>}
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
                        {e.statut === 'CONFIRMEE' && <Pastille classe="p-done">Confirmée</Pastille>}
                        {e.statut === 'PROPOSEE' && <Pastille classe="p-new">En attente</Pastille>}
                        {e.statut === 'ANNULEE' && <Pastille classe="p-draft">Écartée</Pastille>}
                        <span className="ch wide">{ENTITE[e.entite] ?? e.entite}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
        <aside style={{ display: 'grid', gap: 16 }}>
          <section className="panel" style={{ padding: '18px 20px 12px' }}>
            <h2 style={{ fontSize: 15, fontWeight: 650 }}>Propositions de Nour en attente</h2>
            <ul style={{ marginTop: 6 }}>
              {enAttente.length === 0 && <li className="mut" style={{ fontSize: 13, padding: '8px 0' }}>Aucune proposition en attente.</li>}
              {enAttente.map((n) => (
                <li key={n.id} style={{ padding: '10px 0', borderTop: '1px solid rgba(28,43,75,.07)' }}>
                  <p style={{ fontSize: 13.5, fontWeight: 600 }}>{(OUTIL[n.outil] ?? n.outil).replace(/^a /, '').replace(/^./, (c) => c.toUpperCase())}</p>
                  <p className="mut" style={{ fontSize: 12.5 }}>{jourRelatif(n.date_action, compteurs?.aujourdhui).toLowerCase()}, {heure(n.date_action)}, pour {n.utilisateur ?? n.client ?? 'un visiteur de la boutique'}</p>
                </li>
              ))}
            </ul>
          </section>
          <section className="panel" style={{ padding: '18px 20px' }}>
            <h2 style={{ fontSize: 15, fontWeight: 650 }}>Conservation</h2>
            <p className="mut" style={{ fontSize: 13, marginTop: 6 }}>Le serveur ajoute une ligne à chaque action ; aucune route ne permet d’en modifier ou d’en supprimer une, pas même pour l’administrateur.</p>
          </section>
        </aside>
      </div>
    </>
  );
}
