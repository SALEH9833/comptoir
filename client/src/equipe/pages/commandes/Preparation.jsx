// La préparation d'une commande, pensée pour le téléphone du magasinier : on coche chaque ligne en la mettant dans le carton.
// Un lecteur de code-barres se comporte comme un clavier : il tape le code du produit puis « Entrée ».
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../../api.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../contextes/Toast.jsx';
import { Barre } from '../../Gabarit.jsx';
import { useStatut } from './useStatut.jsx';
import { STATUT_COMMANDE } from '../../../libelles.js';
import { dateCourte } from '../../../format.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import Vignette from '../../../composants/Vignette.jsx';
import { Charge } from '../../../composants/Etats.jsx';

export default function Preparation() {
  const { numero } = useParams();
  const etat = useApi(`/commandes/${numero}`);
  const statut = useStatut(etat.recharger);
  const toast = useToast();
  const [code, setCode] = useState('');
  const [enCours, setEnCours] = useState(null);

  async function cocher(c, ligne, prepare = !ligne.prepare) {
    setEnCours(ligne.code);
    try {
      if (c.statut === 'CONFIRMEE') await api.patch(`/commandes/${c.numero}/statut`, { statut: 'EN_PREPARATION' });
      await api.patch(`/commandes/${c.numero}/lignes/${ligne.code}`, { prepare });
      etat.recharger();
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      setEnCours(null);
    }
  }

  function scanner(e, c) {
    e.preventDefault();
    const cherche = code.trim().toLowerCase();
    const ligne = c.lignes.find((l) => l.code.toLowerCase() === cherche || l.code.toLowerCase().endsWith(cherche.padStart(6, '0')));
    if (!ligne) toast(`${code} n’est pas dans cette commande.`, 'err');
    else if (ligne.prepare) toast(`${ligne.designation} est déjà cochée.`);
    else cocher(c, ligne, true);
    setCode('');
  }

  return (
    <Charge etat={etat}>
      {(c) => {
        const fait = c.lignes.filter((l) => l.prepare).length;
        const fini = fait === c.lignes.length;
        const preparable = ['CONFIRMEE', 'EN_PREPARATION'].includes(c.statut);
        return (
          <div style={{ maxWidth: 620, margin: '0 auto' }}>
            <Barre titre={`Préparer ${c.numero}`} sousTitre={`${c.client_nom}, ${c.client_ville}. Livraison prévue le ${dateCourte(c.date_livraison_prevue)}.`} fil={[['Commandes', '/equipe/commandes?statut=CONFIRMEE'], [c.numero, `/equipe/commandes/${c.numero}`], ['Préparation']]}>
              <a className="btn b-paper sm" href={`/api/commandes/${c.numero}/bon-preparation.pdf`} target="_blank" rel="noreferrer"><Icone nom="print" taille={17} />Bon de préparation</a>
            </Barre>
            {!preparable && <p className="alerte info" style={{ marginBottom: 14 }}>Cette commande est {STATUT_COMMANDE[c.statut].libelle.toLowerCase()} : rien à préparer. <Link to={`/equipe/commandes/${c.numero}`} style={{ marginLeft: 'auto' }}>Voir la commande</Link></p>}

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '0 4px', fontSize: 13.5 }}>
              <span className="bar" style={{ flex: 1, height: 6 }}><span style={{ width: `${(fait / c.lignes.length) * 100}%`, background: '#1C7A63' }} /></span>
              <b className="num">{fait} sur {c.lignes.length}</b>
              <Pastille statut={c.statut} style={{ marginLeft: 6 }} />
            </div>

            <ul className="panel" style={{ marginTop: 14, borderRadius: 22, padding: 0, overflow: 'hidden' }}>
              {c.lignes.map((l, i) => (
                <li key={l.code}>
                  <button type="button" disabled={!preparable || enCours === l.code} onClick={() => cocher(c, l)} aria-pressed={l.prepare}
                    style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '13px 16px', border: 0, borderTop: i ? '1px solid rgba(28,43,75,.07)' : 0, background: 'transparent', textAlign: 'left', opacity: l.prepare ? 0.62 : 1 }}>
                    <span style={{ width: 28, height: 28, borderRadius: 9, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', ...(l.prepare ? { background: '#1C7A63', color: '#fff' } : { boxShadow: 'inset 0 0 0 2px rgba(28,43,75,.3)' }) }}>
                      {l.prepare && <Icone nom="check" taille={15} epaisseur={2.6} />}
                    </span>
                    <Vignette image={l.image} taille={36} />
                    <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
                      <b style={{ display: 'block', fontSize: 14.5, fontWeight: 600, textDecoration: l.prepare ? 'line-through' : 'none' }}>{l.designation}</b>
                      <span className="mut" style={{ fontSize: 12.5 }}>Rayon {l.rayon?.toLowerCase()}, {l.code}{l.manque > 0 ? `, seulement ${l.stock} en magasin : attendre le fournisseur` : ''}</span>
                    </span>
                    <b className="num" style={{ fontSize: 20 }}>{l.quantite}</b>
                  </button>
                </li>
              ))}
            </ul>

            {preparable && (
              <>
                <form onSubmit={(e) => scanner(e, c)} className="in" style={{ marginTop: 12, height: 48, borderRadius: 999 }}>
                  <Icone nom="camera" taille={18} style={{ color: '#566778' }} />
                  <input aria-label="Code produit scanné" placeholder="Scanner ou taper un code produit (Pr-000031)" value={code} onChange={(e) => setCode(e.target.value)} />
                  <button className="btn b-paper xs" type="submit" disabled={!code.trim()}>Cocher</button>
                </form>
                <button className="btn b-ink" type="button" style={{ width: '100%', marginTop: 10 }} disabled={!fini || statut.occupe || c.statut !== 'EN_PREPARATION'} onClick={() => statut.changer(c.numero, 'EXPEDIEE')}>
                  <Icone nom="truck" taille={18} />Marquer comme expédiée
                </button>
                <p className="mut" style={{ fontSize: 12.5, textAlign: 'center', marginTop: 8 }}>{fini ? 'Tout est prêt : l’expédition sort le stock et émet la facture.' : 'Possible quand toutes les lignes sont cochées.'}</p>
              </>
            )}
            {statut.fenetres}
          </div>
        );
      }}
    </Charge>
  );
}
