// Sessions par jeton JWT rangé dans un cookie httpOnly (le JavaScript du navigateur ne peut pas le lire).
// Deux espaces séparés : l'équipe (table utilisateur) et les clients de la boutique (table client).
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { ErreurHttp } from '../utils/erreurs.js';

export const COOKIE_EQUIPE = 'comptoir_equipe';
export const COOKIE_CLIENT = 'comptoir_client';

const DUREES = { [COOKIE_EQUIPE]: 10 * 3600, [COOKIE_CLIENT]: 30 * 24 * 3600 }; // 10 heures, 30 jours

export function ouvrirSession(res, cookie, donnees) {
  const jeton = jwt.sign(donnees, config.jwtSecret, { expiresIn: DUREES[cookie] });
  res.cookie(cookie, jeton, { httpOnly: true, sameSite: 'lax', secure: config.production, maxAge: DUREES[cookie] * 1000 });
}

export function fermerSession(res, cookie) {
  res.clearCookie(cookie);
}

function lire(req, cookie) {
  const jeton = req.cookies?.[cookie];
  if (!jeton) return null;
  try {
    return jwt.verify(jeton, config.jwtSecret);
  } catch {
    return null;
  }
}

/** Réservé à l'équipe connectée : remplit req.utilisateur = { id, nom, role }. */
export function equipe(req, res, next) {
  req.utilisateur = lire(req, COOKIE_EQUIPE);
  if (!req.utilisateur) throw new ErreurHttp(401, 'Connectez-vous pour continuer.');
  next();
}

/** Réservé aux clients connectés : remplit req.client = { id, nom }. */
export function client(req, res, next) {
  req.client = lire(req, COOKIE_CLIENT);
  if (!req.client) throw new ErreurHttp(401, 'Connectez-vous à votre compte.');
  next();
}

/** Client connecté ou simple visiteur : req.client vaut null pour un visiteur. */
export function clientOptionnel(req, res, next) {
  req.client = lire(req, COOKIE_CLIENT);
  next();
}
