// Limiter le nombre de requêtes par adresse IP sur une fenêtre de temps.
// Utile pour la connexion (essais de mots de passe) et pour Nour (chaque message coûte un appel à Gemini).
// Les compteurs vivent en mémoire : suffisant pour un seul serveur.
// En développement, les plafonds sont dix fois plus hauts : on se connecte souvent quand on code et qu'on teste.
import { ErreurHttp } from '../utils/erreurs.js';
import { config } from '../config.js';

/**
 * limite({ max: 10, minutes: 15 })                        toutes les requêtes comptent
 * limite({ max: 10, minutes: 15, echecsSeulement: true }) seules les réponses en erreur comptent (mauvais mot de passe)
 */
export function limite({ max, minutes, echecsSeulement = false, message = 'Trop de tentatives. Réessayez dans quelques minutes.' }) {
  const compteurs = new Map(); // ip → { n, debut }
  const plafond = config.production ? max : max * 10;
  const fenetre = minutes * 60_000;
  return (req, res, next) => {
    const maintenant = Date.now();
    let c = compteurs.get(req.ip);
    if (!c || maintenant - c.debut > fenetre) {
      if (compteurs.size > 10_000) compteurs.clear(); // ne jamais laisser la mémoire grossir sans fin
      c = { n: 0, debut: maintenant };
      compteurs.set(req.ip, c);
    }
    if (c.n >= plafond) {
      res.set('Retry-After', String(Math.ceil((c.debut + fenetre - maintenant) / 1000)));
      throw new ErreurHttp(429, message);
    }
    if (echecsSeulement) res.on('finish', () => { if (res.statusCode >= 400) c.n += 1; });
    else c.n += 1;
    next();
  };
}
