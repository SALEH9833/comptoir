// « Livraison et retours » : ce que la boutique promet, avec les chiffres réels des paramètres (frais, seuil).
import { Link } from 'react-router';
import { useBoutique } from '../Gabarit.jsx';
import { useLangue } from '../../langue.jsx';
import { mad } from '../../format.js';
import Icone from '../../composants/Icone.jsx';
import { Guichet } from '../Guichet.jsx';

const DECOR = [['enveloppe', 120, 560, 240, -12], ['trombone', 1220, 200, 46, -18], ['cahier-menthe', 1090, 600, 220, 10]];

export default function Livraison() {
  const { infos } = useBoutique();
  const { t } = useLangue();
  const frais = mad(infos?.frais_livraison_ttc ?? 30);
  const seuil = mad(infos?.livraison_offerte_des_ttc ?? 500, 0);
  const blocs = [
    ['truck', t('Livraison'), t('Commandé avant 16 h, votre colis est préparé le jour même à Safi et livré en 48 à 72 heures, partout au Maroc.'),
      t('Livraison {frais} MAD, offerte dès {seuil} MAD. Toujours offerte pour les comptes professionnels.', { frais, seuil })],
    ['cash', t('Paiement'), t('Vous payez à la réception, en espèces ou par carte. Rien n’est débité en ligne.'),
      t('Écoles et entreprises : facture payable à 30 jours avec un compte professionnel.')],
    ['map', t('Suivi'), t('Le numéro de commande et votre téléphone suffisent pour savoir où en est votre colis.'), null],
    ['repeat', t('Retours'), t('Un article abîmé, ou une erreur de notre part ? Prévenez-nous dans les 7 jours : nous le reprenons, et le montant revient en avoir sur votre facture ou en remboursement.'),
      t('Les articles ouverts ou personnalisés ne sont pas repris, sauf défaut.')],
  ];
  return (
    <Guichet decor={DECOR} largeur={720}>
      <h1 className="disp" style={{ fontSize: 34, letterSpacing: '-.03em' }}>{t('Livraison et retours')}</h1>
      <p className="mut" style={{ fontSize: 15.5, marginTop: 8 }}>{t('Ce que Comptoir vous promet, simplement.')}</p>
      <ul className="cascade" style={{ display: 'grid', gap: 18, marginTop: 26 }}>
        {blocs.map(([icone, titre, texte, note]) => (
          <li key={titre} style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
            <span className="th" style={{ width: 44, height: 44, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 14, background: '#E7F3EF', color: '#16624F' }}><Icone nom={icone} taille={20} /></span>
            <span style={{ lineHeight: 1.5 }}>
              <b style={{ fontSize: 16, fontWeight: 650 }}>{titre}</b>
              <span style={{ display: 'block', fontSize: 15, marginTop: 2 }}>{texte}</span>
              {note && <span className="mut" style={{ display: 'block', fontSize: 14, marginTop: 4 }}>{note}</span>}
            </span>
          </li>
        ))}
      </ul>
      <p style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 28 }}>
        <Link className="btn b-ink sm" to="/suivi">{t('Suivre une commande')}</Link>
        <Link className="btn b-paper sm" to="/catalogue">{t('Parcourir le catalogue')}</Link>
      </p>
    </Guichet>
  );
}
