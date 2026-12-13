// Connexion à PostgreSQL avec node-postgres (pg).
// Toutes les requêtes sont paramétrées ($1, $2…) : jamais de valeur collée dans le texte SQL.
import pg from 'pg';
import { config } from './config.js';

const { types } = pg;
types.setTypeParser(types.builtins.NUMERIC, (v) => (v === null ? null : Number(v))); // 12.50 → 12.5
types.setTypeParser(types.builtins.INT8, (v) => (v === null ? null : Number(v)));    // count(*) → nombre
types.setTypeParser(types.builtins.DATE, (v) => v);                                   // date → '2026-11-05'

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  ssl: config.databaseSsl ? { rejectUnauthorized: false } : undefined,
  options: '-c timezone=Africa/Casablanca',
  max: 10,
});

/** Exécute une requête et renvoie toutes les lignes. */
export async function tous(texte, valeurs = []) {
  const resultat = await pool.query(texte, valeurs);
  return resultat.rows;
}

/** Exécute une requête et renvoie la première ligne (ou null). */
export async function un(texte, valeurs = []) {
  const resultat = await pool.query(texte, valeurs);
  return resultat.rows[0] ?? null;
}

/**
 * Exécute plusieurs requêtes dans une transaction : tout passe, ou rien.
 * `travail` reçoit un client ; on l'utilise à la place de pool pour chaque requête.
 */
export async function transaction(travail) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultat = await travail(client);
    await client.query('COMMIT');
    return resultat;
  } catch (erreur) {
    await client.query('ROLLBACK');
    throw erreur;
  } finally {
    client.release();
  }
}
