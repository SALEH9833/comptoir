// Mot de passe oublié, étape 1 : l'adresse e-mail. Le serveur envoie un lien valable une heure
// (et répond la même chose que le compte existe ou non : on ne révèle pas qui est inscrit).
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../../api.js';
import Icone from '../../composants/Icone.jsx';
import { Champ, ErreurFormulaire } from '../../composants/Formulaire.jsx';
import { Guichet } from '../Guichet.jsx';
import { useLangue } from '../../langue.jsx';

const DECOR = [['enveloppe', 140, 520, 250, -10], ['trombone', 1210, 180, 46, -14], ['stylo', 1010, 640, 340, -10]];

export default function MotDePasse() {
  const [params] = useSearchParams();
  const espace = params.get('espace') === 'equipe' ? 'equipe' : 'client';
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const { t } = useLangue();

  async function envoyer(e) {
    e.preventDefault();
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await api.post('/auth/mot-de-passe/oubli', { email: email.trim(), espace });
      setMessage(r.message);
    } catch (err) {
      setErreur(err);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Guichet decor={DECOR} largeur={440}>
      <form onSubmit={envoyer} noValidate>
        <p className="mut" style={{ fontSize: 13, fontWeight: 600 }}>{espace === 'equipe' ? t('Espace équipe') : t('Mon compte')}</p>
        <h1 className="disp" style={{ fontSize: 28, marginTop: 6 }}>{t('Mot de passe oublié')}</h1>
        <p className="mut" style={{ fontSize: 14.5, marginTop: 8 }}>{t('Indiquez l’adresse e-mail de votre compte. Nous vous envoyons un lien pour choisir un nouveau mot de passe.')}</p>
        <div style={{ marginTop: 20 }}>
          <Champ label={t('E-mail')} erreur={erreur?.champs?.email}><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoFocus /></Champ>
        </div>
        {erreur && !erreur.champs?.email && <ErreurFormulaire erreur={erreur} style={{ marginTop: 14 }} />}
        <button className="btn b-ink" type="submit" style={{ width: '100%', marginTop: 18 }} disabled={envoi}>{envoi ? t('Envoi…') : message ? t('Renvoyer le lien') : t('Envoyer le lien')}</button>
        {message && (
          <p role="status" className="alerte ok" style={{ marginTop: 18 }}><Icone nom="mail" style={{ flex: 'none', marginTop: 1 }} /><span>{t(message)}</span></p>
        )}
        <p style={{ fontSize: 14, marginTop: 18 }}><Link to={espace === 'equipe' ? '/equipe/connexion' : '/connexion'} style={{ fontWeight: 600 }}>{t('Retour à la connexion')}</Link></p>
      </form>
    </Guichet>
  );
}
