// L'application Express : les middlewares, puis chaque routeur monté sur son chemin.
// Lire ce fichier de haut en bas donne le plan complet de l'API.
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { config } from './config.js';
import { equipe } from './middleware/auth.js';
import { routeInconnue, gestionErreurs } from './middleware/erreurs.js';

import auth from './routes/auth.js';
import boutique from './routes/boutique.js';
import compte from './routes/compte.js';
import nour from './routes/nour.js';
import produits, { references } from './routes/produits.js';
import clients from './routes/clients.js';
import commandes from './routes/commandes.js';
import { factures, avoirs } from './routes/factures.js';
import { stock, fournisseurs, bons, inventaires } from './routes/stock.js';
import stats from './routes/stats.js';
import exports from './routes/exports.js';
import { utilisateurs, profil, notifications, journal, emails, parametres, recherche } from './routes/equipe.js';

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1); // derrière Render, Railway ou un Nginx : req.ip est la vraie adresse du visiteur
app.use(express.json({ limit: '8mb' })); // 8 Mo : la photo d'une liste envoyée à Nour
app.use(cookieParser());

// ---- Public : la boutique, les comptes clients, la connexion
app.use('/api/auth', auth);            // connexion limitée : voir middleware/limite.js
app.use('/api/boutique', boutique);
app.use('/api/compte', compte);       // chaque route vérifie le cookie client
app.use('/api/nour', nour);           // boutique et équipe : chaque route choisit son contrôle
// Une adresse publique mal tapée répond 404 ici ; sans cette ligne, elle descendrait jusqu'à la partie équipe et répondrait 401.
app.use(['/api/auth', '/api/boutique', '/api/compte', '/api/nour'], routeInconnue);

// ---- Équipe : tout ce qui suit demande une session équipe, puis chaque route vérifie le droit du rôle
const api = express.Router();
api.use(equipe);
api.get('/references', references);
api.use('/produits', produits);
api.use('/clients', clients);
api.use('/commandes', commandes);
api.use('/factures', factures);
api.use('/avoirs', avoirs);
api.use('/stock', stock);
api.use('/fournisseurs', fournisseurs);
api.use('/bons', bons);
api.use('/inventaires', inventaires);
api.use('/stats', stats);
api.use('/exports', exports);
api.use('/utilisateurs', utilisateurs);
api.use('/profil', profil);
api.use('/notifications', notifications);
api.use('/journal', journal);
api.use('/emails', emails);
api.use('/parametres', parametres);
api.use('/recherche', recherche);
app.use('/api', api);

app.use('/api', routeInconnue);

// ---- En production, Express sert aussi le site React compilé (npm run build dans client/)
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (config.production && existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '7d', index: false }));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use(gestionErreurs);
