// Les rapports de l'année : ventes par mois comparées à l'année d'avant, meilleurs produits, clients à relancer, villes.
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../../api.js';
import { useApi } from '../../../hooks/useApi.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { useToast } from '../../../contextes/Toast.jsx';
import { Barre } from '../../Gabarit.jsx';
import { mad, pct, evolution, dateCourte, initiales, MOIS_COURTS, MOIS_LONGS } from '../../../format.js';
import Icone from '../../../composants/Icone.jsx';
import { Avatar } from '../../../composants/Marque.jsx';
import { Segment, Interrupteur } from '../../../composants/Formulaire.jsx';
import { BarresComparees, BarreH } from '../../../composants/Graphiques.jsx';
import { Charge } from '../../../composants/Etats.jsx';

const REGROUPEMENTS = [['mois', 'Par mois'], ['familles', 'Par famille'], ['villes', 'Par ville'], ['types', 'Par type de client'], ['fournisseurs', 'Par fournisseur']];

function Evol({ a, b }) {
  const e = evolution(a, b);
  if (e === null) return <span className="mut">nouveau</span>;
  return <span className="num" style={{ color: e >= 0 ? '#16624F' : '#943457', fontWeight: 600 }}>{pct(e)}</span>;
}

export default function Rapports() {
  const [annee, setAnnee] = useState(null);
  const etat = useApi(`/stats/rapports${annee ? `?annee=${annee}` : ''}`);
  const [vue, setVue] = useState('mois');
  const [comparer, setComparer] = useState(true);
  const { peut } = useEquipe();
  const toast = useToast();

  async function relancer(numero) {
    try { toast((await api.post(`/factures/${numero}/relance`)).message); } catch (e) { toast(e.message, 'err'); }
  }

  return (
    <Charge etat={etat}>
      {(d) => {
        const actuel = d.mois.filter((m) => m.annee === d.annee);
        const avant = d.mois.filter((m) => m.annee === d.annee - 1);
        const serie = Array.from({ length: d.dernierMois }, (_, i) => ({
          etiquette: MOIS_COURTS[i], titre: `${MOIS_LONGS[i]} ${d.annee}`.replace(/^./, (c) => c.toUpperCase()),
          valeur: actuel.find((m) => m.mois === i + 1)?.ca_ht ?? 0,
          precedent: comparer ? avant.find((m) => m.mois === i + 1)?.ca_ht ?? 0 : null,
        }));
        const total = serie.reduce((s, m) => s + m.valeur, 0);
        const totalAvant = avant.reduce((s, m) => s + m.ca_ht, 0);
        const pic = serie.reduce((m, x, i) => (x.valeur > serie[m].valeur ? i : m), 0);
        const periode = `janvier à ${MOIS_LONGS[d.dernierMois - 1]}`;
        const groupes = vue === 'villes' ? d.villes.map((v) => ({ nom: v.ville, ca: v.ca, ca_avant: v.ca_avant })) : d[vue];
        const maxProduit = Math.max(...d.produits.map((p) => p.montant), 1);
        const totalVilles = d.villes.reduce((s, v) => s + v.ca, 0) || 1;
        const maxVille = Math.max(...d.villes.map((v) => v.ca), 1);

        return (
          <>
            <Barre titre="Rapports" sousTitre={`Chiffre d’affaires facturé HT de ${periode} ${d.annee}, avoirs déduits`}>
              <Link className="btn b-paper sm" to="/equipe/chiffre-affaires?periode=annee"><Icone nom="percent" taille={17} />CA et TVA d’une période</Link>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, marginRight: 6 }}>
                <span id="comparer">Comparer à {d.annee - 1}</span><Interrupteur petit actif={comparer} onChange={setComparer} label={`Comparer à ${d.annee - 1}`} />
              </span>
              <select className="choix" aria-label="Année" value={d.annee} onChange={(e) => setAnnee(e.target.value)}>
                {d.annees.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
              {peut('exports') && <Link className="btn b-ink sm" to="/equipe/exports"><Icone nom="download" taille={17} />Exporter</Link>}
            </Barre>

            <div style={{ marginBottom: 16, overflowX: 'auto' }}><Segment label="Regroupement" options={REGROUPEMENTS} valeur={vue} onChange={setVue} /></div>

            <section className="panel" aria-labelledby="ventes" style={{ padding: '22px 24px 18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 24, flexWrap: 'wrap' }}>
                <div>
                  <h2 id="ventes" className="sr">Ventes {REGROUPEMENTS.find(([k]) => k === vue)[1].toLowerCase()}</h2>
                  <p className="k">Total HT, {periode}</p>
                  <p style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 6, flexWrap: 'wrap' }}>
                    <span className="big">{mad(total)}<span style={{ fontSize: 15, color: '#566778', marginLeft: 5, letterSpacing: 0 }}>MAD</span></span>
                    {totalAvant > 0 && <span className={`pl ${total >= totalAvant ? 'p-done' : 'p-late'}`}>{pct(evolution(total, totalAvant))} sur {d.annee - 1}</span>}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 28, fontSize: 13.5, flexWrap: 'wrap' }}>
                  <p><span className="mut">Meilleur mois</span><br /><b>{serie[pic].titre.split(' ')[0]}, {mad(serie[pic].valeur)}</b></p>
                  <p><span className="mut">Même période {d.annee - 1}</span><br /><b className="num">{mad(totalAvant)}</b></p>
                  {vue === 'mois' && comparer && (
                    <p style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 12, height: 12, borderRadius: 4, background: '#1C2B4B' }} />{d.annee}</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 12, height: 12, borderRadius: 4, background: '#B4C3CE' }} />{d.annee - 1}</span>
                    </p>
                  )}
                </div>
              </div>
              <div style={{ marginTop: 22 }}>
                {vue === 'mois' ? (
                  <BarresComparees mois={serie} label={`Ventes HT par mois, ${d.annee} comparé à ${d.annee - 1}`} nomActuel={String(d.annee)} nomPrecedent={String(d.annee - 1)} />
                ) : (
                  <div>
                    {groupes.map((g) => (
                      <BarreH key={g.nom} libelle={g.nom} valeur={g.ca} max={Math.max(...groupes.map((x) => x.ca), 1)}
                        detail={comparer ? <>{pct((g.ca / (total || 1)) * 100, false)} · <Evol a={g.ca} b={g.ca_avant} /></> : pct((g.ca / (total || 1)) * 100, false)} />
                    ))}
                  </div>
                )}
              </div>
            </section>

            <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 16, marginTop: 16 }}>
              <section className="panel" style={{ padding: '20px 22px 12px' }}>
                <div className="bloc-titre" style={{ marginBottom: 8 }}><h2 style={{ fontSize: 16, fontWeight: 650 }}>Meilleurs produits</h2><span className="mut" style={{ fontSize: 12.5 }}>HT, depuis janvier</span></div>
                {d.produits.map((p) => <BarreH key={p.designation} libelle={p.designation} valeur={p.montant} max={maxProduit} detail={`${mad(p.quantite, 0)} vendus`} />)}
              </section>
              <section className="panel" style={{ padding: '20px 22px 12px' }}>
                <div className="bloc-titre" style={{ marginBottom: 8 }}><h2 style={{ fontSize: 16, fontWeight: 650 }}>À relancer</h2><span className="mut" style={{ fontSize: 12.5 }}>montant dû TTC</span></div>
                <ul>
                  {d.retards.map((r) => (
                    <li key={r.numero} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: '1px solid rgba(28,43,75,.07)' }}>
                      <Avatar texte={initiales(r.client_nom)} taille={34} />
                      <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}><b style={{ fontSize: 14, fontWeight: 600 }}>{r.client_nom}</b><span className="mut" style={{ display: 'block', fontSize: 12.5 }}>{r.numero}, {r.jours_retard} jours de retard</span></span>
                      <b className="num" style={{ fontSize: 14, color: '#943457' }}>{mad(r.reste)}</b>
                      {peut('factures', 'modifier') && <button className="btn b-paper xs" type="button" onClick={() => relancer(r.numero)}>Relancer</button>}
                    </li>
                  ))}
                  {d.inactifs.map((c) => (
                    <li key={c.code} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: '1px solid rgba(28,43,75,.07)' }}>
                      <Avatar texte={initiales(c.nom)} taille={34} />
                      <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}><b style={{ fontSize: 14, fontWeight: 600 }}>{c.nom}</b><span className="mut" style={{ display: 'block', fontSize: 12.5 }}>Aucune commande depuis le {dateCourte(c.derniere)}</span></span>
                      <b className="num mut" style={{ fontSize: 14 }}>—</b>
                      {peut('clients') && <Link className="btn b-paper xs" to={`/equipe/clients/${c.code}`}>Fiche</Link>}
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <section className="panel scrollx" style={{ padding: '20px 0 8px', marginTop: 16 }}>
              <h2 style={{ fontSize: 16, fontWeight: 650, padding: '0 20px 12px' }}>Par ville</h2>
              <table className="tbl">
                <thead><tr><th>Ville</th><th className="r">Clients</th><th className="r">Factures</th><th className="r">CA HT</th><th>Part</th><th className="r">Sur {d.annee - 1}</th></tr></thead>
                <tbody>
                  {d.villes.map((v) => (
                    <tr key={v.ville}>
                      <td style={{ fontWeight: 600 }}>{v.ville}</td>
                      <td className="r num">{v.clients}</td>
                      <td className="r num">{v.commandes}</td>
                      <td className="r num" style={{ fontWeight: 650 }}>{mad(v.ca)}</td>
                      <td><span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span className="bar" style={{ width: 140, height: 5 }}><span style={{ width: `${(v.ca / maxVille) * 100}%` }} /></span><span className="num" style={{ fontSize: 13 }}>{pct((v.ca / totalVilles) * 100, false)}</span></span></td>
                      <td className="r"><Evol a={v.ca} b={v.ca_avant} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        );
      }}
    </Charge>
  );
}
