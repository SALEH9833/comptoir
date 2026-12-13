// Factures et paiements : l'âge des créances, les factures à suivre, et le panneau d'encaissement.
// Une facture naît à l'expédition de la commande ; son statut (émise, partielle, payée, en retard) est calculé par la vue v_facture.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api, avecParametres } from '../../../api.js';
import { useApi } from '../../../hooks/useApi.js';
import { useFiltres } from '../../../hooks/useFiltres.js';
import { useAttente } from '../../../hooks/useAttente.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { useToast } from '../../../contextes/Toast.jsx';
import { useGabarit, Barre } from '../../Gabarit.jsx';
import { Ligne } from '../../Blocs.jsx';
import { mad, dateCourte, pluriel } from '../../../format.js';
import { MODE_PAIEMENT, CONDITION, MOTIF_AVOIR } from '../../../libelles.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import Pagination from '../../../composants/Pagination.jsx';
import { Empile } from '../../../composants/Graphiques.jsx';
import { Champ, ErreurFormulaire } from '../../../composants/Formulaire.jsx';
import { Chargement, Erreur, Vide } from '../../../composants/Etats.jsx';

const ONGLETS = [['A_SUIVRE', 'À suivre'], ['EN_RETARD', 'En retard'], ['EMISE', 'Émises'], ['PARTIELLE', 'Partielles'], ['PAYEE', 'Payées'], ['ANNULEE', 'Annulées'], ['TOUTES', 'Toutes']];

function PanneauFacture({ numero, onFermer, onChange }) {
  const { donnees: f, recharger } = useApi(`/factures/${numero}`);
  const { peut } = useEquipe();
  const { compteurs } = useGabarit();
  const toast = useToast();
  const [p, setP] = useState({ montant: '', mode: 'VIREMENT', reference: '', date_paiement: '' });
  const [erreur, setErreur] = useState(null);
  const [occupe, setOccupe] = useState(false);
  useEffect(() => { if (f) setP((x) => ({ ...x, montant: f.reste > 0 ? String(f.reste).replace('.', ',') : '', date_paiement: compteurs?.aujourdhui ?? '' })); }, [f, compteurs?.aujourdhui]);

  async function payer(e) {
    e.preventDefault();
    setErreur(null);
    setOccupe(true);
    try {
      const r = await api.post(`/factures/${numero}/paiements`, p);
      toast(r.statut === 'PAYEE' ? `${numero} payée, reçu envoyé au client` : `Paiement enregistré, reste ${mad(r.reste)} MAD`);
      recharger(); onChange();
    } catch (x) { setErreur(x); } finally { setOccupe(false); }
  }

  async function relancer() {
    try { toast((await api.post(`/factures/${numero}/relance`)).message); } catch (x) { toast(x.message, 'err'); }
  }

  const encaisser = f && f.reste > 0 && f.statut !== 'ANNULEE' && peut('factures', 'modifier');
  return (
    <aside className="cote" role="dialog" aria-labelledby="titre-facture" style={{ width: 400 }}>
      <header className="tete" style={{ borderBottom: '1px solid rgba(28,43,75,.08)' }}>
        <h2 id="titre-facture">{encaisser ? 'Enregistrer un paiement' : `Facture ${numero}`}</h2>
        <button className="btn b-paper ib" type="button" aria-label="Fermer" style={{ width: 34, height: 34 }} onClick={onFermer}><Icone nom="x" taille={16} /></button>
      </header>
      {!f ? <Chargement /> : (
        <form className="corps" onSubmit={payer} style={{ paddingTop: 18, display: 'grid', gap: 16, alignContent: 'start' }}>
          <div style={{ padding: '14px 16px', borderRadius: 16, background: '#FBFDFD', boxShadow: '0 0 0 .5px rgba(18,46,58,.08)' }}>
            <p style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><b>{f.numero}</b><Pastille type="facture" statut={f.statut} /></p>
            <p className="mut" style={{ fontSize: 13.5 }}>{f.client_nom}, {CONDITION[f.condition].toLowerCase()}, échéance {dateCourte(f.date_echeance)}{f.jours_retard > 0 && f.statut === 'EN_RETARD' ? `, ${f.jours_retard} jours de retard` : ''}</p>
            <div style={{ marginTop: 8 }}>
              <Ligne libelle="Montant TTC">{mad(f.montant_ttc)}</Ligne>
              {f.montant_avoirs > 0 && <Ligne libelle="Avoirs déduits">−{mad(f.montant_avoirs)}</Ligne>}
              {f.montant_paye > 0 && <Ligne libelle="Déjà payé">{mad(f.montant_paye)}</Ligne>}
              <Ligne libelle="Reste à payer" style={{ fontSize: 15 }}><b>{mad(f.reste)} MAD</b></Ligne>
            </div>
            <p style={{ display: 'flex', gap: 12, marginTop: 8, flexWrap: 'wrap' }}>
              <a className="lk" href={`/api/factures/${f.numero}/pdf`} target="_blank" rel="noreferrer"><Icone nom="file" taille={15} />PDF</a>
              <Link className="lk" to={`/equipe/commandes/${f.commande_numero}`}>{f.commande_numero}</Link>
              {peut('clients') && <Link className="lk" to={`/equipe/clients/${f.client_code}`}>Fiche client</Link>}
            </p>
          </div>

          {encaisser && (
            <>
              <ErreurFormulaire erreur={erreur?.champs && Object.keys(erreur.champs).length ? null : erreur} />
              <Champ label="Montant reçu" erreur={erreur?.champs?.montant}><input className="num" inputMode="decimal" value={p.montant} onChange={(e) => setP({ ...p, montant: e.target.value })} style={{ fontWeight: 600 }} /><span className="mut" style={{ fontSize: 14 }}>MAD</span></Champ>
              <div>
                <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Mode</p>
                <div className="seg" role="radiogroup" aria-label="Mode de paiement" style={{ width: '100%', display: 'flex' }}>
                  {Object.entries(MODE_PAIEMENT).map(([v, t]) => (
                    <button key={v} type="button" role="radio" aria-checked={p.mode === v} aria-pressed={p.mode === v} onClick={() => setP({ ...p, mode: v })} style={{ flex: 1, justifyContent: 'center', padding: '0 6px' }}>{t}</button>
                  ))}
                </div>
              </div>
              <Champ label="Référence" aide="Numéro de chèque, de virement"><input value={p.reference} onChange={(e) => setP({ ...p, reference: e.target.value })} /></Champ>
              <Champ label="Date de réception" erreur={erreur?.champs?.date_paiement}><input type="date" value={p.date_paiement} onChange={(e) => setP({ ...p, date_paiement: e.target.value })} /></Champ>
              <p className="mut" style={{ fontSize: 13 }}>Si le montant couvre le reste, la facture passe à « Payée » et le client reçoit un reçu par e-mail.</p>
            </>
          )}

          {f.paiements.length > 0 && (
            <section>
              <h3 style={{ fontSize: 14, fontWeight: 650 }}>Paiements</h3>
              <ul style={{ marginTop: 4 }}>
                {f.paiements.map((x, i) => (
                  <li key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 0', borderTop: '1px solid rgba(28,43,75,.07)', fontSize: 13.5 }}>
                    <span>{dateCourte(x.date_paiement)}, {MODE_PAIEMENT[x.mode].toLowerCase()}<span className="mut" style={{ display: 'block', fontSize: 12.5 }}>{x.reference}{x.saisi_par ? `, saisi par ${x.saisi_par.split(' ')[0]}` : ''}</span></span>
                    <b className="num">{mad(x.montant)}</b>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {f.avoirs.length > 0 && (
            <section>
              <h3 style={{ fontSize: 14, fontWeight: 650 }}>Avoirs</h3>
              <ul style={{ marginTop: 4 }}>
                {f.avoirs.map((a) => (
                  <li key={a.numero} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 0', borderTop: '1px solid rgba(28,43,75,.07)', fontSize: 13.5 }}>
                    <span><a href={`/api/avoirs/${a.numero}/pdf`} target="_blank" rel="noreferrer">{a.numero}</a>, {MOTIF_AVOIR[a.motif].toLowerCase()}</span><b className="num">−{mad(a.montant_ttc)}</b>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </form>
      )}
      {f && (
        <div className="pied" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {f.statut === 'EN_RETARD' && peut('factures', 'modifier') && <button className="btn b-paper sm" type="button" onClick={relancer}><Icone nom="send" taille={16} />Relancer</button>}
          {f.statut !== 'ANNULEE' && peut('factures', 'modifier') && <Link className="btn b-paper sm" to={`/equipe/avoirs?facture=${f.numero}`}>Avoir</Link>}
          {encaisser ? <button className="btn b-ink sm" type="button" style={{ flex: 1 }} disabled={occupe} onClick={payer}>Enregistrer le paiement</button>
            : <button className="btn b-paper sm" type="button" style={{ flex: 1 }} onClick={onFermer}>Fermer</button>}
        </div>
      )}
    </aside>
  );
}

export default function Factures() {
  const [f, changer] = useFiltres({ statut: 'A_SUIVRE', page: '1' });
  const [texte, setTexte] = useState(f.q ?? '');
  const q = useAttente(texte);
  useEffect(() => { if (q !== (f.q ?? '')) changer({ q }); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const { facture: choisie, ...filtres } = f;
  const { donnees, erreur, recharger } = useApi(avecParametres('/factures', { ...filtres, statut: filtres.statut === 'TOUTES' ? '' : filtres.statut, par: 20 }));
  const { peut } = useEquipe();
  const { rechargerCompteurs } = useGabarit();
  const toast = useToast();
  const r = donnees?.resume;

  async function relancerTout() {
    try {
      const x = await api.post('/factures/relances');
      toast(`${pluriel(x.envoyees, 'relance envoyée', 'relances envoyées')}${x.sans_email.length ? `, ${x.sans_email.length} clients à appeler` : ''}`);
    } catch (e) { toast(e.message, 'err'); }
  }

  const ages = r ? [
    { libelle: 'À échoir', valeur: r.a_echoir ?? 0, couleur: '#1C2B4B' },
    { libelle: '1 à 30 jours', valeur: r.r1_30 ?? 0, couleur: '#7A8A1E' },
    { libelle: '31 à 60 jours', valeur: r.r31_60 ?? 0, couleur: '#B35A7A' },
    { libelle: 'Plus de 60 jours', valeur: r.r60 ?? 0, couleur: '#943457' },
  ] : [];
  const parStatut = r?.par_statut ?? {};
  const compte = (v) => (v === 'A_SUIVRE' ? (parStatut.EMISE ?? 0) + (parStatut.PARTIELLE ?? 0) + (parStatut.EN_RETARD ?? 0) : v === 'TOUTES' ? Object.values(parStatut).reduce((s, n) => s + n, 0) : parStatut[v] ?? 0);

  return (
    <>
      <Barre titre="Factures et paiements" sousTitre={r ? `Encours clients ${mad(r.encours)} MAD, dont ${mad(r.retard ?? 0)} en retard.` : ' '}>
        {peut('factures', 'modifier') && r?.nb_retard > 0 && <button className="btn b-paper sm" type="button" onClick={relancerTout}><Icone nom="send" taille={17} />Relancer les retards</button>}
      </Barre>

      {r && (
        <section className="panel" aria-label="Âge des créances" style={{ padding: '18px 20px' }}>
          <Empile parts={ages} label="Répartition de l’encours par ancienneté" />
          <div className="kg cascade" style={{ gap: 12, marginTop: 14 }}>
            {ages.map((a) => (
              <div key={a.libelle} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: a.couleur, marginTop: 5, flex: 'none' }} />
                <span style={{ lineHeight: 1.3 }}><span className="mut" style={{ fontSize: 12.5 }}>{a.libelle}</span><br /><b className="num" style={{ fontSize: 15 }}>{mad(a.valeur)}</b></span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '16px 0 12px', flexWrap: 'wrap' }}>
        <nav className="tabs" aria-label="Statut des factures">
          {ONGLETS.map(([v, l]) => (
            <button key={v} type="button" className={filtres.statut === v ? 'on' : ''} aria-pressed={filtres.statut === v} onClick={() => changer({ statut: v })}>
              {l}<span>{mad(compte(v), 0)}</span>
            </button>
          ))}
        </nav>
        <span className="in" style={{ width: 240, height: 38, marginLeft: 'auto' }}>
          <Icone nom="search" taille={17} style={{ color: '#566778' }} />
          <input type="search" aria-label="Chercher une facture" placeholder="Facture, commande ou client" value={texte} onChange={(e) => setTexte(e.target.value)} />
        </span>
      </div>

      <Erreur erreur={erreur} recharger={recharger} />
      <section className="panel scrollx" aria-label="Factures" style={{ padding: '14px 0 0' }}>
        {!donnees ? <Chargement /> : donnees.factures.length === 0 ? <Vide titre="Aucune facture" /> : (
          <table className="tbl" style={{ fontSize: 13.5 }}>
            <thead><tr><th>Facture</th><th>Client</th><th>Échéance</th><th className="r">Reste TTC</th><th>Statut</th><th className="r"><span className="sr">Actions</span></th></tr></thead>
            <tbody>
              {donnees.factures.map((x) => (
                <tr key={x.numero} className={`clic ${x.numero === choisie ? 'sel' : ''}`} onClick={() => changer({ facture: x.numero, page: f.page })}>
                  <td><b style={{ fontWeight: 650 }}>{x.numero}</b><span className="sub num">{x.commande_numero}</span></td>
                  <td style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.client_nom}</td>
                  <td className="num" style={x.statut === 'EN_RETARD' ? { color: '#943457', fontWeight: 600 } : undefined}>
                    {dateCourte(x.date_echeance)}
                    {x.statut === 'EN_RETARD' && <span className="sub" style={{ color: '#943457', fontWeight: 500 }}>{x.jours_retard} jours de retard</span>}
                  </td>
                  <td className="r num" style={{ fontWeight: 650 }}>{x.reste > 0 ? mad(x.reste) : <span className="mut">—</span>}<span className="sub">sur {mad(x.montant_ttc)}</span></td>
                  <td><Pastille type="facture" statut={x.statut} /></td>
                  <td className="r">{x.reste > 0 && x.statut !== 'ANNULEE' && peut('factures', 'modifier') ? <button type="button" className="btn b-paper xs" onClick={(e) => { e.stopPropagation(); changer({ facture: x.numero, page: f.page }); }}>Encaisser</button> : <Icone nom="chev" taille={16} style={{ color: '#566778' }} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {donnees && <Pagination page={donnees.page} parPage={donnees.parPage} total={donnees.total} onPage={(p) => changer({ page: String(p) })} />}
      </section>
      {choisie && <PanneauFacture key={choisie} numero={choisie} onFermer={() => changer({ facture: '', page: f.page })} onChange={() => { recharger(); rechargerCompteurs(); }} />}
    </>
  );
}
