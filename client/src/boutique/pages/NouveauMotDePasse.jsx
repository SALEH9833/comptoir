// Mot de passe oublié, étape 2 : la page du lien reçu par e-mail (/mot-de-passe/nouveau?jeton=…).
// Le jeton ne sert qu'une fois ; une fois le mot de passe enregistré, le serveur ouvre la session.
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { api } from '../../api.js';
import { useClient } from '../../contextes/SessionClient.jsx';
import { useToast } from '../../contextes/Toast.jsx';
import Icone from '../../composants/Icone.jsx';
import { ErreurFormulaire } from '../../composants/Formulaire.jsx';
import { ChampMotDePasse, Guichet } from '../Guichet.jsx';
import { useLangue } from '../../langue.jsx';

const DECOR = [['enveloppe', 140, 520, 250, -10], ['trombone', 1210, 180, 46, -14], ['stylo', 1010, 640, 340, -10]];

function Regle({ ok, children }) {
  return (
    <li style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: ok ? '#16624F' : '#566778' }}>
      <span style={{ width: 18, height: 18, borderRadius: '50%', background: ok ? '#D9F2E9' : 'rgba(28,43,75,.07)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {ok && <Icone nom="check" taille={12} epaisseur={2.6} />}
      </span>
      {children}
    </li>
  );
}

export default function NouveauMotDePasse() {
  const [params] = useSearchParams();
  const jeton = params.get('jeton') ?? '';
  const { setClient } = useClient();
  const naviguer = useNavigate();
  const toast = useToast();
  const [mdp, setMdp] = useState('');
  const [encore, setEncore] = useState('');
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const { t } = useLangue();
  const regles = [mdp.length >= 8, /\d/.test(mdp), mdp.length > 0 && mdp === encore];

  async function envoyer(e) {
    e.preventDefault();
    if (!regles.every(Boolean)) return setErreur({ message: t('Le mot de passe ne respecte pas encore les trois règles.') });
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await api.post('/auth/mot-de-passe/nouveau', { jeton, mot_de_passe: mdp });
      toast(t(r.message));
      if (r.espace === 'equipe') {
        window.location.assign('/equipe'); // l'espace équipe relit sa session au chargement
      } else {
        setClient(await api.get('/auth/client/moi'));
        naviguer('/compte', { replace: true });
      }
    } catch (err) {
      setErreur(err);
      setEnvoi(false);
    }
  }

  if (!jeton) {
    return (
      <Guichet decor={DECOR} largeur={440}>
        <h1 className="disp" style={{ fontSize: 28 }}>{t('Lien incomplet')}</h1>
        <p className="mut" style={{ fontSize: 14.5, marginTop: 8 }}>{t('Ouvrez le lien reçu par e-mail en entier, ou demandez-en un nouveau.')}</p>
        <Link className="btn b-ink" to="/mot-de-passe" style={{ marginTop: 20 }}>{t('Demander un lien')}</Link>
      </Guichet>
    );
  }

  return (
    <Guichet decor={DECOR} largeur={440}>
      <form onSubmit={envoyer} noValidate>
        <p className="mut" style={{ fontSize: 13, fontWeight: 600 }}>{t('Depuis le lien reçu par e-mail')}</p>
        <h1 className="disp" style={{ fontSize: 28, marginTop: 6 }}>{t('Nouveau mot de passe')}</h1>
        <div style={{ display: 'grid', gap: 14, marginTop: 20 }}>
          <ChampMotDePasse label={t('Nouveau mot de passe')} valeur={mdp} onChange={setMdp} autoComplete="new-password" autoFocus />
          <ChampMotDePasse label={t('Le même, une seconde fois')} valeur={encore} onChange={setEncore} autoComplete="new-password" />
        </div>
        <ul style={{ display: 'grid', gap: 6, marginTop: 14 }}>
          <Regle ok={regles[0]}>{t('8 caractères au moins')}</Regle>
          <Regle ok={regles[1]}>{t('Au moins un chiffre')}</Regle>
          <Regle ok={regles[2]}>{t('Les deux saisies sont identiques')}</Regle>
        </ul>
        <ErreurFormulaire erreur={erreur} style={{ marginTop: 16 }} />
        {erreur?.statut === 400 && <p style={{ fontSize: 14, marginTop: 10 }}><Link to="/mot-de-passe" style={{ fontWeight: 600 }}>{t('Demander un nouveau lien')}</Link></p>}
        <button className="btn b-ink" type="submit" style={{ width: '100%', marginTop: 20 }} disabled={envoi}>{envoi ? t('Enregistrement…') : t('Enregistrer et me connecter')}</button>
        <p className="mut" style={{ fontSize: 12.5, marginTop: 12 }}>{t('Le lien ne sert qu’une fois et reste valable une heure.')}</p>
      </form>
    </Guichet>
  );
}
