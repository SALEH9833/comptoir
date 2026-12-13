// Point d'entrée : vérifier la base, puis écouter.
import { app } from './app.js';
import { config } from './config.js';
import { pool } from './db.js';
import { modeNour } from './services/nour.js';

if (config.production && config.jwtSecret === 'secret-de-developpement') {
  console.error('JWT_SECRET manquant : définissez-le dans les variables d’environnement avant de lancer en production.');
  process.exit(1);
}

try {
  const { rows } = await pool.query("SELECT aujourdhui() AS jour, (SELECT count(*) FROM commande)::int AS commandes");
  console.log(`Base connectée : ${rows[0].commandes} commandes, nous sommes le ${rows[0].jour}.`);
} catch (e) {
  console.error(`Impossible de joindre PostgreSQL (${config.databaseUrl.replace(/:[^:@/]+@/, ':•••@')}) : ${e.message}`);
  console.error('Lancez PostgreSQL, puis « npm run db:init » pour créer les tables et les données.');
  process.exit(1);
}

const serveur = app.listen(config.port, () => {
  console.log(`API Comptoir sur http://localhost:${config.port}/api   (Nour : mode ${modeNour()})`);
});

// Arrêt propre (Ctrl+C, redémarrage du conteneur) : finir les requêtes en cours, puis fermer la base.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    serveur.close(() => pool.end().then(() => process.exit(0)));
  });
}
