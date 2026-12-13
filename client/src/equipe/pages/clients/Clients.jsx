// La liste des clients : recherche, filtre par type, chiffre d'affaires, encours.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useApi } from '../../../hooks/useApi.js';
import { useFiltres } from '../../../hooks/useFiltres.js';
import { useAttente } from '../../../hooks/useAttente.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { avecParametres } from '../../../api.js';
import { Barre } from '../../Gabarit.jsx';
import { mad, dateCourte, initiales } from '../../../format.js';
import { TYPE_CLIENT } from '../../../libelles.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import Pagination from '../../../composants/Pagination.jsx';
import { Avatar } from '../../../composants/Marque.jsx';
import { Erreur, Chargement, Vide } from '../../../composants/Etats.jsx';

export default function Clients() {
  const [f, changer] = useFiltres({ page: '1', tri: 'derniere' });
  const [texte, setTexte] = useState(f.q ?? '');
  const q = useAttente(texte);
  useEffect(() => { if (q !== (f.q ?? '')) changer({ q }); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const { donnees, erreur, recharger } = useApi(avecParametres('/clients', { ...f, par: 20 }));
  const demandes = useApi('/clients/demandes/pro');
  const { peut } = useEquipe();
  const naviguer = useNavigate();
  const tous = donnees ? Object.values(donnees.parType).reduce((s, n) => s + n, 0) : 0;
  const enAttente = demandes.donnees?.filter((d) => d.statut === 'NOUVELLE') ?? [];

  return (
    <>
      <Barre titre="Clients" sousTitre={donnees ? `${mad(tous, 0)} clients.` : ' '}>
        {peut('exports') && <Link className="btn b-paper sm" to="/equipe/exports"><Icone nom="download" taille={17} />Exporter</Link>}
        {peut('clients', 'modifier') && <Link className="btn b-ink sm" to="/equipe/clients/nouveau"><Icone nom="plus" taille={17} epaisseur={2} />Nouveau client</Link>}
      </Barre>

      {enAttente.length > 0 && peut('clients', 'modifier') && (
        <section className="panel" style={{ padding: '14px 18px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <span className="pl nd p-new" style={{ width: 38, height: 38, padding: 0, justifyContent: 'center', borderRadius: 11 }}><Icone nom="school" taille={19} /></span>
          <p style={{ flex: 1, minWidth: 220, fontSize: 14 }}><b>{enAttente.length} demande{enAttente.length > 1 ? 's' : ''} de compte pro</b> <span className="mut">reçue{enAttente.length > 1 ? 's' : ''} par la boutique : {enAttente.slice(0, 3).map((d) => d.raison_sociale).join(', ')}</span></p>
          {enAttente.slice(0, 3).map((d) => <Link key={d.id} className="btn b-paper xs" to={`/equipe/clients/nouveau?demande=${d.id}`}>Créer {d.raison_sociale.split(' ').slice(0, 3).join(' ')}</Link>)}
        </section>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        <span className="in" style={{ width: 260, maxWidth: '100%', height: 38 }}>
          <Icone nom="search" taille={17} style={{ color: '#566778' }} />
          <input type="search" aria-label="Chercher un client" placeholder="Nom, code, ville ou ICE" value={texte} onChange={(e) => setTexte(e.target.value)} />
        </span>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} role="group" aria-label="Type de client">
          <button className={`btn xs ${!f.type ? 'b-ink' : 'b-paper'}`} type="button" aria-pressed={!f.type} onClick={() => changer({ type: '' })}>Tous <span className="num" style={{ opacity: 0.65 }}>{tous}</span></button>
          {Object.entries(TYPE_CLIENT).map(([code, t]) => (
            <button key={code} className={`btn xs ${f.type === code ? 'b-ink' : 'b-paper'}`} type="button" aria-pressed={f.type === code} onClick={() => changer({ type: code })}>
              {t.libelle} <span className="num" style={{ opacity: 0.65 }}>{donnees?.parType[code] ?? 0}</span>
            </button>
          ))}
        </div>
        <select className="choix" aria-label="Trier" value={f.tri} onChange={(e) => changer({ tri: e.target.value })} style={{ marginLeft: 'auto' }}>
          <option value="derniere">Dernière commande</option><option value="ca">Chiffre d’affaires</option><option value="nom">Nom</option>
        </select>
      </div>

      <Erreur erreur={erreur} recharger={recharger} />
      <section className="panel scrollx" aria-label="Liste des clients" style={{ padding: '16px 0 0' }}>
        {!donnees ? <Chargement /> : donnees.clients.length === 0 ? <Vide titre="Aucun client trouvé" /> : (
          <table className="tbl">
            <thead><tr><th>Client</th><th>Type</th><th className="r">Remise</th><th>Origine</th><th className="r">CA total TTC</th><th className="r">Commandes</th><th>Dernière</th><th className="r">Encours TTC</th></tr></thead>
            <tbody>
              {donnees.clients.map((c) => {
                const t = TYPE_CLIENT[c.type_client];
                return (
                  <tr key={c.code} className="clic" onClick={(e) => { if (!e.target.closest('a')) naviguer(`/equipe/clients/${c.code}`); }}>
                    <td>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <Avatar texte={initiales(c.nom)} fond={t.fond} encre={t.encre} taille={36} />
                        <span><Link className="lien" to={`/equipe/clients/${c.code}`}>{c.nom}</Link><span className="sub num">{c.code}, {c.ville}</span></span>
                      </span>
                    </td>
                    <td><Pastille type="client" statut={c.type_client} point={false} /></td>
                    <td className="r num">{c.remise_speciale ? `${c.remise_speciale} %` : '—'}</td>
                    <td><span className="ch">{c.origine === 'BOUTIQUE' ? 'Boutique' : 'Comptoir'}</span>{c.compte_pro && <span className="ch" style={{ marginLeft: 4 }}>Pro</span>}</td>
                    <td className="r num" style={{ fontWeight: 600 }}>{c.ca_ttc ? mad(c.ca_ttc) : <span className="mut">—</span>}</td>
                    <td className="r num">{c.nb_commandes}</td>
                    <td className="num">{c.derniere ? dateCourte(c.derniere) : <span className="mut">—</span>}</td>
                    <td className="r num">
                      {!c.encours ? <span className="mut">—</span> : c.en_retard ? (
                        <><span style={{ fontWeight: 650 }}>{mad(c.encours)}</span><span className="sub" style={{ color: '#943457' }}>dont {mad(c.en_retard)} en retard</span></>
                      ) : mad(c.encours)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {donnees && <Pagination page={donnees.page} parPage={donnees.parPage} total={donnees.total} onPage={(p) => changer({ page: String(p) })} />}
      </section>
    </>
  );
}
