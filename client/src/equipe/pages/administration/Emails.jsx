// Les e-mails envoyés par l'application. En classe (sans SMTP_URL), ils restent ici et on les lit comme une boîte d'envoi.
import { useState } from 'react';
import { useApi } from '../../../hooks/useApi.js';
import { Barre } from '../../Gabarit.jsx';
import { dateHeure } from '../../../format.js';
import Icone from '../../../composants/Icone.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import { Chargement, Vide } from '../../../composants/Etats.jsx';

const MODELE = {
  CONFIRMATION_COMMANDE: 'Commande reçue', EXPEDITION: 'Expédition', FACTURE: 'Facture', RECU_PAIEMENT: 'Reçu de paiement', RELANCE: 'Relance',
  MOT_DE_PASSE: 'Mot de passe', BIENVENUE: 'Bienvenue', INVITATION: 'Invitation', DEMANDE_PRO: 'Demande pro', AVOIR: 'Avoir',
  RETOUR_STOCK: 'Retour en stock',
};
const STATUT = { ENVOYE: ['Envoyé', 'p-done'], EN_ATTENTE: ['Gardé ici', 'p-draft'], ECHEC: ['Échec', 'p-late'] };

export default function Emails() {
  const liste = useApi('/emails');
  const [texte, setTexte] = useState('');
  const [choisi, setChoisi] = useState(null);
  const visibles = (liste.donnees ?? []).filter((e) => `${e.destinataire} ${e.sujet} ${e.entite_code ?? ''}`.toLowerCase().includes(texte.toLowerCase()));
  const id = choisi ?? visibles[0]?.id;
  const apercu = useApi(id ? `/emails/${id}` : null);
  const e = apercu.donnees;

  return (
    <>
      <Barre titre="E-mails envoyés" sousTitre={liste.donnees ? `${liste.donnees.length} derniers e-mails. Sans serveur SMTP, ils restent ici ; avec SMTP_URL, ils partent vraiment.` : ' '} />
      <div className="g2" style={{ gridTemplateColumns: '380px minmax(0, 1fr)', gap: 16 }}>
        <section className="panel" aria-label="Liste des e-mails" style={{ padding: '8px 0 6px', overflow: 'hidden' }}>
          <div style={{ padding: '8px 14px 10px' }}>
            <span className="in" style={{ height: 38 }}><Icone nom="search" taille={17} style={{ color: '#566778' }} /><input type="search" aria-label="Chercher un e-mail" placeholder="Destinataire, sujet ou numéro" value={texte} onChange={(x) => setTexte(x.target.value)} /></span>
          </div>
          {!liste.donnees ? <Chargement /> : visibles.length === 0 ? <Vide icone="mail" titre="Aucun e-mail" /> : (
            <ul style={{ maxHeight: '70vh', overflowY: 'auto' }}>
              {visibles.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => setChoisi(m.id)} style={{ display: 'block', width: '100%', padding: '12px 18px', border: 0, borderTop: '1px solid rgba(28,43,75,.07)', textAlign: 'left', background: m.id === id ? '#FBFDFD' : 'transparent', boxShadow: m.id === id ? 'inset 3px 0 0 #1C2B4B' : 'none' }}>
                    <span style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13 }}><span className="mut ell">{m.destinataire}</span><span className="mut num" style={{ whiteSpace: 'nowrap' }}>{dateHeure(m.date_envoi)}</span></span>
                    <b className="ell" style={{ display: 'block', fontSize: 14, fontWeight: 600, marginTop: 2 }}>{m.sujet}</b>
                    <span style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                      <Pastille classe="p-draft" point={false} style={{ height: 22, fontSize: 12 }}>{MODELE[m.modele] ?? m.modele}</Pastille>
                      {m.entite_code && <span className="ch num">{m.entite_code}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="panel" aria-label="Aperçu" style={{ padding: 0, overflow: 'hidden' }}>
          {!e ? <Chargement /> : (
            <>
              <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(28,43,75,.08)', fontSize: 13.5, lineHeight: 1.6 }}>
                <p><span className="mut">À</span> {e.destinataire}</p>
                <p><span className="mut">Sujet</span> <b>{e.sujet}</b></p>
                <p><span className="mut">Le</span> <span className="num">{dateHeure(e.date_envoi)}</span> <Pastille classe={STATUT[e.statut]?.[1] ?? 'p-draft'} style={{ marginLeft: 6 }}>{STATUT[e.statut]?.[0] ?? e.statut}</Pastille></p>
              </div>
              {/* L'e-mail est affiché dans un cadre isolé (sandbox) : son HTML ne touche pas à la page. */}
              <iframe title={`Aperçu : ${e.sujet}`} srcDoc={e.html} sandbox="" style={{ display: 'block', width: '100%', height: 620, border: 0, background: '#E8EEF0' }} />
            </>
          )}
        </section>
      </div>
    </>
  );
}
