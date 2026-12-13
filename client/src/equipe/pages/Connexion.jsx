// Connexion de l'équipe. Le serveur pose un cookie httpOnly : le JavaScript ne voit jamais le jeton.
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useEquipe } from '../../contextes/SessionEquipe.jsx';
import { Logo } from '../../composants/Marque.jsx';
import { Champ, ErreurFormulaire } from '../../composants/Formulaire.jsx';
import Icone from '../../composants/Icone.jsx';
import { imageProduit } from '../../composants/Vignette.jsx';

const DEMO = [
  ['sara@comptoir.example', 'Sara, commerciale'],
  ['youssef@comptoir.example', 'Youssef, magasinier'],
  ['nadia@comptoir.example', 'Nadia, comptable'],
  ['mehdi@comptoir.example', 'Mehdi, administrateur'],
];

export default function ConnexionEquipe() {
  const { utilisateur, connexion } = useEquipe();
  const naviguer = useNavigate();
  const { state } = useLocation();
  const [email, setEmail] = useState(state?.email ?? ''); // arrivé depuis la connexion de la boutique : l'adresse est déjà là
  const [motDePasse, setMotDePasse] = useState('');
  const [voir, setVoir] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);

  if (utilisateur) return <Navigate to={state?.depuis ?? '/equipe'} replace />;

  async function envoyer(e) {
    e.preventDefault();
    setErreur(null);
    setEnvoi(true);
    try {
      await connexion(email, motDePasse);
      naviguer(state?.depuis ?? '/equipe', { replace: true });
    } catch (err) {
      setErreur(err);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div style={{ position: 'relative', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 16px 90px', overflow: 'hidden' }}>
      <img className="obj s1 wide" src={imageProduit('classeur.svg')} alt="" style={{ left: '10%', top: '13%', width: 210, transform: 'rotate(-16deg)' }} />
      <img className="obj s1 wide" src={imageProduit('agrafeuse.svg')} alt="" style={{ left: '8%', top: '70%', width: 280, transform: 'rotate(9deg)' }} />
      <img className="obj s1 wide" src={imageProduit('calculatrice.svg')} alt="" style={{ right: '11%', top: '52%', width: 200, transform: 'rotate(-11deg)' }} />
      <img className="obj s1 wide" src={imageProduit('stylo.svg')} alt="" style={{ right: '7%', top: '16%', width: 330, transform: 'rotate(-28deg)' }} />

      <form className="glass" onSubmit={envoyer} aria-labelledby="titre-eq" style={{ position: 'relative', width: 440, maxWidth: '100%', padding: '36px 40px 30px', borderRadius: 28, background: 'rgba(251,253,253,.72)' }}>
        <p style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 19, fontWeight: 700, letterSpacing: '-.02em' }}><Logo taille={32} />Comptoir</p>
        <h1 id="titre-eq" className="disp" style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-.035em', marginTop: 26 }}>Espace équipe</h1>
        <p className="mut" style={{ fontSize: 15, marginTop: 4 }}>Connectez-vous avec votre adresse professionnelle.</p>

        <ErreurFormulaire erreur={erreur} style={{ marginTop: 18 }} />
        <Champ label="E-mail" style={{ marginTop: 22 }} erreur={erreur?.champs?.email}>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        </Champ>
        <Champ label="Mot de passe" style={{ marginTop: 14 }}>
          <input type={voir ? 'text' : 'password'} value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} autoComplete="current-password" required />
          <button type="button" onClick={() => setVoir(!voir)} aria-label={voir ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} aria-pressed={voir}
            style={{ border: 0, background: 'transparent', padding: 0, color: '#566778', display: 'flex' }}>
            <Icone nom="eye" taille={19} />
          </button>
        </Champ>
        <p style={{ textAlign: 'right', marginTop: 10 }}><Link className="lk" to="/mot-de-passe?espace=equipe" style={{ fontSize: 13.5 }}>Mot de passe oublié</Link></p>
        <button className="btn b-ink" type="submit" disabled={envoi} style={{ width: '100%', marginTop: 16 }}>{envoi ? 'Connexion…' : 'Se connecter'}</button>
        <p className="mut" style={{ fontSize: 13, lineHeight: 1.45, marginTop: 18, textAlign: 'center' }}>Accès réservé à l’équipe. Chaque action est enregistrée dans le journal d’activité.</p>

        <details style={{ marginTop: 16, fontSize: 13.5 }}>
          <summary className="lk" style={{ cursor: 'pointer' }}>Comptes de démonstration</summary>
          <p className="mut" style={{ fontSize: 12.5, margin: '8px 0 6px' }}>Mot de passe : comptoir2026</p>
          <div style={{ display: 'grid', gap: 6 }}>
            {DEMO.map(([adresse, qui]) => (
              <button key={adresse} type="button" className="btn b-paper xs" style={{ justifyContent: 'flex-start' }} onClick={() => { setEmail(adresse); setMotDePasse('comptoir2026'); }}>{qui}</button>
            ))}
          </div>
        </details>
      </form>
      <Link to="/" style={{ position: 'absolute', left: 0, right: 0, bottom: 36, textAlign: 'center', fontSize: 14, fontWeight: 600 }}>Retour à la boutique</Link>
    </div>
  );
}
