// Mon profil : mes coordonnées, mon mot de passe, ce que je reçois par e-mail, la déconnexion.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../api.js';
import { useApi } from '../../hooks/useApi.js';
import { useEquipe } from '../../contextes/SessionEquipe.jsx';
import { useToast } from '../../contextes/Toast.jsx';
import { Barre } from '../Gabarit.jsx';
import { dateHeure, initiales } from '../../format.js';
import { ROLE } from '../../libelles.js';
import Icone from '../../composants/Icone.jsx';
import { Avatar } from '../../composants/Marque.jsx';
import { Champ, Interrupteur, ErreurFormulaire } from '../../composants/Formulaire.jsx';
import { Chargement } from '../../composants/Etats.jsx';

const TYPES = [['COMMANDE', 'Nouvelles commandes web'], ['DEMANDE_PRO', 'Demandes de compte pro'], ['FACTURE', 'Factures en retard'], ['STOCK', 'Alertes de stock'], ['NOUR', 'Propositions de Nour'], ['SYSTEME', 'Demandes d’accès et système']];

export default function Profil() {
  const { donnees: moi, recharger } = useApi('/profil');
  const { deconnexion } = useEquipe();
  const toast = useToast();
  const naviguer = useNavigate();
  const [coord, setCoord] = useState({ email: '', telephone: '' });
  const [mdp, setMdp] = useState({ actuel: '', nouveau: '', confirmation: '' });
  const [erreurCoord, setErreurCoord] = useState(null);
  const [erreurMdp, setErreurMdp] = useState(null);
  const [emails, setEmails] = useState([]);

  useEffect(() => {
    if (!moi) return;
    setCoord({ email: moi.email, telephone: moi.telephone ?? '' });
    setEmails(moi.preferences?.email ?? []);
  }, [moi]);

  if (!moi) return <Chargement />;
  const role = ROLE[moi.role];

  async function enregistrerCoord(e) {
    e.preventDefault();
    setErreurCoord(null);
    try { await api.put('/profil', coord); toast('Coordonnées enregistrées'); recharger(); } catch (x) { setErreurCoord(x); }
  }
  async function changerMdp(e) {
    e.preventDefault();
    setErreurMdp(null);
    if (mdp.nouveau !== mdp.confirmation) return setErreurMdp({ champs: { confirmation: 'Les deux mots de passe ne sont pas identiques.' } });
    try {
      await api.put('/profil/mot-de-passe', { actuel: mdp.actuel, nouveau: mdp.nouveau });
      toast('Mot de passe changé');
      setMdp({ actuel: '', nouveau: '', confirmation: '' });
    } catch (x) { setErreurMdp(x); }
  }
  async function basculer(type, actif) {
    const suite = actif ? [...emails, type] : emails.filter((t) => t !== type);
    setEmails(suite);
    await api.put('/profil/preferences', { email: suite });
  }

  return (
    <>
      <Barre titre="Mon profil" sousTitre={moi.derniere_connexion ? `Dernière connexion le ${dateHeure(moi.derniere_connexion)}.` : undefined} />
      <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 16 }}>
        <div style={{ display: 'grid', gap: 16 }}>
          <form className="panel" onSubmit={enregistrerCoord} style={{ padding: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <Avatar texte={initiales(moi.nom)} fond={role.fond} encre={role.encre} taille={64} />
              <div style={{ lineHeight: 1.3 }}><h2 style={{ fontSize: 19, fontWeight: 700 }}>{moi.nom}</h2><p className="mut" style={{ fontSize: 13.5 }}>{role.libelle}. Le rôle se change dans Utilisateurs, par l’administrateur.</p></div>
            </div>
            <ErreurFormulaire erreur={erreurCoord?.champs ? null : erreurCoord} style={{ marginTop: 16 }} />
            <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 14, marginTop: 20 }}>
              <Champ label="E-mail" erreur={erreurCoord?.champs?.email}><input type="email" value={coord.email} onChange={(e) => setCoord({ ...coord, email: e.target.value })} /></Champ>
              <Champ label="Téléphone" erreur={erreurCoord?.champs?.telephone}><input type="tel" className="num" value={coord.telephone} onChange={(e) => setCoord({ ...coord, telephone: e.target.value })} /></Champ>
            </div>
            <button className="btn b-paper sm" type="submit" style={{ marginTop: 16 }}>Enregistrer</button>
          </form>
          <form className="panel" onSubmit={changerMdp} style={{ padding: 22 }}>
            <h2 style={{ fontSize: 16, fontWeight: 650 }}>Changer de mot de passe</h2>
            <div style={{ display: 'grid', gap: 12, marginTop: 14 }}>
              <Champ label="Mot de passe actuel" erreur={erreurMdp?.champs?.actuel}><input type="password" autoComplete="current-password" value={mdp.actuel} onChange={(e) => setMdp({ ...mdp, actuel: e.target.value })} /></Champ>
              <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 12 }}>
                <Champ label="Nouveau" erreur={erreurMdp?.champs?.nouveau} aide="8 caractères au moins, dont un chiffre"><input type="password" autoComplete="new-password" value={mdp.nouveau} onChange={(e) => setMdp({ ...mdp, nouveau: e.target.value })} /></Champ>
                <Champ label="Une seconde fois" erreur={erreurMdp?.champs?.confirmation}><input type="password" autoComplete="new-password" value={mdp.confirmation} onChange={(e) => setMdp({ ...mdp, confirmation: e.target.value })} /></Champ>
              </div>
            </div>
            <button className="btn b-ink sm" type="submit" style={{ marginTop: 16 }} disabled={!mdp.actuel || !mdp.nouveau}>Changer le mot de passe</button>
          </form>
        </div>
        <div style={{ display: 'grid', gap: 16 }}>
          <section className="panel scrollx" style={{ padding: '20px 0 8px' }}>
            <div style={{ padding: '0 22px 8px' }}><h2 style={{ fontSize: 16, fontWeight: 650 }}>Ce que je reçois</h2><p className="mut" style={{ fontSize: 13, marginTop: 2 }}>La cloche montre tout ce qui concerne votre rôle ; l’e-mail, seulement ce que vous cochez.</p></div>
            <table className="tbl">
              <thead><tr><th>Événement</th><th className="r">Application</th><th className="r">E-mail</th></tr></thead>
              <tbody>
                {TYPES.map(([type, libelle]) => (
                  <tr key={type}>
                    <td>{libelle}</td>
                    <td className="r"><span className="mut" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13 }}><Icone nom="check" taille={14} epaisseur={2.2} />Toujours</span></td>
                    <td className="r"><Interrupteur petit actif={emails.includes(type)} label={`${libelle}, par e-mail`} onChange={(v) => basculer(type, v)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="panel" style={{ padding: '20px 22px' }}>
            <h2 style={{ fontSize: 16, fontWeight: 650 }}>Session</h2>
            <p className="mut" style={{ fontSize: 13.5, marginTop: 6 }}>La session dure 10 heures. Elle tient dans un cookie que le JavaScript de la page ne peut pas lire (httpOnly).</p>
            <button className="btn b-rose sm" type="button" style={{ marginTop: 14 }} onClick={async () => { await deconnexion(); naviguer('/equipe/connexion'); }}><Icone nom="logout" taille={16} />Se déconnecter</button>
          </section>
        </div>
      </div>
    </>
  );
}
