// /commande/Com-001207/merci : la commande est partie. On la relit sur le serveur (GET /api/boutique/suivi)
// avec le téléphone saisi dans le bon : la page reste juste même après un rechargement.
import { Link, useLocation, useParams } from 'react-router';
import { avecParametres } from '../../api.js';
import { useApi } from '../../hooks/useApi.js';
import { useClient } from '../../contextes/SessionClient.jsx';
import { useMaListe } from '../../contextes/MaListe.jsx';
import { useBoutique } from '../Gabarit.jsx';
import { mad, dateCourte, dateLongue, jourSemaine, telephone as telLisible } from '../../format.js';
import { useLangue } from '../../langue.jsx';
import Icone from '../../composants/Icone.jsx';
import { Nour } from '../../composants/Marque.jsx';
import { Chargement } from '../../composants/Etats.jsx';
import { imageProduit } from '../../composants/Vignette.jsx';
import Frise, { Cachet } from '../Frise.jsx';

/** Le téléphone de la commande : passé par le bon de commande, ou gardé dans la session du navigateur. */
export function telephoneDe(numero, etat) {
  if (etat?.telephone) return etat.telephone;
  try {
    const sauve = JSON.parse(sessionStorage.getItem('comptoir.commande'));
    return sauve?.numero === numero ? sauve.telephone : '';
  } catch {
    return '';
  }
}

const prenom = (nom) => String(nom ?? '').split(' ')[0];

const CaseCochee = () => (
  <span className="merci-box"><svg viewBox="0 0 30 30"><path d="M5 17.5c2.4 1.7 4.1 3.6 5.6 6C14.2 15.2 19 8.7 27 3.5" /></svg></span>
);

/** Le double du bon de commande, tamponné « REÇUE ». */
function BonTamponne({ c, liste }) {
  const { t } = useLangue();
  return (
    <div className="merci-bon" aria-hidden="true">
      <div className="merci-copie" />
      <div className="paper merci-feuille">
        <span className="merci-souches" />
        <p className="mut" style={{ fontSize: 12.5 }}>{t('Comptoir, fournitures de bureau et scolaires, Safi')}</p>
        <p className="serif" style={{ fontSize: 38, fontStyle: 'italic', letterSpacing: '-.03em', lineHeight: 1.05, marginTop: 6 }}>{t('Bon de commande')}</p>
        <div className="merci-meta">
          <p><span className="mut">{t('Date')}</span><span className="encre">{dateLongue(c.date_commande)}</span></p>
          <p><span className="mut">{t('Numéro')}</span><span className="encre" style={{ fontWeight: 600 }}>{c.numero}</span></p>
          {liste && <p><span className="mut">{t('Liste')}</span><span className="encre">{liste}</span></p>}
        </div>
        <div className="merci-champs">
          <p><span className="mut">{t('Nom')}</span><span className="encre">{c.client_nom}</span></p>
          <p><span className="mut">{t('Adresse')}</span><span className="encre ell">{c.adresse_livraison}</span></p>
        </div>
        <p className="merci-case"><CaseCochee />{t('À domicile, {jour}', { jour: jourSemaine(c.date_livraison_prevue) })}<span className="merci-pts" /><b className="num">{Number(c.frais_livraison_ht) ? mad(c.frais_livraison_ht * 1.2) : t('offerte')}</b></p>
        <p className="merci-case"><CaseCochee />{c.condition === 'T30' ? t('Paiement à 30 jours') : t('Paiement à la livraison')}</p>
        <p style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 22 }}>
          <span style={{ fontWeight: 600 }}>{t.p(c.nb_articles, 'Total TTC, {n} article', 'Total TTC, {n} articles')}</span>
          <b className="num" style={{ fontSize: 20, borderBottom: '3px double #1C2B4B', paddingBottom: 1 }}>{mad(c.total_ttc)} {t('MAD')}</b>
        </p>
        <div className="merci-signe">
          <p style={{ fontWeight: 650 }}>{t('Bon pour commande')}</p>
          <p className="mut">{t('Fait à')} <span className="encre">{c.client_ville}</span>, {t('le')} <span className="encre">{dateLongue(c.date_commande)}</span></p>
        </div>
      </div>
      <Cachet date={dateCourte(c.date_commande).replace(/\//g, '.')} numero={c.numero} style={{ position: 'absolute', left: 372, top: 472 }} />
      <img className="obj s1" src={imageProduit('stylo.svg')} alt="" style={{ left: 250, top: 640, width: 330, transform: 'rotate(-9deg)' }} />
      <img className="obj s1" src={imageProduit('trombone.svg')} alt="" style={{ left: 420, top: -6, width: 26, transform: 'rotate(4deg)' }} />
    </div>
  );
}

export default function Merci() {
  const { numero } = useParams();
  const { state } = useLocation();
  const { client } = useClient();
  const { introuvables } = useMaListe();
  const { ouvrirNour } = useBoutique();
  const { t } = useLangue();
  const tel = telephoneDe(numero, state);
  const { donnees: c, erreur } = useApi(avecParametres('/boutique/suivi', { numero, telephone: tel }));

  if (erreur) {
    return (
      <main className="wrap etroit">
        <h1 className="titre-page disp">{t('Commande {numero}', { numero })}</h1>
        <p style={{ fontSize: 17, marginTop: 16, maxWidth: 560 }}>{t('Votre commande est bien enregistrée. Pour la revoir, suivez-la avec son numéro et le téléphone donné dans le bon.')}</p>
        <Link className="btn b-ink" to={`/suivi?numero=${numero}`} style={{ marginTop: 24 }}>{t('Suivre ma commande')}</Link>
      </main>
    );
  }
  if (!c) return <main className="wrap"><Chargement /></main>;

  const email = state?.email;
  return (
    <main className="wrap">
      <div className="merci-grille">
        <section aria-labelledby="merci">
          <span className="merci-ok"><Icone nom="check" taille={26} epaisseur={2.4} /></span>
          <h1 id="merci" className="disp merci-h1">{t('Merci {prenom}, votre commande est bien reçue.', { prenom: prenom(c.client_nom) })}</h1>
          <p style={{ fontSize: 17, marginTop: 18, maxWidth: 540 }}>
            {t.p(c.nb_articles, 'Commande {numero}, {n} article.', 'Commande {numero}, {n} articles.', { numero: c.numero })}{' '}
            {t('Livraison prévue {jour} à {ville}.', { jour: jourSemaine(c.date_livraison_prevue), ville: c.client_ville })}{' '}
            {c.condition === 'T30' ? t('La facture de {n} MAD sera payable à 30 jours.', { n: mad(c.total_ttc) }) : t('Vous paierez {n} MAD au livreur.', { n: mad(c.total_ttc) })}
          </p>
          <p className="mut" style={{ fontSize: 14.5, marginTop: 8 }}>
            {email ? t('Un e-mail de confirmation est parti à {email}.', { email }) : t('Gardez ce numéro : avec votre téléphone {tel}, il suffit pour suivre la commande.', { tel: tel ? telLisible(tel) : '' })}
          </p>
          <div style={{ marginTop: 34 }}><Frise commande={c} /></div>
          <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
            <Link className="btn b-ink" to={`/suivi?numero=${c.numero}`}>{t('Suivre ma commande')}</Link>
            <Link className="btn b-paper" to="/catalogue">{t('Continuer mes achats')}</Link>
          </div>
          <div className="hr" style={{ margin: '38px 0 22px' }} />
          <p style={{ display: 'flex', gap: 12, alignItems: 'flex-start', fontSize: 14.5 }}>
            <Icone nom="user" style={{ marginTop: 2, flex: 'none' }} />
            {client
              ? <span>{t('Cette commande vous attend dans votre espace, avec sa facture dès la livraison.')} <Link to="/compte" style={{ fontWeight: 600 }}>{t('Mon espace')}</Link></span>
              : <span>{t('Pour retrouver vos commandes et vos listes, ouvrez un compte avec la même adresse e-mail.')} <Link to="/inscription" style={{ fontWeight: 600 }}>{t('Créer un compte')}</Link></span>}
          </p>
          {introuvables.length > 0 && (
            <p style={{ display: 'flex', gap: 12, alignItems: 'flex-start', fontSize: 14.5, marginTop: 14 }}>
              <span style={{ flex: 'none' }}><Nour taille={20} /></span>
              <span>
                {introuvables.length === 1 ? t('« {texte} » n’était pas au catalogue : la ligne reste sur votre liste.', { texte: introuvables[0].texte }) : t('{n} lignes n’étaient pas au catalogue : elles restent sur votre liste.', { n: introuvables.length })}{' '}
                <Link to="/liste" style={{ fontWeight: 600 }}>{t('Ma liste')}</Link> · <button className="lk" type="button" style={{ fontSize: 14.5 }} onClick={() => ouvrirNour({ brouillon: t('Je cherche : {liste}', { liste: introuvables.map((x) => x.texte).join(', ') }) })}>{t('Demander à Nour')}</button>
              </span>
            </p>
          )}
        </section>
        <div className="wide merci-cote"><BonTamponne c={c} liste={state?.liste} /></div>
      </div>
    </main>
  );
}
