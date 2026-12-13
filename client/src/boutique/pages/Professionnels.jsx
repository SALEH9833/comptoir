// Les comptes professionnels : ce qu'ils apportent, et la demande (POST /api/boutique/demandes-pro).
// La demande arrive chez Sara (notification) : elle crée le compte depuis Équipe > Clients.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api.js';
import { useClient } from '../../contextes/SessionClient.jsx';
import { telephoneNational } from '../../format.js';
import Icone from '../../composants/Icone.jsx';
import { Champ, ErreurFormulaire } from '../../composants/Formulaire.jsx';
import { imageProduit } from '../../composants/Vignette.jsx';
import { VILLES } from './Inscription.jsx';
import { useLangue } from '../../langue.jsx';

const ATOUTS = [
  ['percent', 'Une remise selon le volume', 'De 5 à 15 % sur tout le catalogue, appliquée à chaque commande sans code.'],
  ['cal', 'Paiement à 30 jours', 'Après vérification du compte, réglez par virement, chèque ou effet.'],
  ['invoice', 'Des factures conformes', 'ICE, IF et RC sur chaque facture, en PDF dans votre espace.'],
  ['list', 'Commander par liste', 'Envoyez la liste d’une classe ou d’un service, Nour la transforme en commande à valider.'],
  ['user', 'Une interlocutrice à Safi', 'Sara suit votre compte, vos devis et vos livraisons groupées.'],
];
const TYPES = ['École', 'Administration', 'Entreprise', 'Association', 'Profession libérale'];
const VOLUMES = ['Moins de 20 000 MAD', '20 000 à 100 000 MAD', 'Plus de 100 000 MAD'];
const VIDE = { type_etablissement: 'École', raison_sociale: '', ice: '', ville: '', contact: '', fonction: '', telephone: '', email: '', volume_annuel: VOLUMES[1], message: '' };

export default function Professionnels() {
  const { client } = useClient();
  const [d, setD] = useState(VIDE);
  // Un client connecté retrouve son nom, son e-mail et son téléphone déjà remplis
  useEffect(() => {
    if (client) setD((x) => ({ ...x, contact: x.contact || client.nom, email: x.email || (client.email ?? ''), telephone: x.telephone || (client.telephone ?? ''), ville: x.ville || (client.ville ?? '') }));
  }, [client]);
  const [accepte, setAccepte] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [recue, setRecue] = useState(null);
  const { t } = useLangue();
  const champ = (cle) => ({ value: d[cle], onChange: (e) => setD((x) => ({ ...x, [cle]: e.target.value })) });
  const err = erreur?.champs ?? {};

  async function envoyer(e) {
    e.preventDefault();
    if (!accepte) return setErreur({ message: t('Cochez l’acceptation des conditions de vente professionnelles.') });
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await api.post('/boutique/demandes-pro', { ...d, ice: d.ice.replace(/\s/g, '') || undefined, telephone: telephoneNational(d.telephone), fonction: d.fonction || undefined, message: d.message || undefined });
      setRecue(t(r.message));
    } catch (err2) {
      setErreur(err2);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <main className="wrap">
      <div className="pro-grille">
        <section aria-labelledby="pro">
          <h1 id="pro" className="disp pro-h1">{t('Un compte pour les écoles et les entreprises')}</h1>
          <p style={{ fontSize: 17, marginTop: 18, maxWidth: 520 }}>{t('Écoles, administrations, cabinets et associations commandent au même catalogue, avec leurs conditions.')}</p>
          <ul className="pro-atouts cascade">
            {ATOUTS.map(([icone, titre, texte]) => (
              <li key={titre}>
                <span className="pro-ico"><Icone nom={icone} /></span>
                <div><p style={{ fontWeight: 650, fontSize: 16 }}>{t(titre)}</p><p className="mut" style={{ fontSize: 14.5, marginTop: 2 }}>{t(texte)}</p></div>
              </li>
            ))}
          </ul>
          <div className="wide" aria-hidden="true" style={{ position: 'relative', height: 210, marginTop: 24 }}>
            <img className="obj s1" src={imageProduit('classeur.svg')} alt="" style={{ left: 20, top: 10, width: 150, transform: 'rotate(-12deg)' }} />
            <img className="obj s1" src={imageProduit('ramette.svg')} alt="" style={{ left: 190, top: 0, width: 140, transform: 'rotate(8deg)' }} />
            <img className="obj s1" src={imageProduit('agrafeuse.svg')} alt="" style={{ left: 330, top: 120, width: 220, transform: 'rotate(-6deg)' }} />
          </div>
        </section>

        {recue ? (
          <section className="panel pro-form" aria-live="polite">
            <span style={{ width: 52, height: 52, borderRadius: '50%', background: '#CDEFE3', color: '#16624F', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icone nom="check" taille={24} epaisseur={2.4} /></span>
            <h2 className="disp" style={{ fontSize: 26, fontWeight: 700, letterSpacing: '-.03em', marginTop: 18 }}>{t('Demande envoyée')}</h2>
            <p style={{ fontSize: 16, marginTop: 10 }}>{recue}</p>
            <p className="mut" style={{ fontSize: 14.5, marginTop: 8 }}>{t('Un e-mail de confirmation est parti à {email}. En attendant, vous pouvez commander : la remise s’appliquera dès l’ouverture du compte.', { email: d.email })}</p>
            <Link className="btn b-ink" to="/catalogue" style={{ marginTop: 22 }}>{t('Parcourir le catalogue')}</Link>
          </section>
        ) : (
          <form className="panel pro-form" aria-labelledby="dem" onSubmit={envoyer} noValidate>
            <h2 id="dem" className="disp" style={{ fontSize: 26, fontWeight: 700, letterSpacing: '-.03em' }}>{t('Demande de compte professionnel')}</h2>
            <p className="mut" style={{ fontSize: 14.5, marginTop: 6 }}>{t('Nous vérifions l’ICE puis répondons par e-mail.')}</p>
            <p style={{ fontSize: 13, fontWeight: 600, marginTop: 22, marginBottom: 8 }}>{t('Vous êtes')}</p>
            <div role="group" aria-label={t('Type d’établissement')} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {TYPES.map((type) => <button key={type} className={`btn xs ${d.type_etablissement === type ? 'b-ink' : 'b-paper'}`} type="button" aria-pressed={d.type_etablissement === type} onClick={() => setD((x) => ({ ...x, type_etablissement: type }))}>{t(type)}</button>)}
            </div>
            <div className="pro-champs">
              <Champ label={t('Raison sociale')} erreur={err.raison_sociale} style={{ gridColumn: '1 / -1' }}><input {...champ('raison_sociale')} placeholder={t('Par exemple Collège Al Massira')} /></Champ>
              <Champ label="ICE" erreur={err.ice} aide={t('15 chiffres, sur vos factures')}><input {...champ('ice')} inputMode="numeric" dir="ltr" className="num" placeholder="002233445000012" /></Champ>
              <Champ label={t('Ville')} erreur={err.ville}><input {...champ('ville')} list="villes-pro" placeholder="Safi" /></Champ>
              <datalist id="villes-pro">{VILLES.map((v) => <option key={v} value={v} />)}</datalist>
              <Champ label={t('Nom du contact')} erreur={err.contact}><input {...champ('contact')} autoComplete="name" /></Champ>
              <Champ label={t('Fonction')} erreur={err.fonction}><input {...champ('fonction')} placeholder={t('Économe, directeur…')} /></Champ>
              <Champ label={t('Téléphone')} erreur={err.telephone}><input {...champ('telephone')} type="tel" dir="ltr" className="num" autoComplete="tel" /></Champ>
              <Champ label={t('E-mail')} erreur={err.email}><input {...champ('email')} type="email" dir="ltr" autoComplete="email" placeholder="nom@example.com" /></Champ>
              <Champ label={t('Achats annuels estimés')} style={{ gridColumn: '1 / -1' }}><select {...champ('volume_annuel')}>{VOLUMES.map((v) => <option key={v} value={v}>{t(v)}</option>)}</select></Champ>
              <Champ label={t('Message (facultatif)')} zone style={{ gridColumn: '1 / -1' }} erreur={err.message}><textarea {...champ('message')} rows={3} placeholder={t('Rentrée, livraisons groupées, devis…')} /></Champ>
            </div>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginTop: 18, fontSize: 14, cursor: 'pointer' }}>
              <input type="checkbox" checked={accepte} onChange={(e) => setAccepte(e.target.checked)} style={{ width: 18, height: 18, margin: '2px 0 0', accentColor: '#1C2B4B', flex: 'none' }} />
              <span>{t('J’accepte les conditions de vente professionnelles de Comptoir.')}</span>
            </label>
            {erreur && !Object.keys(err).length && <ErreurFormulaire erreur={erreur} style={{ marginTop: 14 }} />}
            {Object.keys(err).length > 0 && <p className="alerte err" role="alert" style={{ marginTop: 14 }}>{t('Quelques champs sont à corriger.')}</p>}
            <button className="btn b-ink" type="submit" style={{ width: '100%', marginTop: 20 }} disabled={envoi}>{envoi ? t('Envoi…') : t('Envoyer la demande')}</button>
            {!client && <p className="mut" style={{ fontSize: 13, marginTop: 12, textAlign: 'center' }}>{t('Déjà client professionnel ?')} <Link to="/connexion" style={{ fontWeight: 600 }}>{t('Se connecter')}</Link></p>}
          </form>
        )}
      </div>
    </main>
  );
}
