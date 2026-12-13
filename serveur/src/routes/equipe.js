// Ce qui concerne l'équipe elle-même : utilisateurs, profil, notifications, journal, e-mails, paramètres, recherche.
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { pool, tous, un, transaction } from '../db.js';
import { config } from '../config.js';
import { peut, aLeDroit, DROITS } from '../droits.js';
import { ErreurHttp, introuvable, valider } from '../utils/erreurs.js';
import { journaliser, notifier } from '../services/suivi.js';
import { envoyer, modeles } from '../services/emails.js';

export const utilisateurs = Router();
export const profil = Router();
export const notifications = Router();
export const journal = Router();
export const emails = Router();
export const parametres = Router();
export const recherche = Router();

const ROLES = ['ADMIN', 'COMMERCIAL', 'MAGASINIER', 'COMPTABLE'];
const LIBELLE_ROLE = { ADMIN: 'administrateur', COMMERCIAL: 'commercial', MAGASINIER: 'magasinier', COMPTABLE: 'comptable' };

// ------------------------------------------------------------------ utilisateurs (administrateur)
utilisateurs.get('/', peut('administration'), async (req, res) => {
  res.json(await tous(
    `SELECT u.id, u.nom, u.email, u.role, u.actif, u.telephone, u.derniere_connexion, u.cree_le,
            (SELECT count(*) FROM journal j WHERE j.utilisateur_id = u.id)::int AS actions
       FROM utilisateur u ORDER BY u.actif DESC, u.id`,
  ));
});

// GET /api/utilisateurs/droits : la table des droits de serveur/src/droits.js, pour l'afficher telle quelle
utilisateurs.get('/droits', peut('administration'), (req, res) => {
  res.json(DROITS);
});

utilisateurs.get('/:id/activite', peut('administration'), async (req, res) => {
  res.json(await tous('SELECT date_action, action, entite, entite_code, details FROM journal WHERE utilisateur_id = $1 ORDER BY date_action DESC LIMIT 20', [req.params.id]));
});

// POST /api/utilisateurs { nom, email, role } : la personne reçoit un lien pour choisir son mot de passe
utilisateurs.post('/', peut('administration', 'modifier'), async (req, res) => {
  const d = valider(req.body, { nom: { type: 'texte', requis: true, max: 120 }, email: { type: 'email', requis: true }, role: { type: 'choix', requis: true, valeurs: ROLES } });
  const jeton = crypto.randomBytes(32).toString('hex');
  const u = await transaction(async (db) => {
    const hasard = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10); // mot de passe inconnu, remplacé par la personne
    const r = (await db.query('INSERT INTO utilisateur (nom, email, role, mot_de_passe) VALUES ($1, $2, $3, $4) RETURNING id, nom, email, role', [d.nom, d.email, d.role, hasard])).rows[0];
    await db.query("INSERT INTO jeton (type, utilisateur_id, empreinte, expire_le) VALUES ('INVITATION', $1, $2, now() + interval '48 hours')",
      [r.id, crypto.createHash('sha256').update(jeton).digest('hex')]);
    await envoyer(db, { a: r.email, ...modeles.invitation(r.nom, LIBELLE_ROLE[r.role], `${config.appUrl}/mot-de-passe/nouveau?jeton=${jeton}&espace=equipe`) });
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a invité', entite: 'utilisateur', details: `${r.nom}, ${LIBELLE_ROLE[r.role]}` });
    return r;
  });
  res.status(201).json(u);
});

// PATCH /api/utilisateurs/:id { role?, actif? }
utilisateurs.patch('/:id', peut('administration', 'modifier'), async (req, res) => {
  const d = valider(req.body, { role: { type: 'choix', valeurs: ROLES }, actif: { type: 'booleen' } });
  if (Number(req.params.id) === req.utilisateur.id && (d.actif === false || (d.role && d.role !== 'ADMIN'))) {
    throw new ErreurHttp(409, 'Vous ne pouvez pas retirer vos propres droits d’administrateur.');
  }
  const u = await un(
    'UPDATE utilisateur SET role = coalesce($2, role), actif = coalesce($3, actif) WHERE id = $1 RETURNING id, nom, email, role, actif',
    [req.params.id, d.role ?? null, d.actif ?? null],
  );
  if (!u) throw introuvable('Utilisateur');
  await journaliser(pool, { utilisateur: req.utilisateur, action: 'a modifié le compte de', entite: 'utilisateur', details: `${u.nom} : ${LIBELLE_ROLE[u.role]}, ${u.actif ? 'actif' : 'désactivé'}` });
  res.json(u);
});

// ------------------------------------------------------------------ profil (chacun pour soi)
profil.get('/', async (req, res) => {
  res.json(await un('SELECT id, nom, email, role, telephone, preferences, derniere_connexion FROM utilisateur WHERE id = $1', [req.utilisateur.id]));
});

profil.put('/', async (req, res) => {
  const d = valider(req.body, { email: { type: 'email', requis: true }, telephone: { type: 'texte', max: 30 } });
  res.json(await un('UPDATE utilisateur SET email = $2, telephone = $3 WHERE id = $1 RETURNING id, nom, email, telephone', [req.utilisateur.id, d.email, d.telephone]));
});

profil.put('/preferences', async (req, res) => {
  const email = Array.isArray(req.body?.email) ? req.body.email.filter((t) => ['COMMANDE', 'STOCK', 'FACTURE', 'NOUR', 'DEMANDE_PRO', 'SYSTEME'].includes(t)) : [];
  res.json(await un("UPDATE utilisateur SET preferences = jsonb_set(preferences, '{email}', $2::jsonb) WHERE id = $1 RETURNING preferences", [req.utilisateur.id, JSON.stringify(email)]));
});

profil.put('/mot-de-passe', async (req, res) => {
  const d = valider(req.body, { actuel: { type: 'texte', requis: true }, nouveau: { type: 'texte', requis: true, min: 8, motif: /\d/, message: '8 caractères au moins, dont un chiffre.' } });
  const u = await un('SELECT mot_de_passe FROM utilisateur WHERE id = $1', [req.utilisateur.id]);
  if (!(await bcrypt.compare(d.actuel, u.mot_de_passe))) throw new ErreurHttp(400, 'Le mot de passe actuel ne correspond pas.', { champs: { actuel: 'Mot de passe incorrect.' } });
  await un('UPDATE utilisateur SET mot_de_passe = $2 WHERE id = $1', [req.utilisateur.id, await bcrypt.hash(d.nouveau, 10)]);
  res.json({ message: 'Mot de passe changé.' });
});

// ------------------------------------------------------------------ notifications : pour mon rôle, pour moi, ou pour toute l'équipe
notifications.get('/', async (req, res) => {
  const lignes = await tous(
    `SELECT n.*, EXISTS (SELECT 1 FROM notification_lue l WHERE l.notification_id = n.id AND l.utilisateur_id = $1) AS lue
       FROM notification n WHERE (n.role IS NULL OR n.role = $2) AND (n.utilisateur_id IS NULL OR n.utilisateur_id = $1)
      ORDER BY n.date_notif DESC LIMIT 30`, [req.utilisateur.id, req.utilisateur.role],
  );
  res.json({ notifications: lignes, non_lues: lignes.filter((n) => !n.lue).length });
});

notifications.post('/lues', async (req, res) => {
  await pool.query(
    `INSERT INTO notification_lue (notification_id, utilisateur_id)
     SELECT id, $1 FROM notification WHERE (role IS NULL OR role = $2) AND (utilisateur_id IS NULL OR utilisateur_id = $1) ON CONFLICT DO NOTHING`,
    [req.utilisateur.id, req.utilisateur.role],
  );
  res.json({ ok: true });
});

// POST /api/notifications/demande-acces { page } : depuis l'écran « Accès refusé », prévenir l'administrateur
notifications.post('/demande-acces', async (req, res) => {
  const page = String(req.body?.page ?? '').slice(0, 80);
  await transaction(async (db) => {
    await notifier(db, { role: 'ADMIN', type: 'SYSTEME', titre: `${req.utilisateur.nom} demande l’accès à ${page || 'une page'}`, texte: 'À régler dans Utilisateurs et rôles', lien: '/equipe/utilisateurs' });
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a demandé un accès', entite: 'utilisateur', details: page });
  });
  res.status(201).json({ message: 'Demande envoyée à l’administrateur.' });
});

notifications.post('/:id/lue', async (req, res) => {
  await pool.query('INSERT INTO notification_lue (notification_id, utilisateur_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [req.params.id, req.utilisateur.id]);
  res.json({ ok: true });
});

// ------------------------------------------------------------------ journal d'activité : l'équipe et les propositions de Nour
journal.get('/', peut('administration'), async (req, res) => {
  const valeurs = [];
  const conditions = ["j.entite <> 'session' OR $1::boolean"];
  valeurs.push(req.query.sessions === '1');
  if (req.query.utilisateur) { valeurs.push(req.query.utilisateur); conditions.push(`j.utilisateur_id = $${valeurs.length}`); }
  if (req.query.q) { valeurs.push(req.query.q); conditions.push(`(j.entite_code ILIKE '%' || $${valeurs.length} || '%' OR j.details ILIKE '%' || $${valeurs.length} || '%' OR j.acteur ILIKE $${valeurs.length} || '%')`); }
  const evenements = await tous(
    `SELECT j.id, j.date_action, j.acteur, j.action, j.entite, j.entite_code, j.details, j.utilisateur_id
       FROM journal j WHERE (${conditions.join(') AND (')}) ORDER BY j.date_action DESC LIMIT 100`, valeurs,
  );
  const nour = await tous(
    `SELECT a.id, a.date_action, a.role, a.demande, a.outil, a.statut, a.resultat, u.nom AS utilisateur, c.nom AS client
       FROM nour_action a LEFT JOIN utilisateur u ON u.id = a.utilisateur_id LEFT JOIN client c ON c.id = a.client_id ORDER BY a.date_action DESC LIMIT 50`,
  );
  res.json({ evenements, nour });
});

// ------------------------------------------------------------------ e-mails envoyés
emails.get('/', peut('administration'), async (req, res) => {
  res.json(await tous('SELECT id, date_envoi, destinataire, sujet, modele, statut, entite_code FROM email ORDER BY date_envoi DESC, id DESC LIMIT 100'));
});

emails.get('/:id', peut('administration'), async (req, res) => {
  const e = await un('SELECT * FROM email WHERE id = $1', [req.params.id]);
  if (!e) throw introuvable('E-mail');
  res.json(e);
});

// ------------------------------------------------------------------ paramètres et permissions de Nour
parametres.get('/', peut('administration'), async (req, res) => {
  const [valeurs, nour] = await Promise.all([tous('SELECT cle, valeur FROM parametre ORDER BY cle'), tous('SELECT role, action, autorise FROM nour_permission')]);
  res.json({ parametres: Object.fromEntries(valeurs.map((p) => [p.cle, p.valeur])), nour });
});

parametres.put('/', peut('administration', 'modifier'), async (req, res) => {
  const permis = ['entreprise_nom', 'entreprise_adresse', 'entreprise_ice', 'entreprise_if', 'entreprise_rc', 'frais_livraison_ht', 'livraison_offerte_des_ttc', 'nour_actif', 'nour_ton', 'nour_langues', 'aujourdhui'];
  await transaction(async (db) => {
    for (const [cle, valeur] of Object.entries(req.body ?? {})) {
      if (!permis.includes(cle)) continue;
      const avant = (await db.query('SELECT valeur FROM parametre WHERE cle = $1', [cle])).rows[0]?.valeur ?? null;
      if (valeur === null || valeur === '') await db.query('DELETE FROM parametre WHERE cle = $1', [cle]);
      else await db.query('INSERT INTO parametre (cle, valeur) VALUES ($1, $2) ON CONFLICT (cle) DO UPDATE SET valeur = EXCLUDED.valeur', [cle, String(valeur)]);
      // Nouvelle date de démonstration : l'horloge repart de 10 h 45 ce jour-là (voir maintenant() dans schema.sql)
      if (cle === 'aujourdhui' && (valeur || null) !== avant) {
        await db.query("INSERT INTO parametre (cle, valeur) VALUES ('horloge_depart', now()::text) ON CONFLICT (cle) DO UPDATE SET valeur = EXCLUDED.valeur");
      }
    }
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a modifié les paramètres', entite: 'parametre' });
  });
  res.json({ ok: true });
});

parametres.put('/nour', peut('administration', 'modifier'), async (req, res) => {
  const lignes = Array.isArray(req.body) ? req.body : [];
  await transaction(async (db) => {
    for (const l of lignes) await db.query('UPDATE nour_permission SET autorise = $3 WHERE role = $1 AND action = $2', [l.role, l.action, Boolean(l.autorise)]);
  });
  res.json({ ok: true });
});

// ------------------------------------------------------------------ recherche rapide (⌘K) : commandes, clients, produits, factures
recherche.get('/', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  if (q.length < 2) return res.json({ commandes: [], clients: [], produits: [], factures: [] });
  const role = req.utilisateur.role;
  const [commandes, clients, produits, factures] = await Promise.all([
    tous(`SELECT numero, client_nom, statut, total_ttc, date_commande FROM v_commande_ttc WHERE numero ILIKE '%' || $1 || '%' OR client_nom ILIKE '%' || $1 || '%'
           ORDER BY date_commande DESC LIMIT 4`, [q]),
    aLeDroit(role, 'clients') ? tous(`SELECT code, nom, ville, type_client FROM client WHERE nom ILIKE '%' || $1 || '%' OR code ILIKE '%' || $1 || '%' ORDER BY nom LIMIT 4`, [q]) : [],
    tous(`SELECT code, designation, stock, prix_unitaire FROM produit WHERE NOT archive AND (designation ILIKE '%' || $1 || '%' OR code ILIKE '%' || $1 || '%') ORDER BY designation LIMIT 4`, [q]),
    aLeDroit(role, 'factures') ? tous(`SELECT numero, client_nom, statut, reste, date_echeance FROM v_facture WHERE numero ILIKE '%' || $1 || '%' OR client_nom ILIKE '%' || $1 || '%'
           ORDER BY date_facture DESC LIMIT 3`, [q]) : [],
  ]);
  res.json({ commandes, clients, produits, factures });
});
