# Comptoir

La boutique en ligne et le back-office d'une papeterie de Safi : catalogue, listes scolaires, commandes, stock, fournisseurs, factures, statistiques, et Nour, une assistante qui remplit les listes et prépare le travail de l'équipe.

C'est l'application fil rouge du cours React + Express (EST Safi, LP-ISIR 2026-2027) : chaque notion du cours se montre sur un vrai fichier de ce dossier, et se modifie en direct.

| Partie | Technologies | Dossier |
|---|---|---|
| Site | React 19, React Router 8, Vite 8 | `client/` |
| API | Express 5, node-postgres, JWT en cookie httpOnly, bcrypt | `serveur/` |
| Base | PostgreSQL 16, SQL écrit à la main (pas d'ORM) | `db/` |
PS C:\Users\OMEN\Documents\S5\technologie web PHP\PHP Project\comptoir> Get-Content README.md
# Comptoir

La boutique en ligne et le back-office d'une papeterie de Safi : catalogue, listes scolaires, commandes, stock, fournisseurs, factures, statistiques, et Nour, une assistante qui remplit les listes et prÃ©pare le travail de l'Ã©quipe.

C'est l'application fil rouge du cours React + Express (EST Safi, LP-ISIR 2026-2027) : chaque notion du cours se montre sur un vrai fichier de ce dossier, et se modifie en direct.

| Partie | Technologies | Dossier |
|---|---|---|
| Site | React 19, React Router 8, Vite 8 | `client/` |
| API | Express 5, node-postgres, JWT en cookie httpOnly, bcrypt | `serveur/` |
| Base | PostgreSQL 16, SQL Ã©crit Ã  la main (pas d'ORM) | `db/` |

## DÃ©marrer

Il faut Node.js 22 ou plus, et PostgreSQL 16 (avec Docker, ou installÃ© sur la machine).

```bash
npm install                    # 1. les dÃ©pendances du serveur et du client, en une fois
docker compose up -d           # 2. la base PostgreSQL (sans Docker : voir plus bas)
cp serveur/.env.example serveur/.env    # 3. les rÃ©glages (Windows : copy serveur\.env.example serveur\.env)
npm run db:init                # 4. les tables et les donnÃ©es de dÃ©monstration
npm run dev                    # 5. l'API (port 3001) et le site (port 5173) ensemble
```

Ouvrez **http://localhost:5173** pour la boutique et **http://localhost:5173/equipe** pour l'espace Ã©quipe.

`npm run db:init` efface la base et la recrÃ©e : relancez-le dÃ¨s que vous voulez repartir des donnÃ©es d'origine.

### PostgreSQL sans Docker

Sur Mac, le plus simple est Homebrew :

```bash
brew install postgresql@16
brew services start postgresql@16
psql postgres        # puis les deux lignes SQL ci-dessous ; si psql est introuvable : $(brew --prefix postgresql@16)/bin/psql postgres
```

Avec PostgreSQL installÃ© sur la machine, crÃ©ez un rÃ´le et une base dont il est propriÃ©taire (sous Windows, ouvrez Â« SQL Shell (psql) Â», installÃ© avec PostgreSQL) :

```sql
-- psql -U postgres
CREATE ROLE comptoir LOGIN PASSWORD 'comptoir';
CREATE DATABASE comptoir OWNER comptoir;
```

Puis reprenez Ã  l'Ã©tape 3. Une base en ligne (Neon, Supabaseâ€¦) peut aussi servir : collez son adresse dans `DATABASE_URL` et mettez `DATABASE_SSL=true`.

## Comptes de dÃ©monstration

Le mot de passe est le mÃªme partout : **`comptoir2026`**. Sur la page de connexion de l'Ã©quipe, un clic sur un nom remplit le formulaire.

Les comptes de l'Ã©quipe se connectent sur **/equipe**, pas sur la connexion de la boutique : celle-ci le rappelle si on se trompe de porte.

| Espace | E-mail | RÃ´le | Ce qu'il peut faire |
|---|---|---|---|
| Ã‰quipe | mehdi@comptoir.example | Administrateur | tout, dont les utilisateurs, les paramÃ¨tres, le journal et les e-mails |
| Ã‰quipe | sara@comptoir.example | Commerciale | commandes et clients ; catalogue, stock et factures en lecture ; rapports |
| Ã‰quipe | youssef@comptoir.example | Magasinier | prÃ©paration des commandes, produits, stock, approvisionnements, inventaire |
| Ã‰quipe | nadia@comptoir.example | Comptable | factures, paiements, relances, avoirs, rapports, exports |
| Boutique | karim@example.com | Particulier | ses commandes, ses factures, ses listes |
| Boutique | contact@al-amal.example | Association, compte pro | ses commandes et ses factures |

Le tableau des droits complet est dans `serveur/src/droits.js` et sur l'Ã©cran Ã‰quipe â€º Utilisateurs.

La date du jour est figÃ©e au **5 novembre 2026** pour que les donnÃ©es de dÃ©monstration restent cohÃ©rentes (retards de paiement, Ã©chÃ©ances, graphiques). L'horloge, elle, avance : au chargement des donnÃ©es il est 10 h 45, puis le temps passe normalement, si bien qu'une commande passÃ©e maintenant arrive en haut des listes, aprÃ¨s celles de la matinÃ©e. On change la date, ou on revient Ã  la vraie date, dans Ã‰quipe â€º ParamÃ¨tres.

## Les commandes

| Commande | Ce qu'elle fait |
|---|---|
| `npm run dev` | lance l'API (`node --watch`) et le site (Vite) ; chaque sauvegarde recharge tout seul |
| `npm run db:init` | recrÃ©e tables, vues et rÃ¨gles, puis charge les donnÃ©es ; `npm run db:init -- --sans-donnees` pour une base vide |
| `npm test` | 33 tests de bout en bout Ã  travers l'API (`node:test`) ; l'API doit tourner, sur une base fraÃ®che |
| `npm run build` | compile le site React dans `client/dist` |
| `npm start` | lance l'API seule ; en production, elle sert aussi le site compilÃ© |

## Ce qu'il y a dedans

**La boutique** (publique)
- Accueil avec une vraie liste scolaire d'exemple, catalogue par famille et par rayon, recherche, filtres de prix et de stock, fiche produit.
- Â« Ma liste Â» (le panier), gardÃ©e dans le navigateur ; bon de commande sans compte obligatoire, paiement Ã  la livraison ; suivi d'une commande par son numÃ©ro.
- Compte client : commandes, factures en PDF, listes enregistrÃ©es ; mot de passe oubliÃ© par e-mail ; demande de compte professionnel.
- Nour : on lui Ã©crit ou on lui photographie une liste, elle la remplit avec les produits du catalogue.
- En franÃ§ais, en arabe (la page passe de droite Ã  gauche) ou en anglais : le choix est en bas de chaque page et reste gardÃ© dans le navigateur. Nour rÃ©pond dans la langue choisie, et la recherche comprend Â« Ø¯ÙØªØ± 96 ØµÙØØ© Â» ou Â« blue pens Â». Les noms des produits restent en franÃ§ais, comme sur les Ã©tiquettes du magasin.
- La boutique ne vend que ce que le magasin peut livrer : on ne met pas sur sa liste plus que le stock restant, et une liste devenue trop longue (le stock a baissÃ© entre-temps) se corrige d'un clic avant de commander.
- Une page Â« Livraison et retours Â» ; des animations douces (entrÃ©e des pages, accueil qui se pose, chiffres qui dÃ©filent), rÃ©duites Ã  de simples fondus si le systÃ¨me demande de limiter les animations.

**L'espace Ã©quipe** (`/equipe`), avec un menu qui suit le rÃ´le
- Tableau de bord ; commandes (saisie, prÃ©paration avec douchette, expÃ©dition, livraison, annulation) ; clients.
- Le tableau de bord suit le rÃ´le : le magasinier n'y voit pas de chiffre d'affaires (le serveur ne l'envoie pas aux rÃ´les sans les rapports), mais les commandes Ã  prÃ©parer, les produits en alerte et les rÃ©ceptions attendues.
- Produits, fournisseurs, stock et mouvements, alertes, bons de commande fournisseurs et rÃ©ception, inventaire.
- Factures, paiements, relances, avoirs ; rapports et statistiques ; exports CSV, Excel et PDF.
- **Chiffre d'affaires et TVA** (Finance â€º CA et TVA) : sur ce mois, ce trimestre, cette annÃ©e, depuis l'ouverture ou entre deux dates. Le chiffre d'affaires facturÃ© (avoirs dÃ©duits), la TVA collectÃ©e, la TVA dÃ©ductible des achats et la TVA due, taux par taux et mois par mois (de quoi remplir chaque dÃ©claration), l'encaissÃ©, la marge brute, les familles, les canaux et les meilleurs clients. Ã€ imprimer, en PDF ou en classeur Excel (avec le journal des ventes et la liste des achats).
- **Les bons Ã  imprimer** : bon de commande (avec les prix et la TVA), bon de prÃ©paration (rangÃ© par rayon, Ã  cocher, un par commande ou toute la tournÃ©e en un PDF), bon de livraison (sans prix), facture, avoir, et bon de commande fournisseur, qui devient le bon de rÃ©ception une fois la marchandise arrivÃ©e.
- Utilisateurs et rÃ´les, journal d'activitÃ©, e-mails envoyÃ©s, paramÃ¨tres, notifications, recherche (Ctrl+K ou âŒ˜K).
- Nour cÃ´tÃ© Ã©quipe (Ctrl+J) : elle prÃ©pare des bons de commande, des relances ou un brouillon de commande, et une personne confirme toujours.
- Le stock se lit en trois nombres : en magasin, rÃ©servÃ© (commandes confirmÃ©es) et en attente (commandes web Ã  confirmer). Ce qui reste, le **stock libre**, est ce que la boutique peut vendre. Sous le seuil, le magasinier reÃ§oit une notification ; quand le stock revient (rÃ©ception, retour, commande annulÃ©e), l'alerte se rÃ¨gle seule.
- Au comptoir, confirmer une commande au-delÃ  du stock libre se fait en connaissance de cause (Â« Confirmer quand mÃªme Â») : le magasinier est prÃ©venu, et l'expÃ©dition reste bloquÃ©e tant que les articles ne sont pas arrivÃ©s.
- Les Ã©crans se mettent Ã  jour seuls : une commande passÃ©e dans un autre onglet apparaÃ®t tout de suite, et toutes les 20 secondes l'espace Ã©quipe relit ses compteurs (commandes Ã  confirmer, alertes, notifications).
- Chaque commande garde son historique (reÃ§ue, confirmÃ©e, prÃ©parÃ©e, expÃ©diÃ©e, livrÃ©e), que le client retrouve datÃ© dans son suivi. La feuille de comptage de l'inventaire s'imprime proprement.
- Les chiffres sont vrais et se recoupent : le prix, le taux de TVA et le coÃ»t d'achat sont figÃ©s dans chaque ligne de commande (un changement de prix au catalogue ne rÃ©Ã©crit pas le passÃ©) ; le chiffre d'affaires vient des factures moins les avoirs, partout (tableau de bord, statistiques, rapports, fiche client, Nour) ; chaque produit a son prix d'achat, d'oÃ¹ la marge et la valeur du stock au coÃ»t ; les bons fournisseurs ont leur date de rÃ©ception et de paiement, d'oÃ¹ la TVA dÃ©ductible.

## Organisation des dossiers

```
comptoir/
â”œâ”€â”€ package.json             scripts communs (npm workspaces : serveur, client)
â”œâ”€â”€ docker-compose.yml       PostgreSQL 16
â”œâ”€â”€ db/
â”‚   â”œâ”€â”€ schema.sql           tables, contraintes, dÃ©clencheurs et vues, commentÃ©s partie par partie
â”‚   â”œâ”€â”€ seed.sql             les donnÃ©es de dÃ©monstration (fichier gÃ©nÃ©rÃ©)
â”‚   â””â”€â”€ generer_seed.py      le programme qui gÃ©nÃ¨re seed.sql
â”œâ”€â”€ serveur/                 l'API Express
â”‚   â”œâ”€â”€ scripts/init-db.js   npm run db:init
â”‚   â”œâ”€â”€ tests/               parcours complets : commande web, prÃ©paration, facture, paiementâ€¦
â”‚   â””â”€â”€ src/
â”‚       â”œâ”€â”€ index.js         dÃ©marrage : vÃ©rifie la base, puis Ã©coute
â”‚       â”œâ”€â”€ app.js           les middlewares et les routeurs : le plan de toute l'API
â”‚       â”œâ”€â”€ config.js        les rÃ©glages lus dans .env
â”‚       â”œâ”€â”€ db.js            le pool PostgreSQL, tous(), un(), transaction()
â”‚       â”œâ”€â”€ droits.js        qui peut faire quoi (module Ã— action â†’ rÃ´les)
â”‚       â”œâ”€â”€ middleware/      auth (cookies JWT), erreurs (rÃ©ponses JSON), limite (anti-abus)
â”‚       â”œâ”€â”€ routes/          un fichier par ressource : produits, commandes, facturesâ€¦
â”‚       â”œâ”€â”€ services/        la logique partagÃ©e : commandes, chiffre dâ€™affaires et TVA (chiffres.js), PDF, Excel, e-mails, journal, Nour
â”‚       â””â”€â”€ utils/           ErreurHttp et valider(), formats, montants en toutes lettres
â””â”€â”€ client/                  le site React
    â”œâ”€â”€ index.html
    â”œâ”€â”€ vite.config.js       le proxy : /api part vers http://localhost:3001
    â”œâ”€â”€ public/images/       les images des produits
    â””â”€â”€ src/
        â”œâ”€â”€ main.jsx         monte <App /> dans la page
        â”œâ”€â”€ App.jsx          toutes les adresses du site : la boutique, puis l'Ã©quipe
        â”œâ”€â”€ api.js           tous les appels Ã  l'API passent par ici
        â”œâ”€â”€ format.js        dirhams, dates, pourcentages
        â”œâ”€â”€ libelles.js      les libellÃ©s et les couleurs des statuts
        â”œâ”€â”€ hooks/           useApi, useFiltres, useAttente, useConversation
        â”œâ”€â”€ contextes/       session Ã©quipe, session client, Ma liste, messages (toasts)
        â”œâ”€â”€ composants/      les briques communes : Icone, Pastille, Modale, Graphiquesâ€¦
        â”œâ”€â”€ boutique/        le gabarit et les pages de la boutique
        â”œâ”€â”€ equipe/          le gabarit, le menu et les pages de l'espace Ã©quipe
        â””â”€â”€ styles/          base.css, boutique.css, equipe.css, accueil.css
```

## Le parcours du cours

Chaque ligne : une notion, le fichier Ã  ouvrir, ce qu'on montre en classe.

### Express

| | Notion | OÃ¹ regarder | Ã€ montrer |
|---|---|---|---|
| 1 | Application et middlewares | `serveur/src/app.js` | l'ordre compte : JSON, cookies, routes, 404, erreurs |
| 2 | Routeurs, paramÃ¨tres, filtres | `routes/boutique.js` (`GET /produits/:code`, `?famille=PA&tri=prix`) | http://localhost:3001/api/boutique/produits?famille=PA dans le navigateur |
| 3 | RequÃªtes SQL paramÃ©trÃ©es | `db.js`, puis n'importe quelle route (`$1`, `$2`) | pourquoi on ne colle jamais une valeur dans le texte SQL |
| 4 | Transactions | `services/commandes.js` | une commande et ses lignes : tout passe, ou rien |
| 5 | Valider, rÃ©pondre une erreur | `utils/erreurs.js` (`valider`, `ErreurHttp`), `middleware/erreurs.js` | un client sans nom : 400 et la liste des champs Ã  corriger |
| 6 | Authentification | `routes/auth.js`, `middleware/auth.js` | bcrypt, jeton JWT dans un cookie httpOnly, 401 |
| 7 | Autorisations | `droits.js`, `peut('factures', 'modifier')` | le magasinier reÃ§oit 403, mÃªme en appelant l'API Ã  la main |
| 8 | Fichiers gÃ©nÃ©rÃ©s | `services/pdf.js`, `routes/exports.js` | une facture PDF, un export Excel |
| 9 | ProtÃ©ger l'API | `middleware/limite.js` | trop d'essais de mot de passe : 429 |
| 10 | Appeler une IA | `services/nour.js` | des outils que le modÃ¨le appelle ; les Ã©critures restent des propositions |
| 11 | Tester | `tests/*.test.js` | `npm test` |

### React

| | Notion | OÃ¹ regarder | Ã€ montrer |
|---|---|---|---|
| 1 | Point d'entrÃ©e | `index.html`, `main.jsx` | `<div id="racine">` et `createRoot` |
| 2 | Composants et props | `composants/Pastille.jsx`, `composants/Vignette.jsx` | une seule pastille pour tous les statuts |
| 3 | Ã‰tat et Ã©vÃ©nements | `boutique/pages/Catalogue.jsx` | filtres, tri, ajout Ã  la liste |
| 4 | Effets et appels Ã  l'API | `api.js`, `hooks/useApi.js` | chargement, erreur, donnÃ©es ; ignorer une rÃ©ponse arrivÃ©e trop tard |
| 5 | Hooks personnalisÃ©s | `hooks/useFiltres.js` | les filtres rangÃ©s dans l'adresse : la page se partage telle quelle |
| 6 | Contexte | `contextes/MaListe.jsx`, `contextes/SessionEquipe.jsx` | une liste partagÃ©e par toutes les pages, gardÃ©e dans localStorage |
| 7 | Routage | `App.jsx`, `boutique/pages/FicheProduit.jsx` (`useParams`) | routes imbriquÃ©es, gabarits, page introuvable |
| 8 | Formulaires | `boutique/pages/Inscription.jsx`, `equipe/pages/clients/ClientFormulaire.jsx` | les erreurs du serveur sous chaque champ |
| 9 | Pages protÃ©gÃ©es | `equipe/Gabarit.jsx` (`Protege`) | le menu suit le rÃ´le ; le serveur revÃ©rifie quand mÃªme |
| 10 | Chargement Ã  la demande | `App.jsx` (`lazy`), `Suspense` dans les gabarits | un visiteur de la boutique ne tÃ©lÃ©charge pas le code de l'Ã©quipe |
| 11 | Graphiques en SVG | `composants/Graphiques.jsx` | un graphique, ce sont des `<path>` calculÃ©s Ã  partir des donnÃ©es |

## Modifications Ã  faire en direct

`npm run dev` tourne : chaque sauvegarde redÃ©marre l'API ou met Ã  jour la page.

**1. Une premiÃ¨re route.** Dans `serveur/src/routes/boutique.js`, ajoutez :

```js
router.get('/bonjour', (req, res) => {
  res.json({ message: 'Bonjour depuis Express', heure: new Date().toISOString() });
});
```

puis ouvrez http://localhost:3001/api/boutique/bonjour.

**2. Une route qui lit la base.** Toujours dans `routes/boutique.js` (`tous` y est dÃ©jÃ  importÃ©) :

```js
// GET /api/boutique/moins-chers/PA : les 5 produits les moins chers (prix HT) d'une famille : PA, FO, BU ou LI
router.get('/moins-chers/:famille', async (req, res) => {
  const produits = await tous(
    'SELECT code, designation, prix_unitaire FROM produit WHERE famille = $1 AND NOT archive ORDER BY prix_unitaire LIMIT 5',
    [req.params.famille],
  );
  res.json(produits);
});
```

**3. Un droit.** Dans `serveur/src/droits.js`, ajoutez `'MAGASINIER'` Ã  `factures.lire`, puis rechargez la page connectÃ© avec youssef@ : le menu Factures apparaÃ®t (React le construit Ã  partir de `GET /api/auth/equipe/moi`) et l'API rÃ©pond. Retirez-le : le menu disparaÃ®t, et l'API rÃ©pond 403 mÃªme si on l'appelle Ã  la main.

**4. Une rÃ¨gle de validation.** Dans `serveur/src/routes/clients.js`, mettez `requis: true` sur `telephone`. Dans Ã‰quipe â€º Clients â€º Nouveau client, enregistrez sans tÃ©lÃ©phone : le message du serveur s'affiche sous le champ, sans rien changer cÃ´tÃ© React.

**5. Un paramÃ¨tre stockÃ© en base.** Dans Ã‰quipe â€º ParamÃ¨tres, passez Â« Livraison offerte dÃ¨s Â» de 500 Ã  300 MAD, puis rechargez la boutique : Ma liste annonce le nouveau seuil. Le chemin complet : table `parametre`, route `GET /api/boutique/infos`, composant React.

**6. Un libellÃ©.** Dans `client/src/libelles.js`, changez le libellÃ© `'Nouvelle web'` : toutes les listes de commandes affichent le nouveau libellÃ© dÃ¨s la sauvegarde.

## Nour, l'assistante

Sans clÃ©, Nour fonctionne en **mode simple** : elle reconnaÃ®t des mots-clÃ©s (Â« cahier Â», Â« stock Â», Â« relances Â»â€¦) et appelle les mÃªmes outils. Avec une clÃ© Gemini (gratuite sur https://aistudio.google.com), mettez `GEMINI_API_KEY` dans `serveur/.env` : elle comprend des phrases libres et lit les photos de listes.

Dans les deux cas, ce que Nour Ã©crit (un bon de commande, une relance, un brouillon de commande) reste une **proposition** qu'une personne confirme. Ce qu'elle a le droit de faire se rÃ¨gle dans Ã‰quipe â€º ParamÃ¨tres, et elle ne dÃ©passe jamais les droits du rÃ´le de la personne qui lui parle.

## Bon Ã  savoir

- **E-mails** : ils sont enregistrÃ©s dans la table `email` et visibles dans Ã‰quipe â€º E-mails. Ils ne partent vraiment que si `SMTP_URL` est rempli.
- **Heure** : les dates sont stockÃ©es avec leur fuseau et affichÃ©es Ã  l'heure du Maroc (`Africa/Casablanca`).
- **Sessions** : deux cookies sÃ©parÃ©s, `comptoir_equipe` (10 heures) et `comptoir_client` (30 jours). Le JavaScript de la page ne peut pas les lire.
- **Chiffre d'affaires** : c'est le facturÃ©, Ã  la date de la facture, moins les avoirs Ã  leur date (vues `v_ca`, `v_ca_tva`, `v_ca_ligne` et `v_achat_tva` dans `db/schema.sql`). Une commande confirmÃ©e mais pas encore expÃ©diÃ©e n'est pas encore du chiffre d'affaires ; elle compte dans Â« Commandes Â» et dans le panier moyen.
- **Langues** : `client/src/langue.jsx` (la fonction `t`), et les phrases dans `client/src/traductions/ar.js` et `en.js`, avec la phrase franÃ§aise comme clÃ©. Une phrase non traduite reste en franÃ§ais. Ã‰quipe â€º ParamÃ¨tres â€º Nour choisit les langues proposÃ©es ; l'espace Ã©quipe reste en franÃ§ais.
- **AprÃ¨s une mise Ã  jour du code** : relancez `npm run db:init`, la base a changÃ© (prix figÃ©s dans les lignes, prix d'achat, dates de rÃ©ception, vues du chiffre d'affaires et de la TVA).

## Mise en production

```bash
npm run build
NODE_ENV=production JWT_SECRET="une-longue-phrase-secrete" DATABASE_URL="postgres://â€¦" APP_URL="https://â€¦" npm start
```

Express sert alors le site et l'API Ã  la mÃªme adresse (port 3001 par dÃ©faut). Sans `JWT_SECRET`, le serveur refuse de dÃ©marrer. En production, les cookies de session exigent HTTPS (sauf sur localhost).

## DÃ©pannage

| Message | Que faire |
|---|---|
| `connect ECONNREFUSED 127.0.0.1:5432` | PostgreSQL ne tourne pas : `docker compose up -d`, ou dÃ©marrez le service PostgreSQL |
| `password authentication failed` | vÃ©rifiez l'utilisateur et le mot de passe dans `DATABASE_URL` (`serveur/.env`) |
| `must be owner of schema public` | le rÃ´le n'est pas propriÃ©taire : en tant que postgres, `ALTER DATABASE comptoir OWNER TO comptoir;` puis, connectÃ© Ã  la base comptoir, `ALTER SCHEMA public OWNER TO comptoir;` |
| Docker : `port is already allocated` | un PostgreSQL utilise dÃ©jÃ  le port 5432 : voir le commentaire en haut de `docker-compose.yml` |
| `Trop de tentatives` (429) | attendez quelques minutes, ou redÃ©marrez l'API : les compteurs sont en mÃ©moire |
| Les tests Ã©chouent aprÃ¨s des essais Ã  la main | `npm run db:init`, puis `npm test` |
| Nour annonce le Â« mode simple Â» | normal sans `GEMINI_API_KEY` |
PS C:\Users\OMEN\Documents\S5\technologie web PHP\PHP Project\comptoir> 
## Démarrer

Il faut Node.js 22 ou plus, et PostgreSQL 16 (avec Docker, ou installé sur la machine).

```bash
npm install                    # 1. les dépendances du serveur et du client, en une fois
docker compose up -d           # 2. la base PostgreSQL (sans Docker : voir plus bas)
cp serveur/.env.example serveur/.env    # 3. les réglages (Windows : copy serveur\.env.example serveur\.env)
npm run db:init                # 4. les tables et les données de démonstration
npm run dev                    # 5. l'API (port 3001) et le site (port 5173) ensemble
```

Ouvrez **http://localhost:5173** pour la boutique et **http://localhost:5173/equipe** pour l'espace équipe.

`npm run db:init` efface la base et la recrée : relancez-le dès que vous voulez repartir des données d'origine.

### PostgreSQL sans Docker

Sur Mac, le plus simple est Homebrew :

```bash
brew install postgresql@16
brew services start postgresql@16
psql postgres        # puis les deux lignes SQL ci-dessous ; si psql est introuvable : $(brew --prefix postgresql@16)/bin/psql postgres
```

Avec PostgreSQL installé sur la machine, créez un rôle et une base dont il est propriétaire (sous Windows, ouvrez « SQL Shell (psql) », installé avec PostgreSQL) :

```sql
-- psql -U postgres
CREATE ROLE comptoir LOGIN PASSWORD 'comptoir';
CREATE DATABASE comptoir OWNER comptoir;
```

Puis reprenez à l'étape 3. Une base en ligne (Neon, Supabase…) peut aussi servir : collez son adresse dans `DATABASE_URL` et mettez `DATABASE_SSL=true`.

## Comptes de démonstration

Le mot de passe est le même partout : **`comptoir2026`**. Sur la page de connexion de l'équipe, un clic sur un nom remplit le formulaire.

Les comptes de l'équipe se connectent sur **/equipe**, pas sur la connexion de la boutique : celle-ci le rappelle si on se trompe de porte.

| Espace | E-mail | Rôle | Ce qu'il peut faire |
|---|---|---|---|
| Équipe | mehdi@comptoir.example | Administrateur | tout, dont les utilisateurs, les paramètres, le journal et les e-mails |
| Équipe | sara@comptoir.example | Commerciale | commandes et clients ; catalogue, stock et factures en lecture ; rapports |
| Équipe | youssef@comptoir.example | Magasinier | préparation des commandes, produits, stock, approvisionnements, inventaire |
| Équipe | nadia@comptoir.example | Comptable | factures, paiements, relances, avoirs, rapports, exports |
| Boutique | karim@example.com | Particulier | ses commandes, ses factures, ses listes |
| Boutique | contact@al-amal.example | Association, compte pro | ses commandes et ses factures |

Le tableau des droits complet est dans `serveur/src/droits.js` et sur l'écran Équipe › Utilisateurs.

La date du jour est figée au **5 novembre 2026** pour que les données de démonstration restent cohérentes (retards de paiement, échéances, graphiques). L'horloge, elle, avance : au chargement des données il est 10 h 45, puis le temps passe normalement, si bien qu'une commande passée maintenant arrive en haut des listes, après celles de la matinée. On change la date, ou on revient à la vraie date, dans Équipe › Paramètres.

## Les commandes

| Commande | Ce qu'elle fait |
|---|---|
| `npm run dev` | lance l'API (`node --watch`) et le site (Vite) ; chaque sauvegarde recharge tout seul |
| `npm run db:init` | recrée tables, vues et règles, puis charge les données ; `npm run db:init -- --sans-donnees` pour une base vide |
| `npm test` | 33 tests de bout en bout à travers l'API (`node:test`) ; l'API doit tourner, sur une base fraîche |
| `npm run build` | compile le site React dans `client/dist` |
| `npm start` | lance l'API seule ; en production, elle sert aussi le site compilé |

## Ce qu'il y a dedans

**La boutique** (publique)
- Accueil avec une vraie liste scolaire d'exemple, catalogue par famille et par rayon, recherche, filtres de prix et de stock, fiche produit.
- « Ma liste » (le panier), gardée dans le navigateur ; bon de commande sans compte obligatoire, paiement à la livraison ; suivi d'une commande par son numéro.
- Compte client : commandes, factures en PDF, listes enregistrées ; mot de passe oublié par e-mail ; demande de compte professionnel.
- Nour : on lui écrit ou on lui photographie une liste, elle la remplit avec les produits du catalogue.
- En français, en arabe (la page passe de droite à gauche) ou en anglais : le choix est en bas de chaque page et reste gardé dans le navigateur. Nour répond dans la langue choisie, et la recherche comprend « دفتر 96 صفحة » ou « blue pens ». Les noms des produits restent en français, comme sur les étiquettes du magasin.
- La boutique ne vend que ce que le magasin peut livrer : on ne met pas sur sa liste plus que le stock restant, et une liste devenue trop longue (le stock a baissé entre-temps) se corrige d'un clic avant de commander.
- Une page « Livraison et retours » ; des animations douces (entrée des pages, accueil qui se pose, chiffres qui défilent), réduites à de simples fondus si le système demande de limiter les animations.

**L'espace équipe** (`/equipe`), avec un menu qui suit le rôle
- Tableau de bord ; commandes (saisie, préparation avec douchette, expédition, livraison, annulation) ; clients.
- Le tableau de bord suit le rôle : le magasinier n'y voit pas de chiffre d'affaires (le serveur ne l'envoie pas aux rôles sans les rapports), mais les commandes à préparer, les produits en alerte et les réceptions attendues.
- Produits, fournisseurs, stock et mouvements, alertes, bons de commande fournisseurs et réception, inventaire.
- Factures, paiements, relances, avoirs ; rapports et statistiques ; exports CSV, Excel et PDF.
- **Chiffre d'affaires et TVA** (Finance › CA et TVA) : sur ce mois, ce trimestre, cette année, depuis l'ouverture ou entre deux dates. Le chiffre d'affaires facturé (avoirs déduits), la TVA collectée, la TVA déductible des achats et la TVA due, taux par taux et mois par mois (de quoi remplir chaque déclaration), l'encaissé, la marge brute, les familles, les canaux et les meilleurs clients. À imprimer, en PDF ou en classeur Excel (avec le journal des ventes et la liste des achats).
- **Les bons à imprimer** : bon de commande (avec les prix et la TVA), bon de préparation (rangé par rayon, à cocher, un par commande ou toute la tournée en un PDF), bon de livraison (sans prix), facture, avoir, et bon de commande fournisseur, qui devient le bon de réception une fois la marchandise arrivée.
- Utilisateurs et rôles, journal d'activité, e-mails envoyés, paramètres, notifications, recherche (Ctrl+K ou ⌘K).
- Nour côté équipe (Ctrl+J) : elle prépare des bons de commande, des relances ou un brouillon de commande, et une personne confirme toujours.
- Le stock se lit en trois nombres : en magasin, réservé (commandes confirmées) et en attente (commandes web à confirmer). Ce qui reste, le **stock libre**, est ce que la boutique peut vendre. Sous le seuil, le magasinier reçoit une notification ; quand le stock revient (réception, retour, commande annulée), l'alerte se règle seule.
- Au comptoir, confirmer une commande au-delà du stock libre se fait en connaissance de cause (« Confirmer quand même ») : le magasinier est prévenu, et l'expédition reste bloquée tant que les articles ne sont pas arrivés.
- Les écrans se mettent à jour seuls : une commande passée dans un autre onglet apparaît tout de suite, et toutes les 20 secondes l'espace équipe relit ses compteurs (commandes à confirmer, alertes, notifications).
- Chaque commande garde son historique (reçue, confirmée, préparée, expédiée, livrée), que le client retrouve daté dans son suivi. La feuille de comptage de l'inventaire s'imprime proprement.
- Les chiffres sont vrais et se recoupent : le prix, le taux de TVA et le coût d'achat sont figés dans chaque ligne de commande (un changement de prix au catalogue ne réécrit pas le passé) ; le chiffre d'affaires vient des factures moins les avoirs, partout (tableau de bord, statistiques, rapports, fiche client, Nour) ; chaque produit a son prix d'achat, d'où la marge et la valeur du stock au coût ; les bons fournisseurs ont leur date de réception et de paiement, d'où la TVA déductible.

## Organisation des dossiers

```
comptoir/
├── package.json             scripts communs (npm workspaces : serveur, client)
├── docker-compose.yml       PostgreSQL 16
├── db/
│   ├── schema.sql           tables, contraintes, déclencheurs et vues, commentés partie par partie
│   ├── seed.sql             les données de démonstration (fichier généré)
│   └── generer_seed.py      le programme qui génère seed.sql
├── serveur/                 l'API Express
│   ├── scripts/init-db.js   npm run db:init
│   ├── tests/               parcours complets : commande web, préparation, facture, paiement…
│   └── src/
│       ├── index.js         démarrage : vérifie la base, puis écoute
│       ├── app.js           les middlewares et les routeurs : le plan de toute l'API
│       ├── config.js        les réglages lus dans .env
│       ├── db.js            le pool PostgreSQL, tous(), un(), transaction()
│       ├── droits.js        qui peut faire quoi (module × action → rôles)
│       ├── middleware/      auth (cookies JWT), erreurs (réponses JSON), limite (anti-abus)
│       ├── routes/          un fichier par ressource : produits, commandes, factures…
│       ├── services/        la logique partagée : commandes, chiffre d’affaires et TVA (chiffres.js), PDF, Excel, e-mails, journal, Nour
│       └── utils/           ErreurHttp et valider(), formats, montants en toutes lettres
└── client/                  le site React
    ├── index.html
    ├── vite.config.js       le proxy : /api part vers http://localhost:3001
    ├── public/images/       les images des produits
    └── src/
        ├── main.jsx         monte <App /> dans la page
        ├── App.jsx          toutes les adresses du site : la boutique, puis l'équipe
        ├── api.js           tous les appels à l'API passent par ici
        ├── format.js        dirhams, dates, pourcentages
        ├── libelles.js      les libellés et les couleurs des statuts
        ├── hooks/           useApi, useFiltres, useAttente, useConversation
        ├── contextes/       session équipe, session client, Ma liste, messages (toasts)
        ├── composants/      les briques communes : Icone, Pastille, Modale, Graphiques…
        ├── boutique/        le gabarit et les pages de la boutique
        ├── equipe/          le gabarit, le menu et les pages de l'espace équipe
        └── styles/          base.css, boutique.css, equipe.css, accueil.css
```

## Le parcours du cours

Chaque ligne : une notion, le fichier à ouvrir, ce qu'on montre en classe.

### Express

| | Notion | Où regarder | À montrer |
|---|---|---|---|
| 1 | Application et middlewares | `serveur/src/app.js` | l'ordre compte : JSON, cookies, routes, 404, erreurs |
| 2 | Routeurs, paramètres, filtres | `routes/boutique.js` (`GET /produits/:code`, `?famille=PA&tri=prix`) | http://localhost:3001/api/boutique/produits?famille=PA dans le navigateur |
| 3 | Requêtes SQL paramétrées | `db.js`, puis n'importe quelle route (`$1`, `$2`) | pourquoi on ne colle jamais une valeur dans le texte SQL |
| 4 | Transactions | `services/commandes.js` | une commande et ses lignes : tout passe, ou rien |
| 5 | Valider, répondre une erreur | `utils/erreurs.js` (`valider`, `ErreurHttp`), `middleware/erreurs.js` | un client sans nom : 400 et la liste des champs à corriger |
| 6 | Authentification | `routes/auth.js`, `middleware/auth.js` | bcrypt, jeton JWT dans un cookie httpOnly, 401 |
| 7 | Autorisations | `droits.js`, `peut('factures', 'modifier')` | le magasinier reçoit 403, même en appelant l'API à la main |
| 8 | Fichiers générés | `services/pdf.js`, `routes/exports.js` | une facture PDF, un export Excel |
| 9 | Protéger l'API | `middleware/limite.js` | trop d'essais de mot de passe : 429 |
| 10 | Appeler une IA | `services/nour.js` | des outils que le modèle appelle ; les écritures restent des propositions |
| 11 | Tester | `tests/*.test.js` | `npm test` |

### React

| | Notion | Où regarder | À montrer |
|---|---|---|---|
| 1 | Point d'entrée | `index.html`, `main.jsx` | `<div id="racine">` et `createRoot` |
| 2 | Composants et props | `composants/Pastille.jsx`, `composants/Vignette.jsx` | une seule pastille pour tous les statuts |
| 3 | État et événements | `boutique/pages/Catalogue.jsx` | filtres, tri, ajout à la liste |
| 4 | Effets et appels à l'API | `api.js`, `hooks/useApi.js` | chargement, erreur, données ; ignorer une réponse arrivée trop tard |
| 5 | Hooks personnalisés | `hooks/useFiltres.js` | les filtres rangés dans l'adresse : la page se partage telle quelle |
| 6 | Contexte | `contextes/MaListe.jsx`, `contextes/SessionEquipe.jsx` | une liste partagée par toutes les pages, gardée dans localStorage |
| 7 | Routage | `App.jsx`, `boutique/pages/FicheProduit.jsx` (`useParams`) | routes imbriquées, gabarits, page introuvable |
| 8 | Formulaires | `boutique/pages/Inscription.jsx`, `equipe/pages/clients/ClientFormulaire.jsx` | les erreurs du serveur sous chaque champ |
| 9 | Pages protégées | `equipe/Gabarit.jsx` (`Protege`) | le menu suit le rôle ; le serveur revérifie quand même |
| 10 | Chargement à la demande | `App.jsx` (`lazy`), `Suspense` dans les gabarits | un visiteur de la boutique ne télécharge pas le code de l'équipe |
| 11 | Graphiques en SVG | `composants/Graphiques.jsx` | un graphique, ce sont des `<path>` calculés à partir des données |

## Modifications à faire en direct

`npm run dev` tourne : chaque sauvegarde redémarre l'API ou met à jour la page.

**1. Une première route.** Dans `serveur/src/routes/boutique.js`, ajoutez :

```js
router.get('/bonjour', (req, res) => {
  res.json({ message: 'Bonjour depuis Express', heure: new Date().toISOString() });
});
```

puis ouvrez http://localhost:3001/api/boutique/bonjour.

**2. Une route qui lit la base.** Toujours dans `routes/boutique.js` (`tous` y est déjà importé) :

```js
// GET /api/boutique/moins-chers/PA : les 5 produits les moins chers (prix HT) d'une famille : PA, FO, BU ou LI
router.get('/moins-chers/:famille', async (req, res) => {
  const produits = await tous(
    'SELECT code, designation, prix_unitaire FROM produit WHERE famille = $1 AND NOT archive ORDER BY prix_unitaire LIMIT 5',
    [req.params.famille],
  );
  res.json(produits);
});
```

**3. Un droit.** Dans `serveur/src/droits.js`, ajoutez `'MAGASINIER'` à `factures.lire`, puis rechargez la page connecté avec youssef@ : le menu Factures apparaît (React le construit à partir de `GET /api/auth/equipe/moi`) et l'API répond. Retirez-le : le menu disparaît, et l'API répond 403 même si on l'appelle à la main.

**4. Une règle de validation.** Dans `serveur/src/routes/clients.js`, mettez `requis: true` sur `telephone`. Dans Équipe › Clients › Nouveau client, enregistrez sans téléphone : le message du serveur s'affiche sous le champ, sans rien changer côté React.

**5. Un paramètre stocké en base.** Dans Équipe › Paramètres, passez « Livraison offerte dès » de 500 à 300 MAD, puis rechargez la boutique : Ma liste annonce le nouveau seuil. Le chemin complet : table `parametre`, route `GET /api/boutique/infos`, composant React.

**6. Un libellé.** Dans `client/src/libelles.js`, changez le libellé `'Nouvelle web'` : toutes les listes de commandes affichent le nouveau libellé dès la sauvegarde.

## Nour, l'assistante

Sans clé, Nour fonctionne en **mode simple** : elle reconnaît des mots-clés (« cahier », « stock », « relances »…) et appelle les mêmes outils. Avec une clé Gemini (gratuite sur https://aistudio.google.com), mettez `GEMINI_API_KEY` dans `serveur/.env` : elle comprend des phrases libres et lit les photos de listes.

Dans les deux cas, ce que Nour écrit (un bon de commande, une relance, un brouillon de commande) reste une **proposition** qu'une personne confirme. Ce qu'elle a le droit de faire se règle dans Équipe › Paramètres, et elle ne dépasse jamais les droits du rôle de la personne qui lui parle.

## Bon à savoir

- **E-mails** : ils sont enregistrés dans la table `email` et visibles dans Équipe › E-mails. Ils ne partent vraiment que si `SMTP_URL` est rempli.
- **Heure** : les dates sont stockées avec leur fuseau et affichées à l'heure du Maroc (`Africa/Casablanca`).
- **Sessions** : deux cookies séparés, `comptoir_equipe` (10 heures) et `comptoir_client` (30 jours). Le JavaScript de la page ne peut pas les lire.
- **Chiffre d'affaires** : c'est le facturé, à la date de la facture, moins les avoirs à leur date (vues `v_ca`, `v_ca_tva`, `v_ca_ligne` et `v_achat_tva` dans `db/schema.sql`). Une commande confirmée mais pas encore expédiée n'est pas encore du chiffre d'affaires ; elle compte dans « Commandes » et dans le panier moyen.
- **Langues** : `client/src/langue.jsx` (la fonction `t`), et les phrases dans `client/src/traductions/ar.js` et `en.js`, avec la phrase française comme clé. Une phrase non traduite reste en français. Équipe › Paramètres › Nour choisit les langues proposées ; l'espace équipe reste en français.
- **Après une mise à jour du code** : relancez `npm run db:init`, la base a changé (prix figés dans les lignes, prix d'achat, dates de réception, vues du chiffre d'affaires et de la TVA).

## Mise en production

```bash
npm run build
NODE_ENV=production JWT_SECRET="une-longue-phrase-secrete" DATABASE_URL="postgres://…" APP_URL="https://…" npm start
```

Express sert alors le site et l'API à la même adresse (port 3001 par défaut). Sans `JWT_SECRET`, le serveur refuse de démarrer. En production, les cookies de session exigent HTTPS (sauf sur localhost).

## Dépannage

| Message | Que faire |
|---|---|
| `connect ECONNREFUSED 127.0.0.1:5432` | PostgreSQL ne tourne pas : `docker compose up -d`, ou démarrez le service PostgreSQL |
| `password authentication failed` | vérifiez l'utilisateur et le mot de passe dans `DATABASE_URL` (`serveur/.env`) |
| `must be owner of schema public` | le rôle n'est pas propriétaire : en tant que postgres, `ALTER DATABASE comptoir OWNER TO comptoir;` puis, connecté à la base comptoir, `ALTER SCHEMA public OWNER TO comptoir;` |
| Docker : `port is already allocated` | un PostgreSQL utilise déjà le port 5432 : voir le commentaire en haut de `docker-compose.yml` |
| `Trop de tentatives` (429) | attendez quelques minutes, ou redémarrez l'API : les compteurs sont en mémoire |
| Les tests échouent après des essais à la main | `npm run db:init`, puis `npm test` |
| Nour annonce le « mode simple » | normal sans `GEMINI_API_KEY` |
## L'équipe

Projet réalisé par les dix-neuf étudiants de la Licence professionnelle ISIR, École Supérieure de Technologie de Safi (Université Cadi Ayyad), année 2026-2027, sous l'encadrement de **M. Abdelouahed Bayar**.

AFANE Alaa · ASLAMA Douae · BELLAJ Imane · BENAICHA Sara · BENBAKHTA Salah-eddine · BENNOUNE Hind · BOUKAM Hiba · EL MESOUDY Aya · EL OUADRHRI Hafsa · FRIDI Nada · GHAZOUANI LOUATI Soumia · KHARCHOUFI Yassir · LEBRINI Nour-elhouda · LETRACH Hala · NERHAIOUI Niamat-allah · OUAHDANI Abdeladim · RASSAFI Mohamed Rida · REGASSE Mouad · SALEH Mahamat Saleh
