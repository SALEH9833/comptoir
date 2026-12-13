// La fiche d'un client : identité, chiffres, commandes, factures, produits achetés, activité.
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useApi } from '../../../hooks/useApi.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { Barre } from '../../Gabarit.jsx';
import { Ligne } from '../../Blocs.jsx';
import { mad, dateCourte, heure, mois, initiales, telephone } from '../../../format.js';
import { TYPE_CLIENT, CONDITION } from '../../../libelles.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import { Avatar } from '../../../composants/Marque.jsx';
import { Charge, Vide } from '../../../composants/Etats.jsx';
import { Segment } from '../../../composants/Formulaire.jsx';

function texteFacture(o) {
  if (!o.facture) return o.statut === 'ANNULEE' ? '—' : 'Facture émise à l’expédition';
  if (o.facture_statut === 'PAYEE') return `${o.facture}, payée le ${dateCourte(o.payee_le)}`;
  if (o.facture_statut === 'EN_RETARD') return `${o.facture}, en retard depuis le ${dateCourte(o.date_echeance)}`;
  return `${o.facture}, à payer avant le ${dateCourte(o.date_echeance)}`;
}

const boutonRond = { flexDirection: 'column', gap: 4, width: 76, height: 64, padding: 0, borderRadius: 18, fontSize: 12.5 };

export default function ClientFiche() {
  const { code } = useParams();
  const etat = useApi(`/clients/${code}`);
  const { peut } = useEquipe();
  const [onglet, setOnglet] = useState('commandes');

  return (
    <Charge etat={etat}>
      {(c) => {
        const t = TYPE_CLIENT[c.type_client];
        const panier = c.nb_ventes ? c.ca_ttc / c.nb_ventes : 0;
        const maxAchat = Math.max(...c.produits.map((p) => p.quantite), 1);
        const adresse = [c.rue, `${c.code_postal ?? ''} ${c.ville}`.trim()].filter(Boolean).join(', ');
        return (
          <>
            <Barre titre={c.nom} fil={[['Clients', '/equipe/clients'], [c.code]]}>
              {peut('clients', 'modifier') && <Link className="btn b-paper sm" to={`/equipe/clients/${c.code}/modifier`}><Icone nom="edit" taille={17} />Modifier</Link>}
              {peut('commandes', 'modifier') && <Link className="btn b-ink sm" to={`/equipe/commandes/nouvelle?client=${c.code}`}><Icone nom="plus" taille={17} epaisseur={2} />Nouvelle commande</Link>}
            </Barre>

            <section className="panel" aria-label="Identité" style={{ padding: '24px 26px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
                <Avatar texte={initiales(c.nom)} fond={t.fond} encre={t.encre} taille={72} />
                <div style={{ flex: 1, minWidth: 260 }}>
                  <p style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <Pastille type="client" statut={c.type_client} />
                    {c.remise_speciale > 0 && <Pastille classe="p-done" point={false}>Remise {c.remise_speciale} %</Pastille>}
                    {c.compte_pro && <Pastille classe="p-conf" point={false}>Compte pro</Pastille>}
                    <Pastille classe="p-draft" point={false}>{c.compte_pro ? 'Paiement à 30 jours' : 'Paiement à la livraison'}</Pastille>
                    {c.archive && <Pastille classe="p-late">Archivé</Pastille>}
                  </p>
                  <p style={{ fontSize: 14.5, marginTop: 10 }}>
                    <span className="num" style={{ fontWeight: 600 }}>{c.code}</span>
                    <span className="mut">, client depuis {mois(c.cree_le)}{c.ice ? `, ICE ${c.ice}` : ''}{c.origine === 'BOUTIQUE' ? ', inscrit sur la boutique' : ''}</span>
                  </p>
                  <p className="mut" style={{ fontSize: 14 }}>{adresse}.{c.contact ? ` ${c.contact}` : ''}{c.telephone ? `, ${telephone(c.telephone)}` : ''}{c.email ? `, ${c.email}` : ''}</p>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {c.telephone && <a className="btn b-paper" href={`tel:${c.telephone.replace(/\s/g, '')}`} style={boutonRond}><Icone nom="phone" taille={19} />Appeler</a>}
                  {c.email && <a className="btn b-paper" href={`mailto:${c.email}`} style={boutonRond}><Icone nom="mail" taille={19} />E-mail</a>}
                  <a className="btn b-paper" href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(`${adresse}, Maroc`)}`} target="_blank" rel="noreferrer" style={boutonRond}><Icone nom="map" taille={19} />Itinéraire</a>
                </div>
              </div>
              <div className="kg" style={{ gap: 0, margin: '22px -22px 0', paddingTop: 18, borderTop: '1px solid rgba(28,43,75,.08)' }}>
                {[
                  ['CA facturé TTC', mad(c.ca_ttc ?? 0), 'MAD', `avoirs déduits, depuis ${mois(c.cree_le)}`],
                  ['Commandes', c.nb_commandes, '', `dont ${c.nb_annee_scolaire} cette année scolaire`],
                  ['Panier moyen', mad(panier), 'MAD', 'TTC, remise déduite'],
                  ['Encours', mad(c.encours), 'MAD', c.en_retard ? `dont ${mad(c.en_retard)} en retard` : 'aucune facture en retard'],
                ].map(([libelle, valeur, unite, sous]) => (
                  <div key={libelle} style={{ padding: '4px 22px', borderLeft: '1px solid rgba(28,43,75,.1)' }}>
                    <p className="k">{libelle}</p>
                    <p className="num" style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-.02em', marginTop: 4, color: libelle === 'Encours' && c.en_retard ? '#943457' : undefined }}>
                      {valeur}<span style={{ fontSize: 13, color: '#566778', fontWeight: 600, marginLeft: 4 }}>{unite}</span>
                    </p>
                    <p className="mut" style={{ fontSize: 12.5 }}>{sous}</p>
                  </div>
                ))}
              </div>
            </section>

            <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: 16, marginTop: 16 }}>
              <section className="panel scrollx" aria-label="Historique du client" style={{ padding: '18px 0 8px' }}>
                <div style={{ margin: '0 20px 14px' }}>
                  <Segment label="Sections" valeur={onglet} onChange={setOnglet}
                    options={[['commandes', 'Commandes'], ...(peut('factures') ? [['factures', 'Factures']] : []), ['produits', 'Produits achetés'], ['activite', 'Activité']]} />
                </div>
                {onglet === 'commandes' && (c.commandes.length === 0 ? <Vide titre="Aucune commande" /> : (
                  <table className="tbl">
                    <thead><tr><th>Commande</th><th>Date</th><th className="r">Articles</th><th className="r">Total TTC</th><th>Statut</th><th>Facture</th></tr></thead>
                    <tbody>
                      {c.commandes.map((o) => (
                        <tr key={o.numero}>
                          <td><Link className="lien" to={`/equipe/commandes/${o.numero}`}>{o.numero}</Link></td>
                          <td className="num">{dateCourte(o.date_commande)}</td>
                          <td className="r num">{o.nb_articles}</td>
                          <td className="r num" style={{ fontWeight: 600 }}>{mad(o.total_ttc)}</td>
                          <td><Pastille statut={o.statut} /></td>
                          <td className="mut" style={{ fontSize: 13.5 }}>{texteFacture(o)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ))}
                {onglet === 'factures' && (c.factures.length === 0 ? <Vide titre="Aucune facture" /> : (
                  <table className="tbl">
                    <thead><tr><th>Facture</th><th>Date</th><th>Échéance</th><th className="r">Montant TTC</th><th className="r">Reste</th><th>Statut</th></tr></thead>
                    <tbody>
                      {c.factures.map((f) => (
                        <tr key={f.numero}>
                          <td><Link className="lien" to={`/equipe/factures?facture=${f.numero}`}>{f.numero}</Link><span className="sub">{f.commande_numero}</span></td>
                          <td className="num">{dateCourte(f.date_facture)}</td>
                          <td className="num" style={f.statut === 'EN_RETARD' ? { color: '#943457', fontWeight: 600 } : undefined}>{dateCourte(f.date_echeance)}{f.statut === 'EN_RETARD' && <span className="sub">{f.jours_retard} jours de retard</span>}</td>
                          <td className="r num">{mad(f.montant_ttc)}</td>
                          <td className="r num" style={{ fontWeight: 600 }}>{f.reste > 0 ? mad(f.reste) : <span className="mut">—</span>}</td>
                          <td><Pastille type="facture" statut={f.statut} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ))}
                {onglet === 'produits' && (
                  <ul style={{ padding: '0 20px' }}>
                    {c.produits.length === 0 && <Vide titre="Rien acheté pour l’instant" />}
                    {c.produits.map((p) => (
                      <li key={p.code} style={{ padding: '10px 0', borderTop: '1px solid rgba(28,43,75,.07)' }}>
                        <p style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 14 }}><Link to={`/equipe/produits/${p.code}`} style={{ textDecoration: 'none', fontWeight: 600 }}>{p.designation}</Link><b className="num">{mad(p.quantite, 0)}</b></p>
                        <div className="bar" style={{ marginTop: 6, height: 5 }}><span style={{ width: `${(p.quantite / maxAchat) * 100}%` }} /></div>
                      </li>
                    ))}
                  </ul>
                )}
                {onglet === 'activite' && (
                  <ul style={{ padding: '0 20px' }}>
                    {c.activite.length === 0 && <Vide titre="Aucune activité enregistrée" />}
                    {c.activite.map((a, i) => (
                      <li key={i} style={{ display: 'flex', gap: 14, padding: '10px 0', borderTop: '1px solid rgba(28,43,75,.07)', fontSize: 14 }}>
                        <span className="mut num" style={{ width: 104, flex: 'none', fontSize: 13 }}>{dateCourte(a.date_action).slice(0, 5)}, {heure(a.date_action)}</span>
                        <span><b style={{ fontWeight: 600 }}>{a.acteur}</b> {a.action} {a.entite_code}{a.details ? ` : ${a.details}` : ''}.</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <div style={{ display: 'grid', gap: 16 }}>
                <section className="panel" style={{ padding: '18px 20px' }}>
                  <h2 style={{ fontSize: 15, fontWeight: 650 }}>Conditions</h2>
                  <Ligne libelle="Remise" style={{ paddingTop: 8 }}>{c.remise_speciale} %</Ligne>
                  <Ligne libelle="Paiement">{CONDITION[c.compte_pro ? 'T30' : 'LIV']}</Ligne>
                  {c.plafond_encours > 0 && (
                    <>
                      <Ligne libelle="Plafond d’encours">{mad(c.plafond_encours)}</Ligne>
                      <div className="bar" style={{ marginTop: 8 }}><span style={{ width: `${Math.min(Math.max((c.encours / c.plafond_encours) * 100, 2), 100)}%`, background: c.encours > c.plafond_encours ? '#943457' : '#1C7A63' }} /></div>
                      <p className="mut num" style={{ fontSize: 12.5, marginTop: 6 }}>{mad(c.encours)} utilisés sur {mad(c.plafond_encours)}</p>
                    </>
                  )}
                </section>
                {c.produits.length > 0 && (
                  <section className="panel" style={{ padding: '18px 20px' }}>
                    <h2 style={{ fontSize: 15, fontWeight: 650 }}>Les plus achetés</h2>
                    <ul style={{ marginTop: 6 }}>
                      {c.produits.map((p) => (
                        <li key={p.code} style={{ padding: '9px 0', borderTop: '1px solid rgba(28,43,75,.07)' }}>
                          <p style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13.5 }}><span>{p.designation}</span><b className="num">{mad(p.quantite, 0)}</b></p>
                          <div className="bar" style={{ marginTop: 6, height: 5 }}><span style={{ width: `${(p.quantite / maxAchat) * 100}%` }} /></div>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {c.note && (
                  <section className="panel" style={{ padding: '18px 20px' }}>
                    <h2 style={{ fontSize: 15, fontWeight: 650 }}>Note</h2>
                    <p style={{ fontSize: 13.5, marginTop: 8, whiteSpace: 'pre-line' }}>{c.note}</p>
                  </section>
                )}
              </div>
            </div>
          </>
        );
      }}
    </Charge>
  );
}
