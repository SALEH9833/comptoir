// La petite image d'un produit dans les listes. Sans image : l'icône d'une boîte.
import Icone from './Icone.jsx';

export const imageProduit = (image) => (image ? `/images/produits/${image}` : null);

export default function Vignette({ image, taille = 40, style }) {
  return (
    <span className="th" style={{ width: taille, height: taille, borderRadius: Math.round(taille / 4), ...style }}>
      {image
        ? <img src={imageProduit(image)} alt="" style={{ maxWidth: taille * 0.9, maxHeight: taille * 0.8 }} />
        : <Icone nom="box" taille={Math.round(taille / 2)} />}
    </span>
  );
}
