// Les cartes que Nour joint à ses réponses : des données de la base, jamais inventées.
// Le serveur choisit la carte (services/nour.js) ; ce composant l'affiche selon son type.
import { useState } from 'react';
import { Link } from 'react-router';
import { mad, dateCourte, pluriel } from '../format.js';
import { STATUT_COMMANDE } from '../libelles.js';
import Icone from './Icone.jsx';
import Vignette from './Vignette.jsx';
import Pastille from './Pastille.jsx';
import { useLangue } from '../langue.jsx';

const boite = { padding: '12px 14px', borderRadius: 18, background: '#FBFDFD', boxShadow: '0 0 0 .5px rgba(18,46,58,.08), 0 10px 26px -16px rgba(18,46,58,.3)' };
const ligne = { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: '1px solid rgba(28,43,75,.07)' };

function Proposition({ action, onDecision, libelle }) {
  const [etat, setEtat] = useState(action?.statut ?? 'PROPOSEE');
  const [occupe, setOccupe] = useState(false);
  if (!action) return null;
  async function decider(decision) {
    setOccupe(true);
    try {
      await onDecision(action.id, decision);
      setEtat(decision);
    } finally {
      setOccupe(false);
    }
  }
  if (etat === 'CONFIRMEE') return <p className="alerte ok" style={{ marginTop: 10 }}><Icone nom="check" taille={16} />Confirmé.</p>;
  if (etat === 'ANNULEE') return <p className="alerte info" style={{ marginTop: 10 }}>Proposition écartée.</p>;
  return (
    <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
      <button className="btn b-ink sm" type="button" style={{ flex: 1 }} disabled={occupe} onClick={() => decider('CONFIRMEE')}>{libelle}</button>
      <button className="btn b-paper sm" type="button" disabled={occupe} onClick={() => decider('ANNULEE')}>Écarter</button>
    </div>
  );
}

export default function CarteNour({ carte, espace = 'boutique', onAjouter, onAjouterListe, onDecision }) {
  const equipe = espace === 'equipe';
  const { t } = useLangue(); // dans l'équipe, sans LangueProvider : le français

  if (carte.type === 'produits') {
    if (!carte.produits.length) return null;
    return (
      <ul style={{ ...boite, padding: '4px 14px' }}>
        {carte.produits.map((p, i) => (
          <li key={p.code} style={{ ...ligne, borderTop: i ? ligne.borderTop : 0 }}>
            <Vignette image={p.image} taille={38} />
            <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
              <Link to={equipe ? `/equipe/produits/${p.code}` : `/produits/${p.code}`} className="ell" style={{ display: 'block', fontSize: 13.5, fontWeight: 600, textDecoration: 'none' }}>{p.designation}</Link>
              <span className="mut num" style={{ fontSize: 12.5 }}>{mad(p.prix_ttc)} {t('MAD')}{p.disponible > 0 ? '' : `, ${t('épuisé')}`}</span>
            </span>
            {!equipe && p.disponible > 0 && (
              <button type="button" className="btn b-paper ib" aria-label={t('Ajouter {nom} à ma liste', { nom: p.designation })} style={{ width: 32, height: 32 }} onClick={() => onAjouter?.(p, 1)}>
                <Icone nom="plus" taille={16} />
              </button>
            )}
          </li>
        ))}
      </ul>
    );
  }

  if (carte.type === 'liste') {
    const trouves = carte.lignes.filter((l) => l.produit);
    const total = trouves.reduce((s, l) => s + l.quantite * l.produit.prix_ttc, 0);
    return (
      <section style={boite} aria-label={t('Liste reconnue')}>
        <ul>
          {carte.lignes.map((l, i) => (
            <li key={i} style={{ ...ligne, borderTop: i ? ligne.borderTop : 0, alignItems: 'flex-start' }}>
              <span className="num" style={{ width: 26, fontWeight: 700, fontSize: 13.5 }}>{l.quantite}×</span>
              <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3, fontSize: 13.5 }}>
                {l.produit ? <b style={{ fontWeight: 600 }}>{l.produit.designation}</b> : <span style={{ color: '#943457', fontWeight: 600 }}>{t('Introuvable')}</span>}
                <span className="mut" style={{ display: 'block', fontSize: 12 }}>« {l.texte} »</span>
              </span>
              {l.produit && <b className="num" style={{ fontSize: 13 }}>{mad(l.quantite * l.produit.prix_ttc)}</b>}
            </li>
          ))}
        </ul>
        {trouves.length > 0 && (
          <>
            <p className="num" style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 9, borderTop: '1.5px dashed rgba(28,43,75,.22)', fontSize: 14 }}>
              <span style={{ fontWeight: 600 }}>{t('Total TTC')}</span><b>{mad(total)} {t('MAD')}</b>
            </p>
            {!equipe && <button type="button" className="btn b-ink sm" style={{ width: '100%', marginTop: 12 }} onClick={() => onAjouterListe?.(trouves, carte.lignes.filter((l) => !l.produit))}>{t.p(trouves.length, 'Ajouter {n} produit à ma liste', 'Ajouter {n} produits à ma liste')}</button>}
          </>
        )}
      </section>
    );
  }

  if (carte.type === 'alertes') {
    return (
      <ul style={{ ...boite, padding: '6px 14px' }}>
        {carte.alertes.slice(0, 6).map((a, i) => (
          <li key={a.code} style={{ ...ligne, borderTop: i ? ligne.borderTop : 0, fontSize: 13.5 }}>
            <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
              <Link to={`/equipe/produits/${a.code}`} className="ell" style={{ display: 'block', fontWeight: 600, textDecoration: 'none' }}>{a.designation}</Link>
              <span className="mut" style={{ fontSize: 12 }}>{a.fournisseur_nom}{a.deja_commande ? ', déjà commandé' : ''}</span>
            </span>
            <Pastille classe={a.rupture ? 'p-late' : 'p-warn'} style={{ height: 22, fontSize: 12 }}>{a.rupture ? 'Rupture' : `${a.vendable ?? a.stock} / ${a.seuil_alerte}`}</Pastille>
          </li>
        ))}
        {carte.alertes.length > 6 && <li className="mut" style={{ fontSize: 12.5, padding: '4px 0 2px' }}>et {carte.alertes.length - 6} autres</li>}
      </ul>
    );
  }

  if (carte.type === 'bons') {
    const total = carte.bons.reduce((s, b) => s + Number(b.montant_ht), 0);
    return (
      <section style={boite} aria-label="Bons de commande proposés">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h3 style={{ fontSize: 14.5, fontWeight: 650 }}>Bons de commande proposés</h3>
          <Pastille classe="p-draft" point={false} style={{ height: 22, fontSize: 12 }}>Brouillons</Pastille>
        </div>
        <ul style={{ marginTop: 6 }}>
          {carte.bons.map((b) => (
            <li key={b.numero} style={{ ...ligne, fontSize: 13.5 }}>
              <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}><b style={{ fontWeight: 600 }}>{b.fournisseur}</b><span className="mut" style={{ display: 'block', fontSize: 12 }}>{b.numero}, {pluriel(b.nb_produits, 'produit')}</span></span>
              <b className="num">{mad(b.montant_ht)}</b>
            </li>
          ))}
        </ul>
        <p className="num" style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 9, borderTop: '1.5px dashed rgba(28,43,75,.22)', fontSize: 14 }}>
          <span style={{ fontWeight: 600 }}>Total HT, prix d’achat</span><b>{mad(total)} MAD</b>
        </p>
        <Proposition action={carte.action} onDecision={onDecision} libelle={`Envoyer les ${carte.bons.length} bons`} />
        <p style={{ marginTop: 8 }}><Link className="lk" to="/equipe/approvisionnements">Modifier dans Approvisionnements</Link></p>
      </section>
    );
  }

  if (carte.type === 'relances') {
    return (
      <section style={boite} aria-label="Relances à envoyer">
        <ul>
          {carte.factures.slice(0, 6).map((f, i) => (
            <li key={f.numero} style={{ ...ligne, borderTop: i ? ligne.borderTop : 0, fontSize: 13.5 }}>
              <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}><b style={{ fontWeight: 600 }}>{f.client_nom}</b><span className="mut" style={{ display: 'block', fontSize: 12 }}>{f.numero}, {f.jours_retard} jours{f.email ? '' : ', sans e-mail'}</span></span>
              <b className="num">{mad(f.reste)}</b>
            </li>
          ))}
        </ul>
        <Proposition action={carte.action} onDecision={onDecision} libelle="Envoyer les relances" />
      </section>
    );
  }

  if (carte.type === 'commandes' || carte.type === 'factures') {
    const lignes = carte.type === 'commandes' ? carte.commandes : carte.factures;
    return (
      <ul style={{ ...boite, padding: '4px 14px' }}>
        {lignes.map((x, i) => (
          <li key={x.numero} style={{ ...ligne, borderTop: i ? ligne.borderTop : 0, fontSize: 13.5 }}>
            <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
              <Link to={carte.type === 'commandes' ? `/equipe/commandes/${x.numero}` : `/equipe/factures?facture=${x.numero}`} style={{ fontWeight: 650, textDecoration: 'none' }}>{x.numero}</Link>
              <span className="mut ell" style={{ display: 'block', fontSize: 12 }}>{x.client_nom}{x.date_commande ? `, ${dateCourte(x.date_commande)}` : ''}{x.jours_retard ? `, ${x.jours_retard} jours de retard` : ''}</span>
            </span>
            {x.statut && <Pastille statut={x.statut} style={{ height: 22, fontSize: 12 }}>{STATUT_COMMANDE[x.statut]?.libelle}</Pastille>}
            <b className="num">{mad(x.total_ttc ?? x.reste)}</b>
          </li>
        ))}
      </ul>
    );
  }

  if (carte.type === 'chiffres') {
    const evol = carte.ca_an_passe ? (carte.ca / carte.ca_an_passe - 1) * 100 : null;
    return (
      <div style={{ ...boite, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div><p className="k">CA HT, {carte.jours} jours</p><p className="num" style={{ fontSize: 20, fontWeight: 700 }}>{mad(carte.ca, 0)} MAD</p></div>
        <div><p className="k">Commandes</p><p className="num" style={{ fontSize: 20, fontWeight: 700 }}>{carte.commandes}</p></div>
        {evol !== null && <p className="mut" style={{ gridColumn: '1 / -1', fontSize: 12.5 }}>{evol >= 0 ? '+' : '−'}{Math.abs(evol).toFixed(1).replace('.', ',')} % sur la même période l’an passé</p>}
      </div>
    );
  }

  if (carte.type === 'commande') {
    return (
      <section style={boite}>
        <p style={{ fontSize: 14 }}>Brouillon <b>{carte.numero}</b> pour {carte.client}, {pluriel(carte.lignes.length, 'ligne')}.</p>
        <Link className="btn b-ink sm" to={`/equipe/commandes/${carte.numero}`} style={{ width: '100%', marginTop: 10 }}>Vérifier le brouillon</Link>
      </section>
    );
  }
  return null;
}
