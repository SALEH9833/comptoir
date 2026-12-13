// Les fournisseurs : la liste à gauche, la fiche du fournisseur choisi à droite.
// Règle R6 du sujet : un produit a un seul fournisseur. R7 : un fournisseur fournit un ou plusieurs produits.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../../../api.js';
import { useApi } from '../../../hooks/useApi.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { useToast } from '../../../contextes/Toast.jsx';
import { Barre } from '../../Gabarit.jsx';
import { Ligne } from '../../Blocs.jsx';
import { mad, dateCourte, initiales, pluriel, telephone } from '../../../format.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import Modale from '../../../composants/Modale.jsx';
import { Avatar } from '../../../composants/Marque.jsx';
import { Champ, Interrupteur, ErreurFormulaire } from '../../../composants/Formulaire.jsx';
import { Chargement, Erreur } from '../../../composants/Etats.jsx';

function etatBon(b) {
  if (b.statut === 'BROUILLON') return b.propose_par_nour ? 'Proposé par Nour, à valider' : 'Brouillon';
  if (b.statut === 'ENVOYE') return `Attendu le ${dateCourte(b.date_reception_prevue).slice(0, 5)}`;
  if (b.statut === 'RECU') return 'Reçu, à payer';
  if (b.statut === 'ANNULE') return 'Annulé';
  return `Payé, commandé le ${dateCourte(b.date_bon).slice(0, 5)}`;
}

function FormulaireFournisseur({ fournisseur, onFermer, onFait }) {
  const toast = useToast();
  const [d, setD] = useState(fournisseur ?? { nom: '', ville: '', contact: '', telephone: '', email: '', delai_jours: 3, conditions: '', actif: true });
  const [erreur, setErreur] = useState(null);
  const champ = (nom) => ({ value: d[nom] ?? '', onChange: (e) => setD({ ...d, [nom]: e.target.value }) });
  const err = erreur?.champs ?? {};
  async function envoyer(e) {
    e.preventDefault();
    try {
      const r = fournisseur ? await api.put(`/fournisseurs/${fournisseur.code}`, d) : await api.post('/fournisseurs', d);
      toast(fournisseur ? 'Fournisseur enregistré' : `Fournisseur ${r.code} créé`);
      onFait(r.code);
    } catch (x) { setErreur(x); }
  }
  return (
    <Modale titre={fournisseur ? `Modifier ${fournisseur.nom}` : 'Nouveau fournisseur'} onFermer={onFermer} largeur={560}>
      <form onSubmit={envoyer} style={{ display: 'grid', gap: 14 }}>
        <ErreurFormulaire erreur={erreur?.statut === 409 ? erreur : null} />
        <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)', gap: 12 }}>
          <Champ label="Nom" erreur={err.nom}><input {...champ('nom')} required autoFocus /></Champ>
          <Champ label="Ville" erreur={err.ville}><input {...champ('ville')} required /></Champ>
          <Champ label="Contact" erreur={err.contact}><input {...champ('contact')} /></Champ>
          <Champ label="Téléphone" erreur={err.telephone}><input {...champ('telephone')} type="tel" /></Champ>
          <Champ label="E-mail" erreur={err.email}><input {...champ('email')} type="email" /></Champ>
          <Champ label="Délai de livraison" erreur={err.delai_jours}><input {...champ('delai_jours')} inputMode="numeric" /><span className="mut">jours</span></Champ>
        </div>
        <Champ label="Conditions" erreur={err.conditions} aide="Paiement, franco de port"><input {...champ('conditions')} placeholder="Paiement à 60 jours, franco dès 3 000,00 HT" /></Champ>
        {fournisseur && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, fontSize: 14 }}>
            <span>Fournisseur actif<span className="mut" style={{ display: 'block', fontSize: 12.5 }}>Impossible de le désactiver tant qu’il fournit des produits en vente (règle R7).</span></span>
            <Interrupteur petit actif={d.actif} onChange={(v) => setD({ ...d, actif: v })} label="Fournisseur actif" />
          </div>
        )}
        <button className="btn b-ink" type="submit">Enregistrer</button>
      </form>
    </Modale>
  );
}

export default function Fournisseurs() {
  const [params, setParams] = useSearchParams();
  const [texte, setTexte] = useState('');
  const [anciens, setAnciens] = useState(false);
  const [formulaire, setFormulaire] = useState(null); // 'nouveau' | fournisseur
  const liste = useApi(`/fournisseurs${anciens ? '?anciens=1' : ''}`);
  const choisi = params.get('fournisseur') ?? liste.donnees?.find((f) => f.alertes > 0)?.code ?? liste.donnees?.[0]?.code;
  const fiche = useApi(choisi ? `/fournisseurs/${choisi}` : null);
  const { peut } = useEquipe();
  const visibles = (liste.donnees ?? []).filter((f) => `${f.nom} ${f.ville} ${f.code}`.toLowerCase().includes(texte.toLowerCase()));
  const actifs = liste.donnees?.filter((f) => f.actif) ?? [];
  const enAlerte = actifs.filter((f) => f.alertes > 0);
  const f = fiche.donnees;

  return (
    <>
      <Barre titre="Fournisseurs" sousTitre={liste.donnees ? `${pluriel(actifs.length, 'fournisseur actif', 'fournisseurs actifs')}. ${pluriel(actifs.reduce((s, x) => s + x.alertes, 0), 'produit')} à commander chez ${enAlerte.length} d’entre eux.` : ' '}>
        {peut('produits', 'modifier') && <button className="btn b-ink sm" type="button" onClick={() => setFormulaire('nouveau')}><Icone nom="plus" taille={17} epaisseur={2} />Nouveau fournisseur</button>}
      </Barre>
      <Erreur erreur={liste.erreur} recharger={liste.recharger} />

      <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) 360px', gap: 16 }}>
        <section className="panel scrollx" aria-label="Liste des fournisseurs" style={{ padding: '16px 0 6px' }}>
          <div style={{ padding: '0 20px 14px', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="in" style={{ width: 280, maxWidth: '100%', height: 38 }}>
              <Icone nom="search" taille={17} style={{ color: '#566778' }} />
              <input type="search" aria-label="Chercher un fournisseur" placeholder="Nom ou ville" value={texte} onChange={(e) => setTexte(e.target.value)} />
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto', fontSize: 13.5 }}>
              <span id="anciens">Afficher les anciens</span><Interrupteur petit actif={anciens} onChange={setAnciens} label="Afficher les anciens fournisseurs" />
            </span>
          </div>
          {!liste.donnees ? <Chargement /> : (
            <table className="tbl">
              <thead><tr><th>Fournisseur</th><th>Ville</th><th className="r">Produits</th><th>Délai</th><th className="r">En alerte</th><th className="r" title="Bons reçus pas encore payés, TVA comprise">À payer TTC</th></tr></thead>
              <tbody>
                {visibles.map((x) => (
                  <tr key={x.code} className={`clic ${x.code === choisi ? 'sel' : ''}`} onClick={() => setParams({ fournisseur: x.code }, { replace: true })} style={{ opacity: x.actif ? 1 : 0.55 }}>
                    <td>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <Avatar texte={initiales(x.nom)} fond="#E7EFF8" encre="#2B5788" taille={36} />
                        <span><button type="button" className="lk" style={{ fontSize: 14 }} onClick={() => setParams({ fournisseur: x.code }, { replace: true })}>{x.nom}</button><span className="sub num">{x.code}{x.familles ? `, ${x.familles.toLowerCase()}` : ''}{x.actif ? '' : ', inactif'}</span></span>
                      </span>
                    </td>
                    <td>{x.ville}</td>
                    <td className="r num">{x.produits}</td>
                    <td>{x.delai_jours != null ? pluriel(x.delai_jours, 'jour') : '—'}</td>
                    <td className="r">{x.alertes ? <Pastille classe="p-warn">{x.alertes}</Pastille> : <span className="mut">—</span>}</td>
                    <td className="r num">{x.a_payer ? mad(x.a_payer) : <span className="mut">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <aside style={{ display: 'grid', gap: 16 }}>
          {!f ? <section className="panel"><Chargement /></section> : (
            <>
              <section className="panel" style={{ padding: '20px 20px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Avatar texte={initiales(f.nom)} fond="#E7EFF8" encre="#2B5788" taille={48} />
                  <p style={{ lineHeight: 1.3 }}><b style={{ fontSize: 16 }}>{f.nom}</b><br /><span className="mut num" style={{ fontSize: 13 }}>{f.code}, {f.ville}</span></p>
                </div>
                {(f.contact || f.telephone || f.email) && <p style={{ fontSize: 13.5, marginTop: 14 }}>{f.contact}<br /><span className="mut num">{telephone(f.telephone)}<br />{f.email}</span></p>}
                <div style={{ marginTop: 10 }}>
                  {f.conditions?.split(', ').map((c, i) => <Ligne key={i} libelle={i === 0 ? 'Conditions' : ''}>{c}</Ligne>)}
                  <Ligne libelle="Délai de livraison">{f.delai_jours != null ? pluriel(f.delai_jours, 'jour') : '—'}</Ligne>
                  <Ligne libelle="Produits en vente">{f.produits.length}</Ligne>
                </div>
                <p style={{ display: 'flex', gap: 6, marginTop: 14, flexWrap: 'wrap' }}>
                  {f.telephone && <a className="btn b-paper xs" href={`tel:${f.telephone.replace(/\s/g, '')}`}><Icone nom="phone" taille={15} />Appeler</a>}
                  {f.email && <a className="btn b-paper xs" href={`mailto:${f.email}`}><Icone nom="mail" taille={15} />E-mail</a>}
                  {peut('produits', 'modifier') && <button className="btn b-paper xs" type="button" onClick={() => setFormulaire(f)}><Icone nom="edit" taille={15} />Modifier</button>}
                  <Link className="btn b-paper xs" to={`/equipe/produits?fournisseur=${f.code}`}>Produits</Link>
                </p>
              </section>
              {peut('stock') && (
                <section className="panel" style={{ padding: '18px 20px 10px' }}>
                  <div className="bloc-titre" style={{ marginBottom: 0 }}><h2 style={{ fontSize: 16, fontWeight: 650 }}>Bons de commande</h2><Link className="lk" to="/equipe/approvisionnements">Tous</Link></div>
                  <ul style={{ marginTop: 8 }}>
                    {f.bons.length === 0 && <li className="mut" style={{ fontSize: 13.5, padding: '8px 0' }}>Aucun bon pour ce fournisseur.</li>}
                    {f.bons.slice(0, 4).map((b) => (
                      <li key={b.numero} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: '1px solid rgba(28,43,75,.07)' }}>
                        <span style={{ flex: 1, lineHeight: 1.35 }}>
                          <Link to={`/equipe/approvisionnements?bon=${b.numero}`} style={{ fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>{b.numero}</Link>{' '}
                          <Pastille type="bon" statut={b.statut} point={false} style={{ marginLeft: 4, height: 22, fontSize: 12 }} />
                          <span className="mut" style={{ display: 'block', fontSize: 12.5 }}>{etatBon(b)}, {pluriel(b.nb_produits, 'produit')}</span>
                        </span>
                        <b className="num" style={{ fontSize: 14 }}>{mad(b.montant_ht)}</b>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {f.alertes.length > 0 && (
                <section className="panel" style={{ padding: '18px 20px 12px' }}>
                  <div className="bloc-titre" style={{ marginBottom: 0 }}><h2 style={{ fontSize: 16, fontWeight: 650 }}>Produits en alerte</h2><span className="mut" style={{ fontSize: 12.5 }}>stock / seuil</span></div>
                  <ul style={{ marginTop: 6 }}>
                    {f.alertes.map((a) => (
                      <li key={a.code} style={{ padding: '8px 0', borderTop: '1px solid rgba(28,43,75,.07)' }}>
                        <p style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13.5 }}>
                          <Link to={`/equipe/produits/${a.code}`} style={{ textDecoration: 'none' }}>{a.designation}</Link>
                          <span className="num" style={a.stock === 0 ? { color: '#943457', fontWeight: 650 } : undefined}>{a.stock} / {a.seuil_alerte}</span>
                        </p>
                        <div className="bar" style={{ marginTop: 6, height: 5 }}><span style={{ width: `${Math.max((a.stock / a.seuil_alerte) * 100, 3)}%`, background: a.stock === 0 ? '#943457' : '#7A8A1E' }} /></div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </aside>
      </div>
      {formulaire && (
        <FormulaireFournisseur fournisseur={formulaire === 'nouveau' ? null : formulaire} onFermer={() => setFormulaire(null)}
          onFait={(code) => { setFormulaire(null); liste.recharger(); fiche.recharger(); setParams({ fournisseur: code }, { replace: true }); }} />
      )}
    </>
  );
}
