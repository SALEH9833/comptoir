// La fiche d'une commande : avancement, articles, historique, client, paiement, totaux.
// Le bouton principal dépend du statut et du rôle (droits.js : modifier pour Sara, preparer pour Youssef).
import { Link, useParams } from 'react-router';
import { useApi } from '../../../hooks/useApi.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { Barre } from '../../Gabarit.jsx';
import { Imprimer } from '../../Blocs.jsx';
import { useStatut } from './useStatut.jsx';
import { mad, dateCourte, dateHeure, heure, jourCourt, initiales, pluriel, telephone } from '../../../format.js';
import { CANAL, CONDITION, STATUT_COMMANDE, TYPE_CLIENT } from '../../../libelles.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import Vignette from '../../../composants/Vignette.jsx';
import { Avatar } from '../../../composants/Marque.jsx';
import { Charge } from '../../../composants/Etats.jsx';

// Les étapes et le verbe du journal qui marque chacune
const ETAPES = [
  ['DEBUT', null, ['a créé la commande au comptoir', 'a reçu une commande web']],
  ['CONFIRMEE', 'Confirmée', ['a confirmé la commande']],
  ['EN_PREPARATION', 'En préparation', ['a passé la commande en préparation']],
  ['EXPEDIEE', 'Expédiée', ['a expédié la commande']],
  ['LIVREE', 'Livrée', ['a noté la commande livrée']],
];
const RANG = { BROUILLON: 0, NOUVELLE: 0, CONFIRMEE: 1, EN_PREPARATION: 2, EXPEDIEE: 3, LIVREE: 4, ANNULEE: -1 };

function Cadre({ titre, children, style }) {
  return <section className="panel" style={{ padding: '18px 20px', ...style }}><h2 style={{ fontSize: 15, fontWeight: 650 }}>{titre}</h2>{children}</section>;
}

function Avancement({ c }) {
  const rang = RANG[c.statut];
  return (
    <section className="panel avancement" aria-label="Avancement" style={{ padding: '20px 24px 18px' }}>
      <ol style={{ display: 'flex', gap: 8 }}>
        {ETAPES.map(([cle, libelle, verbes], i) => {
          const evt = c.historique.find((h) => verbes.includes(h.action));
          const etat = rang < 0 ? 'todo' : i < rang || (i === rang && i === 4) ? 'done' : i === rang ? 'now' : 'todo';
          const titre = i === 0 ? (c.canal === 'WEB' ? 'Reçue' : 'Brouillon') : libelle;
          let detail = evt ? `${jourCourt(evt.date_action)}, ${heure(evt.date_action)}${evt.acteur && evt.acteur !== 'Boutique' ? `, ${evt.acteur}` : ''}` : i === 0 ? dateHeure(c.date_commande) : '';
          if (!evt && i === 4 && rang < 4 && c.date_livraison_prevue) detail = `prévue le ${dateCourte(c.date_livraison_prevue).slice(0, 5)}`;
          return (
            <li key={cle} style={{ position: 'relative', flex: 1, minWidth: 0 }}>
              {i < ETAPES.length - 1 && <span style={{ position: 'absolute', left: 28, right: 4, top: 11, height: 2, background: etat === 'done' ? '#1C7A63' : 'rgba(28,43,75,.14)' }} />}
              {etat === 'done' && <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#1C7A63', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icone nom="check" taille={13} epaisseur={2.6} /></span>}
              {etat === 'now' && <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#FBFDFD', boxShadow: 'inset 0 0 0 2px #1C7A63', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: '#1C7A63' }} /></span>}
              {etat === 'todo' && <span style={{ display: 'block', width: 24, height: 24, borderRadius: '50%', background: '#FBFDFD', boxShadow: 'inset 0 0 0 2px rgba(28,43,75,.2)' }} />}
              <p style={{ fontSize: 14, fontWeight: 600, marginTop: 8 }}>{titre}</p>
              <p className="mut num ell" style={{ fontSize: 12.5 }}>{detail}</p>
            </li>
          );
        })}
      </ol>
      {c.statut === 'ANNULEE' && <p className="alerte err" style={{ marginTop: 14 }}>Commande annulée. {c.historique.find((h) => h.action === 'a annulé la commande')?.details ?? ''}</p>}
    </section>
  );
}

export default function CommandeDetail() {
  const { numero } = useParams();
  const etat = useApi(`/commandes/${numero}`);
  const { peut } = useEquipe();
  const statut = useStatut(etat.recharger);

  return (
    <Charge etat={etat}>
      {(c) => {
        const info = STATUT_COMMANDE[c.statut];
        const prepares = c.lignes.filter((l) => l.prepare).length;
        const avantConfirmation = ['BROUILLON', 'NOUVELLE'].includes(c.statut);
        const type = TYPE_CLIENT[c.type_client];
        const actions = [];
        if (avantConfirmation && peut('commandes', 'modifier')) {
          actions.push(<Link key="mod" className="btn b-paper sm" to={`/equipe/commandes/${c.numero}/modifier`}><Icone nom="edit" taille={16} />Modifier</Link>);
          actions.push(<button key="conf" className="btn b-ink sm" type="button" disabled={statut.occupe} onClick={() => statut.demander(c, 'CONFIRMEE')}><Icone nom="check" taille={17} />Confirmer</button>);
        }
        if (c.statut === 'CONFIRMEE' && peut('commandes', 'preparer')) actions.push(<Link key="prep" className="btn b-ink sm" to={`/equipe/preparation/${c.numero}`}><Icone nom="box" taille={17} />Préparer</Link>);
        if (c.statut === 'EN_PREPARATION' && peut('commandes', 'preparer')) {
          actions.push(<Link key="prep" className="btn b-paper sm" to={`/equipe/preparation/${c.numero}`}><Icone nom="box" taille={16} />Préparation</Link>);
          actions.push(<button key="exp" className="btn b-ink sm" type="button" disabled={statut.occupe} onClick={() => statut.demander(c, 'EXPEDIEE')}><Icone nom="truck" taille={17} />Marquer expédiée</button>);
        }
        if (c.statut === 'EXPEDIEE' && peut('commandes', 'preparer')) actions.push(<button key="liv" className="btn b-ink sm" type="button" disabled={statut.occupe} onClick={() => statut.demander(c, 'LIVREE')}><Icone nom="check" taille={17} />Marquer livrée</button>);

        return (
          <>
            <Barre
              titre={<>{c.numero} <Pastille statut={c.statut} style={{ verticalAlign: 'middle', marginLeft: 6 }}>{info.libelle}</Pastille> <span className="ch" style={{ verticalAlign: 'middle' }}>{CANAL[c.canal]}</span></>}
              sousTitre={`${c.client_nom}, ${c.canal === 'WEB' ? 'commandée sur la boutique' : 'créée'} le ${dateHeure(c.date_commande)}${c.cree_par ? ` par ${c.cree_par}` : ''}`}
              fil={[['Commandes', '/equipe/commandes'], [c.numero]]}>
              {/* Les documents de la commande, selon où elle en est */}
              <Imprimer documents={[
                c.statut !== 'ANNULEE' && ['Bon de commande', `/api/commandes/${c.numero}/bon-commande.pdf`, c.statut === 'BROUILLON' ? 'Le devis à faire signer au client, avec les prix' : 'Ce que le client a commandé, avec les prix et la TVA'],
                ['CONFIRMEE', 'EN_PREPARATION', 'EXPEDIEE', 'LIVREE'].includes(c.statut) && ['Bon de préparation', `/api/commandes/${c.numero}/bon-preparation.pdf`, 'Pour le magasin : les articles rangés par rayon, à cocher'],
                !avantConfirmation && c.statut !== 'ANNULEE' && ['Bon de livraison', `/api/commandes/${c.numero}/bon-livraison.pdf`, 'Sans prix, à faire signer à la livraison'],
                c.facture && peut('factures') && ['Facture', `/api/factures/${c.facture}/pdf`, `${c.facture}, avec la TVA taux par taux`],
              ]} />
              {['BROUILLON', 'NOUVELLE', 'CONFIRMEE', 'EN_PREPARATION'].includes(c.statut) && peut('commandes', 'modifier') && (
                <button className="btn b-rose sm" type="button" onClick={() => statut.demander(c, 'ANNULEE')}>Annuler</button>
              )}
              {actions}
            </Barre>

            <Avancement c={c} />

            <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) 340px', gap: 16, marginTop: 16 }}>
              <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
                <section className="panel scrollx" aria-labelledby="articles" style={{ padding: '20px 0 8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '0 20px 12px', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <h2 id="articles" style={{ fontSize: 16, fontWeight: 650 }}>Articles</h2>
                      <p className="mut" style={{ fontSize: 13 }}>{pluriel(c.nb_produits, 'produit')}, {pluriel(c.nb_articles, 'article')}{['CONFIRMEE', 'EN_PREPARATION'].includes(c.statut) ? ' réservés en stock' : ''}</p>
                    </div>
                    <p className="mut" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}><Icone nom="lock" taille={15} />Prix du catalogue, non négociables</p>
                  </div>
                  <table className="tbl">
                    <thead><tr><th>Produit</th><th>{avantConfirmation ? 'Stock' : 'Préparation'}</th><th className="r">Quantité</th><th className="r">Prix unitaire HT</th><th className="r">Total HT</th></tr></thead>
                    <tbody>
                      {c.lignes.map((l) => (
                        <tr key={l.code}>
                          <td>
                            <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                              <Vignette image={l.image} />
                              <span><Link className="lien" to={`/equipe/produits/${l.code}`} style={{ fontWeight: 600 }}>{l.designation}</Link><span className="sub">{l.code}, {l.rayon}</span></span>
                            </span>
                          </td>
                          <td>
                            {/* « manque » vient du serveur : ce qui empêche l'étape suivante (confirmer, puis expédier) */}
                            {avantConfirmation
                              ? (l.manque > 0 ? <Pastille classe="p-late">{l.manque >= l.quantite ? 'Rupture' : `Manque ${l.manque}`}</Pastille> : <Pastille classe="p-done">Disponible</Pastille>)
                              : l.prepare ? <Pastille classe="p-done">Préparé</Pastille>
                                : l.manque > 0 && ['CONFIRMEE', 'EN_PREPARATION'].includes(c.statut) ? <Pastille classe="p-late" title="Attend la réception du fournisseur">{`Manque ${l.manque}`}</Pastille>
                                  : <Pastille classe="p-draft">À préparer</Pastille>}
                          </td>
                          <td className="r num">{l.quantite}</td>
                          <td className="r num"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icone nom="lock" taille={14} style={{ color: '#566778' }} />{mad(l.prix_unitaire)}</span></td>
                          <td className="r num" style={{ fontWeight: 650 }}>{mad(l.total_ht)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {['CONFIRMEE', 'EN_PREPARATION'].includes(c.statut) && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 20px 8px', borderTop: '1px solid rgba(28,43,75,.07)' }}>
                      <p style={{ fontSize: 13.5, flex: 1 }}>Préparation : {prepares} ligne{prepares > 1 ? 's' : ''} sur {c.lignes.length}</p>
                      <div className="bar" style={{ width: 160 }}><span style={{ width: `${(prepares / c.lignes.length) * 100}%`, background: '#1C7A63' }} /></div>
                    </div>
                  )}
                </section>

                <section className="panel" aria-labelledby="historique" style={{ padding: '20px 22px 10px' }}>
                  <h2 id="historique" style={{ fontSize: 16, fontWeight: 650 }}>Historique</h2>
                  <ul style={{ marginTop: 8 }}>
                    {c.historique.length === 0 && <li className="mut" style={{ fontSize: 14, padding: '10px 0' }}>Aucun événement enregistré pour cette commande.</li>}
                    {[...c.historique].reverse().map((h, i) => (
                      <li key={i} style={{ display: 'flex', gap: 14, padding: '10px 0', borderTop: '1px solid rgba(28,43,75,.07)', fontSize: 14 }}>
                        <span className="mut num" style={{ width: 104, flex: 'none', fontSize: 13 }}>{dateCourte(h.date_action).slice(0, 5)}, {heure(h.date_action)}</span>
                        <span><b style={{ fontWeight: 600 }}>{h.acteur}</b> {h.action}{h.details ? ` : ${h.details}` : ''}.</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              <div style={{ display: 'grid', gap: 16 }}>
                <Cadre titre="Client">
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 12 }}>
                    <Avatar texte={initiales(c.client_nom)} fond={type?.fond} encre={type?.encre} taille={44} />
                    <p style={{ lineHeight: 1.3, minWidth: 0 }}>
                      {peut('clients') ? <Link to={`/equipe/clients/${c.client_code}`} style={{ fontWeight: 650, textDecoration: 'none' }}>{c.client_nom}</Link> : <b>{c.client_nom}</b>}
                      <br /><span className="mut num" style={{ fontSize: 13 }}>{c.client_code}, {c.client_ville}</span>
                    </p>
                  </div>
                  <p style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
                    <Pastille type="client" statut={c.type_client} />
                    {c.remise_appliquee > 0 && <Pastille classe="p-done" point={false}>Remise {c.remise_appliquee} %</Pastille>}
                    {c.compte_pro && <Pastille classe="p-conf" point={false}>Compte pro</Pastille>}
                  </p>
                  {(c.contact || c.adresse_livraison) && (
                    <p style={{ fontSize: 13.5, marginTop: 12 }}>{c.contact}{c.contact && c.adresse_livraison && <br />}{c.adresse_livraison && <span className="mut">Livraison : {c.adresse_livraison}</span>}</p>
                  )}
                  <p style={{ display: 'flex', gap: 6, marginTop: 12, flexWrap: 'wrap' }}>
                    {c.telephone && <a className="btn b-paper xs" href={`tel:${c.telephone.replace(/\s/g, '')}`}><Icone nom="phone" taille={15} />{telephone(c.telephone)}</a>}
                    {c.email && <a className="btn b-paper xs" href={`mailto:${c.email}?subject=${encodeURIComponent(`Votre commande ${c.numero}`)}`}><Icone nom="mail" taille={15} />E-mail</a>}
                  </p>
                </Cadre>

                <Cadre titre="Paiement">
                  <p style={{ fontSize: 15, fontWeight: 600, marginTop: 10 }}>{CONDITION[c.condition]}</p>
                  {c.facture ? (
                    <>
                      <p style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, fontSize: 14 }}>
                        Facture {peut('factures') ? <Link to={`/equipe/factures?facture=${c.facture}`} style={{ fontWeight: 650 }}>{c.facture}</Link> : <b>{c.facture}</b>}
                        <Pastille type="facture" statut={c.facture_statut} style={{ height: 22, fontSize: 12 }} />
                      </p>
                      <p className="mut num" style={{ fontSize: 13.5, marginTop: 4 }}>Échéance le {dateCourte(c.date_echeance)}{c.reste > 0 ? `, reste ${mad(c.reste)} MAD` : ''}</p>
                      {peut('factures') && <a className="lk" href={`/api/factures/${c.facture}/pdf`} target="_blank" rel="noreferrer" style={{ marginTop: 8 }}><Icone nom="file" taille={15} />Facture en PDF</a>}
                    </>
                  ) : (
                    <p className="mut" style={{ fontSize: 13.5, marginTop: 6 }}>
                      La facture sera émise à l’expédition.{c.condition === 'T30' ? ' Le délai de 30 jours part de sa date.' : ' Le client paie à la réception.'}
                    </p>
                  )}
                  {c.compte_pro && c.plafond_encours && <p className="mut num" style={{ fontSize: 12.5, marginTop: 8 }}>Plafond d’encours : {mad(c.plafond_encours, 0)} MAD</p>}
                </Cadre>

                <Cadre titre="Totaux">
                  <div style={{ marginTop: 8 }}>
                    {[
                      ['Sous-total HT', c.sous_total_ht],
                      c.remise_ht > 0 && [`Remise client ${c.remise_appliquee} %`, -c.remise_ht],
                      c.frais_livraison_ht > 0 && ['Frais de livraison HT', c.frais_livraison_ht],
                      ['Net HT', c.net_ht],
                      ['TVA 20 %', c.tva],
                    ].filter(Boolean).map(([l, v]) => (
                      <p key={l} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', fontSize: 14 }}><span className="mut">{l}</span><span className="num">{mad(v)}</span></p>
                    ))}
                  </div>
                  <p style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 8, paddingTop: 10, borderTop: '1.5px dashed rgba(28,43,75,.22)' }}>
                    <b>Total TTC</b><b className="num" style={{ fontSize: 20, letterSpacing: '-.01em' }}>{mad(c.total_ttc)} <span style={{ fontSize: 13, color: '#566778' }}>MAD</span></b>
                  </p>
                </Cadre>

                {c.note && (
                  <Cadre titre="Note interne">
                    <p style={{ fontSize: 13.5, marginTop: 8, whiteSpace: 'pre-line' }}>{c.note}</p>
                  </Cadre>
                )}
              </div>
            </div>
            {statut.fenetres}
          </>
        );
      }}
    </Charge>
  );
}
