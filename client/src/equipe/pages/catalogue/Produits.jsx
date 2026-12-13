// Le catalogue vu par l'équipe : une carte par produit, avec son stock face au seuil d'alerte.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useApi } from '../../../hooks/useApi.js';
import { useFiltres } from '../../../hooks/useFiltres.js';
import { useAttente } from '../../../hooks/useAttente.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { avecParametres } from '../../../api.js';
import { Barre } from '../../Gabarit.jsx';
import { mad } from '../../../format.js';
import { FAMILLE } from '../../../libelles.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import { imageProduit } from '../../../composants/Vignette.jsx';
import { Segment } from '../../../composants/Formulaire.jsx';
import { Erreur, Chargement, Vide } from '../../../composants/Etats.jsx';

const PAR_PAGE = 24;

function CarteProduit({ p, modifiable }) {
  // « libre » : le stock que personne n'a encore promis (les alertes et la boutique se lisent dessus)
  const libre = p.vendable ?? p.stock;
  const ratio = Math.min(libre / Math.max(p.seuil_alerte * 3, 1), 1) * 100;
  const couleur = libre === 0 ? '#943457' : libre < p.seuil_alerte ? '#7A8A1E' : '#1C7A63';
  const promis = (p.reserve ?? 0) + (p.attente ?? 0);
  return (
    <li className="panel" style={{ padding: '8px 8px 14px', borderRadius: 20, opacity: p.archive ? 0.6 : 1 }}>
      <Link to={`/equipe/produits/${p.code}`} style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', height: 140, borderRadius: 14, background: 'radial-gradient(120% 95% at 28% 12%, #F8FAFB 0%, #E8EEF1 78%)', color: '#8798A3' }} aria-label={p.designation}>
        {p.image
          ? <img src={imageProduit(p.image)} alt="" style={{ maxHeight: 112, maxWidth: '72%', filter: 'drop-shadow(1px 2px 1px rgba(18,46,58,.14)) drop-shadow(4px 8px 8px rgba(18,46,58,.12))', opacity: libre === 0 ? 0.55 : 1 }} />
          : <Icone nom="box" taille={42} epaisseur={1.2} />}
        <span style={{ position: 'absolute', left: 8, top: 8, display: 'flex', gap: 4 }}>
          {p.archive ? <Pastille classe="p-draft">Archivé</Pastille> : libre === 0 ? <Pastille classe="p-late">Rupture</Pastille> : libre < p.seuil_alerte ? <Pastille classe="p-warn">Alerte</Pastille> : null}
        </span>
        {modifiable && <span className="btn b-paper ib" aria-hidden="true" style={{ position: 'absolute', right: 8, top: 8, width: 32, height: 32 }}><Icone nom="edit" taille={15} /></span>}
      </Link>
      <div style={{ padding: '12px 6px 0' }}>
        <p style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <Pastille type="famille" statut={p.famille} point={false} style={{ height: 22, fontSize: 12 }} />
          <span className="mut num" style={{ fontSize: 12.5 }}>{p.code}</span>
        </p>
        <p className="ell" style={{ fontSize: 14.5, fontWeight: 600, marginTop: 8 }} title={p.designation}>{p.designation}</p>
        <p className="num" style={{ fontSize: 13.5, marginTop: 2 }}><b>{mad(p.prix_unitaire)}</b> <span className="mut">HT, {mad(p.prix_ttc)} TTC</span></p>
        <div className="bar" style={{ marginTop: 12, height: 5 }}><span style={{ width: `${Math.max(ratio, 2)}%`, background: couleur }} /></div>
        <p className="mut num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginTop: 6 }}>
          <span title={promis > 0 ? `${p.stock} en magasin, ${promis} promis à des commandes` : undefined}>{mad(libre, 0)} libres{promis > 0 ? ` sur ${mad(p.stock, 0)}` : ''}</span><span>seuil {p.seuil_alerte}</span>
        </p>
      </div>
    </li>
  );
}

export default function Produits() {
  const [f, changer] = useFiltres({ famille: '', etat: '' });
  const [texte, setTexte] = useState(f.q ?? '');
  const [nombre, setNombre] = useState(PAR_PAGE);
  const q = useAttente(texte);
  useEffect(() => { if (q !== (f.q ?? '')) changer({ q }); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setNombre(PAR_PAGE); }, [f.q, f.famille, f.etat, f.fournisseur, f.archives]);

  const { donnees, erreur, recharger } = useApi(avecParametres('/produits', { ...f, par: nombre }));
  const references = useApi('/references');
  const { peut } = useEquipe();
  const cpt = donnees?.compteurs;

  return (
    <>
      <Barre titre="Produits" sousTitre={cpt ? `${mad(cpt.actifs, 0)} références actives. ${cpt.alertes + cpt.ruptures} sous le seuil d’alerte, dont ${cpt.ruptures} en rupture.` : ' '}>
        {peut('produits', 'modifier') && <Link className="btn b-ink sm" to="/equipe/produits/nouveau"><Icone nom="plus" taille={17} epaisseur={2} />Nouveau produit</Link>}
      </Barre>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <span className="in" style={{ width: 260, maxWidth: '100%', height: 38 }}>
          <Icone nom="search" taille={17} style={{ color: '#566778' }} />
          <input type="search" aria-label="Chercher un produit" placeholder="Nom ou référence" value={texte} onChange={(e) => setTexte(e.target.value)} />
        </span>
        <Segment label="Famille" valeur={f.famille} onChange={(v) => changer({ famille: v })} options={[['', 'Toutes'], ...Object.entries(FAMILLE).map(([k, x]) => [k, x.libelle])]} />
        <select className="choix" aria-label="Fournisseur" value={f.fournisseur ?? ''} onChange={(e) => changer({ fournisseur: e.target.value })} style={{ height: 32, fontSize: 13 }}>
          <option value="">Fournisseur : tous</option>
          {references.donnees?.fournisseurs.map((x) => <option key={x.code} value={x.code}>{x.nom}</option>)}
        </select>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} role="group" aria-label="Stock">
          {[['', 'Tous'], ['ok', 'En stock'], ['alerte', `Alerte ${cpt ? cpt.alertes : ''}`], ['rupture', `Rupture ${cpt ? cpt.ruptures : ''}`]].map(([v, t]) => (
            <button key={v} className={`btn xs ${f.etat === v ? 'b-ink' : 'b-paper'}`} type="button" aria-pressed={f.etat === v} onClick={() => changer({ etat: v })}>{t}</button>
          ))}
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, marginLeft: 'auto' }}>
          <input type="checkbox" checked={f.archives === '1'} onChange={(e) => changer({ archives: e.target.checked ? '1' : '' })} />Afficher les archivés
        </label>
      </div>

      <Erreur erreur={erreur} recharger={recharger} />
      {!donnees ? <Chargement /> : donnees.produits.length === 0 ? <Vide titre="Aucun produit">Essayez une autre famille ou un autre mot.</Vide> : (
        <>
          <ul className="pg cascade" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 16 }}>
            {donnees.produits.map((p) => <CarteProduit key={p.code} p={p} modifiable={peut('produits', 'modifier')} />)}
          </ul>
          <p className="mut num" style={{ textAlign: 'center', fontSize: 13.5, marginTop: 22 }}>
            {mad(donnees.produits.length, 0)} produits sur {mad(donnees.total, 0)}.
            {donnees.produits.length < donnees.total && <> <button className="lk" type="button" onClick={() => setNombre((n) => Math.min(n + PAR_PAGE, 100))} disabled={nombre >= 100}>{nombre >= 100 ? 'Affinez la recherche pour voir la suite' : 'Afficher la suite'}</button></>}
          </p>
        </>
      )}
    </>
  );
}
