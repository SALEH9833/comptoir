// Se connecter à la boutique, par téléphone ou par e-mail (POST /api/auth/client/connexion).
// Après la connexion, on revient à la page d'où l'on venait (le bon de commande, par exemple).
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useClient } from '../../contextes/SessionClient.jsx';
import { useToast } from '../../contextes/Toast.jsx';
import { telephoneNational } from '../../format.js';
import { ErreurFormulaire } from '../../composants/Formulaire.jsx';
import { ChampMotDePasse, Guichet } from '../Guichet.jsx';
import { useLangue } from '../../langue.jsx';

const DECOR = [['cahier-menthe', 120, 380, 230, -14], ['stylo', 150, 680, 330, -8], ['gomme', 1130, 250, 104, 22], ['crayons', 1060, 560, 380, -24]];

export default function Connexion() {
  const { client, connexion } = useClient();
  const { state } = useLocation();
  const naviguer = useNavigate();
  const toast = useToast();
  const [mode, setMode] = useState('telephone');
  const [identifiant, setIdentifiant] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const { t } = useLangue();
  const suite = state?.depuis ?? '/compte';

  if (client && !envoi) return <Navigate to={suite} replace />;

  async function envoyer(e) {
    e.preventDefault();
    setEnvoi(true);
    setErreur(null);
    try {
      const c = await connexion(mode === 'telephone' ? telephoneNational(identifiant) : identifiant.trim(), motDePasse);
      toast(t('Bonjour {prenom}', { prenom: c.nom.split(' ')[0] }));
      naviguer(suite, { replace: true });
    } catch (err) {
      setErreur(err);
      setEnvoi(false);
    }
  }

  return (
    <Guichet decor={DECOR} dessous={<><span className="mut">{t('Vous travaillez chez Comptoir ?')}</span> <Link to="/equipe/connexion" style={{ fontWeight: 600 }}>{t('Espace équipe')}</Link></>}>
      <form onSubmit={envoyer}>
        <h1 className="disp">{t('Se connecter')}</h1>
        <p className="mut" style={{ fontSize: 15, marginTop: 8 }}>{t('Retrouvez vos listes, vos commandes et vos factures.')}</p>
        <div className="seg" role="tablist" aria-label={t('Identifiant')} style={{ marginTop: 24, width: '100%' }}>
          {[['telephone', 'Téléphone'], ['email', 'E-mail']].map(([v, libelle]) => (
            <button key={v} type="button" role="tab" aria-selected={mode === v} style={{ flex: 1, justifyContent: 'center' }} onClick={() => { setMode(v); setIdentifiant(''); }}>{t(libelle)}</button>
          ))}
        </div>
        <label className="fld" style={{ marginTop: 18 }}>
          <span>{mode === 'telephone' ? t('Téléphone') : t('E-mail')}</span>
          <span className={`in ${erreur ? 'err' : ''}`}>
            {mode === 'telephone' && <span className="prefixe">+212</span>}
            {mode === 'telephone'
              ? <input type="tel" dir="ltr" className="num" value={identifiant} onChange={(e) => setIdentifiant(e.target.value)} autoComplete="tel" placeholder="6 12 34 56 78" required autoFocus />
              : <input type="email" dir="ltr" value={identifiant} onChange={(e) => setIdentifiant(e.target.value)} autoComplete="email" placeholder="nom@example.com" required autoFocus />}
          </span>
        </label>
        <div style={{ marginTop: 14 }}>
          <ChampMotDePasse valeur={motDePasse} onChange={setMotDePasse} droite={<Link to="/mot-de-passe" style={{ fontWeight: 600, fontSize: 13 }}>{t('Mot de passe oublié ?')}</Link>} />
        </div>
        <ErreurFormulaire erreur={erreur} style={{ marginTop: 16 }} />
        {/* Un compte de l'équipe essayé ici : le serveur le dit (seulement si le mot de passe est juste) */}
        {erreur?.details?.equipe && <p style={{ fontSize: 14, marginTop: 10 }}><Link className="btn b-paper sm" to="/equipe/connexion" state={{ email: identifiant }}>{t('Aller à l’espace équipe')}</Link></p>}
        <button className="btn b-ink" type="submit" style={{ width: '100%', marginTop: 22 }} disabled={envoi}>{envoi ? t('Connexion…') : t('Se connecter')}</button>
        <div className="guichet-ou"><span className="hr" />{t('ou')}<span className="hr" /></div>
        <Link className="btn b-paper" to="/inscription" state={state} style={{ width: '100%' }}>{t('Créer un compte')}</Link>
        <p className="mut" style={{ fontSize: 13.5, lineHeight: 1.5, marginTop: 18, textAlign: 'center' }}>{t('Vous pouvez aussi commander sans compte : le numéro de commande et votre téléphone suffisent pour la suivre.')}</p>
      </form>
    </Guichet>
  );
}
