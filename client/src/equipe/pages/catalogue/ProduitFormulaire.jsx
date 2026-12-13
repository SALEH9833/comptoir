// Créer un produit, ou voir et modifier une fiche produit (stock, mouvements, ventes).
// Le stock ne se modifie jamais à la main dans la fiche : seulement par des mouvements tracés.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../../../api.js';
import { useApi } from '../../../hooks/useApi.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { useToast } from '../../../contextes/Toast.jsx';
import { useGabarit, Barre } from '../../Gabarit.jsx';
import { Section, Regles, Ligne } from '../../Blocs.jsx';
import { mad, pct, dateCourte, heure } from '../../../format.js';
import { FAMILLE } from '../../../libelles.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import Modale from '../../../composants/Modale.jsx';
import { imageProduit } from '../../../composants/Vignette.jsx';
import { Champ, Interrupteur, ErreurFormulaire } from '../../../composants/Formulaire.jsx';
import { Chargement } from '../../../composants/Etats.jsx';

// Les images livrées avec l'application (client/public/images/produits)
const IMAGES = ['agrafeuse', 'bloc-notes', 'bristol', 'cahier-bleu', 'cahier-menthe', 'calculatrice', 'calque', 'carnet-dessin', 'classeur', 'compas', 'crayons',
  'enveloppe', 'fiches', 'gomme', 'notes', 'papier-couleur', 'ramette', 'regle', 'stylo', 'surligneurs', 'trombone'].map((n) => `${n}.svg`);

const VIDE = { designation: '', famille: 'FO', rayon: '', fournisseur_id: '', prix_unitaire: '', prix_achat_ht: '', taux_tva: 20, stock: 0, seuil_alerte: 10, retour_prevu: '', description: '', image: null };

function Mouvement({ produit, onFermer, onFait }) {
  const toast = useToast();
  const [m, setM] = useState({ type: 'ENTREE', quantite: '', document: '' });
  const [erreur, setErreur] = useState(null);
  async function envoyer(e) {
    e.preventDefault();
    try {
      await api.post('/stock/mouvements', { produit_id: produit.id, ...m });
      toast('Mouvement enregistré');
      onFait();
    } catch (x) { setErreur(x); }
  }
  return (
    <Modale titre="Mouvement de stock" sousTitre={`${produit.designation}, ${produit.stock} en stock`} onFermer={onFermer}>
      <form onSubmit={envoyer} style={{ display: 'grid', gap: 14 }}>
        <ErreurFormulaire erreur={erreur} />
        <div className="seg" style={{ display: 'flex' }}>
          {[['ENTREE', 'Entrée'], ['SORTIE', 'Sortie'], ['AJUSTEMENT', 'Ajustement']].map(([v, t]) => (
            <button key={v} type="button" aria-pressed={m.type === v} style={{ flex: 1, justifyContent: 'center' }} onClick={() => setM({ ...m, type: v })}>{t}</button>
          ))}
        </div>
        <Champ label={m.type === 'AJUSTEMENT' ? 'Écart (+ ou −)' : 'Quantité'} erreur={erreur?.champs?.quantite} aide={m.type === 'AJUSTEMENT' ? 'Par exemple −2 pour deux articles abîmés' : undefined}>
          <input value={m.quantite} onChange={(e) => setM({ ...m, quantite: e.target.value })} inputMode="numeric" autoFocus required />
        </Champ>
        <Champ label="Motif ou document" aide="Il apparaît dans l’historique du produit"><input value={m.document} onChange={(e) => setM({ ...m, document: e.target.value })} placeholder="Casse, don à une école, correction" /></Champ>
        <button className="btn b-ink" type="submit">Enregistrer</button>
      </form>
    </Modale>
  );
}

export default function ProduitFormulaire() {
  const { code } = useParams();
  const naviguer = useNavigate();
  const toast = useToast();
  const { peut } = useEquipe();
  const { rechargerCompteurs } = useGabarit();
  const references = useApi('/references');
  const [d, setD] = useState(code ? null : VIDE);
  const [fiche, setFiche] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [choixImage, setChoixImage] = useState(false);
  const [mouvement, setMouvement] = useState(false);
  const modifiable = peut('produits', 'modifier');

  function charger() {
    api.get(`/produits/${code}`).then((p) => {
      setFiche(p);
      setD({ ...VIDE, ...Object.fromEntries(Object.keys(VIDE).map((k) => [k, p[k] ?? VIDE[k]])), retour_prevu: p.retour_prevu ?? '' });
    });
  }
  useEffect(() => { if (code) charger(); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!d) return <Chargement />;
  const champ = (nom) => ({ value: d[nom] ?? '', onChange: (e) => setD({ ...d, [nom]: e.target.value }), disabled: !modifiable });
  const err = erreur?.champs ?? {};
  const nombre = (v) => Number(String(v ?? '').replace(',', '.'));
  const ttc = nombre(d.prix_unitaire) * (1 + Number(d.taux_tva) / 100);
  // La marge unitaire : prix de vente HT moins prix d'achat HT
  const marge = nombre(d.prix_unitaire) - nombre(d.prix_achat_ht);
  const tauxMarge = nombre(d.prix_unitaire) > 0 && nombre(d.prix_achat_ht) > 0 ? (marge / nombre(d.prix_unitaire)) * 100 : null;
  const rayons = [...new Set((references.donnees?.rayons ?? []).filter((r) => r.famille === d.famille).map((r) => r.rayon))];

  async function enregistrer(e) {
    e.preventDefault();
    setErreur(null);
    setEnvoi(true);
    try {
      const corps = { ...d, retour_prevu: d.retour_prevu || null, prix_achat_ht: d.prix_achat_ht === '' ? null : d.prix_achat_ht };
      const r = code ? await api.put(`/produits/${code}`, corps) : await api.post('/produits', corps);
      toast(code ? 'Produit enregistré' : `Produit ${r.code} créé`);
      if (code) charger(); else naviguer(`/equipe/produits/${r.code}`);
    } catch (x) {
      setErreur(x);
    } finally {
      setEnvoi(false);
    }
  }

  async function basculerArchive(visible) {
    const r = await api.patch(`/produits/${code}/archive`, { archive: !visible });
    toast(r.archive ? 'Produit retiré de la boutique' : 'Produit remis en vente');
    charger();
  }

  return (
    <>
    <form onSubmit={enregistrer} noValidate>
      <Barre titre={code ? d.designation : 'Nouveau produit'} fil={[['Produits', '/equipe/produits'], [code ?? 'Nouveau produit']]}
        sousTitre={fiche ? `${fiche.code}, fournisseur ${fiche.fournisseur}` : undefined}>
        {modifiable && <Link className="btn b-paper sm" to="/equipe/produits">Annuler</Link>}
        {modifiable && <button className="btn b-ink sm" type="submit" disabled={envoi}>{envoi ? 'Enregistrement…' : 'Enregistrer le produit'}</button>}
      </Barre>
      <ErreurFormulaire erreur={erreur} style={{ margin: '-6px 0 16px' }} />

      <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) 340px', gap: 16 }}>
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <Section titre="Identification">
            <div className="g2" style={{ gridTemplateColumns: '200px minmax(0, 1fr)', gap: 14 }}>
              <label className="fld"><span>Code produit</span><span className="in" style={{ background: 'rgba(28,43,75,.04)', boxShadow: 'none' }}><span className="num mut">{code ?? 'Pr-……'}</span></span><span className="aide">{code ? 'Ne change jamais' : 'Attribué à l’enregistrement'}</span></label>
              <Champ label="Désignation" erreur={err.designation}><input {...champ('designation')} required /></Champ>
            </div>
            <div>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Famille</p>
              <div className="seg" role="radiogroup" aria-label="Famille" style={{ display: 'flex' }}>
                {Object.entries(FAMILLE).map(([k, f]) => (
                  <button key={k} type="button" role="radio" aria-checked={d.famille === k} aria-pressed={d.famille === k} disabled={!modifiable} onClick={() => setD({ ...d, famille: k, rayon: '' })} style={{ flex: 1, justifyContent: 'center' }}>
                    {f.libelle}<span className="mut" style={{ fontSize: 11.5, fontWeight: 500 }}>{k}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 14 }}>
              <Champ label="Rayon" erreur={err.rayon} aide="Un rayon existant, ou un nouveau">
                <input {...champ('rayon')} list="rayons" />
                <datalist id="rayons">{rayons.map((r) => <option key={r} value={r} />)}</datalist>
              </Champ>
              <Champ label="Fournisseur" erreur={err.fournisseur_id}>
                <select {...champ('fournisseur_id')} required>
                  <option value="">Choisir le fournisseur</option>
                  {references.donnees?.fournisseurs.map((x) => <option key={x.id} value={x.id}>{x.nom}, {x.code}</option>)}
                </select>
              </Champ>
            </div>
            <Champ label="Description" zone erreur={err.description} aide="Affichée sur la fiche produit de la boutique"><textarea {...champ('description')} rows={3} /></Champ>
          </Section>

          <Section titre="Prix">
            <div className="g3" style={{ gap: 14 }}>
              <Champ label="Prix unitaire HT" erreur={err.prix_unitaire}><input {...champ('prix_unitaire')} inputMode="decimal" required /><span className="mut" style={{ fontSize: 14 }}>MAD</span></Champ>
              <Champ label="TVA" erreur={err.taux_tva}>
                <select {...champ('taux_tva')}>{[20, 14, 10, 7, 0].map((t) => <option key={t} value={t}>{t} %</option>)}</select>
              </Champ>
              <label className="fld"><span>Prix TTC</span><span className="in" style={{ background: 'rgba(28,43,75,.04)', boxShadow: 'none' }}><span className="num mut">{Number.isFinite(ttc) && ttc > 0 ? `${mad(ttc)} MAD` : '—'}</span></span><span className="aide">Calculé</span></label>
            </div>
            <div className="g3" style={{ gap: 14 }}>
              <Champ label="Prix d’achat HT" erreur={err.prix_achat_ht} aide="Payé au fournisseur ; la réception d’un bon le met à jour"><input {...champ('prix_achat_ht')} inputMode="decimal" /><span className="mut" style={{ fontSize: 14 }}>MAD</span></Champ>
              <label className="fld"><span>Marge unitaire</span><span className="in" style={{ background: 'rgba(28,43,75,.04)', boxShadow: 'none' }}><span className="num" style={{ color: tauxMarge !== null && marge < 0 ? '#943457' : undefined }}>{tauxMarge === null ? '—' : `${mad(marge)} MAD`}</span></span><span className="aide">Prix de vente HT moins prix d’achat</span></label>
              <label className="fld"><span>Taux de marge</span><span className="in" style={{ background: 'rgba(28,43,75,.04)', boxShadow: 'none' }}><span className="num">{tauxMarge === null ? '—' : pct(tauxMarge, false)}</span></span><span className="aide">Part de la marge dans le prix HT</span></label>
            </div>
            <p className="mut" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}><Icone nom="lock" taille={15} />Le prix n’est pas négociable : il s’applique tel quel à chaque commande, et reste figé sur les commandes déjà passées.</p>
          </Section>

          <Section titre="Stock" droite={code && peut('stock', 'modifier') && <button className="btn b-paper xs" type="button" onClick={() => setMouvement(true)}><Icone nom="swap" taille={15} />Mouvement</button>}>
            <div className="g3" style={{ gap: 14 }}>
              {code ? (
                <label className="fld"><span>En stock</span><span className="in" style={{ background: 'rgba(28,43,75,.04)', boxShadow: 'none' }}><span className="num" style={{ fontWeight: 650 }}>{fiche.stock}</span><span className="mut" style={{ fontSize: 13 }}>{fiche.reserve + (fiche.attente ?? 0) > 0 ? `${[fiche.reserve > 0 && `${fiche.reserve} réservés`, fiche.attente > 0 && `${fiche.attente} en commande web`].filter(Boolean).join(', ')}, ${fiche.vendable} libres` : 'rien de promis, tout est libre'}</span></span><span className="aide">Changé par les mouvements</span></label>
              ) : (
                <Champ label="Stock initial" erreur={err.stock} aide="Ensuite, seuls les mouvements le changent"><input {...champ('stock')} inputMode="numeric" /></Champ>
              )}
              <Champ label="Seuil d’alerte" erreur={err.seuil_alerte} aide="Nour prévient en dessous"><input {...champ('seuil_alerte')} inputMode="numeric" /></Champ>
              <Champ label="Retour prévu" erreur={err.retour_prevu} aide="Si le produit est en rupture"><input {...champ('retour_prevu')} type="date" /></Champ>
            </div>
            {fiche?.attentes > 0 && (
              <p className="alerte info" style={{ marginTop: 14 }}>
                <Icone nom="bell" style={{ marginTop: 1 }} />
                <span>{fiche.attentes === 1 ? 'Une personne attend' : `${fiche.attentes} personnes attendent`} le retour de ce produit. Un e-mail part tout seul à la prochaine entrée en stock.</span>
              </p>
            )}
            {fiche?.mouvements?.length > 0 && (
              <div className="scrollx">
                <table className="tbl" style={{ marginTop: 4 }}>
                  <thead><tr><th style={{ paddingLeft: 0 }}>Date</th><th>Mouvement</th><th className="r">Quantité</th><th>Document</th><th style={{ paddingRight: 0 }}>Par</th></tr></thead>
                  <tbody>
                    {fiche.mouvements.map((m, i) => (
                      <tr key={i}>
                        <td className="num" style={{ paddingLeft: 0, height: 44 }}>{dateCourte(m.date_mouvement)} <span className="mut">{heure(m.date_mouvement)}</span></td>
                        <td><Pastille type="mouvement" statut={m.type} /></td>
                        <td className="r num" style={{ fontWeight: 650, color: m.quantite > 0 ? '#16624F' : undefined }}>{m.quantite > 0 ? '+' : '−'}{Math.abs(m.quantite)}</td>
                        <td>{m.document}</td>
                        <td className="mut" style={{ paddingRight: 0 }}>{m.utilisateur ?? 'Système'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          <section className="panel" style={{ padding: '18px 20px 20px' }}>
            <h2 style={{ fontSize: 15, fontWeight: 650 }}>Sur la boutique</h2>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', height: 170, marginTop: 12, borderRadius: 16, background: 'radial-gradient(120% 95% at 28% 12%, #F8FAFB 0%, #E8EEF1 78%)', color: '#8798A3' }}>
              {d.image ? <img src={imageProduit(d.image)} alt="" style={{ maxHeight: 130, maxWidth: '70%', filter: 'drop-shadow(1px 2px 1px rgba(18,46,58,.14)) drop-shadow(4px 8px 8px rgba(18,46,58,.12))' }} /> : <Icone nom="box" taille={48} epaisseur={1.2} />}
              {!code && <Pastille classe="p-new" point={false} style={{ position: 'absolute', left: 10, top: 10, height: 22, fontSize: 12 }}>Nouveau</Pastille>}
              {modifiable && <button className="btn b-paper xs" type="button" style={{ position: 'absolute', right: 10, bottom: 10 }} onClick={() => setChoixImage(true)}><Icone nom="camera" taille={15} />Changer</button>}
            </div>
            <p style={{ fontSize: 15, fontWeight: 600, marginTop: 12 }}>{d.designation || 'Désignation du produit'}</p>
            <p className="num" style={{ fontSize: 14 }}><b>{Number.isFinite(ttc) && ttc > 0 ? mad(ttc) : '—'} MAD</b> <span className="mut">TTC</span></p>
            {code && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 14, fontSize: 14 }}>
                <span id="visible">Visible sur la boutique</span>
                <Interrupteur petit actif={!fiche.archive} onChange={basculerArchive} label="Visible sur la boutique" disabled={!modifiable} />
              </div>
            )}
            {code && <p style={{ marginTop: 10 }}><a className="lk" href={`/produits/${code}`} target="_blank" rel="noreferrer"><Icone nom="eye" taille={15} />Voir la fiche publique</a></p>}
          </section>
          {fiche && (
            <section className="panel" style={{ padding: '18px 20px' }}>
              <h2 style={{ fontSize: 15, fontWeight: 650 }}>Ventes, 12 mois</h2>
              <Ligne libelle="Quantité vendue" style={{ paddingTop: 8 }}>{mad(fiche.ventes_12_mois.quantite, 0)}</Ligne>
              <Ligne libelle="Chiffre d’affaires facturé HT">{mad(fiche.marge_12_mois?.ca_ht ?? 0)} MAD</Ligne>
              <Ligne libelle="Marge brute">{mad(fiche.marge_12_mois?.marge_ht ?? 0)} MAD{fiche.marge_12_mois?.ca_ht ? <span className="mut"> ({pct((fiche.marge_12_mois.marge_ht / fiche.marge_12_mois.ca_ht) * 100, false)})</span> : null}</Ligne>
            </section>
          )}
          <Regles titre="Ce que vérifie le serveur" items={[
            ['Désignation obligatoire', 'Refus 400 si le champ est vide'],
            ['Prix supérieur à 0', 'Contrainte de la base : prix_unitaire > 0'],
            ['Famille PA, BU, FO ou LI', 'Clé étrangère vers la table famille'],
            ['Un seul fournisseur, existant', 'Règle R6 : fournisseur_id obligatoire'],
          ]} />
        </div>
      </div>
    </form>

      {choixImage && (
        <Modale titre="Choisir l’image" onFermer={() => setChoixImage(false)} largeur={560}>
          <ul style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))', gap: 10 }}>
            {IMAGES.map((img) => (
              <li key={img}>
                <button type="button" aria-label={img} aria-pressed={d.image === img} onClick={() => { setD({ ...d, image: img }); setChoixImage(false); }}
                  style={{ width: '100%', height: 88, border: 0, borderRadius: 14, background: 'radial-gradient(120% 95% at 28% 12%, #F8FAFB 0%, #E8EEF1 78%)', boxShadow: d.image === img ? '0 0 0 2px #1C2B4B' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <img src={imageProduit(img)} alt="" style={{ maxHeight: 64, maxWidth: '72%' }} />
                </button>
              </li>
            ))}
          </ul>
        </Modale>
      )}
      {mouvement && fiche && <Mouvement produit={fiche} onFermer={() => setMouvement(false)} onFait={() => { setMouvement(false); charger(); rechargerCompteurs(); }} />}
    </>
  );
}
