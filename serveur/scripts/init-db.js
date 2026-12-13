// npm run db:init : recrée les tables (db/schema.sql) puis charge les données de démonstration (db/seed.sql).
// Attention : efface la base. Option --sans-donnees pour ne créer que les tables.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { config } from '../src/config.js';

const dossier = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../db');
const client = new pg.Client({ connectionString: config.databaseUrl, ssl: config.databaseSsl ? { rejectUnauthorized: false } : undefined });

const debut = Date.now();
try {
  await client.connect();
} catch (e) {
  console.error(`Impossible de joindre PostgreSQL : ${e.message}`);
  console.error('Lancez la base (docker compose up -d) ou vérifiez DATABASE_URL dans serveur/.env (voir le README).');
  process.exit(1);
}
try {
  console.log('Création des tables, vues et règles (schema.sql efface d’abord l’ancienne base)…');
  await client.query(await readFile(path.join(dossier, 'schema.sql'), 'utf8'));
  if (!process.argv.includes('--sans-donnees')) {
    console.log('Chargement des données de démonstration (seed.sql)…');
    await client.query(await readFile(path.join(dossier, 'seed.sql'), 'utf8'));
  }
  const { rows } = await client.query(
    'SELECT (SELECT count(*) FROM client)::int AS clients, (SELECT count(*) FROM produit)::int AS produits, (SELECT count(*) FROM commande)::int AS commandes, (SELECT count(*) FROM facture)::int AS factures',
  );
  console.log(`Prêt en ${((Date.now() - debut) / 1000).toFixed(1)} s :`, rows[0]);
} catch (e) {
  console.error('Échec :', e.message);
  if (e.message.includes('permission denied') || e.message.includes('must be owner')) {
    console.error('Le rôle PostgreSQL doit être propriétaire de la base (voir le README).');
  }
  process.exitCode = 1;
} finally {
  await client.end();
}
