# Comptoir

La boutique en ligne et le back-office d'une papeterie de Safi : catalogue, listes scolaires, commandes, stock, fournisseurs, factures, statistiques, et Nour, une assistante qui remplit les listes et prépare le travail de l'équipe.

C'est l'application fil rouge du cours React + Express (EST Safi, LP-ISIR 2026-2027) : chaque notion du cours se montre sur un vrai fichier de ce dossier, et se modifie en direct.

| Partie | Technologies | Dossier |
|---|---|---|
| Site | React 19, React Router 8, Vite 8 | `client/` |
| API | Express 5, node-postgres, JWT en cookie httpOnly, bcrypt | `serveur/` |
| Base | PostgreSQL 16, SQL écrit à la main (pas d'ORM) | `db/` |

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
