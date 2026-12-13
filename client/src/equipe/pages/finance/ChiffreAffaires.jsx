// Le chiffre d'affaires et la TVA d'une période choisie (ce mois, ce trimestre, cette année, depuis l'ouverture,
// ou deux dates) : ce qui a été facturé, avoirs déduits ; la TVA collectée, déductible et due, taux par taux
// et mois par mois pour les déclarations ; la marge ; à imprimer, en PDF ou en classeur Excel.
// Les calculs sont faits par le serveur (serveur/src/services/chiffres.js), les mêmes pour la page, le PDF et Excel.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useApi } from '../../../hooks/useApi.js';
import { Barre } from '../../Gabarit.jsx';
import { mad, pct, evolution, dateCourte, pluriel, MOIS_COURTS, MOIS_LONGS } from '../../../format.js';
import Icone from '../../../composants/Icone.jsx';
import { BarresComparees, BarreH } from '../../../composants/Graphiques.jsx';
import { Charge } from '../../../composants/Etats.jsx';

const RACCOURCIS = [
  ['mois', 'Ce mois-ci'], ['mois-dernier', 'Le mois dernier'], ['trimestre', 'Ce trimestre'], ['trimestre-dernier', 'Le trimestre dernier'],
  ['annee', 'Cette année'], ['annee-derniere', 'L’année dernière'], ['12-mois', 'Les 12 derniers mois'], ['total', 'Depuis l’ouverture'], ['perso', 'Choisir les dates…'],
];
const CANAUX = { COMPTOIR: 'Comptoir', WEB: 'Boutique en ligne' };

function Tuile({ libelle, valeur, unite = 'MAD', pied, ton }) {
  return (
    <div className="panel" style={{ padding: '18px 20px' }}>
      <p className="k">{libelle}</p>
      <p className="num" style={{ fontSize: 25, fontWeight: 700, letterSpacing: '-.025em', lineHeight: 1.15, marginTop: 6, color: ton }}>
        {valeur}{unite && <span style={{ fontSize: 14, fontWeight: 600, color: '#566778', marginLeft: 4, letterSpacing: 0 }}>{unite}</span>}
      </p>
      <p style={{ fontSize: 13, marginTop: 6, lineHeight: 1.4 }}>{pied}</p>
    </div>
  );
}

function Evolution({ a, b }) {
  const e = evolution(a, b);
  if (e === null) return null;
  return <span className={`pl ${e >= 0 ? 'p-done' : 'p-late'}`}>{pct(e)}</span>;
}

/** Une ligne de tableau de montants ; total : en gras sur un filet. */
function Ligne({ cellules, total }) {
  return (
    <tr style={total ? { fontWeight: 650, borderTop: '1.5px solid #1C2B4B' } : undefined}>
      {cellules.map((c, i) => <td key={i} className={i ? 'r num' : undefined}>{c}</td>)}
    </tr>
  );
}

export default function ChiffreAffaires() {
  const [params, setParams] = useSearchParams();
  const du = params.get('du');
  const au = params.get('au');
  const periode = du && au ? 'perso' : params.get('periode') ?? 'annee';
  const requete = du && au ? `du=${du}&au=${au}` : `periode=${periode}`;
  const etat = useApi(`/stats/ca?${requete}`);
  const [dates, setDates] = useState({ du: du ?? '', au: au ?? '' });
  const [choix, setChoix] = useState(periode);

  function choisir(code) {
    setChoix(code);
    if (code !== 'perso') setParams({ periode: code }, { replace: true });
  }
  function appliquer(e) {
    e.preventDefault();
    if (dates.du && dates.au) setParams({ du: dates.du, au: dates.au }, { replace: true });
  }

  return (
    <Charge etat={etat}>
      {(d) => {
        const s = d.synthese;
        const c = d.comparaison;
        const comparer = d.code !== 'total';
        const t = d.totalTva;
        const tauxMarge = d.marge.ventes_produits_ht ? (d.marge.marge_ht / d.marge.ventes_produits_ht) * 100 : 0;
        const nomPas = (x) => (d.pas === 'month' ? `${MOIS_LONGS[Number(x.debut.slice(5, 7)) - 1]} ${x.debut.slice(0, 4)}` : dateCourte(x.debut));
        const somme = (k) => d.serie.reduce((a, x) => a + x[k], 0);
        const barres = d.serie.map((x) => ({
          etiquette: d.pas === 'month' ? MOIS_COURTS[Number(x.debut.slice(5, 7)) - 1] : String(Number(x.debut.slice(8))),
          titre: nomPas(x).replace(/^./, (l) => l.toUpperCase()), valeur: x.ca_ht, precedent: null,
        }));
        const totalFamilles = d.familles.reduce((a, x) => a + x.ca_ht, 0) || 1;
        const maxFamille = Math.max(...d.familles.map((x) => x.ca_ht), 1);
        const totalCanaux = d.canaux.reduce((a, x) => a + x.ca_ht, 0) || 1;
        const lien = (format) => `/api/stats/ca.${format}?${requete}`;

        return (
          <>
            <Barre titre="Chiffre d’affaires et TVA"
              sousTitre={`${d.libelle ? `${d.libelle}, du` : 'Du'} ${dateCourte(d.du)} au ${dateCourte(d.au)}. Factures moins avoirs, à la date du document.`}>
              <select className="choix" aria-label="Période" value={choix} onChange={(e) => choisir(e.target.value)}>
                {RACCOURCIS.map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}
              </select>
              <button className="btn b-paper sm" type="button" onClick={() => window.print()}><Icone nom="print" taille={17} />Imprimer</button>
              <a className="btn b-paper sm" href={lien('pdf')} target="_blank" rel="noreferrer"><Icone nom="file" taille={17} />PDF</a>
              <a className="btn b-ink sm" href={lien('xlsx')}><Icone nom="download" taille={17} />Excel</a>
            </Barre>

            {choix === 'perso' && (
              <form className="panel ne-pas-imprimer" onSubmit={appliquer} style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap', padding: '14px 18px', marginBottom: 16 }}>
                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}><span className="mut">Du</span>
                  <span className="in" style={{ height: 38 }}><input type="date" value={dates.du} max={dates.au || undefined} onChange={(e) => setDates({ ...dates, du: e.target.value })} required /></span></label>
                <label style={{ display: 'grid', gap: 4, fontSize: 13 }}><span className="mut">Au</span>
                  <span className="in" style={{ height: 38 }}><input type="date" value={dates.au} min={dates.du || undefined} onChange={(e) => setDates({ ...dates, au: e.target.value })} required /></span></label>
                <button className="btn b-ink sm" type="submit" disabled={!dates.du || !dates.au}>Afficher la période</button>
                <p className="mut" style={{ fontSize: 12.5, flexBasis: '100%' }}>Un mois ou un trimestre pour la déclaration de TVA, une année pour le bilan, ou n’importe quelles dates.</p>
              </form>
            )}

            <div className="k5 cascade">
              <Tuile libelle="Chiffre d’affaires HT" valeur={mad(s.ca_ht)}
                pied={comparer ? <><Evolution a={s.ca_ht} b={c.ca_ht} /> <span className="mut">un an plus tôt : {mad(c.ca_ht, 0)}</span></> : <span className="mut">{pluriel(s.nb_factures, 'facture')} depuis l’ouverture</span>} />
              <Tuile libelle="TVA collectée" valeur={mad(s.tva)}
                pied={<span className="mut">{pluriel(s.nb_factures, 'facture')}, {pluriel(s.nb_avoirs, 'avoir')}{s.nb_avoirs ? ` (${mad(s.avoirs_ht)} HT déduits)` : ''}</span>} />
              <Tuile libelle={t.tva_due >= 0 ? 'TVA due' : 'Crédit de TVA'} valeur={mad(Math.abs(t.tva_due))} ton={t.tva_due >= 0 ? '#1C2B4B' : '#16624F'}
                pied={<span className="mut">collectée moins {mad(t.tva_deductible)} déductibles sur les achats</span>} />
              <Tuile libelle="Encaissé TTC" valeur={mad(d.encaisse.encaisse_ttc)}
                pied={<span className="mut">paiements reçus{d.encaisse.rembourse_ttc ? `, ${mad(d.encaisse.rembourse_ttc)} remboursés` : ''}</span>} />
              <Tuile libelle="Marge brute" valeur={mad(d.marge.marge_ht)}
                pied={<><b className="num">{pct(tauxMarge, false)}</b> <span className="mut">des ventes de produits{comparer && c.marge_ht ? `, ${pct(evolution(d.marge.marge_ht, c.marge_ht))} sur un an` : ''}</span></>} />
            </div>

            <div className="g2" style={{ marginTop: 16, alignItems: 'start' }}>
              <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
              <section className="panel" aria-labelledby="tva" style={{ padding: '20px 0 8px' }}>
                <div className="bloc-titre" style={{ padding: '0 20px' }}><h2 id="tva" style={{ fontSize: 16, fontWeight: 650 }}>La TVA de la période</h2><span className="mut" style={{ fontSize: 12.5 }}>taux par taux, en MAD</span></div>
                <div className="scrollx">
                  <table className="tbl" style={{ marginTop: 8 }}>
                    <thead><tr><th>Taux</th><th className="r">Base ventes</th><th className="r">Collectée</th><th className="r">Base achats</th><th className="r">Déductible</th><th className="r">Due</th></tr></thead>
                    <tbody>
                      {d.tva.map((x) => <Ligne key={x.taux} cellules={[pct(x.taux, false, 0), mad(x.base_ventes_ht), mad(x.tva_collectee), mad(x.base_achats_ht), mad(x.tva_deductible), mad(x.tva_due)]} />)}
                      {!d.tva.length && <tr><td colSpan={6} className="mut">Aucune facture ni aucun achat sur la période.</td></tr>}
                      {d.tva.length > 1 && <Ligne total cellules={['Total', mad(t.base_ventes_ht), mad(t.tva_collectee), mad(t.base_achats_ht), mad(t.tva_deductible), mad(t.tva_due)]} />}
                    </tbody>
                  </table>
                </div>
                <div style={{ padding: '12px 20px 10px', fontSize: 13.5, lineHeight: 1.5 }}>
                  <p style={{ fontWeight: 650, fontSize: 15 }}>{t.tva_due >= 0 ? `TVA à payer : ${mad(t.tva_due)} MAD` : `Crédit de TVA : ${mad(-t.tva_due)} MAD, reporté sur la période suivante`}</p>
                  <p className="mut" style={{ marginTop: 6 }}>
                    Collectée : la TVA des factures émises, moins celle des avoirs. Déductible : la TVA des achats reçus des fournisseurs.
                    En régime de l’encaissement, la TVA suit l’argent : {mad(d.encaisse.tva_encaissee - d.encaisse.tva_remboursee)} MAD dans les paiements reçus,
                    {' '}{mad(d.encaisse.tva_achats_payes)} MAD dans les achats payés, soit {mad(d.encaisse.tva_encaissee - d.encaisse.tva_remboursee - d.encaisse.tva_achats_payes)} MAD.
                  </p>
                </div>
              </section>
              <section className="panel" aria-labelledby="canaux" style={{ padding: '20px 22px 14px' }}>
                <div className="bloc-titre" style={{ marginBottom: 6 }}><h2 id="canaux" style={{ fontSize: 16, fontWeight: 650 }}>Par canal et type de client</h2><span className="mut" style={{ fontSize: 12.5 }}>HT</span></div>
                {d.canaux.map((x) => <BarreH key={x.nom} libelle={CANAUX[x.nom] ?? x.nom} valeur={x.ca_ht} max={totalCanaux} detail={`${pluriel(x.nb, 'facture')}, ${pct((x.ca_ht / totalCanaux) * 100, false)}`} />)}
                {d.types.map((x) => <BarreH key={x.nom} libelle={x.nom} valeur={x.ca_ht} max={totalCanaux} couleur="#5E7290" detail={pluriel(x.nb, 'facture')} />)}
              </section>
              </div>

              <section className="panel" aria-labelledby="fam" style={{ padding: '20px 22px 14px' }}>
                <div className="bloc-titre" style={{ marginBottom: 6 }}><h2 id="fam" style={{ fontSize: 16, fontWeight: 650 }}>Par famille</h2><span className="mut" style={{ fontSize: 12.5 }}>HT, avec la marge</span></div>
                {d.familles.map((f, i) => (
                  <BarreH key={f.nom} libelle={f.nom} valeur={f.ca_ht} max={maxFamille} couleur={i === 0 ? '#1C2B4B' : '#5E7290'}
                    detail={`${pct((f.ca_ht / totalFamilles) * 100, false)}${f.nom === 'Livraison' ? '' : `, marge ${mad(f.ca_ht - f.cout_ht, 0)}`}`} />
                ))}
                <p className="mut" style={{ fontSize: 12.5, marginTop: 12, lineHeight: 1.45 }}>
                  Ventes de produits {mad(d.marge.ventes_produits_ht)} MAD, coût d’achat {mad(d.marge.cout_ht)} MAD : marge brute {mad(d.marge.marge_ht)} MAD.
                  {d.marge.livraison_ht ? ` La livraison (${mad(d.marge.livraison_ht)} MAD) n’a pas de coût d’achat.` : ''}
                </p>
              </section>
            </div>

            <section className="panel" aria-labelledby="serie" style={{ padding: '20px 0 8px', marginTop: 16 }}>
              <div className="bloc-titre" style={{ padding: '0 20px' }}>
                <h2 id="serie" style={{ fontSize: 16, fontWeight: 650 }}>{d.pas === 'month' ? 'Mois par mois' : 'Jour par jour'}</h2>
                <span className="mut" style={{ fontSize: 12.5 }}>de quoi remplir chaque déclaration de TVA</span>
              </div>
              {barres.length > 1 && <div style={{ padding: '6px 20px 0' }}><BarresComparees mois={barres} hauteur={190} label="Chiffre d’affaires HT de la période" /></div>}
              <div className="scrollx">
                <table className="tbl" style={{ marginTop: 6 }}>
                  <thead><tr><th>{d.pas === 'month' ? 'Mois' : 'Jour'}</th><th className="r">Factures</th><th className="r">CA HT</th><th className="r">TVA collectée</th><th className="r">TVA déductible</th><th className="r">TVA due</th><th className="r">CA TTC</th><th className="r">Encaissé</th></tr></thead>
                  <tbody>
                    {d.serie.map((x) => (
                      <Ligne key={x.debut} cellules={[nomPas(x).replace(/^./, (l) => l.toUpperCase()), x.nb_factures, mad(x.ca_ht), mad(x.tva), mad(x.tva_deductible),
                        <span key="d" style={{ color: x.tva_due < 0 ? '#16624F' : undefined }}>{mad(x.tva_due)}</span>, mad(x.ca_ttc), mad(x.encaisse)]} />
                    ))}
                    <Ligne total cellules={['Total', somme('nb_factures'), mad(somme('ca_ht')), mad(somme('tva')), mad(somme('tva_deductible')), mad(somme('tva_due')), mad(somme('ca_ttc')), mad(somme('encaisse'))]} />
                  </tbody>
                </table>
              </div>
            </section>

            <div className="g2" style={{ marginTop: 16, alignItems: 'start' }}>
              <section className="panel" aria-labelledby="clients" style={{ padding: '20px 0 8px' }}>
                <div className="bloc-titre" style={{ padding: '0 20px' }}><h2 id="clients" style={{ fontSize: 16, fontWeight: 650 }}>Meilleurs clients</h2><span className="mut" style={{ fontSize: 12.5 }}>HT, sur la période</span></div>
                <table className="tbl" style={{ marginTop: 6 }}>
                  <tbody>
                    {d.clients.map((x) => (
                      <tr key={x.client_code}>
                        <td><Link className="lk" to={`/equipe/clients/${x.client_code}`}>{x.client_nom}</Link><span className="mut" style={{ display: 'block', fontSize: 12.5 }}>{x.client_ville}, {pluriel(x.nb, 'facture')}</span></td>
                        <td className="r num" style={{ fontWeight: 600 }}>{mad(x.ca_ht)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
              <section className="panel" aria-labelledby="docs" style={{ padding: '20px 0 8px' }}>
                <div className="bloc-titre" style={{ padding: '0 20px' }}><h2 id="docs" style={{ fontSize: 16, fontWeight: 650 }}>Dernières factures et avoirs</h2><span className="mut" style={{ fontSize: 12.5 }}>{s.nb_factures + s.nb_avoirs} sur la période, tous dans Excel</span></div>
                <table className="tbl" style={{ marginTop: 6 }}>
                  <tbody>
                    {d.documents.map((x) => (
                      <tr key={x.numero}>
                        <td>
                          <Link className="lk" to={x.type === 'AVOIR' ? '/equipe/avoirs' : `/equipe/factures?facture=${x.numero}`}>{x.numero}</Link>
                          <span className="mut" style={{ display: 'block', fontSize: 12.5 }}>{dateCourte(x.date)}, {x.client_nom}</span>
                        </td>
                        <td className="r num" style={{ fontWeight: 600, color: x.ttc < 0 ? '#943457' : undefined }}>{mad(x.ttc)}<span className="mut" style={{ display: 'block', fontSize: 12, fontWeight: 400 }}>TVA {mad(x.tva)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </div>
            <p className="mut" style={{ fontSize: 12.5, marginTop: 14, lineHeight: 1.5 }}>
              Chiffre d’affaires : les factures émises dans la période, moins les avoirs de la période, aux montants figés sur chaque document.
              Marge brute : les ventes de produits moins leur coût d’achat du jour de la vente (frais de livraison à part).
              Ce sont les mêmes chiffres que le tableau de bord, les statistiques et les rapports.
            </p>
          </>
        );
      }}
    </Charge>
  );
}
