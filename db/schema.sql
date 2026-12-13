-- =====================================================================
--  Comptoir : gestion des produits (EST Safi, LP-ISIR 2026-2027)
--  Base PostgreSQL 16 (fonctionne aussi sur Supabase)
--
--  Organisation du fichier
--    Partie 1  Le sujet : 5 tables + 3 tables de référence (formats imposés)
--    Partie 2  Les extensions de l'application (comptes, stock, factures…)
--    Partie 3  Les vues de calcul (totaux, état des factures, alertes)
--    Partie 4  Les vues de statistiques (tableau de bord, rapports)
--    (la Partie 2 se termine par la gestion complète : avoirs, inventaires, e-mails, notifications)
--
--  Règles de gestion du sujet et où elles vivent
--    R1  Un client passe une ou plusieurs commandes     commande.client_id
--    R2  Une commande est passée par un seul client     commande.client_id NOT NULL
--    R3  Une commande contient un ou plusieurs produits ligne_commande
--    R4  Un produit est commandé dans plusieurs commandes ligne_commande
--    R5  Le prix unitaire n'est pas négociable          pas de prix dans ligne_commande
--    R6  Un produit a un seul fournisseur               produit.fournisseur_id NOT NULL
--    R7  Un fournisseur fournit un ou plusieurs produits produit.fournisseur_id
-- =====================================================================

DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- mots de passe (crypt, gen_salt)
SET client_min_messages = warning;
SET timezone = 'Africa/Casablanca';               -- heure du Maroc (PostgreSQL connaît les changements d'heure)

-- =====================================================================
--  PARTIE 1  LE SUJET
-- =====================================================================

-- Tables de référence : les valeurs autorisées par le sujet
CREATE TABLE type_client (
  code     char(2) PRIMARY KEY,           -- PU, PA, LI, AS, DI
  libelle  text    NOT NULL
);
CREATE TABLE famille (
  code     char(2) PRIMARY KEY,           -- PA, BU, FO, LI
  libelle  text    NOT NULL
);
CREATE TABLE condition_paiement (
  code     char(3) PRIMARY KEY,           -- LIV, T30
  libelle  text    NOT NULL
);

-- Fournisseur (Code Fournisseur#, Nom Fournisseur, Ville Fournisseur)
CREATE TABLE fournisseur (
  id           serial PRIMARY KEY,
  code         text GENERATED ALWAYS AS ('Fr-' || lpad(id::text, 6, '0')) STORED UNIQUE,
  nom          text NOT NULL,
  ville        text NOT NULL,
  -- extensions
  contact      text,
  telephone    text,
  email        text,
  delai_jours  int  CHECK (delai_jours >= 0),
  conditions   text,
  actif        boolean NOT NULL DEFAULT true,
  cree_le      timestamptz NOT NULL DEFAULT now()
);

-- Client (Code Client#, Nom, Rue, Code Postal, Ville, Type Client, Remise Spéciale)
CREATE TABLE client (
  id               serial PRIMARY KEY,
  code             text GENERATED ALWAYS AS ('Cli-' || lpad(id::text, 6, '0')) STORED UNIQUE,
  nom              text NOT NULL,
  rue              text,
  code_postal      text,
  ville            text NOT NULL,
  type_client      char(2) NOT NULL REFERENCES type_client(code),
  remise_speciale  int  NOT NULL DEFAULT 0 CHECK (remise_speciale BETWEEN 0 AND 100),
  -- extensions
  telephone        text,
  email            text UNIQUE,
  ice              text CHECK (ice ~ '^[0-9]{15}$'),
  compte_pro       boolean NOT NULL DEFAULT false,      -- donne droit à T30
  plafond_encours  numeric(12,2),
  origine          text NOT NULL DEFAULT 'COMPTOIR' CHECK (origine IN ('BOUTIQUE', 'COMPTOIR')),
  mot_de_passe     text,                                -- haché (crypt) ; vide pour un client du comptoir
  contact          text,
  note             text,
  archive          boolean NOT NULL DEFAULT false,
  cree_le          timestamptz NOT NULL DEFAULT now()
);

-- Produit (Code Produit#, Désignation, Prix Unitaire, Famille, Code Fournisseur)
CREATE TABLE produit (
  id              serial PRIMARY KEY,
  code            text GENERATED ALWAYS AS ('Pr-' || lpad(id::text, 6, '0')) STORED UNIQUE,
  designation     text NOT NULL,
  prix_unitaire   numeric(10,2) NOT NULL CHECK (prix_unitaire > 0),   -- HT, R5 : non négociable
  famille         char(2) NOT NULL REFERENCES famille(code),
  fournisseur_id  int NOT NULL REFERENCES fournisseur(id),          -- R6 et R7
  -- extensions
  rayon           text,
  description     text,
  image           text,
  taux_tva        numeric(4,2) NOT NULL DEFAULT 20,
  prix_achat_ht   numeric(10,2) CHECK (prix_achat_ht > 0),   -- dernier prix payé au fournisseur : coût, marge, valeur du stock
  stock           int NOT NULL DEFAULT 0 CHECK (stock >= 0),
  seuil_alerte    int NOT NULL DEFAULT 0 CHECK (seuil_alerte >= 0),
  retour_prevu    date,                                 -- quand le stock est à zéro
  archive         boolean NOT NULL DEFAULT false,
  cree_le         timestamptz NOT NULL DEFAULT now()
);

-- Utilisateur de l'équipe (extension, déclarée ici car la commande la référence)
CREATE TABLE utilisateur (
  id               serial PRIMARY KEY,
  nom              text NOT NULL,
  email            text NOT NULL UNIQUE,
  mot_de_passe     text NOT NULL,                       -- haché (crypt)
  role             text NOT NULL CHECK (role IN ('ADMIN', 'COMMERCIAL', 'MAGASINIER', 'COMPTABLE')),
  actif            boolean NOT NULL DEFAULT true,
  telephone        text,
  preferences      jsonb NOT NULL DEFAULT '{}',            -- notifications reçues par e-mail, etc.
  derniere_connexion timestamptz,
  cree_le          timestamptz NOT NULL DEFAULT now()
);

-- Commande (Numéro Commande#, Date commande, Condition, Code Client)
CREATE TABLE commande (
  id                 serial PRIMARY KEY,
  numero             text GENERATED ALWAYS AS ('Com-' || lpad(id::text, 6, '0')) STORED UNIQUE,
  date_commande      timestamptz NOT NULL DEFAULT now(),
  condition          char(3) NOT NULL REFERENCES condition_paiement(code),
  client_id          int NOT NULL REFERENCES client(id),            -- R1 et R2
  -- extensions
  canal              text NOT NULL DEFAULT 'COMPTOIR' CHECK (canal IN ('WEB', 'COMPTOIR')),
  statut             text NOT NULL DEFAULT 'BROUILLON' CHECK (statut IN
                       ('BROUILLON', 'NOUVELLE', 'CONFIRMEE', 'EN_PREPARATION', 'EXPEDIEE', 'LIVREE', 'ANNULEE')),
  remise_appliquee   int  NOT NULL DEFAULT 0 CHECK (remise_appliquee BETWEEN 0 AND 100), -- copie de la remise du client
  frais_livraison_ht numeric(10,2) NOT NULL DEFAULT 0,
  adresse_livraison  text,
  date_livraison_prevue date,
  note               text,
  cree_par           int REFERENCES utilisateur(id)                 -- vide pour une commande web
);

-- Règle de l'application : le paiement à 30 jours (T30) est réservé aux comptes professionnels
CREATE FUNCTION verifier_condition_t30() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.condition = 'T30' AND NOT (SELECT compte_pro FROM client WHERE id = NEW.client_id) THEN
    RAISE EXCEPTION 'Le paiement à 30 jours est réservé aux comptes professionnels (client %)', NEW.client_id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER t30_reserve_aux_pros BEFORE INSERT OR UPDATE OF condition, client_id ON commande
  FOR EACH ROW EXECUTE FUNCTION verifier_condition_t30();

-- Ligne Commande (Numéro Commande#, Code Produit#, Quantité) : R3, R4, R5
CREATE TABLE ligne_commande (
  commande_id  int NOT NULL REFERENCES commande(id) ON DELETE CASCADE,
  produit_id   int NOT NULL REFERENCES produit(id),
  quantite     int NOT NULL CHECK (quantite > 0),
  -- extensions
  prepare      boolean NOT NULL DEFAULT false,
  -- Le prix, le taux de TVA et le coût d'achat du jour de la commande, recopiés du produit par le déclencheur
  -- figer_prix_ligne : si le prix du produit change ensuite, les commandes et factures passées ne bougent pas.
  prix_unitaire_ht numeric(10,2) NOT NULL,
  taux_tva         numeric(4,2) NOT NULL,
  cout_unitaire_ht numeric(10,2),
  PRIMARY KEY (commande_id, produit_id)
);

CREATE FUNCTION figer_prix_ligne() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.produit_id <> OLD.produit_id THEN
    SELECT coalesce(NEW.prix_unitaire_ht, p.prix_unitaire), coalesce(NEW.taux_tva, p.taux_tva), coalesce(NEW.cout_unitaire_ht, p.prix_achat_ht)
      INTO NEW.prix_unitaire_ht, NEW.taux_tva, NEW.cout_unitaire_ht
      FROM produit p WHERE p.id = NEW.produit_id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER t_figer_prix_ligne BEFORE INSERT OR UPDATE OF produit_id ON ligne_commande
  FOR EACH ROW EXECUTE FUNCTION figer_prix_ligne();

-- =====================================================================
--  PARTIE 2  LES EXTENSIONS DE L'APPLICATION
-- =====================================================================

-- Facture : une par commande expédiée ; les montants sont figés à l'émission
CREATE TABLE facture (
  id             serial PRIMARY KEY,
  numero         text GENERATED ALWAYS AS ('Fac-' || lpad(id::text, 6, '0')) STORED UNIQUE,
  commande_id    int NOT NULL UNIQUE REFERENCES commande(id),
  date_facture   date NOT NULL,
  date_echeance  date NOT NULL,
  montant_ht     numeric(12,2) NOT NULL,      -- après remise, livraison comprise
  montant_tva    numeric(12,2) NOT NULL,
  montant_ttc    numeric(12,2) NOT NULL,
  annulee        boolean NOT NULL DEFAULT false,
  CHECK (date_echeance >= date_facture)
);

CREATE TABLE paiement (
  id            serial PRIMARY KEY,
  facture_id    int NOT NULL REFERENCES facture(id),
  date_paiement date NOT NULL,
  montant       numeric(12,2) NOT NULL CHECK (montant > 0),
  mode          text NOT NULL CHECK (mode IN ('ESPECES', 'CHEQUE', 'VIREMENT', 'CARTE', 'EFFET')),
  reference     text,
  saisi_par     int REFERENCES utilisateur(id)
);

-- Mouvements de stock : chaque entrée ou sortie est tracée
CREATE TABLE mouvement_stock (
  id              serial PRIMARY KEY,
  produit_id      int NOT NULL REFERENCES produit(id),
  date_mouvement  timestamptz NOT NULL DEFAULT now(),
  type            text NOT NULL CHECK (type IN ('ENTREE', 'SORTIE', 'RESERVATION', 'AJUSTEMENT', 'RETOUR')),
  quantite        int NOT NULL CHECK (quantite <> 0),           -- positive en entrée, négative en sortie
  document        text,                                         -- Com-…, BC-…, Inventaire
  utilisateur_id  int REFERENCES utilisateur(id)
);

-- Approvisionnement : bons de commande aux fournisseurs
CREATE TABLE bon_commande (
  id                serial PRIMARY KEY,
  numero            text GENERATED ALWAYS AS ('BC-' || lpad(id::text, 6, '0')) STORED UNIQUE,
  fournisseur_id    int NOT NULL REFERENCES fournisseur(id),
  date_bon          date NOT NULL,
  date_reception_prevue date,
  statut            text NOT NULL DEFAULT 'BROUILLON' CHECK (statut IN ('BROUILLON', 'ENVOYE', 'RECU', 'PAYE', 'ANNULE')),
  date_reception    date,                -- la marchandise est arrivée : l'achat (et sa TVA déductible) date de ce jour
  date_paiement     date,                -- le fournisseur est payé
  propose_par_nour  boolean NOT NULL DEFAULT false,
  cree_par          int REFERENCES utilisateur(id)
);
CREATE TABLE ligne_bon_commande (
  bon_id          int NOT NULL REFERENCES bon_commande(id) ON DELETE CASCADE,
  produit_id      int NOT NULL REFERENCES produit(id),
  quantite        int NOT NULL CHECK (quantite > 0),
  quantite_recue  int NOT NULL DEFAULT 0 CHECK (quantite_recue >= 0),
  prix_achat_ht   numeric(10,2) NOT NULL CHECK (prix_achat_ht > 0),   -- prix négocié avec le fournisseur
  taux_tva        numeric(4,2) NOT NULL DEFAULT 20,                    -- TVA de l'achat, déductible
  PRIMARY KEY (bon_id, produit_id)
);

-- Listes de la boutique (« Ma liste ») : écrites, collées ou photographiées
CREATE TABLE liste (
  id           serial PRIMARY KEY,
  client_id    int REFERENCES client(id),                 -- vide pour un visiteur sans compte
  titre        text NOT NULL,
  sous_titre   text,
  source       text NOT NULL DEFAULT 'SAISIE' CHECK (source IN ('SAISIE', 'PHOTO', 'NOUR')),
  commande_id  int REFERENCES commande(id),               -- remplie quand la liste est commandée
  cree_le      timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE ligne_liste (
  id           serial PRIMARY KEY,
  liste_id     int NOT NULL REFERENCES liste(id) ON DELETE CASCADE,
  position     int NOT NULL,
  texte_saisi  text NOT NULL,                             -- ce que la personne a écrit
  produit_id   int REFERENCES produit(id),                -- vide si introuvable
  quantite     int NOT NULL DEFAULT 1 CHECK (quantite > 0)
);

-- Demandes de compte professionnel
CREATE TABLE demande_pro (
  id                 serial PRIMARY KEY,
  date_demande       timestamptz NOT NULL DEFAULT now(),
  type_etablissement text NOT NULL,
  raison_sociale     text NOT NULL,
  ice                text CHECK (ice ~ '^[0-9]{15}$'),
  ville              text NOT NULL,
  contact            text NOT NULL,
  fonction           text,
  telephone          text,
  email              text,
  volume_annuel      text,
  message            text,
  statut             text NOT NULL DEFAULT 'NOUVELLE' CHECK (statut IN ('NOUVELLE', 'ACCEPTEE', 'REFUSEE')),
  client_id          int REFERENCES client(id)
);

-- Assistant Nour : chaque action proposée attend une confirmation
CREATE TABLE nour_permission (
  role      text NOT NULL CHECK (role IN ('VISITEUR', 'CLIENT', 'COMMERCIAL', 'MAGASINIER', 'COMPTABLE', 'ADMIN')),
  action    text NOT NULL,
  autorise  boolean NOT NULL DEFAULT false,
  PRIMARY KEY (role, action)
);
CREATE TABLE nour_action (
  id              serial PRIMARY KEY,
  date_action     timestamptz NOT NULL DEFAULT now(),
  role            text NOT NULL,
  utilisateur_id  int REFERENCES utilisateur(id),
  client_id       int REFERENCES client(id),
  demande         text NOT NULL,                          -- le message reçu
  outil           text NOT NULL,                          -- la fonction proposée
  arguments       jsonb NOT NULL DEFAULT '{}',
  statut          text NOT NULL DEFAULT 'PROPOSEE' CHECK (statut IN ('PROPOSEE', 'CONFIRMEE', 'ANNULEE')),
  resultat        text
);

-- Journal d'activité (qui a fait quoi)
CREATE TABLE journal (
  id              serial PRIMARY KEY,
  date_action     timestamptz NOT NULL DEFAULT now(),
  utilisateur_id  int REFERENCES utilisateur(id),
  acteur          text NOT NULL,                          -- Sara, Nour, Système, Boutique
  action          text NOT NULL,
  entite          text NOT NULL,
  entite_code     text,
  details         text
);

-- Exports demandés depuis le back-office
CREATE TABLE export (
  id              serial PRIMARY KEY,
  date_export     timestamptz NOT NULL DEFAULT now(),
  utilisateur_id  int REFERENCES utilisateur(id),
  jeu             text NOT NULL,                          -- commandes, clients, factures…
  format          text NOT NULL CHECK (format IN ('CSV', 'XLSX', 'PDF')),
  periode         text,
  nb_lignes       int NOT NULL DEFAULT 0,
  planifie        boolean NOT NULL DEFAULT false
);

-- Paramètres de l'entreprise (clé, valeur)
CREATE TABLE parametre (
  cle     text PRIMARY KEY,
  valeur  text NOT NULL
);

CREATE INDEX ON commande (client_id);
CREATE INDEX ON commande (date_commande);
CREATE INDEX ON commande (statut);
CREATE INDEX ON ligne_commande (produit_id);
CREATE INDEX ON produit (famille);
CREATE INDEX ON produit (fournisseur_id);
CREATE INDEX ON facture (date_echeance);
CREATE INDEX ON paiement (facture_id);
CREATE INDEX ON mouvement_stock (produit_id, date_mouvement);

-- ---------------------------------------------------------------------
-- Gestion complète : avoirs, inventaires, jetons, e-mails, notifications
-- ---------------------------------------------------------------------

-- Avoir : annule tout ou partie d'une facture (retour, casse, erreur, geste commercial)
CREATE TABLE avoir (
  id              serial PRIMARY KEY,
  numero          text GENERATED ALWAYS AS ('Av-' || lpad(id::text, 6, '0')) STORED UNIQUE,
  facture_id      int NOT NULL REFERENCES facture(id),
  date_avoir      date NOT NULL,
  motif           text NOT NULL CHECK (motif IN ('RETOUR', 'CASSE', 'ERREUR', 'GESTE')),
  commentaire     text,
  montant_ht      numeric(12,2) NOT NULL CHECK (montant_ht > 0),
  montant_tva     numeric(12,2) NOT NULL,
  montant_ttc     numeric(12,2) NOT NULL,
  remboursement   text NOT NULL DEFAULT 'DEDUIT' CHECK (remboursement IN ('DEDUIT', 'ESPECES', 'VIREMENT', 'CHEQUE')),
  cree_par        int REFERENCES utilisateur(id),
  cree_le         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ligne_avoir (
  avoir_id        int REFERENCES avoir(id) ON DELETE CASCADE,
  produit_id      int REFERENCES produit(id),
  quantite        int NOT NULL CHECK (quantite > 0),
  prix_unitaire_ht numeric(10,2) NOT NULL,              -- prix facturé, remise déduite, figé
  taux_tva        numeric(4,2) NOT NULL,                 -- le taux de la facture d'origine
  remis_en_stock  boolean NOT NULL DEFAULT true,
  PRIMARY KEY (avoir_id, produit_id)
);

-- Inventaire : comptage du stock, rayon par rayon ; la validation crée les ajustements
CREATE TABLE inventaire (
  id              serial PRIMARY KEY,
  numero          text GENERATED ALWAYS AS ('Inv-' || lpad(id::text, 4, '0')) STORED UNIQUE,
  rayon           text,                                   -- NULL : tout le magasin
  statut          text NOT NULL DEFAULT 'EN_COURS' CHECK (statut IN ('EN_COURS', 'VALIDE', 'ANNULE')),
  ouvert_le       timestamptz NOT NULL DEFAULT now(),
  valide_le       timestamptz,
  cree_par        int REFERENCES utilisateur(id)
);

CREATE TABLE ligne_inventaire (
  inventaire_id   int REFERENCES inventaire(id) ON DELETE CASCADE,
  produit_id      int REFERENCES produit(id),
  stock_theorique int NOT NULL,
  stock_compte    int CHECK (stock_compte >= 0),           -- NULL : pas encore compté
  PRIMARY KEY (inventaire_id, produit_id)
);

-- Jetons envoyés par e-mail (mot de passe oublié, invitation) ; seule l'empreinte est stockée
CREATE TABLE jeton (
  id              serial PRIMARY KEY,
  type            text NOT NULL CHECK (type IN ('MOT_DE_PASSE', 'INVITATION')),
  utilisateur_id  int REFERENCES utilisateur(id),
  client_id       int REFERENCES client(id),
  empreinte       text NOT NULL UNIQUE,                    -- sha256 du jeton
  expire_le       timestamptz NOT NULL,
  utilise_le      timestamptz,
  CHECK ((utilisateur_id IS NULL) <> (client_id IS NULL))
);

-- Tous les e-mails envoyés par l'application (visibles dans le back-office)
CREATE TABLE email (
  id              serial PRIMARY KEY,
  date_envoi      timestamptz NOT NULL DEFAULT now(),
  destinataire    text NOT NULL,
  sujet           text NOT NULL,
  modele          text NOT NULL CHECK (modele IN ('CONFIRMATION_COMMANDE', 'EXPEDITION', 'FACTURE', 'RECU_PAIEMENT', 'RELANCE',
                                                  'MOT_DE_PASSE', 'BIENVENUE', 'INVITATION', 'DEMANDE_PRO', 'AVOIR', 'RETOUR_STOCK')),
  html            text NOT NULL,
  statut          text NOT NULL DEFAULT 'ENVOYE' CHECK (statut IN ('ENVOYE', 'ECHEC')),
  entite_code     text
);

-- « M'avertir » : un visiteur attend le retour en stock d'un produit. Un e-mail part à la réception.
CREATE TABLE alerte_retour (
  id              serial PRIMARY KEY,
  produit_id      int NOT NULL REFERENCES produit(id),
  email           text NOT NULL,
  cree_le         timestamptz NOT NULL DEFAULT now(),
  prevenu_le      timestamptz,                              -- rempli quand l'e-mail de retour est parti
  UNIQUE (produit_id, email)
);

-- Notifications de l'équipe : pour un rôle, une personne, ou tout le monde
CREATE TABLE notification (
  id              serial PRIMARY KEY,
  date_notif      timestamptz NOT NULL DEFAULT now(),
  role            text CHECK (role IN ('ADMIN', 'COMMERCIAL', 'MAGASINIER', 'COMPTABLE')),
  utilisateur_id  int REFERENCES utilisateur(id),
  type            text NOT NULL CHECK (type IN ('COMMANDE', 'STOCK', 'FACTURE', 'NOUR', 'DEMANDE_PRO', 'SYSTEME')),
  titre           text NOT NULL,
  texte           text,
  lien            text
);

CREATE TABLE notification_lue (
  notification_id int REFERENCES notification(id) ON DELETE CASCADE,
  utilisateur_id  int REFERENCES utilisateur(id),
  lue_le          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (notification_id, utilisateur_id)
);

CREATE INDEX ON avoir (facture_id);

-- ---------------------------------------------------------------------
-- L'horloge de la démonstration
-- Tant que le paramètre « aujourdhui » existe, la base vit à cette date (5 novembre 2026) :
-- les nouvelles commandes, factures et lignes du journal y sont datées, à l'heure réelle.
-- Supprimez le paramètre pour travailler à la date du jour.
-- ---------------------------------------------------------------------
CREATE FUNCTION aujourdhui() RETURNS date LANGUAGE sql STABLE AS $$
  SELECT coalesce((SELECT valeur::date FROM parametre WHERE cle = 'aujourdhui'), current_date)
$$;

-- L'instant présent de la démonstration. Le paramètre « horloge_depart » note quand la journée a commencé
-- (au chargement des données, ou quand on change la date dans les paramètres) : l'horloge part de 10 h 45,
-- juste après les dernières données, puis avance au rythme réel, sans dépasser minuit.
-- Ainsi une commande passée pendant le cours arrive toujours en haut des listes, à n'importe quelle heure.
CREATE FUNCTION maintenant() RETURNS timestamptz LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN NOT EXISTS (SELECT 1 FROM parametre WHERE cle = 'aujourdhui') THEN now()
    WHEN EXISTS (SELECT 1 FROM parametre WHERE cle = 'horloge_depart')
      THEN least(aujourdhui() + time '10:45' + (now() - (SELECT valeur::timestamptz FROM parametre WHERE cle = 'horloge_depart')),
                 aujourdhui() + time '23:59:59')::timestamptz
    ELSE (aujourdhui() + localtime)::timestamptz END
$$;

ALTER TABLE commande        ALTER COLUMN date_commande  SET DEFAULT maintenant();
ALTER TABLE client          ALTER COLUMN cree_le        SET DEFAULT maintenant();
ALTER TABLE produit         ALTER COLUMN cree_le        SET DEFAULT maintenant();
ALTER TABLE facture         ALTER COLUMN date_facture   SET DEFAULT aujourdhui();
ALTER TABLE paiement        ALTER COLUMN date_paiement  SET DEFAULT aujourdhui();
ALTER TABLE avoir           ALTER COLUMN date_avoir     SET DEFAULT aujourdhui();
ALTER TABLE avoir           ALTER COLUMN cree_le        SET DEFAULT maintenant();
ALTER TABLE mouvement_stock ALTER COLUMN date_mouvement SET DEFAULT maintenant();
ALTER TABLE bon_commande    ALTER COLUMN date_bon       SET DEFAULT aujourdhui();
ALTER TABLE journal         ALTER COLUMN date_action    SET DEFAULT maintenant();
ALTER TABLE nour_action     ALTER COLUMN date_action    SET DEFAULT maintenant();
ALTER TABLE export          ALTER COLUMN date_export    SET DEFAULT maintenant();
ALTER TABLE demande_pro     ALTER COLUMN date_demande   SET DEFAULT maintenant();
ALTER TABLE liste           ALTER COLUMN cree_le        SET DEFAULT maintenant();
ALTER TABLE inventaire      ALTER COLUMN ouvert_le      SET DEFAULT maintenant();
ALTER TABLE email           ALTER COLUMN date_envoi     SET DEFAULT maintenant();
ALTER TABLE notification    ALTER COLUMN date_notif     SET DEFAULT maintenant();
CREATE INDEX ON email (date_envoi DESC);
CREATE INDEX ON notification (date_notif DESC);

-- =====================================================================
--  PARTIE 3  VUES DE CALCUL
-- =====================================================================

-- La TVA de chaque commande, taux par taux, arrondie comme sur la facture :
-- la base est le total des lignes du taux, remise déduite ; la livraison est taxée à 20 %.
CREATE VIEW v_commande_tva AS
SELECT x.commande_id, x.taux, sum(x.base_ht)::numeric(12,2) AS base_ht, sum(x.tva)::numeric(12,2) AS tva
FROM (
  SELECT l.commande_id, l.taux_tva AS taux,
         round(sum(l.quantite * l.prix_unitaire_ht) * (100 - c.remise_appliquee) / 100.0, 2)                    AS base_ht,
         round(sum(l.quantite * l.prix_unitaire_ht * l.taux_tva / 100.0) * (100 - c.remise_appliquee) / 100.0, 2) AS tva
    FROM ligne_commande l JOIN commande c ON c.id = l.commande_id
   GROUP BY l.commande_id, l.taux_tva, c.remise_appliquee
  UNION ALL
  SELECT id, 20, frais_livraison_ht, round(frais_livraison_ht * 0.20, 2) FROM commande WHERE frais_livraison_ht > 0
) x
GROUP BY x.commande_id, x.taux;

-- Totaux de chaque commande. Le prix vient du produit (R5), recopié dans la ligne le jour de la commande :
-- un changement de prix au catalogue ne réécrit pas les commandes ni les factures passées.
CREATE VIEW v_commande AS
SELECT c.id, c.numero, c.date_commande, c.condition, c.canal, c.statut, c.client_id,
       cl.code AS client_code, cl.nom AS client_nom, cl.ville AS client_ville, cl.type_client,
       c.remise_appliquee,
       count(l.produit_id)::int                                                AS nb_produits,
       coalesce(sum(l.quantite), 0)::int                                       AS nb_articles,
       coalesce(sum(l.quantite * l.prix_unitaire_ht), 0)::numeric(12,2)        AS sous_total_ht,
       -- la remise est ce qui sépare le sous-total du net : sous-total - remise + livraison = net, au centime près
       (coalesce(sum(l.quantite * l.prix_unitaire_ht), 0) + c.frais_livraison_ht - coalesce(t.net_ht, c.frais_livraison_ht))::numeric(12,2) AS remise_ht,
       c.frais_livraison_ht,
       coalesce(t.net_ht, c.frais_livraison_ht)::numeric(12,2)                 AS net_ht,
       coalesce(t.tva, 0)::numeric(12,2)                                       AS tva,
       sum(l.quantite * l.cout_unitaire_ht)::numeric(12,2)                     AS cout_ht
FROM commande c
JOIN client cl ON cl.id = c.client_id
LEFT JOIN ligne_commande l ON l.commande_id = c.id
LEFT JOIN (SELECT commande_id, sum(base_ht) AS net_ht, sum(tva) AS tva FROM v_commande_tva GROUP BY commande_id) t ON t.commande_id = c.id
GROUP BY c.id, cl.id, t.net_ht, t.tva;

CREATE VIEW v_commande_ttc AS
SELECT v.*, (v.net_ht + v.tva)::numeric(12,2) AS total_ttc FROM v_commande v;

-- État de chaque facture à la date du jour
-- Les avoirs diminuent le montant dû ; s'il était déjà payé, l'avoir est remboursé
CREATE VIEW v_facture AS
WITH jour AS (SELECT aujourdhui() AS d)
SELECT f.id, f.numero, f.commande_id, c.numero AS commande_numero, c.condition, cl.id AS client_id, cl.code AS client_code, cl.nom AS client_nom,
       f.date_facture, f.date_echeance, f.montant_ht, f.montant_tva, f.montant_ttc,
       coalesce(a.avoirs, 0)::numeric(12,2)                                        AS montant_avoirs,
       coalesce(p.paye, 0)::numeric(12,2)                                          AS montant_paye,
       greatest(f.montant_ttc - coalesce(a.avoirs, 0) - coalesce(p.paye, 0), 0)::numeric(12,2) AS reste,
       CASE WHEN f.annulee OR coalesce(a.avoirs, 0) >= f.montant_ttc THEN 'ANNULEE'
            WHEN coalesce(p.paye, 0) + coalesce(a.avoirs, 0) >= f.montant_ttc THEN 'PAYEE'
            WHEN f.date_echeance < (SELECT d FROM jour) THEN 'EN_RETARD'
            WHEN coalesce(p.paye, 0) > 0 THEN 'PARTIELLE'
            ELSE 'EMISE' END                                                       AS statut,
       greatest((SELECT d FROM jour) - f.date_echeance, 0)                         AS jours_retard
FROM facture f
JOIN commande c ON c.id = f.commande_id
JOIN client cl ON cl.id = c.client_id
LEFT JOIN (SELECT facture_id, sum(montant) AS paye FROM paiement GROUP BY facture_id) p ON p.facture_id = f.id
LEFT JOIN (SELECT facture_id, sum(montant_ttc) AS avoirs FROM avoir GROUP BY facture_id) a ON a.facture_id = f.id;

-- Le stock d'un produit, en quatre nombres :
--   stock      ce qu'il y a dans le magasin (baisse à l'expédition)
--   reserve    promis aux commandes confirmées ou en préparation
--   attente    demandé par les commandes web pas encore confirmées
--   vendable   ce qui reste libre pour une nouvelle commande : stock - reserve - attente (jamais négatif)
-- « libre » garde le signe : négatif quand on a confirmé plus que le stock (une commande forcée attend le fournisseur).
CREATE VIEW v_stock AS
SELECT p.id, p.code, p.designation, p.famille, p.rayon, p.fournisseur_id, p.prix_unitaire, p.stock, p.seuil_alerte, p.archive,
       coalesce(r.reserve, 0)::int                                       AS reserve,
       coalesce(r.attente, 0)::int                                       AS attente,
       (p.stock - coalesce(r.reserve, 0))::int                           AS disponible,
       (p.stock - coalesce(r.reserve, 0) - coalesce(r.attente, 0))::int  AS libre,
       greatest(p.stock - coalesce(r.reserve, 0) - coalesce(r.attente, 0), 0)::int AS vendable
FROM produit p
LEFT JOIN (SELECT l.produit_id,
                  sum(l.quantite) FILTER (WHERE c.statut IN ('CONFIRMEE', 'EN_PREPARATION')) AS reserve,
                  sum(l.quantite) FILTER (WHERE c.statut = 'NOUVELLE')                       AS attente
             FROM ligne_commande l JOIN commande c ON c.id = l.commande_id
            WHERE c.statut IN ('NOUVELLE', 'CONFIRMEE', 'EN_PREPARATION') GROUP BY l.produit_id) r ON r.produit_id = p.id;

-- Produits à réapprovisionner : ce qui reste libre est passé sous le seuil d'alerte.
-- « rupture » : plus rien à vendre (le magasin peut encore avoir des articles, tous promis à des commandes).
CREATE VIEW v_stock_alerte AS
SELECT s.id, s.code, s.designation, s.famille, s.stock, s.reserve, s.attente, s.vendable, s.seuil_alerte, p.retour_prevu,
       f.id AS fournisseur_id, f.code AS fournisseur_code, f.nom AS fournisseur_nom,
       (s.vendable = 0) AS rupture
FROM v_stock s JOIN produit p ON p.id = s.id JOIN fournisseur f ON f.id = p.fournisseur_id
WHERE NOT s.archive AND s.vendable < s.seuil_alerte;

-- Encours de chaque client (factures non soldées)
CREATE VIEW v_encours_client AS
SELECT client_id, sum(reste)::numeric(12,2) AS encours,
       sum(reste) FILTER (WHERE statut = 'EN_RETARD')::numeric(12,2) AS en_retard
FROM v_facture WHERE statut IN ('EMISE', 'PARTIELLE', 'EN_RETARD')
GROUP BY client_id;

-- =====================================================================
--  PARTIE 4  VUES DE STATISTIQUES
--  Une vente est une commande confirmée, en préparation, expédiée ou livrée
--  (pas les brouillons, nouvelles ni annulées) : elle sert à compter les commandes
--  et le panier moyen. Le chiffre d'affaires, lui, suit les factures (plus bas).
-- =====================================================================

CREATE VIEW v_vente AS
SELECT * FROM v_commande_ttc WHERE statut IN ('CONFIRMEE', 'EN_PREPARATION', 'EXPEDIEE', 'LIVREE');

-- Les ventes ligne par ligne (date de la commande) : quantités vendues, produits demandés
CREATE VIEW v_ligne_vente AS
SELECT v.id AS commande_id, v.date_commande, v.client_id, v.canal, p.id AS produit_id, p.code, p.designation, p.famille,
       l.quantite,
       round(l.quantite * l.prix_unitaire_ht * (100 - v.remise_appliquee) / 100.0, 2) AS montant_ht
FROM v_vente v
JOIN ligne_commande l ON l.commande_id = v.id
JOIN produit p ON p.id = l.produit_id;

-- =====================================================================
--  LE CHIFFRE D'AFFAIRES ET LA TVA
--  Le chiffre d'affaires est ce qui a été facturé : chaque facture l'augmente à sa date,
--  chaque avoir le diminue à la sienne. Le tableau de bord, les statistiques, les rapports
--  et la page « Chiffre d'affaires et TVA » lisent tous ces vues : les mêmes chiffres partout.
-- =====================================================================

-- Document par document (montants figés à l'émission ; un avoir est en négatif)
CREATE VIEW v_ca AS
SELECT 'FACTURE'::text AS type, f.id AS document_id, f.numero, f.date_facture AS date, f.commande_id, c.numero AS commande_numero,
       c.client_id, cl.code AS client_code, cl.nom AS client_nom, cl.ville AS client_ville, cl.type_client, c.canal,
       f.montant_ht AS ht, f.montant_tva AS tva, f.montant_ttc AS ttc
  FROM facture f JOIN commande c ON c.id = f.commande_id JOIN client cl ON cl.id = c.client_id
 WHERE NOT f.annulee
UNION ALL
SELECT 'AVOIR', a.id, a.numero, a.date_avoir, f.commande_id, c.numero, c.client_id, cl.code, cl.nom, cl.ville, cl.type_client, c.canal,
       -a.montant_ht, -a.montant_tva, -a.montant_ttc
  FROM avoir a JOIN facture f ON f.id = a.facture_id JOIN commande c ON c.id = f.commande_id JOIN client cl ON cl.id = c.client_id
 WHERE NOT f.annulee;

-- Le chiffre d'affaires de chaque mois
CREATE VIEW v_ca_mensuel AS
SELECT date_trunc('month', date)::date               AS mois,
       (count(*) FILTER (WHERE type = 'FACTURE'))::int AS nb_factures,
       sum(ht)::numeric(14,2)                          AS ca_ht,
       sum(tva)::numeric(14,2)                         AS tva,
       sum(ttc)::numeric(14,2)                         AS ca_ttc
FROM v_ca GROUP BY 1 ORDER BY 1;

-- La TVA collectée, taux par taux : la base et la taxe de chaque facture, moins celles des avoirs
CREATE VIEW v_ca_tva AS
SELECT 'FACTURE'::text AS type, f.numero, f.date_facture AS date, t.taux, t.base_ht, t.tva
  FROM facture f JOIN v_commande_tva t ON t.commande_id = f.commande_id
 WHERE NOT f.annulee
UNION ALL
SELECT 'AVOIR', a.numero, a.date_avoir, la.taux_tva,
       -round(sum(la.quantite * la.prix_unitaire_ht), 2), -round(round(sum(la.quantite * la.prix_unitaire_ht), 2) * la.taux_tva / 100.0, 2)
  FROM avoir a JOIN ligne_avoir la ON la.avoir_id = a.id JOIN facture f ON f.id = a.facture_id
 WHERE NOT f.annulee
 GROUP BY a.id, a.numero, a.date_avoir, la.taux_tva;

-- Le chiffre d'affaires ligne par ligne, pour le répartir (famille, produit, ville…) et calculer la marge :
-- les articles facturés (remise déduite) et la livraison ; les articles d'un avoir en négatif.
-- Le coût est le prix d'achat du jour de la vente ; un article repris en stock rend son coût, un article cassé non.
CREATE VIEW v_ca_ligne AS
SELECT f.date_facture AS date, f.numero, c.id AS commande_id, c.client_id, c.canal, cl.type_client, cl.ville,
       p.id AS produit_id, p.code, p.designation, p.famille, p.fournisseur_id, l.quantite,
       (l.quantite * l.prix_unitaire_ht * (100 - c.remise_appliquee) / 100.0)::numeric(14,4) AS montant_ht,
       (l.quantite * l.cout_unitaire_ht)::numeric(14,4)                                    AS cout_ht
  FROM facture f JOIN commande c ON c.id = f.commande_id JOIN client cl ON cl.id = c.client_id
  JOIN ligne_commande l ON l.commande_id = c.id JOIN produit p ON p.id = l.produit_id
 WHERE NOT f.annulee
UNION ALL
SELECT f.date_facture, f.numero, c.id, c.client_id, c.canal, cl.type_client, cl.ville,
       NULL, NULL, 'Frais de livraison', NULL, NULL, 0, c.frais_livraison_ht, 0
  FROM facture f JOIN commande c ON c.id = f.commande_id JOIN client cl ON cl.id = c.client_id
 WHERE NOT f.annulee AND c.frais_livraison_ht > 0
UNION ALL
SELECT a.date_avoir, a.numero, c.id, c.client_id, c.canal, cl.type_client, cl.ville,
       p.id, p.code, p.designation, p.famille, p.fournisseur_id, -la.quantite,
       -(la.quantite * la.prix_unitaire_ht)::numeric(14,4),
       CASE WHEN la.remis_en_stock THEN -(la.quantite * lc.cout_unitaire_ht)::numeric(14,4) ELSE 0 END
  FROM avoir a JOIN ligne_avoir la ON la.avoir_id = a.id JOIN facture f ON f.id = a.facture_id
  JOIN commande c ON c.id = f.commande_id JOIN client cl ON cl.id = c.client_id JOIN produit p ON p.id = la.produit_id
  LEFT JOIN ligne_commande lc ON lc.commande_id = c.id AND lc.produit_id = la.produit_id
 WHERE NOT f.annulee;

-- Les achats aux fournisseurs, à la réception : base HT et TVA déductible, taux par taux
CREATE VIEW v_achat_tva AS
SELECT b.id AS bon_id, b.numero, b.fournisseur_id, fo.nom AS fournisseur, b.date_reception AS date, b.date_paiement, lb.taux_tva AS taux,
       round(sum(lb.quantite_recue * lb.prix_achat_ht), 2)                                   AS base_ht,
       round(round(sum(lb.quantite_recue * lb.prix_achat_ht), 2) * lb.taux_tva / 100.0, 2)   AS tva
  FROM bon_commande b JOIN ligne_bon_commande lb ON lb.bon_id = b.id JOIN fournisseur fo ON fo.id = b.fournisseur_id
 WHERE b.statut <> 'ANNULE' AND b.date_reception IS NOT NULL AND lb.quantite_recue > 0
 GROUP BY b.id, fo.nom, lb.taux_tva;
