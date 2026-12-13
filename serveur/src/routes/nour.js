// Nour dans la boutique (visiteurs et clients) et dans le back-office (l'équipe).
import { Router } from 'express';
import { tous, un } from '../db.js';
import { ErreurHttp, valider } from '../utils/erreurs.js';
import { equipe, clientOptionnel } from '../middleware/auth.js';
import { limite } from '../middleware/limite.js';
import { discuter, confirmer, lirePhoto, modeNour } from '../services/nour.js';

const router = Router();

/** Les messages de la conversation, tels que React les envoie : [{ role: 'user' | 'model', texte }]. */
function lireMessages(corps) {
  const { messages } = valider(corps, { messages: { type: 'liste', requis: true } });
  if (!messages.length || messages.length > 30) throw new ErreurHttp(400, 'La conversation est vide ou trop longue.');
  return messages.map((m) => {
    const texte = String(m?.texte ?? '').trim().slice(0, 4000);
    if (!texte) throw new ErreurHttp(400, 'Un message est vide.');
    return { role: m.role === 'model' ? 'model' : 'user', texte };
  });
}

// GET /api/nour/etat : Nour est-elle active, et avec quel moteur ?
router.get('/etat', async (req, res) => {
  const actif = (await un("SELECT valeur FROM parametre WHERE cle = 'nour_actif'"))?.valeur !== 'false';
  res.json({ actif, mode: modeNour() });
});

// POST /api/nour/boutique : la bulle de la boutique
router.post('/boutique', limite({ max: 40, minutes: 10, message: 'Nour a besoin d’une petite pause. Réessayez dans quelques minutes.' }), clientOptionnel, async (req, res) => {
  const messages = lireMessages(req.body);
  const ctx = req.client ? { role: 'CLIENT', client: req.client } : { role: 'VISITEUR' };
  ctx.langue = ['ar', 'en'].includes(req.body?.langue) ? req.body.langue : 'fr'; // la langue choisie dans la boutique
  res.json(await discuter(messages, ctx));
});

// POST /api/nour/photo : { image: 'data:image/jpeg;base64,…' } → les lignes de la liste, déjà associées aux produits
router.post('/photo', limite({ max: 10, minutes: 10 }), clientOptionnel, async (req, res) => {
  const image = String(req.body?.image ?? '');
  if (!/^data:image\/(jpeg|png|webp|heic);base64,/.test(image)) throw new ErreurHttp(400, 'Envoyez une photo (JPEG, PNG ou WebP).');
  res.json(await lirePhoto(image));
});

// POST /api/nour/equipe : le panneau Nour du back-office
router.post('/equipe', limite({ max: 60, minutes: 10 }), equipe, async (req, res) => {
  const messages = lireMessages(req.body);
  res.json(await discuter(messages, { role: req.utilisateur.role, utilisateur: req.utilisateur }));
});

// GET /api/nour/propositions : ce que Nour a préparé et qui attend une personne
router.get('/propositions', equipe, async (req, res) => {
  const propositions = await tous(
    `SELECT a.id, a.date_action, a.role, a.demande, a.outil, a.arguments, a.statut, u.nom AS demande_par
       FROM nour_action a LEFT JOIN utilisateur u ON u.id = a.utilisateur_id
      WHERE a.statut = 'PROPOSEE' AND a.outil IN ('preparer_bon_approvisionnement', 'envoyer_relance', 'creer_brouillon_commande')
      ORDER BY a.date_action DESC`,
  );
  res.json(propositions);
});

// POST /api/nour/propositions/:id : { decision: 'CONFIRMEE' | 'ANNULEE' }
router.post('/propositions/:id', equipe, async (req, res) => {
  const { decision } = valider(req.body, { decision: { type: 'choix', valeurs: ['CONFIRMEE', 'ANNULEE'], requis: true } });
  res.json(await confirmer(Number(req.params.id), req.utilisateur, decision));
});

export default router;
