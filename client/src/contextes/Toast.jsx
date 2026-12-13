// Le petit message en bas de l'écran après une action : « Commande confirmée ».
// const toast = useToast(); toast('Paiement enregistré'); toast('Échec', 'err');
// Il monte, reste quatre secondes, puis s'efface (mouvement.css : .toast et .toast.sort).
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import Icone from '../composants/Icone.jsx';

const Contexte = createContext(() => {});

export function ToastProvider({ children }) {
  const [message, setMessage] = useState(null);
  const minuteries = useRef([]);
  const afficher = useCallback((texte, ton = 'ok') => {
    minuteries.current.forEach(clearTimeout);
    setMessage({ texte, ton, cle: Date.now(), sortie: false });
    minuteries.current = [
      setTimeout(() => setMessage((m) => m && { ...m, sortie: true }), 3800),
      setTimeout(() => setMessage(null), 4050),
    ];
  }, []);
  return (
    <Contexte.Provider value={afficher}>
      {children}
      {message && (
        <p key={message.cle} className={`toast ${message.ton === 'err' ? 'err' : ''} ${message.sortie ? 'sort' : ''}`} role="status" aria-live="polite">
          <Icone nom={message.ton === 'err' ? 'x' : 'check'} taille={17} epaisseur={2.2} />
          {message.texte}
        </p>
      )}
    </Contexte.Provider>
  );
}

export const useToast = () => useContext(Contexte);
