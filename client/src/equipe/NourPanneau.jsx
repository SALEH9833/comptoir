// Nour dans l'espace équipe : un panneau à droite (⌘J). Ce qu'elle peut faire dépend du rôle
// et des permissions réglées dans Paramètres ; ses propositions attendent toujours une confirmation.
import { api } from '../api.js';
import { useConversation } from '../hooks/useConversation.js';
import { useEquipe } from '../contextes/SessionEquipe.jsx';
import { useToast } from '../contextes/Toast.jsx';
import { useGabarit } from './Gabarit.jsx';
import { ROLE } from '../libelles.js';
import Icone from '../composants/Icone.jsx';
import { Nour } from '../composants/Marque.jsx';
import { Fil, Saisie } from '../composants/FilNour.jsx';

const SUGGESTIONS = {
  MAGASINIER: ['Qu’est-ce qui est en rupture ou presque ?', 'Prépare les bons de commande pour les alertes'],
  COMMERCIAL: ['Commandes à confirmer', 'Chiffre d’affaires sur 30 jours', 'Cherche les cahiers 96 pages'],
  COMPTABLE: ['Factures en retard', 'Prépare les relances', 'Chiffre d’affaires sur 30 jours'],
  ADMIN: ['Chiffre d’affaires sur 30 jours', 'Qu’est-ce qui est en rupture ?', 'Factures en retard'],
};

export default function NourPanneau({ onFermer }) {
  const { utilisateur } = useEquipe();
  const { rechargerCompteurs } = useGabarit();
  const toast = useToast();
  const prenom = utilisateur.nom.split(' ')[0];
  const conv = useConversation('/nour/equipe', `Bonjour ${prenom}. Je cherche dans la base pour vous : stock, commandes, factures, chiffres. Ce que je prépare attend toujours votre confirmation.`);

  async function decider(id, decision) {
    try {
      const r = await api.post(`/nour/propositions/${id}`, { decision });
      toast(r.resultat ?? 'C’est fait.');
      rechargerCompteurs();
    } catch (e) {
      toast(e.message, 'err');
      throw e;
    }
  }

  return (
    <aside role="complementary" aria-labelledby="titre-nour" className="cote" style={{ width: 420, background: 'rgba(246,250,251,.86)' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 16px 12px 18px', borderBottom: '1px solid rgba(28,43,75,.08)' }}>
        <Nour taille={34} />
        <div style={{ flex: 1, lineHeight: 1.25 }}>
          <h2 id="titre-nour" style={{ fontSize: 15.5, fontWeight: 700 }}>Nour</h2>
          <p className="mut" style={{ fontSize: 12.5 }}>Pour {prenom}, {ROLE[utilisateur.role].libelle.toLowerCase()}</p>
        </div>
        {!conv.vide && <button className="btn b-ghost xs" type="button" onClick={conv.effacer}>Nouvelle discussion</button>}
        <button className="btn b-paper ib" type="button" aria-label="Fermer Nour" style={{ width: 34, height: 34 }} onClick={onFermer}><Icone nom="x" taille={16} /></button>
      </header>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '16px 16px 12px 18px' }}>
        <Fil messages={conv.messages} attente={conv.attente} espace="equipe" actions={{ onDecision: decider }}
          suggestions={SUGGESTIONS[utilisateur.role]} onSuggestion={conv.envoyer} />
      </div>
      <div style={{ padding: '10px 14px 14px' }}>
        <Saisie onEnvoyer={conv.envoyer} attente={conv.attente} />
        <p className="mut" style={{ fontSize: 11.5, marginTop: 8, textAlign: 'center' }}>Rien n’est envoyé aux fournisseurs ni aux clients sans votre confirmation.</p>
      </div>
    </aside>
  );
}
