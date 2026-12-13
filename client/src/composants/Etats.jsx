// Ce qu'on affiche pendant un chargement, après une erreur, ou quand il n'y a rien.
import Icone from './Icone.jsx';
import { useLangue } from '../langue.jsx';

export function Chargement({ texte }) {
  const { t } = useLangue();
  return <p className="chargement" role="status">{texte ?? t('Chargement…')}</p>;
}

export function Erreur({ erreur, recharger }) {
  const { t } = useLangue();
  if (!erreur) return null;
  return (
    <div className="alerte err" role="alert" style={{ margin: '12px 0' }}>
      <span style={{ flex: 1 }}>{t(erreur.message)}</span>
      {recharger && <button type="button" className="btn b-paper xs" onClick={recharger}>{t('Réessayer')}</button>}
    </div>
  );
}

export function Vide({ icone = 'search', titre, children }) {
  return (
    <div className="vide">
      <Icone nom={icone} taille={26} style={{ color: '#8798A3' }} />
      <p style={{ fontWeight: 650, color: '#1C2B4B', marginTop: 8 }}>{titre}</p>
      {children && <p style={{ marginTop: 4 }}>{children}</p>}
    </div>
  );
}

/**
 * Affiche les enfants une fois les données là. Usage :
 * <Charge etat={commandes}>{(donnees) => <Tableau lignes={donnees.commandes} />}</Charge>
 */
export function Charge({ etat, children }) {
  if (etat.erreur) return <Erreur erreur={etat.erreur} recharger={etat.recharger} />;
  if (!etat.donnees) return <Chargement />;
  return children(etat.donnees);
}
