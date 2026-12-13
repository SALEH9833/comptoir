// La frise d'une commande, vue par le client : reçue, confirmée, préparée, expédiée, livrée.
// Les étapes passées sont datées par le journal (GET /api/boutique/suivi renvoie etapes: [{ statut, date }]).
import { useId } from 'react';
import { heure, jourCourt, jourSemaine } from '../format.js';
import Icone from '../composants/Icone.jsx';
import { useLangue } from '../langue.jsx';

const ETAPES = [
  ['NOUVELLE', 'Commande reçue'],
  ['CONFIRMEE', 'Confirmation par l’équipe'],
  ['EN_PREPARATION', 'Préparation à Safi'],
  ['EXPEDIEE', 'Expédition'],
  ['LIVREE', 'Livraison'],
];

const quand = (d) => `${jourSemaine(d).replace(/^./, (c) => c.toUpperCase())}, ${heure(d)}`;

/** Ce qu'on dit d'une étape qui n'a pas encore eu lieu. */
function prevision(statut, c, t) {
  const livraison = jourSemaine(c.date_livraison_prevue).replace(/^./, (x) => x.toUpperCase());
  return {
    CONFIRMEE: t('Nous vérifions le stock et l’adresse, dans la journée'),
    EN_PREPARATION: t('Le colis se prépare à Safi dès la confirmation'),
    EXPEDIEE: t('Avec notre transporteur, la veille de la livraison'),
    LIVREE: `${livraison}, ${c.condition === 'T30' ? t('facture payable à 30 jours') : t('paiement au livreur')}`,
  }[statut];
}

export default function Frise({ commande: c }) {
  const { t } = useLangue();
  const dates = Object.fromEntries((c.etapes ?? []).map((e) => [e.statut, e.date]));
  dates.NOUVELLE ??= c.date_commande;
  if (c.statut === 'ANNULEE') {
    return (
      <ol className="tl">
        <li className="done"><span className="dot"><Icone nom="check" taille={14} epaisseur={2.4} /></span><div><p style={{ fontWeight: 600 }}>{t('Commande reçue')}</p><p className="mut" style={{ fontSize: 14 }}>{quand(dates.NOUVELLE)}</p></div></li>
        <li className="annulee"><span className="dot"><Icone nom="x" taille={14} epaisseur={2.4} /></span><div><p style={{ fontWeight: 600 }}>{t('Commande annulée')}</p><p className="mut" style={{ fontSize: 14 }}>{dates.ANNULEE ? quand(dates.ANNULEE) : t('Rien ne vous sera facturé')}</p></div></li>
      </ol>
    );
  }
  const rang = ETAPES.findIndex(([s]) => s === c.statut);
  return (
    <ol className="tl">
      {ETAPES.map(([statut, libelle], i) => {
        const etat = i <= rang ? 'done' : i === rang + 1 ? 'now' : '';
        const titre = statut === 'LIVREE' && c.client_ville ? t('Livraison à {ville}', { ville: c.client_ville }) : t(libelle);
        return (
          <li key={statut} className={etat} aria-current={etat === 'now' ? 'step' : undefined}>
            <span className="dot">{etat === 'done' && <Icone nom="check" taille={14} epaisseur={2.4} />}</span>
            <div>
              <p style={{ fontWeight: 600 }}>{titre}</p>
              <p className="mut" style={{ fontSize: 14 }}>{etat === 'done' ? (dates[statut] ? quand(dates[statut]) : t('Fait')) : prevision(statut, c, t)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const COURTES = { NOUVELLE: 'Reçue', CONFIRMEE: 'Confirmée', EN_PREPARATION: 'Préparée à Safi', EXPEDIEE: 'Expédiée', LIVREE: 'Livrée' };

/** La même frise, à l'horizontale et en plus court (l'espace client). */
export function FriseHorizontale({ commande: c }) {
  const { t } = useLangue();
  const dates = Object.fromEntries((c.etapes ?? []).map((e) => [e.statut, e.date]));
  dates.NOUVELLE ??= c.date_commande;
  const rang = ETAPES.findIndex(([s]) => s === c.statut);
  const court = (d) => `${jourCourt(d)}, ${heure(d)}`;
  return (
    <ol className="frise-h">
      {ETAPES.map(([statut], i) => {
        const etat = i <= rang ? 'done' : i === rang + 1 ? 'now' : '';
        const note = etat === 'done' ? (dates[statut] ? court(dates[statut]) : t('Fait'))
          : statut === 'LIVREE' ? t('Prévue {date}', { date: jourCourt(c.date_livraison_prevue) }) : etat === 'now' ? t('En cours') : t('À venir');
        return (
          <li key={statut} className={etat}>
            {i < ETAPES.length - 1 && <span className="trait" />}
            <span className="pt">{etat === 'done' && <Icone nom="check" taille={14} epaisseur={2.4} />}</span>
            <p style={{ fontWeight: 600, fontSize: 14, marginTop: 10 }}>{t(COURTES[statut])}</p>
            <p className="mut" style={{ fontSize: 13 }}>{note}</p>
          </li>
        );
      })}
    </ol>
  );
}

/** Le cachet à l'encre : « REÇUE », la date et le numéro de la commande. */
export function Cachet({ texte = 'REÇUE', date, numero, style }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={`Cachet ${texte.toLowerCase()}, ${date}, ${numero}`} style={{ width: 152, height: 152, transform: 'rotate(-13deg)', mixBlendMode: 'multiply', opacity: 0.88, ...style }}>
      <defs>
        <path id={`arc-${id}`} d="M100 100m-73 0a73 73 0 1 1 146 0a73 73 0 1 1-146 0" />
        <filter id={`encre-${id}`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 1.3" result="m" />
          <feComposite in="SourceGraphic" in2="m" operator="in" />
        </filter>
      </defs>
      <g filter={`url(#encre-${id})`} fill="#1B7A73" fontFamily="-apple-system, 'Helvetica Neue', Arial, sans-serif">
        <circle cx="100" cy="100" r="94" fill="none" stroke="#1B7A73" strokeWidth="4" />
        <circle cx="100" cy="100" r="88" fill="none" stroke="#1B7A73" strokeWidth="1.2" />
        <circle cx="100" cy="100" r="56" fill="none" stroke="#1B7A73" strokeWidth="1.6" />
        <text fontSize="15" fontWeight="700" letterSpacing="2"><textPath href={`#arc-${id}`}>COMPTOIR SARL ★ FOURNITURES ★ SAFI ★</textPath></text>
        <text x="100" y="104" textAnchor="middle" fontSize="24" fontWeight="800" letterSpacing="1.5">{texte}</text>
        <text x="100" y="121" textAnchor="middle" fontSize="12" fontWeight="600" letterSpacing="1.2">{date}</text>
        <text x="100" y="137" textAnchor="middle" fontSize="9.5" fontWeight="600" letterSpacing="1">{numero}</text>
      </g>
    </svg>
  );
}
