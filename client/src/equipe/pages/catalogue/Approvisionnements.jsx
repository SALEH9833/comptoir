// Les bons de commande aux fournisseurs : brouillon → envoyé → reçu → payé.
// Le panneau de droite change selon le statut : envoyer un brouillon, réceptionner un bon envoyé, payer un bon reçu.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api, avecParametres } from '../../../api.js';
import { useApi } from '../../../hooks/useApi.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { useToast } from '../../../contextes/Toast.jsx';
import { useGabarit, Barre } from '../../Gabarit.jsx';
import { mad, dateCourte, joursEntre, pluriel } from '../../../format.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import Modale from '../../../composants/Modale.jsx';
import Vignette from '../../../composants/Vignette.jsx';
import { Nour } from '../../../composants/Marque.jsx';
import { Champ, ErreurFormulaire } from '../../../composants/Formulaire.jsx';
import { Chargement, Erreur, Vide } from '../../../composants/Etats.jsx';

const ONGLETS = [['', 'Tous'], ['BROUILLON', 'Brouillons'], ['ENVOYE', 'Envoyés'], ['RECU', 'Reçus'], ['PAYE', 'Payés'], ['ANNULE', 'Annulés']];

function Reception({ b, aujourdhui }) {
  if (b.statut === 'BROUILLON') return <span className="mut">prévue le {dateCourte(b.date_reception_prevue).slice(0, 5)}</span>;
  if (b.statut === 'ENVOYE') {
    const j = aujourdhui ? joursEntre(aujourdhui, b.date_reception_prevue) : 1;
    return j === 0 ? <b style={{ fontWeight: 600 }}>aujourd’hui</b> : j < 0 ? <b style={{ fontWeight: 600, color: '#943457' }}>en retard de {pluriel(-j, 'jour')}</b> : <>le {dateCourte(b.date_reception_prevue).slice(0, 5)}</>;
  }
  if (b.statut === 'ANNULE') return <span className="mut">—</span>;
  return <>reçu le {dateCourte(b.recu_le ?? b.date_reception_prevue).slice(0, 5)}</>;
}

/** Le panneau d'un bon : son contenu et l'action qui correspond à son statut. */
function PanneauBon({ numero, onFermer, onChange }) {
  const { donnees: b, recharger } = useApi(`/bons/${numero}`);
  const { peut } = useEquipe();
  const toast = useToast();
  const [quantites, setQuantites] = useState({});
  const [occupe, setOccupe] = useState(false);
  const modifiable = peut('stock', 'modifier');

  useEffect(() => {
    if (!b) return;
    // Réception : par défaut, tout ce qui reste attendu ; brouillon : les quantités commandées
    setQuantites(Object.fromEntries(b.lignes.map((l) => [l.produit_id, b.statut === 'ENVOYE' ? l.quantite - l.quantite_recue : l.quantite])));
  }, [b]);

  async function agir(appel, message) {
    setOccupe(true);
    try {
      const r = await appel();
      toast(message(r));
      recharger();
      onChange();
    } catch (e) { toast(e.message, 'err'); } finally { setOccupe(false); }
  }

  if (!b) return <aside className="cote"><Chargement /></aside>;
  const recu = b.statut === 'RECU' || b.statut === 'PAYE';
  const total = b.lignes.reduce((s, l) => s + (recu ? l.quantite_recue : l.quantite) * l.prix_achat_ht, 0);
  const totalTtc = b.lignes.reduce((s, l) => s + (recu ? l.quantite_recue : l.quantite) * l.prix_achat_ht * (1 + Number(l.taux_tva ?? 20) / 100), 0);
  const entrees = b.lignes.reduce((s, l) => s + (Number(quantites[l.produit_id]) || 0), 0);
  const modifiees = b.statut === 'BROUILLON' && b.lignes.some((l) => Number(quantites[l.produit_id]) !== l.quantite);
  const titre = { BROUILLON: `Bon ${b.numero}`, ENVOYE: `Réception de ${b.numero}`, RECU: `Bon ${b.numero}, reçu`, PAYE: `Bon ${b.numero}, payé`, ANNULE: `Bon ${b.numero}, annulé` }[b.statut];

  return (
    <aside className="cote" role="dialog" aria-labelledby="titre-bon">
      <header className="tete" style={{ alignItems: 'flex-start', borderBottom: '1px solid rgba(28,43,75,.08)' }}>
        <div style={{ flex: 1, lineHeight: 1.3 }}>
          <h2 id="titre-bon">{titre}</h2>
          <p className="mut" style={{ fontSize: 13 }}>
            {b.fournisseur}, {b.statut === 'BROUILLON' ? `préparé le ${dateCourte(b.date_bon).slice(0, 5)}` : `envoyé le ${dateCourte(b.date_bon).slice(0, 5)}`}
            {b.date_reception ? `, reçu le ${dateCourte(b.date_reception).slice(0, 5)}` : ''}{b.date_paiement ? `, payé le ${dateCourte(b.date_paiement).slice(0, 5)}` : ''}{b.propose_par_nour ? ', proposé par Nour' : ''}
          </p>
        </div>
        {/* Le bon à envoyer au fournisseur, ou le bon de réception une fois la marchandise arrivée */}
        <a className="btn b-paper sm" href={`/api/bons/${b.numero}/pdf`} target="_blank" rel="noreferrer" title={recu ? 'Bon de réception en PDF' : 'Bon de commande en PDF, à envoyer au fournisseur'} style={{ height: 34 }}>
          <Icone nom="print" taille={16} />PDF
        </a>
        <button className="btn b-paper ib" type="button" aria-label="Fermer" style={{ width: 34, height: 34 }} onClick={onFermer}><Icone nom="x" taille={16} /></button>
      </header>
      <div className="corps" style={{ paddingTop: 14 }}>
        <p style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: '#566778' }}>
          <span>Produit</span><span>{b.statut === 'ENVOYE' ? 'Reçu' : b.statut === 'BROUILLON' && modifiable ? 'Quantité' : 'Quantité, prix HT'}</span>
        </p>
        <ul style={{ marginTop: 6 }}>
          {b.lignes.map((l) => {
            const saisi = Number(quantites[l.produit_id]) || 0;
            const manque = b.statut === 'ENVOYE' ? l.quantite - l.quantite_recue - saisi : 0;
            const editable = modifiable && (b.statut === 'ENVOYE' || b.statut === 'BROUILLON');
            return (
              <li key={l.produit_id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 0', borderTop: '1px solid rgba(28,43,75,.08)' }}>
                <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
                  <b style={{ display: 'block', fontSize: 14, fontWeight: 600 }}>{l.designation}</b>
                  <span className="mut num" style={{ fontSize: 12.5 }}>
                    {l.code}, {b.statut === 'ENVOYE' ? `commandé ${l.quantite}${l.quantite_recue ? `, déjà reçu ${l.quantite_recue}` : ''}` : `${mad(l.prix_achat_ht)} HT, stock ${l.stock} / ${l.seuil_alerte}`}
                  </span>
                  {manque > 0 && <span style={{ display: 'block', fontSize: 12.5, color: '#56601A', fontWeight: 600, marginTop: 2 }}>{manque} manquant{manque > 1 ? 's' : ''}, reste{manque > 1 ? 'nt' : ''} attendu{manque > 1 ? 's' : ''}</span>}
                </span>
                {editable ? (
                  <span className="in" style={{ width: 86, height: 40, padding: '0 10px', ...(manque > 0 ? { boxShadow: '0 0 0 1.5px #A3AE3C' } : {}) }}>
                    <input className="num" inputMode="numeric" value={quantites[l.produit_id] ?? ''} aria-label={`Quantité, ${l.designation}`}
                      onChange={(e) => setQuantites({ ...quantites, [l.produit_id]: e.target.value.replace(/\D/g, '') })} style={{ textAlign: 'right', fontWeight: 600 }} />
                  </span>
                ) : <b className="num" style={{ fontSize: 14 }}>{b.statut === 'RECU' || b.statut === 'PAYE' ? l.quantite_recue : l.quantite}</b>}
              </li>
            );
          })}
        </ul>
        {b.statut === 'ENVOYE' && <p style={{ fontSize: 13, marginTop: 14, padding: '12px 14px', borderRadius: 12, background: 'rgba(28,43,75,.04)' }}>Chaque ligne crée un mouvement d’entrée et met le stock à jour. Le tout passe en une seule transaction : si une ligne échoue, rien n’est enregistré.</p>}
        {b.statut === 'BROUILLON' && <p style={{ fontSize: 13, marginTop: 14, padding: '12px 14px', borderRadius: 12, background: 'rgba(28,43,75,.04)' }}>Mettez 0 pour retirer un produit. Rien ne part chez {b.fournisseur} avant « Envoyer ».</p>}
      </div>
      <div className="pied">
        {b.statut === 'ENVOYE' ? (
          <p style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}><span className="mut">Entrées en stock</span><b className="num">{pluriel(b.lignes.filter((l) => Number(quantites[l.produit_id]) > 0).length, 'produit')}, {pluriel(entrees, 'article')}</b></p>
        ) : (
          <>
            <p style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}><span className="mut">Total HT, prix d’achat{recu ? ' des articles reçus' : ''}</span><b className="num">{mad(total)} MAD</b></p>
            <p style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 4 }}><span className="mut">TTC, {b.statut === 'PAYE' ? 'payé' : 'à payer au fournisseur'}</span><span className="num">{mad(totalTtc)} MAD</span></p>
          </>
        )}
        {modifiable && (
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            {b.statut === 'BROUILLON' && <>
              <button className="btn b-rose sm" type="button" disabled={occupe} onClick={() => agir(() => api.patch(`/bons/${b.numero}/statut`, { statut: 'ANNULE' }), () => `${b.numero} annulé`)}>Annuler</button>
              {modifiees
                ? <button className="btn b-ink sm" type="button" style={{ flex: 1 }} disabled={occupe} onClick={() => agir(() => api.put(`/bons/${b.numero}`, { lignes: b.lignes.map((l) => ({ produit_id: l.produit_id, quantite: Number(quantites[l.produit_id]) || 0 })) }), () => 'Quantités enregistrées')}>Enregistrer les quantités</button>
                : <button className="btn b-ink sm" type="button" style={{ flex: 1 }} disabled={occupe} onClick={() => agir(() => api.patch(`/bons/${b.numero}/statut`, { statut: 'ENVOYE' }), () => `${b.numero} envoyé à ${b.fournisseur}`)}><Icone nom="send" taille={16} />Envoyer au fournisseur</button>}
            </>}
            {b.statut === 'ENVOYE' && <>
              <button className="btn b-paper sm" type="button" onClick={onFermer}>Plus tard</button>
              <button className="btn b-ink sm" type="button" style={{ flex: 1 }} disabled={occupe || entrees === 0}
                onClick={() => agir(() => api.post(`/bons/${b.numero}/reception`, { lignes: b.lignes.map((l) => ({ produit_id: l.produit_id, quantite_recue: Number(quantites[l.produit_id]) || 0 })) }),
                  (r) => (r.produits_attendus ? `${r.articles} articles entrés, ${r.produits_attendus} produits encore attendus` : `${b.numero} reçu, ${r.articles} articles entrés en stock`))}>
                <Icone nom="check" taille={16} epaisseur={2.2} />Valider la réception
              </button>
            </>}
            {b.statut === 'RECU' && <button className="btn b-ink sm" type="button" style={{ flex: 1 }} disabled={occupe} onClick={() => agir(() => api.patch(`/bons/${b.numero}/statut`, { statut: 'PAYE' }), () => `${b.numero} payé`)}><Icone nom="cash" taille={16} />Marquer payé</button>}
          </div>
        )}
      </div>
    </aside>
  );
}

function NouveauBon({ onFermer, onFait }) {
  const references = useApi('/references');
  const [fournisseur, setFournisseur] = useState('');
  const fiche = useApi(fournisseur ? `/fournisseurs/${fournisseur}` : null);
  const [quantites, setQuantites] = useState({});
  const [erreur, setErreur] = useState(null);
  const toast = useToast();
  const lignes = Object.entries(quantites).filter(([, q]) => Number(q) > 0).map(([id, q]) => ({ produit_id: Number(id), quantite: Number(q) }));
  async function creer() {
    try {
      const r = await api.post('/bons', { fournisseur_id: fiche.donnees.id, lignes });
      toast(`Brouillon ${r.numero} créé`);
      onFait(r.numero);
    } catch (e) { setErreur(e); }
  }
  return (
    <Modale titre="Nouveau bon de commande" sousTitre="Un bon par fournisseur. Il reste en brouillon jusqu’à l’envoi." onFermer={onFermer} largeur={620}>
      <ErreurFormulaire erreur={erreur} style={{ marginBottom: 12 }} />
      <Champ label="Fournisseur">
        <select value={fournisseur} onChange={(e) => { setFournisseur(e.target.value); setQuantites({}); }}>
          <option value="">Choisir le fournisseur</option>
          {references.donnees?.fournisseurs.map((f) => <option key={f.code} value={f.code}>{f.nom}</option>)}
        </select>
      </Champ>
      {fiche.donnees && (
        <ul style={{ marginTop: 14, maxHeight: '46vh', overflowY: 'auto' }}>
          {fiche.donnees.produits.map((p) => (
            <li key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderTop: '1px solid rgba(28,43,75,.07)' }}>
              <Vignette image={p.image} taille={34} />
              <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}><b className="ell" style={{ display: 'block', fontSize: 13.5, fontWeight: 600 }}>{p.designation}</b><span className="mut num" style={{ fontSize: 12 }}>stock {p.stock} / seuil {p.seuil_alerte}</span></span>
              {p.stock < p.seuil_alerte && <Pastille classe={p.stock === 0 ? 'p-late' : 'p-warn'} style={{ height: 22, fontSize: 12 }}>{p.stock === 0 ? 'Rupture' : 'Alerte'}</Pastille>}
              <span className="in" style={{ width: 80, height: 36, padding: '0 10px' }}>
                <input className="num" inputMode="numeric" placeholder="0" aria-label={`Quantité, ${p.designation}`} value={quantites[p.id] ?? ''} onChange={(e) => setQuantites({ ...quantites, [p.id]: e.target.value.replace(/\D/g, '') })} style={{ textAlign: 'right' }} />
              </span>
            </li>
          ))}
        </ul>
      )}
      <div style={{ display: 'flex', gap: 8, marginTop: 18, justifyContent: 'flex-end' }}>
        <button className="btn b-paper sm" type="button" onClick={onFermer}>Annuler</button>
        <button className="btn b-ink sm" type="button" disabled={!lignes.length} onClick={creer}>Créer le brouillon, {pluriel(lignes.length, 'produit')}</button>
      </div>
    </Modale>
  );
}

export default function Approvisionnements() {
  const [params, setParams] = useSearchParams();
  const statut = params.get('statut') ?? '';
  const choisi = params.get('bon');
  const { donnees, erreur, recharger } = useApi(avecParametres('/bons', { statut }));
  const { peut } = useEquipe();
  const { compteurs, rechargerCompteurs, basculer } = useGabarit();
  const [nouveau, setNouveau] = useState(params.get('nouveau') === '1');
  const total = donnees ? Object.values(donnees.parStatut).reduce((s, n) => s + n, 0) : 0;
  const changer = (modifs) => setParams((p) => { const s = new URLSearchParams(p); for (const [k, v] of Object.entries(modifs)) { if (v) s.set(k, v); else s.delete(k); } return s; }, { replace: true });

  return (
    <>
      <Barre titre="Approvisionnements" sousTitre={donnees ? `${pluriel(total, 'bon de commande', 'bons de commande')}. ${compteurs?.bons_nour ? `${compteurs.bons_nour} proposés par Nour attendent votre validation.` : ''}` : ' '}>
        {peut('stock', 'modifier') && <button className="btn b-ink sm" type="button" onClick={() => setNouveau(true)}><Icone nom="plus" taille={17} epaisseur={2} />Nouveau bon</button>}
      </Barre>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <nav className="tabs" aria-label="Statut des bons">
          {ONGLETS.map(([v, l]) => (
            <button key={v} type="button" className={statut === v ? 'on' : ''} aria-pressed={statut === v} onClick={() => changer({ statut: v })}>
              {l}<span>{v ? donnees?.parStatut[v] ?? 0 : total}</span>
            </button>
          ))}
        </nav>
        {compteurs?.bons_nour > 0 && <button className="btn b-paper sm" type="button" style={{ marginLeft: 'auto' }} onClick={() => basculer('nour')}><Nour taille={22} />Demander à Nour</button>}
      </div>
      <Erreur erreur={erreur} recharger={recharger} />
      <section className="panel scrollx" aria-label="Bons de commande" style={{ padding: '14px 0 6px', marginTop: 14 }}>
        {!donnees ? <Chargement /> : donnees.bons.length === 0 ? <Vide titre="Aucun bon de commande" /> : (
          <table className="tbl" style={{ fontSize: 13.5 }}>
            <thead><tr><th>Bon</th><th>Fournisseur</th><th className="r">Produits</th><th className="r">Montant HT</th><th>Réception</th><th>Statut</th></tr></thead>
            <tbody>
              {donnees.bons.map((b) => (
                <tr key={b.numero} className={`clic ${b.numero === choisi ? 'sel' : ''}`} onClick={() => changer({ bon: b.numero })}>
                  <td><button type="button" className="lk" style={{ fontSize: 14, fontWeight: 650 }}>{b.numero}</button><span className="sub num">{dateCourte(b.date_bon)}</span></td>
                  <td>{b.fournisseur}{b.propose_par_nour && <span className="sub" style={{ display: 'flex', alignItems: 'center', gap: 5 }}><Nour taille={14} />proposé par Nour</span>}</td>
                  <td className="r num">{b.nb_produits}<span className="sub">{mad(b.nb_articles, 0)} articles</span></td>
                  <td className="r num" style={{ fontWeight: 650 }}>{mad(b.montant_ht)}</td>
                  <td className="num"><Reception b={b} aujourdhui={compteurs?.aujourdhui} /></td>
                  <td><Pastille type="bon" statut={b.statut} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {choisi && <PanneauBon key={choisi} numero={choisi} onFermer={() => changer({ bon: '' })} onChange={() => { recharger(); rechargerCompteurs(); }} />}
      {nouveau && <NouveauBon onFermer={() => setNouveau(false)} onFait={(numero) => { setNouveau(false); recharger(); changer({ bon: numero, statut: '' }); }} />}
    </>
  );
}
