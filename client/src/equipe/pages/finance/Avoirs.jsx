// Les avoirs : un avoir annule tout ou partie d'une facture, sans jamais la modifier.
// On part d'une facture (?facture=Fac-001194), on coche les articles, le serveur calcule le montant.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api } from '../../../api.js';
import { useApi } from '../../../hooks/useApi.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { useToast } from '../../../contextes/Toast.jsx';
import { useGabarit, Barre } from '../../Gabarit.jsx';
import { mad, dateCourte } from '../../../format.js';
import { MOTIF_AVOIR, REMBOURSEMENT } from '../../../libelles.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import { Champ, Interrupteur, ErreurFormulaire } from '../../../composants/Formulaire.jsx';
import { Chargement, Vide } from '../../../composants/Etats.jsx';

const MOTIF_COURT = { RETOUR: 'Retour', CASSE: 'Casse', ERREUR: 'Erreur', GESTE: 'Geste' };

function NouvelAvoir({ numeroFacture, onFermer, onFait }) {
  const [saisie, setSaisie] = useState(numeroFacture ?? '');
  const [numero, setNumero] = useState(numeroFacture ?? null);
  const { donnees: f, erreur: erreurFacture } = useApi(numero ? `/factures/${numero}` : null);
  const toast = useToast();
  const [a, setA] = useState({ motif: 'RETOUR', remis_en_stock: true, remboursement: 'DEDUIT', commentaire: '' });
  const [quantites, setQuantites] = useState({});
  const [erreur, setErreur] = useState(null);

  useEffect(() => { if (f) setA((x) => ({ ...x, remboursement: f.reste > 0 ? 'DEDUIT' : 'VIREMENT' })); }, [f]);

  const lignes = f ? f.lignes.filter((l) => Number(quantites[l.code]) > 0).map((l) => ({ code: l.code, quantite: Number(quantites[l.code]), pu: l.prix_net_ht, taux: Number(l.taux_tva ?? 20) })) : [];
  // Le même calcul que le serveur : la base et la TVA taux par taux, chacune arrondie au centime
  const centimes = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
  const parTaux = [...lignes.reduce((m, l) => m.set(l.taux, (m.get(l.taux) ?? 0) + l.quantite * l.pu), new Map())].map(([taux, base]) => [taux, centimes(base)]);
  const ht = centimes(parTaux.reduce((s, [, base]) => s + base, 0));
  const tva = centimes(parTaux.reduce((s, [taux, base]) => s + centimes((base * taux) / 100), 0));

  async function creer() {
    setErreur(null);
    try {
      const r = await api.post('/avoirs', { facture: f.numero, ...a, lignes: lignes.map(({ code, quantite }) => ({ code, quantite })) });
      toast(`Avoir ${r.numero} créé, ${mad(r.montant_ttc)} MAD`);
      onFait();
    } catch (x) { setErreur(x); }
  }

  return (
    <aside className="cote" role="dialog" aria-labelledby="titre-avoir">
      <header className="tete" style={{ alignItems: 'flex-start', borderBottom: '1px solid rgba(28,43,75,.08)' }}>
        <div style={{ flex: 1, lineHeight: 1.3 }}><h2 id="titre-avoir">Nouvel avoir</h2><p className="mut" style={{ fontSize: 13 }}>{f ? `${f.client_nom}, ${f.commande_numero}` : 'À partir d’une facture'}</p></div>
        <button className="btn b-paper ib" type="button" aria-label="Fermer" style={{ width: 34, height: 34 }} onClick={onFermer}><Icone nom="x" taille={16} /></button>
      </header>
      <div className="corps" style={{ paddingTop: 16 }}>
        {!numero || erreurFacture ? (
          <form onSubmit={(e) => { e.preventDefault(); setNumero(saisie.trim()); }} style={{ display: 'grid', gap: 10 }}>
            <Champ label="Numéro de facture" erreur={erreurFacture?.message}><input value={saisie} onChange={(e) => setSaisie(e.target.value)} placeholder="Fac-001194" autoFocus /></Champ>
            <button className="btn b-ink sm" type="submit">Ouvrir la facture</button>
          </form>
        ) : !f ? <Chargement /> : (
          <>
            <div style={{ padding: '12px 14px', borderRadius: 14, background: '#FBFDFD', boxShadow: '0 0 0 .5px rgba(18,46,58,.08)' }}>
              <p style={{ display: 'flex', justifyContent: 'space-between' }}><b>{f.numero}</b><Pastille type="facture" statut={f.statut} /></p>
              <p className="mut" style={{ fontSize: 13 }}>{f.client_nom}, {mad(f.montant_ttc)} MAD{f.reste > 0 ? `, reste ${mad(f.reste)}` : ''}</p>
            </div>
            <p style={{ fontSize: 13, fontWeight: 600, margin: '16px 0 6px' }}>Motif</p>
            <div className="seg" role="radiogroup" aria-label="Motif" style={{ display: 'flex' }}>
              {Object.entries(MOTIF_COURT).map(([k, v]) => (
                <button key={k} type="button" role="radio" aria-checked={a.motif === k} aria-pressed={a.motif === k} onClick={() => setA({ ...a, motif: k, remis_en_stock: k === 'RETOUR' })} style={{ flex: 1, justifyContent: 'center', padding: '0 6px' }}>{v}</button>
              ))}
            </div>
            <ul style={{ marginTop: 12 }}>
              {f.lignes.map((l) => {
                const max = l.quantite - l.deja_repris;
                const q = quantites[l.code] ?? '';
                return (
                  <li key={l.code} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 0', borderTop: '1px solid rgba(28,43,75,.08)', opacity: max <= 0 ? 0.5 : 1 }}>
                    <input type="checkbox" checked={Number(q) > 0} disabled={max <= 0} aria-label={`Reprendre ${l.designation}`} onChange={(e) => setQuantites({ ...quantites, [l.code]: e.target.checked ? String(Math.min(1, max)) : '' })}
                      style={{ width: 18, height: 18, accentColor: '#1C2B4B', flex: 'none' }} />
                    <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
                      <b style={{ display: 'block', fontSize: 14, fontWeight: 600 }}>{l.designation}</b>
                      <span className="mut num" style={{ fontSize: 12.5 }}>facturé {l.quantite}{l.deja_repris ? `, déjà repris ${l.deja_repris}` : ''}, {mad(l.prix_net_ht)} HT</span>
                    </span>
                    <span className="in" style={{ width: 70, height: 38, padding: '0 10px', opacity: Number(q) > 0 ? 1 : 0.5 }}>
                      <input className="num" inputMode="numeric" value={q} disabled={max <= 0} aria-label={`Quantité reprise, ${l.designation}`} placeholder="0"
                        onChange={(e) => setQuantites({ ...quantites, [l.code]: String(Math.min(Number(e.target.value.replace(/\D/g, '')) || 0, max) || '') })} style={{ textAlign: 'right', fontWeight: 600 }} />
                    </span>
                  </li>
                );
              })}
            </ul>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 12, fontSize: 14 }}>
              <span style={{ lineHeight: 1.3 }}>Remettre en stock<span className="mut" style={{ display: 'block', fontSize: 12.5 }}>{a.remis_en_stock ? 'Oui : un mouvement de retour sera créé' : 'Non : l’article ne se revend pas'}</span></span>
              <Interrupteur petit actif={a.remis_en_stock} onChange={(v) => setA({ ...a, remis_en_stock: v })} label="Remettre en stock" />
            </div>
            <Champ label="Remboursement" style={{ marginTop: 14 }} aide={f.reste > 0 ? 'Déduit : le reste à payer de la facture baisse.' : 'La facture est payée : le client est remboursé.'}>
              <select value={a.remboursement} onChange={(e) => setA({ ...a, remboursement: e.target.value })}>
                {Object.entries(REMBOURSEMENT).filter(([k]) => k !== 'DEDUIT' || f.reste > 0).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Champ>
            <Champ label="Commentaire" style={{ marginTop: 14 }}><input value={a.commentaire} onChange={(e) => setA({ ...a, commentaire: e.target.value })} placeholder="Paquet abîmé à la livraison" /></Champ>
            <ErreurFormulaire erreur={erreur} style={{ marginTop: 14 }} />
          </>
        )}
      </div>
      {f && (
        <div className="pied">
          <p className="num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}><span className="mut">Montant HT</span><span>{mad(ht)}</span></p>
          <p className="num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}><span className="mut">TVA {parTaux.length ? parTaux.map(([t]) => `${t} %`).join(', ') : ''}</span><span>{mad(tva)}</span></p>
          <p className="num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, marginTop: 4 }}><b>Avoir TTC</b><b>{mad(ht + tva)} MAD</b></p>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button className="btn b-paper sm" type="button" onClick={onFermer}>Annuler</button>
            <button className="btn b-ink sm" type="button" style={{ flex: 1 }} disabled={!lignes.length} onClick={creer}>Créer l’avoir</button>
          </div>
        </div>
      )}
    </aside>
  );
}

export default function Avoirs() {
  const [params, setParams] = useSearchParams();
  const { donnees, recharger } = useApi('/avoirs');
  const { peut } = useEquipe();
  const { rechargerCompteurs } = useGabarit();
  const facture = params.get('facture');
  const ouvert = params.has('facture') || params.get('nouveau') === '1';
  const fermer = () => setParams({}, { replace: true });

  return (
    <>
      <Barre titre="Avoirs" sousTitre="Retours, casse et erreurs : un avoir annule tout ou partie d’une facture, sans jamais la modifier.">
        {peut('factures', 'modifier') && <button className="btn b-ink sm" type="button" onClick={() => setParams({ nouveau: '1' })}><Icone nom="plus" taille={17} epaisseur={2} />Nouvel avoir</button>}
      </Barre>
      <section className="panel scrollx" aria-label="Avoirs" style={{ padding: '14px 0 6px' }}>
        {!donnees ? <Chargement /> : donnees.length === 0 ? <Vide icone="repeat" titre="Aucun avoir pour l’instant" /> : (
          <table className="tbl" style={{ fontSize: 13.5 }}>
            <thead><tr><th>Avoir</th><th>Client et facture</th><th>Motif</th><th className="r">Montant TTC</th><th>Remboursement</th><th className="r"><span className="sr">PDF</span></th></tr></thead>
            <tbody>
              {donnees.map((a) => (
                <tr key={a.numero}>
                  <td><b style={{ fontWeight: 650 }}>{a.numero}</b><span className="sub num">{dateCourte(a.date_avoir)}{a.cree_par ? `, ${a.cree_par.split(' ')[0]}` : ''}</span></td>
                  <td>{a.client_nom}<span className="sub num">{a.facture}</span></td>
                  <td><Pastille classe="p-draft" point={false}>{MOTIF_AVOIR[a.motif]}</Pastille>{a.commentaire && <span className="sub ell" style={{ maxWidth: 230 }}>{a.commentaire}</span>}</td>
                  <td className="r num" style={{ fontWeight: 650 }}>{mad(a.montant_ttc)}</td>
                  <td style={{ fontSize: 13 }}>{REMBOURSEMENT[a.remboursement]}</td>
                  <td className="r"><a className="btn b-ghost ib" href={`/api/avoirs/${a.numero}/pdf`} target="_blank" rel="noreferrer" aria-label={`PDF de ${a.numero}`} style={{ width: 32, height: 32 }}><Icone nom="file" taille={16} /></a></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section className="panel" style={{ padding: '18px 22px', marginTop: 16 }}>
        <h2 style={{ fontSize: 15, fontWeight: 650 }}>Comment ça marche</h2>
        <ol style={{ display: 'grid', gap: 8, marginTop: 10, fontSize: 13.5 }}>
          {['On part de la facture, et on coche les articles concernés.', 'Le montant se calcule au prix facturé, remise du client déduite.', 'Les articles remis en stock créent un mouvement de retour.', 'Le reste à payer de la facture baisse, ou le client est remboursé.'].map((t, i) => (
            <li key={i} style={{ display: 'flex', gap: 10 }}><span className="pl nd p-draft" style={{ height: 22, padding: '0 8px' }}>{i + 1}</span>{t}</li>
          ))}
        </ol>
      </section>
      {ouvert && <NouvelAvoir key={facture ?? 'nouveau'} numeroFacture={facture} onFermer={fermer} onFait={() => { fermer(); recharger(); rechargerCompteurs(); }} />}
    </>
  );
}
