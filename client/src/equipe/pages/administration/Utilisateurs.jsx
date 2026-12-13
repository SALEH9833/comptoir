// Utilisateurs et rôles : l'équipe, la table des droits (lue dans serveur/src/droits.js) et la fiche de la personne choisie.
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../../api.js';
import { useApi } from '../../../hooks/useApi.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { useToast } from '../../../contextes/Toast.jsx';
import { Barre } from '../../Gabarit.jsx';
import { dateCourte, dateHeure, heure, initiales } from '../../../format.js';
import { ROLE } from '../../../libelles.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import Modale from '../../../composants/Modale.jsx';
import { Avatar } from '../../../composants/Marque.jsx';
import { Champ, Interrupteur, ErreurFormulaire } from '../../../composants/Formulaire.jsx';
import { Chargement } from '../../../composants/Etats.jsx';

const PASTILLE_ROLE = { ADMIN: 'p-new', COMMERCIAL: 'p-prep', MAGASINIER: 'p-conf', COMPTABLE: 'p-late' };
const MODULES = [
  ['tableau', 'Tableau de bord'], ['commandes', 'Commandes'], ['clients', 'Clients'], ['produits', 'Produits et fournisseurs'],
  ['stock', 'Stock et approvisionnements'], ['factures', 'Factures et paiements'], ['rapports', 'Rapports et statistiques'],
  ['exports', 'Exports'], ['administration', 'Utilisateurs, journal, paramètres'],
];

/** Le niveau le plus haut d'un rôle sur un module : modifier, préparer, lire ou rien. */
function Niveau({ droits, module, role }) {
  const actions = droits[module] ?? {};
  if (actions.modifier?.includes(role)) return <span className="pl nd p-done" style={{ gap: 5 }}><Icone nom="edit" taille={13} />Modifier</span>;
  if (actions.preparer?.includes(role)) return <span className="pl nd p-prep" style={{ gap: 5 }}><Icone nom="box" taille={13} />Préparer</span>;
  if (actions.lire?.includes(role)) return <span className="pl nd p-draft" style={{ gap: 5 }}><Icone nom="eye" taille={13} />Lire</span>;
  return <span className="mut" aria-label="Aucun accès">—</span>;
}

function Invitation({ onFermer, onFait }) {
  const [d, setD] = useState({ nom: '', email: '', role: 'COMMERCIAL' });
  const [erreur, setErreur] = useState(null);
  const toast = useToast();
  async function inviter(e) {
    e.preventDefault();
    try {
      const u = await api.post('/utilisateurs', d);
      toast(`Invitation envoyée à ${u.email}`);
      onFait();
    } catch (x) { setErreur(x); }
  }
  return (
    <Modale titre="Inviter une personne" sousTitre="Elle reçoit un e-mail pour choisir son mot de passe. Le lien vaut 48 heures." onFermer={onFermer}>
      <form onSubmit={inviter} style={{ display: 'grid', gap: 14 }}>
        <ErreurFormulaire erreur={erreur?.statut === 409 ? erreur : null} />
        <Champ label="Nom" erreur={erreur?.champs?.nom}><input value={d.nom} onChange={(e) => setD({ ...d, nom: e.target.value })} autoFocus required /></Champ>
        <Champ label="E-mail professionnel" erreur={erreur?.champs?.email}><input type="email" value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} placeholder="prenom@comptoir.example" required /></Champ>
        <Champ label="Rôle"><select value={d.role} onChange={(e) => setD({ ...d, role: e.target.value })}>{Object.entries(ROLE).map(([k, r]) => <option key={k} value={k}>{r.libelle}</option>)}</select></Champ>
        <button className="btn b-ink" type="submit"><Icone nom="send" taille={16} />Envoyer l’invitation</button>
      </form>
    </Modale>
  );
}

function FichePersonne({ u, moi, onChange }) {
  const activite = useApi(`/utilisateurs/${u.id}/activite`);
  const toast = useToast();
  async function modifier(modifs) {
    try {
      await api.patch(`/utilisateurs/${u.id}`, modifs);
      toast('Compte modifié');
      onChange();
    } catch (e) { toast(e.message, 'err'); }
  }
  async function lienMotDePasse() {
    await api.post('/auth/mot-de-passe/oubli', { email: u.email, espace: 'equipe' });
    toast(`Lien envoyé à ${u.email}`);
  }
  const r = ROLE[u.role];
  return (
    <aside className="panel" aria-labelledby="fiche-u" style={{ padding: '22px 20px 18px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <Avatar texte={initiales(u.nom)} fond={r.fond} encre={r.encre} taille={56} />
        <div style={{ lineHeight: 1.3, minWidth: 0 }}><h2 id="fiche-u" style={{ fontSize: 17, fontWeight: 700 }}>{u.nom}</h2><p className="mut ell" style={{ fontSize: 13 }}>{u.email}</p></div>
      </div>
      <Champ label="Rôle" style={{ marginTop: 18 }}>
        <select value={u.role} disabled={moi} onChange={(e) => modifier({ role: e.target.value })}>{Object.entries(ROLE).map(([k, x]) => <option key={k} value={k}>{x.libelle}</option>)}</select>
      </Champ>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 14, fontSize: 14 }}>
        <span>Compte actif</span><Interrupteur petit actif={u.actif} disabled={moi} onChange={(v) => modifier({ actif: v })} label="Compte actif" />
      </div>
      <p className="mut" style={{ fontSize: 13, marginTop: 10 }}>
        {u.derniere_connexion ? `Dernière connexion le ${dateHeure(u.derniere_connexion)}.` : 'Ne s’est jamais connecté.'} Compte créé le {dateCourte(u.cree_le)}.
        {moi && ' Vous ne pouvez pas retirer vos propres droits.'}
      </p>
      <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
        <button className="btn b-paper sm" type="button" onClick={lienMotDePasse}><Icone nom="key" taille={16} />Envoyer un lien de mot de passe</button>
      </div>
      <h3 style={{ fontSize: 14, fontWeight: 650, marginTop: 22 }}>Dernières actions</h3>
      {!activite.donnees ? <Chargement /> : (
        <ul style={{ marginTop: 6 }}>
          {activite.donnees.length === 0 && <li className="mut" style={{ fontSize: 13, padding: '8px 0' }}>Aucune action enregistrée.</li>}
          {activite.donnees.slice(0, 6).map((a, i) => (
            <li key={i} style={{ display: 'flex', gap: 10, padding: '8px 0', borderTop: '1px solid rgba(28,43,75,.07)', fontSize: 13 }}>
              <span className="mut num" style={{ width: 80, flex: 'none' }}>{dateCourte(a.date_action).slice(0, 5)}, {heure(a.date_action)}</span>
              <span>{a.action.replace(/^./, (c) => c.toUpperCase())}{a.entite_code ? `, ${a.entite_code}` : ''}</span>
            </li>
          ))}
        </ul>
      )}
      <Link className="lk" to={`/equipe/journal?utilisateur=${u.id}`} style={{ marginTop: 10 }}>Tout le journal de {u.nom.split(' ')[0]}</Link>
    </aside>
  );
}

export default function Utilisateurs() {
  const liste = useApi('/utilisateurs');
  const droits = useApi('/utilisateurs/droits');
  const { utilisateur } = useEquipe();
  const [choisi, setChoisi] = useState(null);
  const [invitation, setInvitation] = useState(false);
  const personne = liste.donnees?.find((u) => u.id === (choisi ?? liste.donnees[1]?.id ?? liste.donnees[0]?.id));

  return (
    <>
      <Barre titre="Utilisateurs et rôles" sousTitre={liste.donnees ? `${liste.donnees.filter((u) => u.actif).length} personnes dans l’équipe. Chaque rôle n’ouvre que les écrans dont il a besoin.` : ' '}>
        <button className="btn b-ink sm" type="button" onClick={() => setInvitation(true)}><Icone nom="plus" taille={17} epaisseur={2} />Inviter une personne</button>
      </Barre>
      <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) 340px', gap: 16 }}>
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <section className="panel scrollx" aria-label="Équipe" style={{ padding: '16px 0 6px' }}>
            {!liste.donnees ? <Chargement /> : (
              <table className="tbl">
                <thead><tr><th>Personne</th><th>Rôle</th><th>Dernière connexion</th><th>Compte créé le</th><th>Statut</th></tr></thead>
                <tbody>
                  {liste.donnees.map((u) => (
                    <tr key={u.id} className={`clic ${u.id === personne?.id ? 'sel' : ''}`} onClick={() => setChoisi(u.id)}>
                      <td>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <Avatar texte={initiales(u.nom)} fond={ROLE[u.role].fond} encre={ROLE[u.role].encre} taille={36} />
                          <span><b style={{ fontWeight: 600 }}>{u.nom}</b><span className="sub">{u.email}</span></span>
                        </span>
                      </td>
                      <td><span className={`pl nd ${PASTILLE_ROLE[u.role]}`}>{ROLE[u.role].libelle}</span></td>
                      <td className="num">{u.derniere_connexion ? dateHeure(u.derniere_connexion) : <span className="mut">jamais</span>}</td>
                      <td className="num">{dateCourte(u.cree_le)}</td>
                      <td>{u.actif ? <Pastille classe="p-done">Actif</Pastille> : <Pastille classe="p-draft">Désactivé</Pastille>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <section className="panel scrollx" aria-labelledby="matrice" style={{ padding: '20px 0 8px' }}>
            <div style={{ padding: '0 20px 12px' }}>
              <h2 id="matrice" style={{ fontSize: 16, fontWeight: 650 }}>Ce que chaque rôle peut faire</h2>
              <p className="mut" style={{ fontSize: 13, marginTop: 2 }}>Le serveur vérifie le rôle à chaque requête : un écran masqué ne suffit pas, l’API refuse aussi. Cette table vient de serveur/src/droits.js.</p>
            </div>
            {!droits.donnees ? <Chargement /> : (
              <table className="tbl">
                <thead><tr><th>Écran</th>{Object.values(ROLE).map((r) => <th key={r.libelle}>{r.libelle}</th>)}</tr></thead>
                <tbody>
                  {MODULES.map(([m, libelle]) => (
                    <tr key={m}><td style={{ fontWeight: 500 }}>{libelle}</td>{Object.keys(ROLE).map((role) => <td key={role}><Niveau droits={droits.donnees} module={m} role={role} /></td>)}</tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
        {personne && <FichePersonne key={personne.id} u={personne} moi={personne.id === utilisateur.id} onChange={liste.recharger} />}
      </div>
      {invitation && <Invitation onFermer={() => setInvitation(false)} onFait={() => { setInvitation(false); liste.recharger(); }} />}
    </>
  );
}
