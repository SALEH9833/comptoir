// Le stock : sa valeur, les produits en alerte par fournisseur, les derniers mouvements.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api, avecParametres } from '../../../api.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAttente } from '../../../hooks/useAttente.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { useToast } from '../../../contextes/Toast.jsx';
import { useGabarit, Barre } from '../../Gabarit.jsx';
import { mad, heure, jourRelatif, jourLong, pluriel, dateCourte } from '../../../format.js';
import { TYPE_MOUVEMENT } from '../../../libelles.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import Modale from '../../../composants/Modale.jsx';
import Vignette from '../../../composants/Vignette.jsx';
import { Champ, ErreurFormulaire } from '../../../composants/Formulaire.jsx';
import { Charge } from '../../../composants/Etats.jsx';

export function Jauge({ stock, seuil, largeur = 70, titre }) {
  return (
    <>
      <span className="num" title={titre} style={{ width: 52, textAlign: 'right', fontSize: 13, ...(stock === 0 ? { color: '#943457', fontWeight: 650 } : {}) }}>{stock} / {seuil}</span>
      <span className="bar" style={{ width: largeur, height: 5 }}><span style={{ width: `${Math.max((stock / seuil) * 100, 4)}%`, background: stock === 0 ? '#943457' : '#7A8A1E' }} /></span>
    </>
  );
}

/** Une entrée, une sortie ou un ajustement saisi à la main, pour n'importe quel produit. */
function NouveauMouvement({ onFermer, onFait }) {
  const toast = useToast();
  const [texte, setTexte] = useState('');
  const [produit, setProduit] = useState(null);
  const [m, setM] = useState({ type: 'ENTREE', quantite: '', document: '' });
  const [erreur, setErreur] = useState(null);
  const q = useAttente(texte);
  const { donnees } = useApi(!produit && q.length >= 2 ? avecParametres('/produits', { q, par: 6 }) : null);
  async function envoyer(e) {
    e.preventDefault();
    try {
      await api.post('/stock/mouvements', { produit_id: produit.id, ...m });
      toast(`Mouvement enregistré pour ${produit.designation}`);
      onFait();
    } catch (x) { setErreur(x); }
  }
  return (
    <Modale titre="Mouvement de stock" sousTitre="Casse, don, correction : chaque mouvement est tracé avec votre nom." onFermer={onFermer}>
      <form onSubmit={envoyer} style={{ display: 'grid', gap: 14 }}>
        <ErreurFormulaire erreur={erreur} />
        {produit ? (
          <p style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
            <Vignette image={produit.image} taille={36} /><span style={{ flex: 1 }}><b>{produit.designation}</b><span className="mut" style={{ display: 'block', fontSize: 12.5 }}>{produit.code}, {produit.stock} en stock</span></span>
            <button className="btn b-paper xs" type="button" onClick={() => setProduit(null)}>Changer</button>
          </p>
        ) : (
          <div>
            <Champ label="Produit"><Icone nom="search" taille={17} style={{ color: '#566778' }} /><input value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Nom ou référence" autoFocus /></Champ>
            <ul style={{ marginTop: 6 }}>
              {donnees?.produits.map((p) => (
                <li key={p.code}><button type="button" className="b-ghost btn sm" style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => setProduit(p)}>{p.designation}<span className="mut" style={{ marginLeft: 'auto', fontWeight: 500 }}>{p.stock} en stock</span></button></li>
              ))}
            </ul>
          </div>
        )}
        <div className="seg" style={{ display: 'flex' }}>
          {[['ENTREE', 'Entrée'], ['SORTIE', 'Sortie'], ['AJUSTEMENT', 'Ajustement']].map(([v, t]) => (
            <button key={v} type="button" aria-pressed={m.type === v} style={{ flex: 1, justifyContent: 'center' }} onClick={() => setM({ ...m, type: v })}>{t}</button>
          ))}
        </div>
        <div className="g2" style={{ gridTemplateColumns: '140px minmax(0, 1fr)', gap: 12 }}>
          <Champ label={m.type === 'AJUSTEMENT' ? 'Écart' : 'Quantité'} erreur={erreur?.champs?.quantite}><input value={m.quantite} onChange={(e) => setM({ ...m, quantite: e.target.value })} inputMode="numeric" required /></Champ>
          <Champ label="Motif"><input value={m.document} onChange={(e) => setM({ ...m, document: e.target.value })} placeholder="Casse, don, correction" /></Champ>
        </div>
        <button className="btn b-ink" type="submit" disabled={!produit}>Enregistrer</button>
      </form>
    </Modale>
  );
}

export default function Stock() {
  const etat = useApi('/stock');
  const { peut } = useEquipe();
  const { rechargerCompteurs, compteurs } = useGabarit();
  const toast = useToast();
  const naviguer = useNavigate();
  const [mouvement, setMouvement] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  async function creerBons() {
    setEnvoi(true);
    try {
      const r = await api.post('/bons/depuis-alertes');
      toast(r.message);
      rechargerCompteurs();
      if (r.bons.length) naviguer('/equipe/approvisionnements?statut=BROUILLON');
      else etat.recharger();
    } catch (e) { toast(e.message, 'err'); } finally { setEnvoi(false); }
  }

  return (
    <Charge etat={etat}>
      {({ resume, alertes, mouvements, receptions }) => {
        const parFournisseur = Map.groupBy(alertes, (a) => a.fournisseur_nom);
        const rec = receptions[0];
        const nonCommandes = alertes.filter((a) => !a.bon_en_cours).length;
        return (
          <>
            <Barre titre="Stock" sousTitre={`${mad(resume.references, 0)} références en vente, ${mad(resume.unites, 0)} articles en rayon.`}>
              {peut('stock', 'modifier') && <button className="btn b-paper sm" type="button" onClick={() => setMouvement(true)}><Icone nom="swap" taille={17} />Mouvement</button>}
              {peut('stock', 'modifier') && <Link className="btn b-ink sm" to="/equipe/approvisionnements?nouveau=1"><Icone nom="plus" taille={17} epaisseur={2} />Bon de commande</Link>}
            </Barre>

            <div className="g3 cascade" style={{ gap: 14 }}>
              <div className="panel" style={{ padding: '18px 20px' }}>
                <p className="k">Valeur du stock HT</p>
                <p className="big" style={{ fontSize: 26, marginTop: 6 }}>{mad(resume.valeur_ht)}<span style={{ fontSize: 14, color: '#566778', marginLeft: 4 }}>MAD</span></p>
                <p className="mut num" style={{ fontSize: 12.5 }}>au prix d’achat, {mad(resume.unites, 0)} articles ; {mad(resume.valeur_vente_ht, 0)} au prix de vente{resume.sans_prix_achat ? `, ${resume.sans_prix_achat} sans prix d’achat` : ''}</p>
              </div>
              <div className="panel" style={{ padding: '18px 20px' }}>
                <p className="k">Sous le seuil d’alerte</p>
                <p className="big" style={{ fontSize: 26, marginTop: 6 }}>{resume.alertes} {resume.ruptures > 0 && <Pastille classe="p-late" style={{ verticalAlign: 'middle', fontSize: 12 }}>{resume.ruptures} en rupture</Pastille>}</p>
                <p className="mut" style={{ fontSize: 12.5 }}>chez {pluriel(resume.fournisseurs_en_alerte, 'fournisseur')}</p>
              </div>
              <div className="panel" style={{ padding: '18px 20px' }}>
                <p className="k">{receptions.length > 1 ? `${receptions.length} réceptions attendues` : 'Réception attendue'}</p>
                {rec ? (
                  <>
                    <p style={{ fontSize: 17, fontWeight: 650, marginTop: 8 }}><Link to={`/equipe/approvisionnements?bon=${rec.numero}`} style={{ textDecoration: 'none' }}>{rec.numero}</Link></p>
                    <p className="mut" style={{ fontSize: 12.5 }}>{rec.fournisseur}, {jourLong(rec.date_reception_prevue).replace(/ \d{4}$/, '')}</p>
                  </>
                ) : <p className="mut" style={{ fontSize: 14, marginTop: 8 }}>Aucun bon envoyé en attente.</p>}
              </div>
            </div>

            <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 14, marginTop: 14 }}>
              <section className="panel" style={{ padding: '18px 20px 14px' }}>
                <div className="bloc-titre" style={{ marginBottom: 6 }}><h2 style={{ fontSize: 16, fontWeight: 650 }}>Alertes</h2><span className="mut" style={{ fontSize: 12.5 }}>libre / seuil</span></div>
                {alertes.length === 0 && <p className="mut" style={{ fontSize: 14, padding: '10px 0' }}>Aucun produit sous le seuil. Tout va bien.</p>}
                {[...parFournisseur].map(([fournisseur, liste]) => (
                  <div key={fournisseur} style={{ padding: '10px 0', borderTop: '1px solid rgba(28,43,75,.07)' }}>
                    <p style={{ fontSize: 13, fontWeight: 650, color: '#3B4C5A' }}>{fournisseur}</p>
                    <ul>
                      {liste.map((a) => (
                        <li key={a.code} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0' }}>
                          <Link to={`/equipe/produits/${a.code}`} className="ell" style={{ flex: 1, minWidth: 0, fontSize: 13.5, textDecoration: 'none' }}>{a.designation}</Link>
                          {a.bon_en_cours ? <Link to={`/equipe/approvisionnements?bon=${a.bon_en_cours}`} className="ch" style={{ textDecoration: 'none' }}>{a.bon_en_cours}</Link> : a.retour_prevu ? <span className="ch">retour {dateCourte(a.retour_prevu).slice(0, 5)}</span> : null}
                          <Jauge stock={a.vendable ?? a.stock} seuil={a.seuil_alerte} titre={a.reserve + a.attente > 0 ? `${a.stock} en magasin, ${a.reserve + a.attente} promis à des commandes` : undefined} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                {peut('stock', 'modifier') && nonCommandes > 0 && (
                  <button className="btn b-paper sm" type="button" style={{ width: '100%', marginTop: 8 }} disabled={envoi} onClick={creerBons}>
                    Créer les bons de commande pour {pluriel(nonCommandes, 'produit')}
                  </button>
                )}
                {nonCommandes === 0 && alertes.length > 0 && <p className="mut" style={{ fontSize: 13, marginTop: 8 }}>Chaque produit en alerte est déjà sur un bon de commande.</p>}
              </section>

              <section className="panel" style={{ padding: '18px 20px 10px' }}>
                <div className="bloc-titre" style={{ marginBottom: 0 }}><h2 style={{ fontSize: 16, fontWeight: 650 }}>Derniers mouvements</h2>{peut('administration') && <Link className="lk" to="/equipe/journal">Journal</Link>}</div>
                <ul style={{ marginTop: 8 }}>
                  {mouvements.slice(0, 12).map((m) => {
                    const quand = jourRelatif(m.date_mouvement, compteurs?.aujourdhui);
                    return (
                      <li key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 0', borderTop: '1px solid rgba(28,43,75,.07)' }}>
                        <span className="mut num" style={{ width: 54, fontSize: 12.5, flex: 'none', lineHeight: 1.25 }}>{quand}<br />{heure(m.date_mouvement)}</span>
                        <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
                          <Link to={`/equipe/produits/${m.code}`} className="ell" style={{ display: 'block', fontSize: 13.5, fontWeight: 600, textDecoration: 'none' }}>{m.designation}</Link>
                          <span className="mut ell" style={{ display: 'block', fontSize: 12.5 }}>{TYPE_MOUVEMENT[m.type]?.libelle}, {m.document}{m.utilisateur ? `, ${m.utilisateur.split(' ')[0]}` : ''}</span>
                        </span>
                        <b className="num" style={{ width: 48, textAlign: 'right', fontSize: 13.5, color: m.quantite > 0 ? '#16624F' : undefined }}>{m.quantite > 0 ? '+' : '−'}{Math.abs(m.quantite)}</b>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </div>
            {mouvement && <NouveauMouvement onFermer={() => setMouvement(false)} onFait={() => { setMouvement(false); etat.recharger(); rechargerCompteurs(); }} />}
          </>
        );
      }}
    </Charge>
  );
}

