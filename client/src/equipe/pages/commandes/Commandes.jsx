// La liste des commandes : onglets par statut, recherche, filtres, pagination. Tout passe par l'adresse.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useApi } from '../../../hooks/useApi.js';
import { useFiltres } from '../../../hooks/useFiltres.js';
import { useAttente } from '../../../hooks/useAttente.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { avecParametres } from '../../../api.js';
import { Barre } from '../../Gabarit.jsx';
import { useStatut } from './useStatut.jsx';
import { mad, dateHeure, dateCourte, pluriel } from '../../../format.js';
import { CANAL, CONDITION, STATUT_COMMANDE } from '../../../libelles.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import Pagination from '../../../composants/Pagination.jsx';
import { Erreur, Chargement, Vide } from '../../../composants/Etats.jsx';

const ONGLETS = [
  ['', 'Toutes'], ['NOUVELLE', 'Nouvelles web'], ['BROUILLON', 'Brouillons'], ['CONFIRMEE', 'Confirmées'],
  ['EN_PREPARATION', 'En préparation'], ['EXPEDIEE', 'Expédiées'], ['LIVREE', 'Livrées'], ['ANNULEE', 'Annulées'],
];

export default function Commandes() {
  const [f, changer] = useFiltres({ page: '1' });
  const [texte, setTexte] = useState(f.q ?? '');
  const q = useAttente(texte);
  useEffect(() => { if (q !== (f.q ?? '')) changer({ q }); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const { donnees, erreur, recharger } = useApi(avecParametres('/commandes', { ...f, par: 20 }));
  const { peut } = useEquipe();
  const naviguer = useNavigate();
  const statut = useStatut(recharger);
  const total = donnees ? Object.values(donnees.parStatut).reduce((s, n) => s + n, 0) : 0;
  const nouvelles = donnees?.parStatut.NOUVELLE ?? 0;

  return (
    <>
      <Barre titre="Commandes" sousTitre={donnees ? `${pluriel(total, 'commande')}. ${nouvelles ? `${pluriel(nouvelles, 'nouvelle')} sur la boutique en ligne.` : 'Aucune commande web en attente.'}` : ' '}>
        {/* La tournée du magasin : un bon de préparation par commande confirmée ou en préparation */}
        {(donnees?.parStatut.CONFIRMEE || donnees?.parStatut.EN_PREPARATION) ? (
          <a className="btn b-paper sm" href="/api/commandes/bons-preparation.pdf" target="_blank" rel="noreferrer"
            title="Un bon par commande confirmée ou en préparation, les plus anciennes d’abord">
            <Icone nom="print" taille={17} />Bons de préparation ({(donnees.parStatut.CONFIRMEE ?? 0) + (donnees.parStatut.EN_PREPARATION ?? 0)})
          </a>
        ) : null}
        {peut('exports') && <Link className="btn b-paper sm" to="/equipe/exports"><Icone nom="download" taille={17} />Exporter</Link>}
        {peut('commandes', 'modifier') && <Link className="btn b-ink sm" to="/equipe/commandes/nouvelle"><Icone nom="plus" taille={17} epaisseur={2} />Nouvelle commande</Link>}
      </Barre>

      <nav className="tabs" aria-label="Statut">
        {ONGLETS.map(([valeur, libelle]) => (
          <button key={valeur} type="button" className={(f.statut ?? '') === valeur ? 'on' : ''} aria-pressed={(f.statut ?? '') === valeur} onClick={() => changer({ statut: valeur })}>
            {libelle}<span>{mad(valeur ? donnees?.parStatut[valeur] ?? 0 : total, 0)}</span>
          </button>
        ))}
      </nav>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '16px 0 14px', flexWrap: 'wrap' }}>
        <span className="in" style={{ width: 300, maxWidth: '100%', height: 40 }}>
          <Icone nom="search" taille={17} style={{ color: '#566778' }} />
          <input type="search" aria-label="Chercher une commande" placeholder="Numéro, client ou ville" value={texte} onChange={(e) => setTexte(e.target.value)} />
        </span>
        <input className="date-pastille" type="date" aria-label="Du" value={f.du ?? ''} onChange={(e) => changer({ du: e.target.value })} />
        <input className="date-pastille" type="date" aria-label="Au" value={f.au ?? ''} onChange={(e) => changer({ au: e.target.value })} />
        <select className="choix" aria-label="Canal" value={f.canal ?? ''} onChange={(e) => changer({ canal: e.target.value })}>
          <option value="">Canal : tous</option><option value="WEB">Web</option><option value="COMPTOIR">Comptoir</option>
        </select>
        <select className="choix" aria-label="Paiement" value={f.condition ?? ''} onChange={(e) => changer({ condition: e.target.value })}>
          <option value="">Paiement : tous</option><option value="LIV">À la livraison</option><option value="T30">À 30 jours</option>
        </select>
        {(f.du || f.au || f.canal || f.condition || f.q) && <button className="lk" type="button" onClick={() => { setTexte(''); changer({ du: '', au: '', canal: '', condition: '', q: '' }); }}>Effacer les filtres</button>}
      </div>

      <Erreur erreur={erreur} recharger={recharger} />
      <section className="panel scrollx" aria-label="Liste des commandes" style={{ padding: '16px 0 0' }}>
        {!donnees ? <Chargement /> : donnees.commandes.length === 0 ? <Vide titre="Aucune commande">Changez de statut ou effacez les filtres.</Vide> : (
          <table className="tbl">
            <thead>
              <tr><th>Commande</th><th>Canal</th><th>Client</th><th className="r">Articles</th><th className="r">Total TTC</th><th>Paiement</th><th>Statut</th><th>Échéance</th><th className="r"><span className="sr">Actions</span></th></tr>
            </thead>
            <tbody>
              {donnees.commandes.map((c) => (
                <tr key={c.numero} className="clic" onClick={(e) => { if (!e.target.closest('a,button')) naviguer(`/equipe/commandes/${c.numero}`); }}>
                  <td><Link className="lien" to={`/equipe/commandes/${c.numero}`}>{c.numero}</Link><span className="sub num">{dateHeure(c.date_commande)}</span></td>
                  <td><span className="ch">{CANAL[c.canal]}</span></td>
                  <td><span style={{ fontWeight: 500 }}>{c.client_nom}</span><span className="sub">{c.client_ville}</span></td>
                  <td className="r num">{c.nb_articles}</td>
                  <td className="r num" style={{ fontWeight: 650 }}>{mad(c.total_ttc)}</td>
                  <td>{CONDITION[c.condition]}</td>
                  <td><Pastille statut={c.statut}>{STATUT_COMMANDE[c.statut].libelle}</Pastille></td>
                  <td className="num">{c.date_echeance ? dateCourte(c.date_echeance) : <span className="mut">—</span>}</td>
                  <td className="r">
                    {c.statut === 'NOUVELLE' && peut('commandes', 'modifier') ? (
                      <button className="btn b-ink xs" type="button" disabled={statut.occupe} onClick={() => statut.changer(c.numero, 'CONFIRMEE')}>Confirmer</button>
                    ) : ['CONFIRMEE', 'EN_PREPARATION'].includes(c.statut) && peut('commandes', 'preparer') ? (
                      <Link className="btn b-paper xs" to={`/equipe/preparation/${c.numero}`}>Préparer</Link>
                    ) : (
                      <Link className="btn b-ghost ib" to={`/equipe/commandes/${c.numero}`} aria-label={`Ouvrir ${c.numero}`} style={{ width: 32, height: 32 }}><Icone nom="chev" taille={17} /></Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {donnees && <Pagination page={donnees.page} parPage={donnees.parPage} total={donnees.total} onPage={(p) => changer({ page: String(p) })} />}
      </section>
      {statut.fenetres}
    </>
  );
}
