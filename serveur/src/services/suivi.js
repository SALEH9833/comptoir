// Journal d'activité et notifications de l'équipe.
// `db` est le pool ou le client d'une transaction : la ligne du journal part (ou est annulée) avec le reste.
import { prenom } from '../utils/format.js';

/** journaliser(db, { utilisateur, action: 'a confirmé la commande', entite: 'commande', code: 'Com-001206' }) */
export async function journaliser(db, { utilisateur = null, acteur = null, action, entite, code = null, details = null }) {
  await db.query(
    'INSERT INTO journal (utilisateur_id, acteur, action, entite, entite_code, details) VALUES ($1, $2, $3, $4, $5, $6)',
    [utilisateur?.id ?? null, acteur ?? (utilisateur ? prenom(utilisateur.nom) : 'Système'), action, entite, code, details],
  );
}

/** notifier(db, { role: 'COMMERCIAL', type: 'COMMANDE', titre, texte, lien }) ; role null = toute l'équipe */
export async function notifier(db, { role = null, utilisateurId = null, type, titre, texte = null, lien = null }) {
  await db.query(
    'INSERT INTO notification (role, utilisateur_id, type, titre, texte, lien) VALUES ($1, $2, $3, $4, $5, $6)',
    [role, utilisateurId, type, titre, texte, lien],
  );
}

/** Lit un paramètre de la table parametre (frais de livraison, taux de TVA…). */
export async function parametre(db, cle, defaut = null) {
  const r = await db.query('SELECT valeur FROM parametre WHERE cle = $1', [cle]);
  return r.rows[0]?.valeur ?? defaut;
}
