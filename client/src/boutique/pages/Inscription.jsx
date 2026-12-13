// Créer un compte client (POST /api/auth/client/inscription).
// Si l'adresse a déjà servi à commander sans compte, le serveur envoie un lien plutôt que d'ouvrir l'historique.
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useClient } from '../../contextes/SessionClient.jsx';
import { useToast } from '../../contextes/Toast.jsx';
import { telephoneNational } from '../../format.js';
import Icone from '../../composants/Icone.jsx';
import { Champ, ErreurFormulaire } from '../../composants/Formulaire.jsx';
import { ChampMotDePasse, Guichet, Jauge } from '../Guichet.jsx';
import { useLangue } from '../../langue.jsx';

const DECOR = [['cahier-bleu', 110, 300, 240, -12], ['surligneurs', 140, 640, 300, 10], ['regle', 1040, 220, 360, -28], ['trombone', 1180, 520, 46, 18], ['calculatrice', 1100, 640, 170, 14]];
export const VILLES = ['Safi', 'Casablanca', 'Rabat', 'Marrakech', 'Fès', 'Tanger', 'Agadir', 'Meknès', 'Oujda', 'Kénitra', 'Tétouan', 'El Jadida', 'Essaouira', 'Béni Mellal', 'Nador', 'Khouribga', 'Settat', 'Mohammedia', 'Laâyoune', 'Youssoufia'];

export default function Inscription() {
  const { client, inscription } = useClient();
  const { state } = useLocation();
  const naviguer = useNavigate();
  const toast = useToast();
  const [d, setD] = useState({ nom: '', telephone: '', ville: 'Safi', email: '', mot_de_passe: '' });
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [lien, setLien] = useState(null); // l'adresse a déjà commandé : un lien est parti
  const { t } = useLangue();
  const champ = (cle) => ({ value: d[cle], onChange: (e) => setD((x) => ({ ...x, [cle]: e.target.value })) });
  const err = erreur?.champs ?? {};

  if (client && !envoi) return <Navigate to="/compte" replace />;

  async function envoyer(e) {
    e.preventDefault();
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await inscription({ ...d, telephone: telephoneNational(d.telephone), email: d.email.trim() });
      if (r.verification) { setLien(r.message); setEnvoi(false); return; }
      toast(t('Bienvenue, {prenom}', { prenom: r.nom.split(' ')[0] }));
      naviguer(state?.depuis ?? '/compte', { replace: true });
    } catch (err2) {
      setErreur(err2);
      setEnvoi(false);
    }
  }

  if (lien) {
    return (
      <Guichet decor={DECOR} largeur={520}>
        <span style={{ width: 52, height: 52, borderRadius: '50%', background: '#CDEFE3', color: '#16624F', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icone nom="mail" taille={24} /></span>
        <h1 className="disp" style={{ marginTop: 18 }}>{t('Regardez vos e-mails')}</h1>
        <p style={{ fontSize: 15.5, marginTop: 10 }}>{t(lien)}</p>
        <p className="mut" style={{ fontSize: 14, marginTop: 10 }}>{t('Le lien reste valable une heure. Il ouvre votre compte avec vos commandes passées.')}</p>
        <Link className="btn b-paper" to="/connexion" style={{ marginTop: 22 }}>{t('Retour à la connexion')}</Link>
      </Guichet>
    );
  }

  return (
    <Guichet decor={DECOR} largeur={520} dessous={<><span className="mut">{t('Vous achetez pour une école ou une entreprise ?')}</span> <Link to="/professionnels" style={{ fontWeight: 600 }}>{t('Demander un compte pro')}</Link></>}>
      <form onSubmit={envoyer} noValidate>
        <h1 className="disp">{t('Créer un compte')}</h1>
        <p className="mut" style={{ fontSize: 15, marginTop: 8 }}>{t('Pour enregistrer vos listes, suivre vos commandes et retrouver vos factures.')}</p>
        <div style={{ display: 'grid', gap: 14, marginTop: 22 }}>
          <Champ label={t('Prénom et nom')} erreur={err.nom}><input {...champ('nom')} autoComplete="name" autoFocus /></Champ>
          <div className="g-2">
            <Champ label={t('Téléphone')} erreur={err.telephone}><span className="prefixe mut num">+212</span><input {...champ('telephone')} type="tel" dir="ltr" className="num" autoComplete="tel" placeholder="6 12 34 56 78" /></Champ>
            <Champ label={t('Ville')} erreur={err.ville}><input {...champ('ville')} list="villes-maroc" autoComplete="address-level2" /></Champ>
          </div>
          <datalist id="villes-maroc">{VILLES.map((v) => <option key={v} value={v} />)}</datalist>
          <Champ label={t('E-mail')} erreur={err.email}><input {...champ('email')} type="email" dir="ltr" autoComplete="email" placeholder="nom@example.com" /></Champ>
          <div>
            <ChampMotDePasse valeur={d.mot_de_passe} onChange={(v) => setD((x) => ({ ...x, mot_de_passe: v }))} autoComplete="new-password" erreur={err.mot_de_passe} aide={t('8 caractères au moins, dont un chiffre.')} />
            <Jauge motDePasse={d.mot_de_passe} />
          </div>
        </div>
        {erreur && !Object.keys(err).length && <ErreurFormulaire erreur={erreur} style={{ marginTop: 16 }} />}
        <button className="btn b-ink" type="submit" style={{ width: '100%', marginTop: 20 }} disabled={envoi}>{envoi ? t('Création…') : t('Créer mon compte')}</button>
        <p className="mut" style={{ fontSize: 12.5, textAlign: 'center', marginTop: 12 }}>{t('En créant un compte, vous acceptez les conditions de vente de Comptoir.')}</p>
        <div className="hr" style={{ margin: '18px 0 14px' }} />
        <p style={{ fontSize: 14, textAlign: 'center' }}><span className="mut">{t('Déjà un compte ?')}</span> <Link to="/connexion" state={state} style={{ fontWeight: 600 }}>{t('Se connecter')}</Link></p>
      </form>
    </Guichet>
  );
}
