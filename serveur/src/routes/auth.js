// Connexion de l'équipe et des clients, inscription, mot de passe oublié.
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { pool, un, transaction } from '../db.js';
import { config } from '../config.js';
import { ErreurHttp, valider } from '../utils/erreurs.js';
import { ouvrirSession, fermerSession, equipe, clientOptionnel, COOKIE_EQUIPE, COOKIE_CLIENT } from '../middleware/auth.js';
import { droitsDuRole } from '../droits.js';
import { journaliser } from '../services/suivi.js';
import { envoyer, modeles } from '../services/emails.js';
import { limite } from '../middleware/limite.js';

const router = Router();
// 10 mots de passe faux en 15 minutes depuis la même adresse : on bloque. 10 demandes de lien aussi.
const essais = limite({ max: 10, minutes: 15, echecsSeulement: true });
const demandes = limite({ max: 10, minutes: 15 });
const REGLE_MDP = { type: 'texte', requis: true, min: 8, motif: /\d/, message: '8 caractères au moins, dont un chiffre.' };
const empreinte = (jeton) => crypto.createHash('sha256').update(jeton).digest('hex');
const chiffres = (t) => String(t ?? '').replace(/\D/g, '').replace(/^212/, '0');

// ------------------------------------------------------------------ équipe
router.post('/equipe/connexion', essais, async (req, res) => {
  const { email, mot_de_passe } = valider(req.body, { email: { type: 'email', requis: true }, mot_de_passe: { type: 'texte', requis: true } });
  const u = await un('SELECT id, nom, email, role, actif, mot_de_passe FROM utilisateur WHERE email = $1', [email]);
  if (!u || !(await bcrypt.compare(mot_de_passe, u.mot_de_passe))) throw new ErreurHttp(401, 'E-mail ou mot de passe incorrect.');
  if (!u.actif) throw new ErreurHttp(403, 'Ce compte est désactivé. Voyez avec l’administrateur.');
  await un('UPDATE utilisateur SET derniere_connexion = maintenant() WHERE id = $1', [u.id]);
  await journaliser(pool, { utilisateur: u, action: "s'est connecté", entite: 'session' });
  ouvrirSession(res, COOKIE_EQUIPE, { id: u.id, nom: u.nom, role: u.role });
  res.json({ id: u.id, nom: u.nom, email: u.email, role: u.role, droits: droitsDuRole(u.role) });
});

router.get('/equipe/moi', equipe, async (req, res) => {
  const u = await un('SELECT id, nom, email, role, telephone, preferences FROM utilisateur WHERE id = $1 AND actif', [req.utilisateur.id]);
  if (!u) throw new ErreurHttp(401, 'Session expirée, reconnectez-vous.');
  res.json({ ...u, droits: droitsDuRole(u.role) });
});

router.post('/equipe/deconnexion', (req, res) => {
  fermerSession(res, COOKIE_EQUIPE);
  res.json({ ok: true });
});

// ------------------------------------------------------------------ clients de la boutique
const COLONNES_CLIENT = 'id, code, nom, email, telephone, rue, code_postal, ville, type_client, compte_pro, remise_speciale';

router.post('/client/connexion', essais, async (req, res) => {
  const { identifiant, mot_de_passe } = valider(req.body, { identifiant: { type: 'texte', requis: true }, mot_de_passe: { type: 'texte', requis: true } });
  const c = identifiant.includes('@')
    ? await un(`SELECT ${COLONNES_CLIENT}, mot_de_passe FROM client WHERE lower(email) = lower($1) AND NOT archive`, [identifiant])
    : await un(`SELECT ${COLONNES_CLIENT}, mot_de_passe FROM client WHERE regexp_replace(telephone, '\\D', '', 'g') = $1 AND NOT archive`, [chiffres(identifiant)]);
  if (!c?.mot_de_passe || !(await bcrypt.compare(mot_de_passe, c.mot_de_passe))) {
    // Un membre de l'équipe qui se trompe de porte : on l'oriente, mais seulement si son mot de passe est le bon
    // (sinon on révélerait qui travaille chez Comptoir à n'importe qui).
    const u = identifiant.includes('@') ? await un('SELECT mot_de_passe FROM utilisateur WHERE lower(email) = lower($1) AND actif', [identifiant]) : null;
    if (u && await bcrypt.compare(mot_de_passe, u.mot_de_passe)) throw new ErreurHttp(401, 'Ce compte est celui de l’équipe : connectez-vous à l’espace équipe.', { equipe: true });
    throw new ErreurHttp(401, 'Identifiant ou mot de passe incorrect.');
  }
  delete c.mot_de_passe;
  ouvrirSession(res, COOKIE_CLIENT, { id: c.id, nom: c.nom });
  res.json(c);
});

router.post('/client/inscription', demandes, async (req, res) => {
  const d = valider(req.body, {
    nom: { type: 'texte', requis: true, max: 120 },
    telephone: { type: 'texte', requis: true, motif: /^[+\d\s.-]{9,}$/, message: 'Numéro de téléphone invalide.' },
    email: { type: 'email', requis: true },
    ville: { type: 'texte', requis: true, max: 80 },
    mot_de_passe: REGLE_MDP,
  });
  const existe = await un('SELECT id, nom, email, mot_de_passe FROM client WHERE lower(email) = lower($1)', [d.email]);
  if (existe?.mot_de_passe) throw new ErreurHttp(409, 'Un compte existe déjà avec cette adresse. Connectez-vous, ou choisissez « mot de passe oublié ».');
  if (existe) {
    // Cette adresse a déjà commandé sans compte. N'importe qui peut taper une adresse : avant d'ouvrir
    // l'historique de ces commandes, on vérifie que c'est bien la sienne, avec un lien envoyé à cette adresse.
    await envoyerLien(existe, 'client');
    return res.status(202).json({ verification: true, message: `Vous avez déjà commandé avec cette adresse. Un lien vient de partir à ${existe.email} pour choisir votre mot de passe.` });
  }
  const hash = await bcrypt.hash(d.mot_de_passe, 10);
  const c = await transaction(async (db) => {
    const client = (await db.query(
      `INSERT INTO client (nom, telephone, email, ville, type_client, origine, mot_de_passe) VALUES ($1, $2, $3, $4, 'PA', 'BOUTIQUE', $5) RETURNING ${COLONNES_CLIENT}`,
      [d.nom, d.telephone, d.email, d.ville, hash],
    )).rows[0];
    await envoyer(db, { a: client.email, ...modeles.bienvenue(client.nom), code: client.code });
    return client;
  });
  ouvrirSession(res, COOKIE_CLIENT, { id: c.id, nom: c.nom });
  res.status(201).json(c);
});

// Renvoie null pour un visiteur : la boutique s'affiche aussi sans compte.
router.get('/client/moi', clientOptionnel, async (req, res) => {
  if (!req.client) return res.json(null);
  res.json(await un(`SELECT ${COLONNES_CLIENT} FROM client WHERE id = $1 AND NOT archive`, [req.client.id]));
});

router.post('/client/deconnexion', (req, res) => {
  fermerSession(res, COOKIE_CLIENT);
  res.json({ ok: true });
});

// ------------------------------------------------------------------ mot de passe oublié (clients et équipe)
/** Un lien à usage unique, valable une heure. La base ne garde que l'empreinte du jeton, jamais le jeton. */
async function envoyerLien(personne, espace) {
  const jeton = crypto.randomBytes(32).toString('hex');
  await transaction(async (db) => {
    await db.query(
      `INSERT INTO jeton (type, ${espace === 'equipe' ? 'utilisateur_id' : 'client_id'}, empreinte, expire_le) VALUES ('MOT_DE_PASSE', $1, $2, now() + interval '1 hour')`,
      [personne.id, empreinte(jeton)],
    );
    const url = `${config.appUrl}/mot-de-passe/nouveau?jeton=${jeton}${espace === 'equipe' ? '&espace=equipe' : ''}`;
    await envoyer(db, { a: personne.email, ...modeles.motDePasse(personne.nom, url) });
  });
}

router.post('/mot-de-passe/oubli', demandes, async (req, res) => {
  const { email, espace } = valider(req.body, { email: { type: 'email', requis: true }, espace: { type: 'choix', valeurs: ['client', 'equipe'], defaut: 'client' } });
  const table = espace === 'equipe' ? 'utilisateur' : 'client';
  const personne = await un(`SELECT id, nom, email FROM ${table} WHERE lower(email) = lower($1)`, [email]);
  if (personne) await envoyerLien(personne, espace);
  // Même réponse que le compte existe ou non : on ne révèle pas qui est inscrit.
  res.json({ message: 'Si un compte existe pour cette adresse, un lien vient de partir. Il reste valable une heure.' });
});

router.post('/mot-de-passe/nouveau', essais, async (req, res) => {
  const { jeton, mot_de_passe } = valider(req.body, { jeton: { type: 'texte', requis: true }, mot_de_passe: REGLE_MDP });
  const j = await un('SELECT * FROM jeton WHERE empreinte = $1 AND utilise_le IS NULL AND expire_le > now()', [empreinte(jeton)]);
  if (!j) throw new ErreurHttp(400, 'Ce lien n’est plus valable. Demandez-en un nouveau.');
  const hash = await bcrypt.hash(mot_de_passe, 10);
  const espace = j.utilisateur_id ? 'equipe' : 'client';
  const personne = await transaction(async (db) => {
    await db.query('UPDATE jeton SET utilise_le = now() WHERE id = $1', [j.id]);
    if (espace === 'equipe') return (await db.query('UPDATE utilisateur SET mot_de_passe = $2 WHERE id = $1 RETURNING id, nom, role, actif', [j.utilisateur_id, hash])).rows[0];
    return (await db.query('UPDATE client SET mot_de_passe = $2 WHERE id = $1 RETURNING id, nom', [j.client_id, hash])).rows[0];
  });
  // Le lien a prouvé que la personne lit cette boîte mail : on la connecte directement.
  if (espace === 'client') ouvrirSession(res, COOKIE_CLIENT, { id: personne.id, nom: personne.nom });
  else if (personne.actif) ouvrirSession(res, COOKIE_EQUIPE, { id: personne.id, nom: personne.nom, role: personne.role });
  res.json({ espace, nom: personne.nom, message: 'Mot de passe enregistré. Vous êtes connecté.' });
});

export default router;
