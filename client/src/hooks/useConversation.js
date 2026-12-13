// La conversation avec Nour : les messages, l'envoi, l'attente de la réponse.
// adresse : '/nour/boutique' ou '/nour/equipe'. La conversation reste dans la session du navigateur.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

export function useConversation(adresse, accueil, extra) {
  const cle = `comptoir.nour.${adresse}`;
  const [messages, setMessages] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(cle)) ?? []; } catch { return []; }
  });
  const [attente, setAttente] = useState(false);

  useEffect(() => {
    try { sessionStorage.setItem(cle, JSON.stringify(messages.slice(-30))); } catch { /* stockage indisponible */ }
  }, [cle, messages]);

  const envoyer = useCallback(async (texte) => {
    const propre = texte.trim();
    if (!propre || attente) return;
    const suite = [...messages, { role: 'user', texte: propre }];
    setMessages(suite);
    setAttente(true);
    try {
      // On n'envoie que le texte : les cartes restent dans le navigateur.
      const r = await api.post(adresse, { ...extra, messages: suite.map(({ role, texte: t }) => ({ role, texte: t })) });
      setMessages((m) => [...m, { role: 'model', texte: r.texte, cartes: r.cartes ?? [] }]);
    } catch (e) {
      setMessages((m) => [...m, { role: 'model', texte: e.message, erreur: true }]);
    } finally {
      setAttente(false);
    }
  }, [adresse, attente, messages, extra]);

  const effacer = useCallback(() => setMessages([]), []);
  const tous = messages.length ? messages : accueil ? [{ role: 'model', texte: accueil, cartes: [] }] : [];
  return { messages: tous, envoyer, attente, effacer, vide: messages.length === 0 };
}
