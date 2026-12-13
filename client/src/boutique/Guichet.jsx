// Les pages « guichet » de la boutique (connexion, inscription, mot de passe) : un panneau au centre du bureau,
// quelques fournitures posées autour, et les champs de mot de passe qui vont avec.
import { useState } from 'react';
import Icone from '../composants/Icone.jsx';
import { imageProduit } from '../composants/Vignette.jsx';
import { useLangue } from '../langue.jsx';

/** decor : [[image, gauche, haut, largeur, rotation], …] en pixels, sur un bureau de 1440 px de large. */
export function Guichet({ decor = [], largeur = 460, children, dessous }) {
  return (
    <main className="guichet">
      {decor.map(([image, x, y, l, r]) => (
        <img key={`${image}-${x}`} className="obj s1 guichet-decor" src={imageProduit(`${image}.svg`)} alt="" style={{ left: x, top: y, width: l, transform: `rotate(${r}deg)` }} />
      ))}
      <section className="panel guichet-panneau" style={{ width: largeur }}>{children}</section>
      {dessous && <p className="guichet-dessous">{dessous}</p>}
    </main>
  );
}

/** Un mot de passe, avec le bouton pour l'afficher en clair. */
export function ChampMotDePasse({ label, valeur, onChange, autoComplete = 'current-password', erreur, aide, droite, autoFocus }) {
  const [voir, setVoir] = useState(false);
  const { t } = useLangue();
  return (
    <label className="fld">
      <span style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>{label ?? t('Mot de passe')}{droite}</span>
      <span className={`in ${erreur ? 'err' : ''}`}>
        <input type={voir ? 'text' : 'password'} value={valeur} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} autoFocus={autoFocus} required />
        <button type="button" className="btn b-ghost ib" aria-label={voir ? t('Masquer le mot de passe') : t('Afficher le mot de passe')} aria-pressed={voir} onClick={() => setVoir((v) => !v)} style={{ width: 32, height: 32, color: '#566778' }}>
          <Icone nom="eye" taille={18} />
        </button>
      </span>
      {erreur ? <span className="msg-err" role="alert">{t(erreur)}</span> : aide ? <span className="aide">{aide}</span> : null}
    </label>
  );
}

/** La solidité d'un mot de passe, de 0 à 4. La règle du serveur : 8 caractères au moins, dont un chiffre. */
export function solidite(mdp) {
  if (mdp.length < 8 || !/\d/.test(mdp)) return 0;
  return 1 + Number(/[a-z]/.test(mdp) && /[A-Z]/.test(mdp)) + Number(mdp.length >= 12) + Number(/[^A-Za-z0-9]/.test(mdp));
}

export function Jauge({ motDePasse }) {
  const { t } = useLangue();
  if (!motDePasse) return null;
  const n = solidite(motDePasse);
  const [texte, couleur] = [['Trop court ou sans chiffre', '#A23A60'], ['Correct', '#7A8A1E'], ['Assez solide', '#1C7A63'], ['Solide', '#1C7A63'], ['Très solide', '#1C7A63']][n];
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }} aria-live="polite">
      <span style={{ display: 'flex', gap: 4, width: 120 }} aria-hidden="true">
        {[1, 2, 3, 4].map((i) => <span key={i} style={{ flex: 1, height: 4, borderRadius: 2, background: i <= Math.max(n, 1) ? couleur : 'rgba(28,43,75,.12)' }} />)}
      </span>
      <span style={{ fontSize: 13, fontWeight: 600, color: couleur, whiteSpace: 'nowrap' }}>{t(texte)}</span>
    </span>
  );
}
