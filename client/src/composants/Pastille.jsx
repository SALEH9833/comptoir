// Une pastille de statut. <Pastille type="commande" statut="NOUVELLE" /> affiche « Nouvelle web » en bleu.
// Pour un texte libre : <Pastille classe="p-warn">Sous le seuil</Pastille>
import { STATUT_COMMANDE, STATUT_FACTURE, STATUT_BON, FAMILLE, TYPE_CLIENT, TYPE_MOUVEMENT } from '../libelles.js';

const TABLES = { commande: STATUT_COMMANDE, facture: STATUT_FACTURE, bon: STATUT_BON, famille: FAMILLE, client: TYPE_CLIENT, mouvement: TYPE_MOUVEMENT };

export default function Pastille({ type = 'commande', statut, classe, point = true, children, style, title }) {
  const info = TABLES[type]?.[statut];
  return (
    <span className={`pl ${point ? '' : 'nd'} ${classe ?? info?.classe ?? 'p-draft'}`} style={style} title={title}>
      {children ?? info?.libelle ?? statut}
    </span>
  );
}
