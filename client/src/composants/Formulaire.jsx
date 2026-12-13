// Les éléments de formulaire de la maquette.
import { useLangue } from '../langue.jsx';

/**
 * Un champ avec son libellé, son aide et son message d'erreur :
 * <Champ label="E-mail" erreur={erreurs.email}><input type="email" … /></Champ>
 */
export function Champ({ label, erreur, aide, children, zone = false, style, className = '' }) {
  const { t } = useLangue(); // les messages du serveur sont en français : la boutique les traduit
  return (
    <label className={`fld ${className}`} style={style}>
      <span>{label}</span>
      <span className={`in ${zone ? 'zone' : ''} ${erreur ? 'err' : ''}`}>{children}</span>
      {erreur ? <span className="msg-err" role="alert">{t(erreur)}</span> : aide ? <span className="aide">{aide}</span> : null}
    </label>
  );
}

/** Interrupteur oui / non (role="switch" pour les lecteurs d'écran). */
export function Interrupteur({ actif, onChange, label, petit = false, id, disabled }) {
  return (
    <button type="button" role="switch" id={id} aria-checked={Boolean(actif)} aria-label={label} disabled={disabled}
      className={`sw ${petit ? 'sm' : ''}`} onClick={() => onChange(!actif)} />
  );
}

/** Choix exclusif en pastilles : <Segment options={[['jour', '30 jours'], ['an', '12 mois']]} valeur={…} onChange={…} /> */
export function Segment({ options, valeur, onChange, label }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, texte]) => (
        <button key={v} type="button" role="radio" aria-checked={v === valeur} aria-pressed={v === valeur} onClick={() => onChange(v)}>
          {texte}
        </button>
      ))}
    </div>
  );
}

/** Le message d'erreur général d'un formulaire (celui que renvoie l'API). */
export function ErreurFormulaire({ erreur, style }) {
  const { t } = useLangue();
  if (!erreur) return null;
  return <p className="alerte err" role="alert" style={style}>{t(erreur.message ?? String(erreur))}</p>;
}
