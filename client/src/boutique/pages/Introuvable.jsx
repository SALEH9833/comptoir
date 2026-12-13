// La page 404 de la boutique : une adresse inconnue, ou un produit qui a quitté le catalogue.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useBoutique } from '../Gabarit.jsx';
import Icone from '../../composants/Icone.jsx';
import { Nour } from '../../composants/Marque.jsx';
import { imageProduit } from '../../composants/Vignette.jsx';
import { Guichet } from '../Guichet.jsx';
import { useLangue } from '../../langue.jsx';

const DECOR = [['gomme', 1160, 290, 130, 24], ['trombone', 1240, 470, 46, -30], ['crayons', 120, 600, 360, 16]];
const FAMILLES = [['PA', 'Papeterie', 'cahier-bleu'], ['FO', 'Fourniture', 'crayons'], ['BU', 'Bureautique', 'calculatrice'], ['LI', 'Librairie', 'carnet-dessin']];

export default function Introuvable({ quoi = 'page' }) {
  const naviguer = useNavigate();
  const { ouvrirNour } = useBoutique();
  const { t } = useLangue();
  const [texte, setTexte] = useState('');
  return (
    <Guichet decor={DECOR} largeur={860}>
      <div className="introuvable">
        <span className="pl nd p-draft">{t('Erreur 404')}</span>
        <h1 className="disp">{quoi === 'produit' ? t('Ce produit n’est plus au catalogue') : t('Cette page n’existe pas, ou plus')}</h1>
        <p className="mut" style={{ fontSize: 17, marginTop: 16 }}>{quoi === 'produit' ? t('Il a peut-être été remplacé par un nouveau modèle. Cherchez-le par son nom :') : t('L’adresse a peut-être été mal recopiée, ou le produit a quitté le catalogue.')}</p>
        <form onSubmit={(e) => { e.preventDefault(); naviguer(texte.trim() ? `/catalogue?q=${encodeURIComponent(texte.trim())}` : '/catalogue'); }} className="introuvable-cherche">
          <span className="in"><Icone nom="search" style={{ color: '#566778' }} /><input type="search" aria-label={t('Chercher un produit')} placeholder={t('Chercher un produit, par exemple « cahier 96 pages »')} value={texte} onChange={(e) => setTexte(e.target.value)} /></span>
          <button className="btn b-ink" type="submit" style={{ height: 50 }}>{t('Chercher')}</button>
        </form>
        <div className="introuvable-familles">
          {FAMILLES.map(([code, libelle, image]) => (
            <Link key={code} to={`/catalogue?famille=${code}`} className="panel">
              <span className="th" style={{ width: 44, height: 44 }}><img src={imageProduit(`${image}.svg`)} alt="" style={{ maxHeight: 34, maxWidth: 38 }} /></span>
              <b style={{ fontSize: 15 }}>{t(libelle)}</b>
            </Link>
          ))}
        </div>
        <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 30, fontSize: 15, flexWrap: 'wrap' }}>
          <Nour taille={28} /><span>{t('Vous cherchiez quelque chose de précis ?')} <button className="lk" type="button" style={{ fontSize: 15 }} onClick={() => ouvrirNour({ brouillon: texte })}>{t('Demandez à Nour')}</button></span>
        </p>
        <p style={{ marginTop: 18 }}><Link className="btn b-paper sm" to="/"><Icone nom="back" taille={16} />{t('Retour à l’accueil')}</Link></p>
      </div>
    </Guichet>
  );
}
