// Le tableau de bord : les chiffres du mois, ce qui attend l'équipe, l'activité récente.
// Une seule requête : GET /api/stats/tableau-de-bord (serveur/src/routes/stats.js).
import { useState } from 'react';
import { Link } from 'react-router';
import { useApi } from '../../hooks/useApi.js';
import { useEquipe } from '../../contextes/SessionEquipe.jsx';
import { useGabarit, Barre } from '../Gabarit.jsx';
import { mad, pct, evolution, jourLong, heure, MOIS_LONGS, pluriel, jourRelatif, joursEntre, dateCourte } from '../../format.js';
import Icone from '../../composants/Icone.jsx';
import Nombre from '../../composants/Nombre.jsx';
import { Nour } from '../../composants/Marque.jsx';
import Vignette from '../../composants/Vignette.jsx';
import Pastille from '../../composants/Pastille.jsx';
import { Charge } from '../../composants/Etats.jsx';
import { Segment } from '../../composants/Formulaire.jsx';
import { Courbe, BarreH } from '../../composants/Graphiques.jsx';

function Evolution({ valeur, suffixe = 'sur un an' }) {
  if (valeur === null || !Number.isFinite(valeur)) return null;
  return <><span className={`pl ${valeur >= 0 ? 'p-done' : 'p-late'}`}>{pct(valeur)}</span> <span className="mut">{suffixe}</span></>;
}

function Indicateur({ libelle, valeur, unite, pied, ton }) {
  return (
    <div className="panel" style={{ padding: '20px 22px' }}>
      <p className="k">{libelle}</p>
      <p className="big" style={{ marginTop: 8, color: ton === 'retard' ? '#943457' : undefined }}>
        {valeur}{unite && <span style={{ fontSize: 15, fontWeight: 600, color: '#566778', marginLeft: 5, letterSpacing: 0 }}>{unite}</span>}
      </p>
      <p style={{ fontSize: 13.5, marginTop: 8 }}>{pied}</p>
    </div>
  );
}

const PICTO_ACTIVITE = {
  commande: ['orders', 'p-new'], bon_commande: ['restock', 'p-prep'], facture: ['cash', 'p-done'], stock: ['layers', 'p-warn'],
  produit: ['layers', 'p-warn'], nour: ['chat', 'p-conf'], client: ['clients', 'p-prep'], utilisateur: ['user', 'p-draft'], parametre: ['settings', 'p-draft'],
};

export default function TableauDeBord() {
  const etat = useApi('/stats/tableau-de-bord');
  const { utilisateur, peut } = useEquipe();
  const { basculer } = useGabarit();
  const [periode, setPeriode] = useState('an');
  const prenom = utilisateur.nom.split(' ')[0];
  // Le chiffre d'affaires ne s'affiche qu'aux rôles qui lisent les rapports (le serveur ne l'envoie pas aux autres) :
  // le magasinier voit ses quantités, à préparer, en alerte, à recevoir.
  const ventes = peut('rapports');

  return (
    <Charge etat={etat}>
      {({ kpi, mois, jours, familles, produits, activite, aTraiter }) => {
        const j = kpi.aujourdhui;
        // Le panier moyen se lit sur les commandes confirmées des 30 jours ; le chiffre d'affaires, sur les factures
        const panier = kpi.panier30 ?? 0;
        const panierAn = kpi.panier30_an_passe;
        const douze = mois.slice(-13, -1);              // les 12 derniers mois complets
        const avant = mois.slice(-25, -13);             // les 12 mois d'avant
        const total12 = douze.reduce((s, m) => s + m.ca_ht, 0);
        const totalAvant = avant.reduce((s, m) => s + m.ca_ht, 0);
        const total30 = jours.reduce((s, d) => s + d.ca_ht, 0);
        const nomMois = (m) => MOIS_LONGS[Number(m.slice(5)) - 1];
        const points = periode === 'an'
          ? douze.map((m) => ({ etiquette: nomMois(m.mois)[0].toUpperCase(), titre: `${nomMois(m.mois)} ${m.mois.slice(0, 4)}`.replace(/^./, (c) => c.toUpperCase()), valeur: m.ca_ht }))
          : jours.map((d, i) => ({ etiquette: i % 5 === 4 || i === jours.length - 1 ? String(Number(d.jour.slice(8))) : '', titre: jourLong(d.jour).replace(/^./, (c) => c.toUpperCase()), valeur: d.ca_ht }));

        const ancienne = aTraiter.nouvelle_plus_ancienne;
        const aFaire = [
          peut('commandes', 'modifier') && aTraiter.nouvelles > 0 && {
            icone: 'orders', classe: 'p-new', lien: '/equipe/commandes?statut=NOUVELLE',
            titre: `${pluriel(aTraiter.nouvelles, 'commande web', 'commandes web')} à confirmer`,
            sous: `La plus ancienne ${jourRelatif(ancienne, j) === 'Hier' ? `depuis hier, ${heure(ancienne)}` : `du ${jourRelatif(ancienne, j).toLowerCase()}, ${heure(ancienne)}`}`,
          },
          peut('stock') && aTraiter.alertes > 0 && {
            icone: 'layers', classe: 'p-warn', lien: '/equipe/stock',
            titre: `${pluriel(aTraiter.alertes, 'produit')} sous le seuil d’alerte`,
            sous: `Dont ${aTraiter.ruptures} en rupture, chez ${pluriel(aTraiter.fournisseurs_en_alerte, 'fournisseur')}`,
          },
          peut('factures') && aTraiter.echeances_semaine > 0 && {
            icone: 'invoice', classe: 'p-conf', lien: '/equipe/factures',
            titre: `${pluriel(aTraiter.echeances_semaine, 'échéance')} cette semaine`, sous: `${mad(aTraiter.echeances_semaine_montant)} MAD attendus`,
          },
          peut('stock') && aTraiter.receptions?.length > 0 && {
            icone: 'restock', classe: 'p-prep', lien: '/equipe/approvisionnements',
            titre: `${pluriel(aTraiter.receptions.length, 'réception attendue', 'réceptions attendues')}`,
            sous: aTraiter.receptions.slice(0, 2).map((r) => `${r.numero}, ${r.fournisseur}, ${joursEntre(j, r.date_reception_prevue) <= 0 ? 'aujourd’hui' : jourRelatif(r.date_reception_prevue, j).toLowerCase()}`).join(' ; '),
          },
        ].filter(Boolean);

        const sousTitre = {
          MAGASINIER: `${pluriel(aTraiter.a_preparer, 'commande')} à préparer, ${pluriel(aTraiter.alertes, 'produit')} en alerte, ${pluriel(aTraiter.receptions?.length ?? 0, 'réception attendue', 'réceptions attendues')}.`,
          COMPTABLE: `${pluriel(kpi.retard_nb, 'facture')} en retard, ${pluriel(aTraiter.echeances_semaine, 'échéance')} cette semaine.`,
        }[utilisateur.role] ?? `${pluriel(aTraiter.nouvelles, 'commande web', 'commandes web')} ${aTraiter.nouvelles > 1 ? 'attendent' : 'attend'} votre confirmation.`;

        const totalFamilles = familles.reduce((s, f) => s + f.montant, 0);
        const maxFamille = Math.max(...familles.map((f) => f.montant), 1);

        return (
          <>
            <Barre titre={`Bonjour ${prenom}`} sousTitre={`${jourLong(j).replace(/^./, (c) => c.toUpperCase()).replace(/ \d{4}$/, '')}. ${sousTitre}`}>
              {peut('commandes', 'modifier') && <Link className="btn b-ink sm" to="/equipe/commandes/nouvelle"><Icone nom="plus" taille={17} epaisseur={2} />Nouvelle commande</Link>}
            </Barre>

            <div className="kg cascade">
              {/* <Nombre> fait défiler les chiffres jusqu'à leur valeur (et d'une valeur à l'autre quand une commande arrive) */}
              {ventes ? (
                <>
                  <Indicateur libelle="Chiffre d’affaires HT, 30 jours" valeur={<Nombre valeur={kpi.ca30} format={mad} />} unite="MAD" pied={<Evolution valeur={evolution(kpi.ca30, kpi.ca30_an_passe)} />} />
                  <Indicateur libelle="Commandes, 30 jours" valeur={<Nombre valeur={kpi.commandes30} />} pied={<><span className="ch">{kpi.commandes30_web} web</span> <span className="ch">{kpi.commandes30_comptoir} comptoir</span></>} />
                  <Indicateur libelle="Panier moyen HT" valeur={<Nombre valeur={panier} format={mad} />} unite="MAD" pied={<Evolution valeur={evolution(panier, panierAn)} />} />
                  <Indicateur libelle="Factures en retard" valeur={<Nombre valeur={kpi.retard_montant} format={mad} />} unite="MAD" ton="retard"
                    pied={<><span className="mut">{pluriel(kpi.retard_nb, 'facture')}, la plus ancienne à {kpi.retard_max_jours} jours.</span> {peut('factures') && <Link className="lk" to="/equipe/factures?statut=EN_RETARD">Relancer</Link>}</>} />
                </>
              ) : (
                <>
                  <Indicateur libelle="Commandes à préparer" valeur={<Nombre valeur={aTraiter.a_preparer} />}
                    pied={<><span className="mut">dont {aTraiter.en_preparation} en préparation.</span> <Link className="lk" to="/equipe/commandes?statut=CONFIRMEE">Préparer</Link></>} />
                  <Indicateur libelle="Sous le seuil d’alerte" valeur={<Nombre valeur={aTraiter.alertes} />} ton={aTraiter.ruptures > 0 ? 'retard' : undefined}
                    pied={<><span className="mut">dont {aTraiter.ruptures} en rupture.</span> <Link className="lk" to="/equipe/stock">Stock</Link></>} />
                  <Indicateur libelle="Réceptions attendues" valeur={<Nombre valeur={aTraiter.receptions?.length ?? 0} />}
                    pied={<><span className="mut">{aTraiter.bons_nour > 0 ? `${pluriel(aTraiter.bons_nour, 'bon proposé', 'bons proposés')} par Nour.` : 'Bons envoyés aux fournisseurs.'}</span> <Link className="lk" to="/equipe/approvisionnements">Voir</Link></>} />
                  <Indicateur libelle="Commandes, 30 jours" valeur={<Nombre valeur={kpi.commandes30} />} pied={<><span className="ch">{kpi.commandes30_web} web</span> <span className="ch">{kpi.commandes30_comptoir} comptoir</span></>} />
                </>
              )}
            </div>

            <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) 380px', gap: 16, marginTop: 16 }}>
              {ventes ? <section className="panel" aria-labelledby="ca" style={{ padding: '22px 24px 18px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
                  <div>
                    <h2 id="ca" style={{ fontSize: 16, fontWeight: 650 }}>Chiffre d’affaires HT</h2>
                    <p className="mut" style={{ fontSize: 13 }}>{periode === 'an' ? `${points[0].titre} à ${points.at(-1).titre.toLowerCase()}` : 'Les 30 derniers jours'}</p>
                  </div>
                  <Segment label="Période" options={[['jours', '30 jours'], ['an', '12 mois']]} valeur={periode} onChange={setPeriode} />
                </div>
                <p style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 14, flexWrap: 'wrap' }}>
                  <span className="big"><Nombre valeur={periode === 'an' ? total12 : total30} format={mad} /><span style={{ fontSize: 15, color: '#566778', marginLeft: 5, letterSpacing: 0 }}>MAD</span></span>
                  {periode === 'an' ? <Evolution valeur={evolution(total12, totalAvant)} /> : <Evolution valeur={evolution(kpi.ca30, kpi.ca30_an_passe)} />}
                </p>
                <div style={{ marginTop: 26 }}>
                  <Courbe key={periode} points={points} label={`Chiffre d’affaires HT, ${periode === 'an' ? 'par mois sur 12 mois' : 'par jour sur 30 jours'}`} />
                </div>
              </section> : (
                <section className="panel" aria-labelledby="prep" style={{ padding: '20px 22px 10px' }}>
                  <div className="bloc-titre"><h2 id="prep" style={{ fontSize: 16, fontWeight: 650 }}>À préparer</h2><Link className="lk" to="/equipe/commandes?statut=CONFIRMEE">Toutes</Link></div>
                  <ul style={{ marginTop: 6 }}>
                    {!aTraiter.preparer?.length && <li className="mut" style={{ padding: '14px 0', fontSize: 14 }}>Aucune commande à préparer.</li>}
                    {aTraiter.preparer?.map((c) => (
                      <li key={c.numero}>
                        <Link to={peut('commandes', 'preparer') ? `/equipe/preparation/${c.numero}` : `/equipe/commandes/${c.numero}`}
                          style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 0', borderTop: '1px solid rgba(28,43,75,.07)', textDecoration: 'none' }}>
                          <span style={{ flex: 1, minWidth: 0, lineHeight: 1.35 }}>
                            <b style={{ fontSize: 14.5, fontWeight: 600 }}>{c.numero}</b> <span className="mut" style={{ fontSize: 13.5 }}>{c.client_nom}</span>
                            <span className="mut num" style={{ display: 'block', fontSize: 13 }}>{pluriel(c.articles ?? 0, 'article')}{c.date_livraison_prevue ? `, livraison prévue le ${dateCourte(c.date_livraison_prevue)}` : ''}</span>
                          </span>
                          <Pastille statut={c.statut} />
                          <Icone nom="chev" taille={17} style={{ color: '#566778' }} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="panel" aria-labelledby="todo" style={{ padding: '20px 20px 10px' }}>
                <h2 id="todo" style={{ fontSize: 16, fontWeight: 650 }}>À traiter aujourd’hui</h2>
                <ul style={{ marginTop: 8 }}>
                  {aFaire.length === 0 && <li className="mut" style={{ padding: '14px 4px', fontSize: 14 }}>Rien d’urgent. Bonne journée.</li>}
                  {aFaire.map((t) => (
                    <li key={t.lien}>
                      <Link to={t.lien} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '13px 4px', borderTop: '1px solid rgba(28,43,75,.07)', textDecoration: 'none' }}>
                        <span className={`pl nd ${t.classe}`} style={{ width: 38, height: 38, padding: 0, justifyContent: 'center', borderRadius: 11 }}><Icone nom={t.icone} taille={19} /></span>
                        <span style={{ flex: 1, lineHeight: 1.35 }}><b style={{ fontSize: 14.5, fontWeight: 600 }}>{t.titre}</b><span className="mut" style={{ display: 'block', fontSize: 13 }}>{t.sous}</span></span>
                        <Icone nom="chev" taille={17} style={{ color: '#566778' }} />
                      </Link>
                    </li>
                  ))}
                </ul>
                {aTraiter.bons_nour > 0 && peut('stock') && (
                  <p style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '6px -6px 6px', padding: 12, borderRadius: 14, background: 'rgba(155,232,211,.28)', fontSize: 13.5, lineHeight: 1.4 }}>
                    <Nour taille={26} />
                    <span style={{ flex: 1 }}>Nour a préparé {pluriel(aTraiter.bons_nour, 'bon de commande', 'bons de commande')} pour les produits en alerte.</span>
                    <Link className="btn b-paper xs" to="/equipe/approvisionnements?statut=BROUILLON">Voir</Link>
                  </p>
                )}
                {aTraiter.bons_nour === 0 && (
                  <button type="button" onClick={() => basculer('nour')} style={{ display: 'flex', width: 'calc(100% + 12px)', alignItems: 'center', gap: 10, margin: '6px -6px 6px', padding: 12, border: 0, borderRadius: 14, background: 'rgba(155,232,211,.28)', fontSize: 13.5, textAlign: 'left' }}>
                    <Nour taille={26} /><span style={{ flex: 1 }}>Une question sur le stock ou les ventes ? Demandez à Nour.</span>
                  </button>
                )}
              </section>
            </div>

            <div className="g3 cascade" style={{ display: 'grid', gridTemplateColumns: `repeat(${ventes ? 3 : 2}, minmax(0, 1fr))`, gap: 16, marginTop: 16 }}>
              {ventes && <section className="panel" aria-labelledby="fam" style={{ padding: '20px 22px 12px' }}>
                <div className="bloc-titre" style={{ marginBottom: 8 }}><h2 id="fam" style={{ fontSize: 16, fontWeight: 650 }}>Ventes par famille</h2><span className="mut" style={{ fontSize: 12.5 }}>HT, 30 jours</span></div>
                {familles.map((f, i) => (
                  <BarreH key={f.famille} libelle={f.libelle} valeur={f.montant} max={maxFamille} detail={pct((f.montant / totalFamilles) * 100, false)} couleur={i === 0 ? '#1C2B4B' : '#5E7290'} />
                ))}
              </section>}
              <section className="panel" aria-labelledby="best" style={{ padding: '20px 22px 12px' }}>
                <div className="bloc-titre" style={{ marginBottom: 8 }}><h2 id="best" style={{ fontSize: 16, fontWeight: 650 }}>Meilleurs produits</h2><span className="mut" style={{ fontSize: 12.5 }}>{ventes ? 'HT, 30 jours' : 'Vendus, 30 jours'}</span></div>
                <ul>
                  {produits.map((p) => (
                    <li key={p.code}>
                      <Link to={`/equipe/produits/${p.code}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 0', borderTop: '1px solid rgba(28,43,75,.07)', textDecoration: 'none' }}>
                        <Vignette image={p.image} />
                        <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
                          <span className="ell" style={{ display: 'block', fontSize: 14, fontWeight: 600 }}>{p.designation}</span>
                          <span className="mut num" style={{ fontSize: 12.5 }}>{mad(p.quantite, 0)} vendus</span>
                        </span>
                        {ventes && <b className="num" style={{ fontSize: 14 }}>{mad(p.montant)}</b>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="panel" aria-labelledby="act" style={{ padding: '20px 22px 12px' }}>
                <div className="bloc-titre" style={{ marginBottom: 8 }}>
                  <h2 id="act" style={{ fontSize: 16, fontWeight: 650 }}>Activité récente</h2>
                  {peut('administration') && <Link className="lk" to="/equipe/journal">Journal</Link>}
                </div>
                <ul>
                  {activite.slice(0, 5).map((a, i) => {
                    const [icone, classe] = PICTO_ACTIVITE[a.entite] ?? ['journal', 'p-draft'];
                    return (
                      <li key={i} style={{ display: 'flex', gap: 12, padding: '10px 0', borderTop: '1px solid rgba(28,43,75,.07)' }}>
                        <span className={`pl nd ${classe}`} style={{ width: 32, height: 32, padding: 0, justifyContent: 'center', borderRadius: 10, flex: 'none' }}><Icone nom={icone} taille={16} /></span>
                        <span style={{ flex: 1, minWidth: 0, lineHeight: 1.35 }}>
                          <b className="ell" style={{ display: 'block', fontSize: 14, fontWeight: 600 }}>{a.acteur === 'Boutique' ? 'Nouvelle commande web' : `${a.acteur} ${a.action}`}</b>
                          <span className="mut ell" style={{ display: 'block', fontSize: 12.5 }}>{[a.entite_code, a.details].filter(Boolean).join(', ')}</span>
                        </span>
                        <span className="mut num" style={{ fontSize: 12.5 }}>{jourRelatif(a.date_action, j) === 'Aujourd’hui' ? heure(a.date_action) : jourRelatif(a.date_action, j)}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </div>
          </>
        );
      }}
    </Charge>
  );
}
