// Les statistiques des douze derniers mois complets : tendance, canal, types de clients, familles, heures, meilleurs clients.
import { useState } from 'react';
import { Link } from 'react-router';
import { useApi } from '../../../hooks/useApi.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { Barre } from '../../Gabarit.jsx';
import { mad, pct, evolution, MOIS_COURTS, MOIS_LONGS } from '../../../format.js';
import { TYPE_CLIENT } from '../../../libelles.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import { Segment } from '../../../composants/Formulaire.jsx';
import { DeuxCourbes, Chaleur } from '../../../composants/Graphiques.jsx';
import { Charge } from '../../../composants/Etats.jsx';

const COMPTOIR = '#2F5F9E';
const WEB = '#2A9D80';
const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

function Tuile({ libelle, valeur, unite, pied }) {
  return (
    <div className="panel" style={{ padding: '18px 20px' }}>
      <p className="k">{libelle}</p>
      <p style={{ fontSize: 26, fontWeight: 700, letterSpacing: '-.025em', lineHeight: 1.15, marginTop: 6 }} className="num">
        {valeur}{unite && <span style={{ fontSize: 14, fontWeight: 600, color: '#566778', marginLeft: 4, letterSpacing: 0 }}>{unite}</span>}
      </p>
      <p style={{ fontSize: 13, marginTop: 6 }}>{pied}</p>
    </div>
  );
}

/** Une barre partagée en deux (comptoir / web), avec les parts écrites dedans. */
function Partage({ libelle, comptoir, web, format }) {
  const total = comptoir + web || 1;
  const pa = (comptoir / total) * 100;
  const pb = (web / total) * 100;
  return (
    <div style={{ marginTop: 14 }}>
      <p style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}><span className="mut">{libelle}</span><span className="num mut">{format(total)}</span></p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
        <div style={{ position: 'relative', flex: 1, display: 'flex', gap: 2, height: 30 }}>
          <span title={`Comptoir : ${format(comptoir)}`} style={{ width: `${pa}%`, background: COMPTOIR, borderRadius: '4px 0 0 4px' }} />
          <span title={`Web : ${format(web)}`} style={{ width: `${pb}%`, background: WEB, borderRadius: '0 4px 4px 0' }} />
          <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontSize: 12.5, fontWeight: 650, color: '#fff' }}>{pct(pa, false, 0)}</span>
          {pb > 9 && <span style={{ position: 'absolute', left: `calc(${pa}% + 8px)`, top: '50%', transform: 'translateY(-50%)', fontSize: 12.5, fontWeight: 650, color: '#fff' }}>{pct(pb, false, 0)}</span>}
        </div>
        {pb <= 9 && <span className="num" style={{ fontSize: 12.5, fontWeight: 650 }}>{pct(pb, false, 0)}</span>}
      </div>
    </div>
  );
}

function Classement({ lignes, libelle, valeur, sous }) {
  const max = Math.max(...lignes.map((r) => r[valeur]), 1);
  const total = lignes.reduce((s, r) => s + r[valeur], 0) || 1;
  return (
    <ul style={{ marginTop: 6 }}>
      {lignes.map((r) => (
        <li key={r[libelle]} style={{ display: 'grid', gridTemplateColumns: '150px minmax(0, 1fr) 118px', alignItems: 'center', gap: 12, padding: '9px 0' }}>
          <span style={{ lineHeight: 1.25 }}><span style={{ display: 'block', fontSize: 14, fontWeight: 600 }}>{r[libelle]}</span><span className="mut" style={{ fontSize: 12.5 }}>{sous(r)}</span></span>
          <span className="bar" style={{ height: 8 }} title={`${mad(r[valeur])} MAD`}><span style={{ width: `${(r[valeur] / max) * 100}%` }} /></span>
          <span className="num" style={{ textAlign: 'right', fontSize: 13.5 }}><b>{mad(r[valeur], 0)}</b> <span className="mut" style={{ fontSize: 12 }}>{pct((r[valeur] / total) * 100, false, 0)}</span></span>
        </li>
      ))}
    </ul>
  );
}

export default function Statistiques() {
  const etat = useApi('/stats/statistiques');
  const { peut } = useEquipe();
  const [vue, setVue] = useState('graphique');

  return (
    <Charge etat={etat}>
      {({ mois, canal, types, familles, clients, heures, divers }) => {
        const avant = mois.slice(0, 12);
        const douze = mois.slice(12);
        const debut = douze[0].mois;
        const fin = douze.at(-1).mois;
        const nomMois = (m) => MOIS_LONGS[Number(m.slice(5)) - 1];
        const points = douze.map((m, i) => ({ etiquette: MOIS_COURTS[Number(m.mois.slice(5)) - 1], titre: `${nomMois(m.mois)} ${m.mois.slice(0, 4)}`.replace(/^./, (c) => c.toUpperCase()), valeur: m.ca_ht, precedent: avant[i]?.ca_ht ?? 0 }));
        const total = douze.reduce((s, m) => s + m.ca_ht, 0);
        const totalAvant = avant.reduce((s, m) => s + m.ca_ht, 0);
        const anneeA = `${debut.slice(0, 4)}-${fin.slice(0, 4)}`;
        const anneeB = `${Number(debut.slice(0, 4)) - 1}-${Number(fin.slice(0, 4)) - 1}`;
        const c = Object.fromEntries(canal.map((x) => [x.canal, x]));
        const nb = (c.COMPTOIR?.commandes ?? 0) + (c.WEB?.commandes ?? 0);
        const ca = (c.COMPTOIR?.ca_ht ?? 0) + (c.WEB?.ca_ht ?? 0);
        const pic = heures.reduce((m, h) => (h.n > m.n ? h : m), { n: 0 });
        const maxClient = Math.max(...clients.map((x) => x.ca_ht), 1);

        return (
          <>
            <Barre titre="Statistiques" sousTitre={`Douze derniers mois complets, de ${nomMois(debut)} ${debut.slice(0, 4)} à ${nomMois(fin)} ${fin.slice(0, 4)}. Chiffre d’affaires facturé, avoirs déduits, hors taxes ; commandes et paniers comptés à la date de la commande.`}>
              {peut('exports') && <Link className="btn b-paper sm" to="/equipe/exports"><Icone nom="download" taille={17} />Exporter</Link>}
            </Barre>

            <div className="k5 cascade">
              <Tuile libelle="Chiffre d’affaires" valeur={mad(total, 0)} unite="MAD" pied={<><span className={`pl ${total >= totalAvant ? 'p-done' : 'p-late'}`}>{pct(evolution(total, totalAvant))}</span> <span className="mut">sur un an</span></>} />
              <Tuile libelle="Commandes" valeur={mad(divers.commandes, 0)} pied={<span className="mut">dont {divers.annulees} annulées, {pct((divers.annulees / (divers.commandes || 1)) * 100, false)}</span>} />
              <Tuile libelle="Clients actifs" valeur={divers.clients_actifs} unite={`sur ${divers.clients}`} pied={<span className="mut">{divers.nouveaux_clients} nouveaux clients</span>} />
              <Tuile libelle="Panier moyen" valeur={mad(divers.panier_comptoir, 0)} unite="MAD" pied={<span className="mut">au comptoir, {mad(divers.panier_web, 0)} sur le web</span>} />
              <Tuile libelle="Délai de paiement" valeur={String(divers.delai_paiement_t30 ?? '—').replace('.', ',')} unite="jours" pied={<span className="mut">en moyenne, factures à 30 jours</span>} />
            </div>

            <section className="panel" aria-labelledby="s-ca" style={{ padding: '22px 24px 18px', marginTop: 16 }}>
              <div className="bloc-titre" style={{ marginBottom: 0 }}>
                <h2 id="s-ca" style={{ fontSize: 16, fontWeight: 650 }}>Chiffre d’affaires HT par mois</h2>
                <Segment label="Affichage" options={[['graphique', 'Graphique'], ['tableau', 'Tableau']]} valeur={vue} onChange={setVue} />
              </div>
              <p style={{ display: 'flex', gap: 18, fontSize: 13, marginTop: 4, flexWrap: 'wrap' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 2, background: '#1C2B4B' }} />{anneeA}, {mad(total, 0)} MAD</span>
                <span className="mut" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 2, background: '#B4C3CE' }} />{anneeB}, {mad(totalAvant, 0)} MAD</span>
              </p>
              {vue === 'graphique' ? (
                <div style={{ marginTop: 18 }}><DeuxCourbes points={points} nom={anneeA} nomPrecedent={anneeB} label={`Chiffre d’affaires HT par mois, ${anneeA} comparé à ${anneeB}`} /></div>
              ) : (
                <div className="scrollx">
                  <table className="tbl" style={{ marginTop: 8 }}>
                    <thead><tr><th>Mois</th><th className="r">{anneeB}</th><th className="r">{anneeA}</th><th className="r">Évolution</th></tr></thead>
                    <tbody>{points.map((p) => <tr key={p.titre}><td>{p.titre}</td><td className="r num">{mad(p.precedent, 0)}</td><td className="r num" style={{ fontWeight: 600 }}>{mad(p.valeur, 0)}</td><td className="r num">{pct(evolution(p.valeur, p.precedent))}</td></tr>)}</tbody>
                  </table>
                </div>
              )}
            </section>

            <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 16, marginTop: 16 }}>
              <section className="panel" style={{ padding: '20px 22px 18px' }}>
                <div className="bloc-titre" style={{ marginBottom: 0 }}>
                  <h2 style={{ fontSize: 16, fontWeight: 650 }}>Web ou comptoir</h2>
                  <p style={{ display: 'flex', gap: 16, fontSize: 13 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: COMPTOIR }} />Comptoir</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: WEB }} />Boutique en ligne</span>
                  </p>
                </div>
                <Partage libelle="Commandes" comptoir={c.COMPTOIR?.commandes ?? 0} web={c.WEB?.commandes ?? 0} format={(v) => `${mad(v, 0)} commandes`} />
                <Partage libelle="Chiffre d’affaires HT" comptoir={c.COMPTOIR?.ca_ht ?? 0} web={c.WEB?.ca_ht ?? 0} format={(v) => `${mad(v, 0)} MAD`} />
                <p style={{ fontSize: 13.5, marginTop: 16, padding: '12px 14px', borderRadius: 12, background: 'rgba(28,43,75,.04)' }}>
                  La boutique en ligne reçoit {pct(((c.WEB?.commandes ?? 0) / (nb || 1)) * 100, false, 0)} des commandes pour {pct(((c.WEB?.ca_ht ?? 0) / (ca || 1)) * 100, false, 0)} du chiffre d’affaires : des paniers de particuliers, plus petits que ceux des écoles et des cabinets.
                </p>
              </section>
              <section className="panel" style={{ padding: '20px 22px 10px' }}>
                <div className="bloc-titre" style={{ marginBottom: 0 }}><h2 style={{ fontSize: 16, fontWeight: 650 }}>Par type de client</h2><span className="mut" style={{ fontSize: 12.5 }}>CA HT, part</span></div>
                <Classement lignes={types} libelle="libelle" valeur="ca_ht" sous={(r) => `${r.commandes} commandes`} />
              </section>
              <section className="panel" style={{ padding: '20px 22px 10px' }}>
                <div className="bloc-titre" style={{ marginBottom: 0 }}><h2 style={{ fontSize: 16, fontWeight: 650 }}>Par famille de produits</h2><span className="mut" style={{ fontSize: 12.5 }}>ventes HT, part</span></div>
                <Classement lignes={familles} libelle="libelle" valeur="montant" sous={(r) => `${mad(r.quantite, 0)} articles`} />
              </section>
              <section className="panel" style={{ padding: '20px 22px 18px' }}>
                <div className="bloc-titre"><h2 style={{ fontSize: 16, fontWeight: 650 }}>Quand arrivent les commandes</h2><span className="mut" style={{ fontSize: 12.5 }}>jour et heure</span></div>
                <Chaleur cellules={heures} label="Nombre de commandes par jour de la semaine et par heure" />
                <p className="mut" style={{ fontSize: 12.5, marginTop: 12 }}>Pic : le {JOURS[pic.jour - 1]} à {pic.heure} h, {pic.n} commandes en un an.</p>
              </section>
            </div>

            <section className="panel scrollx" style={{ padding: '20px 0 8px', marginTop: 16 }}>
              <div className="bloc-titre" style={{ padding: '0 20px', marginBottom: 12 }}><h2 style={{ fontSize: 16, fontWeight: 650 }}>Meilleurs clients</h2>{peut('clients') && <Link className="lk" to="/equipe/clients?tri=ca">Tous les clients</Link>}</div>
              <table className="tbl">
                <thead><tr><th>#</th><th>Client</th><th>Type</th><th className="r">Commandes</th><th className="r">CA HT</th><th>Part du CA</th></tr></thead>
                <tbody>
                  {clients.map((r, i) => (
                    <tr key={r.client_code}>
                      <td className="num mut" style={{ width: 36 }}>{i + 1}</td>
                      <td>{peut('clients') ? <Link className="lien" to={`/equipe/clients/${r.client_code}`}>{r.client_nom}</Link> : <b>{r.client_nom}</b>}<span className="sub num">{r.client_code}, {r.client_ville}</span></td>
                      <td><Pastille type="client" statut={r.type_client} point={false}>{TYPE_CLIENT[r.type_client].libelle}</Pastille></td>
                      <td className="r num">{r.commandes}</td>
                      <td className="r num" style={{ fontWeight: 650 }}>{mad(r.ca_ht)}</td>
                      <td style={{ width: 220 }}><span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span className="bar" style={{ flex: 1, height: 6 }}><span style={{ width: `${(r.ca_ht / maxClient) * 100}%` }} /></span><span className="num mut" style={{ fontSize: 12.5, width: 44, textAlign: 'right' }}>{pct((r.ca_ht / (total || 1)) * 100, false)}</span></span></td>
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
