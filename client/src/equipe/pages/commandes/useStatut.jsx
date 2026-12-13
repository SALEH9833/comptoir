// Faire avancer une commande (confirmer, préparer, expédier, livrer, annuler), depuis la liste ou la fiche.
// Le serveur vérifie la règle (services/commandes.js) ; ici on gère ses réponses, dont le stock insuffisant.
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../../api.js';
import { useToast } from '../../../contextes/Toast.jsx';
import { useGabarit } from '../../Gabarit.jsx';
import Modale from '../../../composants/Modale.jsx';
import { MODE_PAIEMENT } from '../../../libelles.js';

const MESSAGES = {
  CONFIRMEE: (n) => `${n} confirmée, stock réservé`,
  EN_PREPARATION: (n) => `${n} en préparation`,
  EXPEDIEE: (n) => `${n} expédiée, facture émise`,
  LIVREE: (n) => `${n} livrée`,
  ANNULEE: (n) => `${n} annulée`,
};

export function useStatut(apres) {
  const toast = useToast();
  const { rechargerCompteurs } = useGabarit();
  const [manques, setManques] = useState(null);       // stock insuffisant à la confirmation
  const [livraison, setLivraison] = useState(null);   // payée à la porte ?
  const [annulation, setAnnulation] = useState(null); // motif d'annulation
  const [nonPreparees, setNonPreparees] = useState(null); // expédier alors que des lignes ne sont pas cochées
  const [ruptures, setRuptures] = useState(null);         // expédier sans le stock physique (commande confirmée « quand même »)
  const [occupe, setOccupe] = useState(false);

  async function changer(numero, statut, options = {}) {
    setOccupe(true);
    try {
      await api.patch(`/commandes/${numero}/statut`, { statut, ...options });
      toast(MESSAGES[statut](numero));
      rechargerCompteurs();
      setManques(null); setLivraison(null); setAnnulation(null); setNonPreparees(null); setRuptures(null);
      apres?.();
    } catch (e) {
      if (e.statut === 409 && e.details?.manques) setManques({ numero, statut, liste: e.details.manques });
      else if (e.statut === 409 && e.details?.nonPreparees) setNonPreparees({ numero, message: e.message });
      else if (e.statut === 409 && e.details?.ruptures) setRuptures({ numero, message: e.message, liste: e.details.ruptures });
      else toast(e.message, 'err');
    } finally {
      setOccupe(false);
    }
  }

  /** Les étapes qui demandent une question avant d'appeler le serveur. */
  function demander(commande, statut) {
    if (statut === 'LIVREE' && commande.condition === 'LIV') return setLivraison({ numero: commande.numero, mode: 'ESPECES', total: commande.total_ttc });
    if (statut === 'ANNULEE') return setAnnulation({ numero: commande.numero, motif: '' });
    return changer(commande.numero, statut);
  }

  const fenetres = (
    <>
      {manques && (
        <Modale titre="Stock insuffisant" sousTitre={`${manques.numero} demande plus que le disponible pour ${manques.liste.length} produit${manques.liste.length > 1 ? 's' : ''}.`} onFermer={() => setManques(null)}>
          <ul>
            {manques.liste.map((m) => (
              <li key={m.code} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '9px 0', borderTop: '1px solid rgba(28,43,75,.07)', fontSize: 14 }}>
                <span>{m.designation}</span><span className="num"><b>{m.quantite}</b> demandés, <b style={{ color: '#943457' }}>{m.disponible}</b> disponibles</span>
              </li>
            ))}
          </ul>
          <p className="mut" style={{ fontSize: 13.5, marginTop: 12 }}>Confirmer quand même : le magasinier est prévenu et commande le manque au fournisseur ; la commande partira après la réception. Sinon, revenez modifier les quantités.</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 18, justifyContent: 'flex-end' }}>
            <button className="btn b-paper sm" type="button" onClick={() => setManques(null)}>Revenir</button>
            <button className="btn b-ink sm" type="button" disabled={occupe} onClick={() => changer(manques.numero, manques.statut, { forcer: true })}>Confirmer quand même</button>
          </div>
        </Modale>
      )}
      {ruptures && (
        <Modale titre={`${ruptures.numero} ne peut pas partir`} sousTitre={ruptures.message} onFermer={() => setRuptures(null)}>
          <ul>
            {ruptures.liste.map((m) => (
              <li key={m.code} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '9px 0', borderTop: '1px solid rgba(28,43,75,.07)', fontSize: 14 }}>
                <span>{m.designation}</span><span className="num"><b>{m.quantite}</b> à expédier, <b style={{ color: '#943457' }}>{m.stock}</b> en magasin</span>
              </li>
            ))}
          </ul>
          <div style={{ display: 'flex', gap: 8, marginTop: 18, justifyContent: 'flex-end' }}>
            <button className="btn b-paper sm" type="button" onClick={() => setRuptures(null)}>Fermer</button>
            <Link className="btn b-ink sm" to="/equipe/approvisionnements" onClick={() => setRuptures(null)}>Voir les approvisionnements</Link>
          </div>
        </Modale>
      )}
      {nonPreparees && (
        <Modale titre={`Expédier ${nonPreparees.numero} ?`} sousTitre={nonPreparees.message} onFermer={() => setNonPreparees(null)}>
          <p style={{ fontSize: 14 }}>Les lignes se cochent pendant la préparation. Si tout est bien dans le carton, vous pouvez tout cocher et expédier.</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 20, justifyContent: 'flex-end' }}>
            <button className="btn b-paper sm" type="button" onClick={() => setNonPreparees(null)}>Revenir</button>
            <button className="btn b-ink sm" type="button" disabled={occupe} onClick={() => changer(nonPreparees.numero, 'EXPEDIEE', { toutPreparer: true })}>Tout cocher et expédier</button>
          </div>
        </Modale>
      )}
      {livraison && (
        <Modale titre={`Livrer ${livraison.numero}`} sousTitre="Paiement à la livraison : le livreur a-t-il encaissé ?" onFermer={() => setLivraison(null)}>
          <label className="fld"><span>Mode de paiement</span>
            <span className="in"><select value={livraison.mode} onChange={(e) => setLivraison({ ...livraison, mode: e.target.value })}>
              {['ESPECES', 'CHEQUE', 'CARTE'].map((m) => <option key={m} value={m}>{MODE_PAIEMENT[m]}</option>)}
            </select></span>
          </label>
          <div style={{ display: 'flex', gap: 8, marginTop: 20, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button className="btn b-paper sm" type="button" disabled={occupe} onClick={() => changer(livraison.numero, 'LIVREE')}>Livrée, non payée</button>
            <button className="btn b-ink sm" type="button" disabled={occupe} onClick={() => changer(livraison.numero, 'LIVREE', { paiement: { mode: livraison.mode } })}>Livrée et payée</button>
          </div>
        </Modale>
      )}
      {annulation && (
        <Modale titre={`Annuler ${annulation.numero}`} sousTitre="Le stock réservé redevient disponible. Le client est prévenu par la commerciale." onFermer={() => setAnnulation(null)}>
          <label className="fld"><span>Motif</span>
            <span className="in"><input value={annulation.motif} onChange={(e) => setAnnulation({ ...annulation, motif: e.target.value })} placeholder="Par exemple : le client a commandé deux fois" /></span>
          </label>
          <div style={{ display: 'flex', gap: 8, marginTop: 20, justifyContent: 'flex-end' }}>
            <button className="btn b-paper sm" type="button" onClick={() => setAnnulation(null)}>Garder la commande</button>
            <button className="btn b-rose sm" type="button" disabled={occupe} onClick={() => changer(annulation.numero, 'ANNULEE', { motif: annulation.motif })}>Annuler la commande</button>
          </div>
        </Modale>
      )}
    </>
  );

  return { changer, demander, fenetres, occupe };
}
