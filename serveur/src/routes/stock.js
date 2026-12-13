// Stock, fournisseurs, bons de commande (approvisionnement) et inventaires.
// Règle d'or : le stock d'un produit ne change que par un mouvement, et chaque mouvement est tracé.
import { Router } from 'express';
import { tous, un, transaction } from '../db.js';
import { peut } from '../droits.js';
import { ErreurHttp, introuvable, valider } from '../utils/erreurs.js';
import { journaliser } from '../services/suivi.js';
import { viderCache } from '../services/catalogue.js';
import { preparerBons, prevenirRetours, PRIX_ACHAT_SQL } from '../services/approvisionnement.js';
import { surveillerStock } from '../services/stock.js';
import { pdfBonFournisseur } from '../services/pdf.js';

export const stock = Router();
export const fournisseurs = Router();
export const bons = Router();
export const inventaires = Router();

// ------------------------------------------------------------------ stock
stock.get('/', peut('stock'), async (req, res) => {
  const [resume, alertes, mouvements, reception] = await Promise.all([
    // La valeur du stock se compte au prix d'achat (ce qu'il a coûté) ; le prix de vente est donné à côté
    un(`SELECT sum(s.stock * p.prix_achat_ht) AS valeur_ht, sum(s.stock * s.prix_unitaire) AS valeur_vente_ht,
               count(*) FILTER (WHERE p.prix_achat_ht IS NULL AND s.stock > 0)::int AS sans_prix_achat,
               sum(s.stock)::int AS unites, count(*)::int AS references,
               count(*) FILTER (WHERE s.vendable < s.seuil_alerte)::int AS alertes, count(*) FILTER (WHERE s.vendable = 0)::int AS ruptures,
               count(DISTINCT s.fournisseur_id) FILTER (WHERE s.vendable < s.seuil_alerte)::int AS fournisseurs_en_alerte,
               sum(s.reserve)::int AS reserve, sum(s.attente)::int AS attente
          FROM v_stock s JOIN produit p ON p.id = s.id WHERE NOT s.archive`),
    tous(`SELECT a.*, p.image, p.rayon,
                 (SELECT b.numero FROM bon_commande b JOIN ligne_bon_commande lb ON lb.bon_id = b.id
                   WHERE lb.produit_id = a.id AND b.statut IN ('BROUILLON', 'ENVOYE') ORDER BY b.id DESC LIMIT 1) AS bon_en_cours
            FROM v_stock_alerte a JOIN produit p ON p.id = a.id ORDER BY a.fournisseur_nom, a.rupture DESC, a.vendable::numeric / nullif(a.seuil_alerte, 0)`),
    tous(`SELECT m.id, m.date_mouvement, m.type, m.quantite, m.document, p.code, p.designation, u.nom AS utilisateur
            FROM mouvement_stock m JOIN produit p ON p.id = m.produit_id LEFT JOIN utilisateur u ON u.id = m.utilisateur_id
           WHERE m.type <> 'RESERVATION' ORDER BY m.date_mouvement DESC, m.id DESC LIMIT 30`),
    tous(`SELECT b.numero, b.date_reception_prevue, f.nom AS fournisseur FROM bon_commande b JOIN fournisseur f ON f.id = b.fournisseur_id
           WHERE b.statut = 'ENVOYE' ORDER BY b.date_reception_prevue`),
  ]);
  res.json({ resume, alertes, mouvements, receptions: reception });
});

// POST /api/stock/mouvements { produit_id, type: 'ENTREE' | 'SORTIE' | 'AJUSTEMENT', quantite, document }
stock.post('/mouvements', peut('stock', 'modifier'), async (req, res) => {
  const d = valider(req.body, {
    produit_id: { type: 'entier', requis: true },
    type: { type: 'choix', requis: true, valeurs: ['ENTREE', 'SORTIE', 'AJUSTEMENT'] },
    quantite: { type: 'entier', requis: true, message: 'Indiquez une quantité entière.' },
    document: { type: 'texte', max: 120, defaut: 'Mouvement manuel' },
  });
  if (d.quantite === 0) throw new ErreurHttp(400, 'La quantité ne peut pas être nulle.');
  const variation = d.type === 'ENTREE' ? Math.abs(d.quantite) : d.type === 'SORTIE' ? -Math.abs(d.quantite) : d.quantite;
  const p = await transaction(async (db) => {
    const r = (await db.query('UPDATE produit SET stock = stock + $2 WHERE id = $1 RETURNING id, code, designation, stock, seuil_alerte', [d.produit_id, variation])).rows[0];
    if (!r) throw introuvable('Produit');
    await db.query('INSERT INTO mouvement_stock (produit_id, type, quantite, document, utilisateur_id) VALUES ($1, $2, $3, $4, $5)', [r.id, d.type, variation, d.document, req.utilisateur.id]);
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a enregistré un mouvement de stock', entite: 'produit', code: r.code, details: `${d.type.toLowerCase()}, ${variation > 0 ? '+' : ''}${variation}` });
    if (variation > 0) await prevenirRetours(db, [r.id]); // « M'avertir » : les clients qui attendaient ce produit
    else await surveillerStock(db, [r.id], { cause: 'un mouvement de stock' });
    return r;
  });
  viderCache();
  res.status(201).json(p);
});

// ------------------------------------------------------------------ fournisseurs
fournisseurs.get('/', peut('produits'), async (req, res) => {
  res.json(await tous(
    `SELECT f.*, (SELECT count(*) FROM produit p WHERE p.fournisseur_id = f.id AND NOT p.archive)::int AS produits,
            (SELECT string_agg(DISTINCT fa.libelle, ', ') FROM produit p JOIN famille fa ON fa.code = p.famille WHERE p.fournisseur_id = f.id AND NOT p.archive) AS familles,
            (SELECT count(*) FROM v_stock_alerte a WHERE a.fournisseur_id = f.id)::int AS alertes,
            (SELECT max(date_bon) FROM bon_commande b WHERE b.fournisseur_id = f.id AND b.statut <> 'BROUILLON') AS dernier_bon,
            -- ce que Comptoir doit au fournisseur : les bons reçus pas encore payés, TVA comprise (c'est le montant à virer)
            coalesce((SELECT round(sum(lb.quantite_recue * lb.prix_achat_ht * (1 + lb.taux_tva / 100)), 2) FROM bon_commande b JOIN ligne_bon_commande lb ON lb.bon_id = b.id
                       WHERE b.fournisseur_id = f.id AND b.statut = 'RECU'), 0) AS a_payer
       FROM fournisseur f WHERE f.actif OR $1 ORDER BY f.actif DESC, f.nom`, [req.query.anciens === '1'],
  ));
});

fournisseurs.get('/:code', peut('produits'), async (req, res) => {
  const f = await un('SELECT * FROM fournisseur WHERE code = $1', [req.params.code]);
  if (!f) throw introuvable('Fournisseur');
  [f.bons, f.alertes, f.produits] = await Promise.all([
    tous(`SELECT b.numero, b.statut, b.date_bon, b.date_reception_prevue, b.propose_par_nour, count(*)::int AS nb_produits, sum(lb.quantite * lb.prix_achat_ht) AS montant_ht
            FROM bon_commande b JOIN ligne_bon_commande lb ON lb.bon_id = b.id WHERE b.fournisseur_id = $1 GROUP BY b.id ORDER BY b.id DESC LIMIT 6`, [f.id]),
    tous('SELECT * FROM v_stock_alerte WHERE fournisseur_id = $1 ORDER BY rupture DESC, stock', [f.id]),
    tous('SELECT id, code, designation, image, prix_unitaire, stock, seuil_alerte FROM produit WHERE fournisseur_id = $1 AND NOT archive ORDER BY (stock < seuil_alerte) DESC, designation', [f.id]),
  ]);
  res.json(f);
});

const REGLES_FOURNISSEUR = {
  nom: { type: 'texte', requis: true, max: 160 }, ville: { type: 'texte', requis: true, max: 80 },
  contact: { type: 'texte', max: 120 }, telephone: { type: 'texte', max: 30 }, email: { type: 'email' },
  delai_jours: { type: 'entier', min: 0, max: 120 }, conditions: { type: 'texte', max: 200 }, actif: { type: 'booleen', defaut: true },
};

fournisseurs.post('/', peut('produits', 'modifier'), async (req, res) => {
  const d = valider(req.body, REGLES_FOURNISSEUR);
  const f = await un(
    'INSERT INTO fournisseur (nom, ville, contact, telephone, email, delai_jours, conditions, actif) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *',
    [d.nom, d.ville, d.contact, d.telephone, d.email, d.delai_jours, d.conditions, d.actif],
  );
  res.status(201).json(f);
});

fournisseurs.put('/:code', peut('produits', 'modifier'), async (req, res) => {
  const d = valider(req.body, REGLES_FOURNISSEUR);
  // R7 : un fournisseur qui fournit encore des produits en vente ne peut pas être désactivé
  if (!d.actif) {
    const n = await un('SELECT count(*)::int AS n FROM produit p JOIN fournisseur f ON f.id = p.fournisseur_id WHERE f.code = $1 AND NOT p.archive', [req.params.code]);
    if (n.n > 0) throw new ErreurHttp(409, `Ce fournisseur fournit encore ${n.n} produits en vente.`);
  }
  const f = await un(
    `UPDATE fournisseur SET nom = $2, ville = $3, contact = $4, telephone = $5, email = $6, delai_jours = $7, conditions = $8, actif = $9 WHERE code = $1 RETURNING *`,
    [req.params.code, d.nom, d.ville, d.contact, d.telephone, d.email, d.delai_jours, d.conditions, d.actif],
  );
  if (!f) throw introuvable('Fournisseur');
  res.json(f);
});

// ------------------------------------------------------------------ bons de commande fournisseur
bons.get('/', peut('stock'), async (req, res) => {
  const valeurs = [];
  let where = 'TRUE';
  if (req.query.statut) { valeurs.push(req.query.statut); where = 'b.statut = $1'; }
  const [liste, parStatut] = await Promise.all([
    tous(`SELECT b.id, b.numero, b.statut, b.date_bon, b.date_reception_prevue, b.propose_par_nour, f.code AS fournisseur_code, f.nom AS fournisseur,
                 count(*)::int AS nb_produits, sum(lb.quantite)::int AS nb_articles, sum(lb.quantite * lb.prix_achat_ht) AS montant_ht,
                 round(sum(lb.quantite * lb.prix_achat_ht * (1 + lb.taux_tva / 100)), 2) AS montant_ttc,
                 coalesce(b.date_reception::timestamptz, (SELECT max(m.date_mouvement) FROM mouvement_stock m WHERE m.document = b.numero)) AS recu_le, b.date_paiement
            FROM bon_commande b JOIN fournisseur f ON f.id = b.fournisseur_id JOIN ligne_bon_commande lb ON lb.bon_id = b.id
           WHERE ${where} GROUP BY b.id, f.id ORDER BY b.id DESC LIMIT 60`, valeurs),
    tous('SELECT statut, count(*)::int AS n FROM bon_commande GROUP BY statut'),
  ]);
  res.json({ bons: liste, parStatut: Object.fromEntries(parStatut.map((s) => [s.statut, s.n])) });
});

// GET /api/bons/:numero/pdf : le bon à envoyer au fournisseur (ou, une fois reçu, le bon de réception)
bons.get('/:numero/pdf', peut('stock'), async (req, res) => {
  await pdfBonFournisseur(res, req.params.numero);
});

bons.get('/:numero', peut('stock'), async (req, res) => {
  const b = await un('SELECT b.*, f.code AS fournisseur_code, f.nom AS fournisseur, f.email AS fournisseur_email FROM bon_commande b JOIN fournisseur f ON f.id = b.fournisseur_id WHERE b.numero = $1', [req.params.numero]);
  if (!b) throw introuvable('Bon de commande');
  b.lignes = await tous(
    `SELECT p.id AS produit_id, p.code, p.designation, p.stock, p.seuil_alerte, lb.quantite, lb.quantite_recue, lb.prix_achat_ht, lb.taux_tva
       FROM ligne_bon_commande lb JOIN produit p ON p.id = lb.produit_id WHERE lb.bon_id = $1 ORDER BY p.designation`, [b.id],
  );
  res.json(b);
});

// POST /api/bons { fournisseur_id, lignes: [{ produit_id, quantite, prix_achat_ht? }] }
bons.post('/', peut('stock', 'modifier'), async (req, res) => {
  const d = valider(req.body, { fournisseur_id: { type: 'entier', requis: true }, lignes: { type: 'liste', requis: true, min: 1 } });
  const b = await transaction(async (db) => {
    const r = (await db.query(
      `INSERT INTO bon_commande (fournisseur_id, date_bon, date_reception_prevue, cree_par)
       SELECT id, aujourdhui(), aujourdhui() + coalesce(delai_jours, 3), $2 FROM fournisseur WHERE id = $1 RETURNING id, numero`,
      [d.fournisseur_id, req.utilisateur.id],
    )).rows[0];
    if (!r) throw introuvable('Fournisseur');
    for (const l of d.lignes) {
      // Le produit doit venir de ce fournisseur (R6) ; prix d'achat proposé : celui de la fiche produit, sinon le dernier payé
      const ok = await db.query(
        `INSERT INTO ligne_bon_commande (bon_id, produit_id, quantite, prix_achat_ht, taux_tva)
         SELECT $1, p.id, $3, coalesce($4, ${PRIX_ACHAT_SQL}), p.taux_tva FROM produit p WHERE p.id = $2 AND p.fournisseur_id = $5`,
        [r.id, l.produit_id, Number(l.quantite), l.prix_achat_ht ?? null, d.fournisseur_id],
      );
      if (!ok.rowCount) throw new ErreurHttp(400, 'Un produit ne vient pas de ce fournisseur.');
    }
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a créé le bon de commande', entite: 'bon_commande', code: r.numero });
    return r;
  });
  res.status(201).json(b);
});

// PUT /api/bons/:numero { lignes: [{ produit_id, quantite }] } : corriger les quantités d'un brouillon avant de l'envoyer
bons.put('/:numero', peut('stock', 'modifier'), async (req, res) => {
  const { lignes } = valider(req.body, { lignes: { type: 'liste', requis: true, min: 1, message: 'Un bon contient au moins un produit.' } });
  const r = await transaction(async (db) => {
    const b = (await db.query('SELECT id, numero, statut FROM bon_commande WHERE numero = $1 FOR UPDATE', [req.params.numero])).rows[0];
    if (!b) throw introuvable('Bon de commande');
    if (b.statut !== 'BROUILLON') throw new ErreurHttp(409, 'Seul un brouillon se modifie.');
    for (const l of lignes) {
      const q = Number(l.quantite);
      if (!Number.isInteger(q) || q < 0) throw new ErreurHttp(400, 'Chaque quantité est un entier positif.');
      if (q === 0) await db.query('DELETE FROM ligne_bon_commande WHERE bon_id = $1 AND produit_id = $2', [b.id, l.produit_id]);
      else await db.query('UPDATE ligne_bon_commande SET quantite = $3 WHERE bon_id = $1 AND produit_id = $2', [b.id, l.produit_id, q]);
    }
    const reste = (await db.query('SELECT count(*)::int AS n FROM ligne_bon_commande WHERE bon_id = $1', [b.id])).rows[0].n;
    if (!reste) throw new ErreurHttp(400, 'Un bon contient au moins un produit : annulez-le plutôt.');
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a modifié le bon', entite: 'bon_commande', code: b.numero });
    return { numero: b.numero };
  });
  res.json(r);
});

// POST /api/bons/depuis-alertes : un brouillon par fournisseur pour les produits en alerte pas encore commandés
bons.post('/depuis-alertes', peut('stock', 'modifier'), async (req, res) => {
  const crees = await transaction(async (db) => {
    const numeros = await preparerBons(db, { utilisateurId: req.utilisateur.id });
    if (numeros.length) await journaliser(db, { utilisateur: req.utilisateur, action: 'a préparé des bons de commande', entite: 'bon_commande', details: numeros.join(', ') });
    return numeros;
  });
  res.status(201).json({ bons: crees, message: crees.length ? `${crees.length} bons de commande préparés en brouillon.` : 'Tous les produits en alerte sont déjà commandés.' });
});

// PATCH /api/bons/:numero/statut { statut: 'ENVOYE' | 'PAYE' | 'ANNULE' }
bons.patch('/:numero/statut', peut('stock', 'modifier'), async (req, res) => {
  const permis = { BROUILLON: ['ENVOYE', 'ANNULE'], ENVOYE: ['ANNULE'], RECU: ['PAYE'], PAYE: [], ANNULE: [] };
  const statut = req.body?.statut;
  const b = await transaction(async (db) => {
    const r = (await db.query('SELECT id, numero, statut FROM bon_commande WHERE numero = $1 FOR UPDATE', [req.params.numero])).rows[0];
    if (!r) throw introuvable('Bon de commande');
    if (!permis[r.statut]?.includes(statut)) throw new ErreurHttp(409, `Un bon « ${r.statut.toLowerCase()} » ne peut pas passer à « ${String(statut).toLowerCase()} ».`);
    // Payé : la date compte pour la TVA des achats en régime de l'encaissement
    await db.query("UPDATE bon_commande SET statut = $2, date_paiement = CASE WHEN $2 = 'PAYE' THEN aujourdhui() ELSE date_paiement END WHERE id = $1", [r.id, statut]);
    const verbes = { ENVOYE: 'a envoyé le bon au fournisseur', PAYE: 'a payé le bon', ANNULE: 'a annulé le bon' };
    await journaliser(db, { utilisateur: req.utilisateur, action: verbes[statut], entite: 'bon_commande', code: r.numero });
    if (statut === 'ENVOYE') await db.query("UPDATE nour_action SET statut = 'CONFIRMEE', resultat = coalesce(resultat, 'Bons envoyés') WHERE statut = 'PROPOSEE' AND arguments::text LIKE '%' || $1 || '%'", [r.numero]);
    return { numero: r.numero, statut };
  });
  res.json(b);
});

// POST /api/bons/:numero/reception { lignes: [{ produit_id, quantite_recue }] } : tout passe en une transaction
bons.post('/:numero/reception', peut('stock', 'modifier'), async (req, res) => {
  const d = valider(req.body, { lignes: { type: 'liste', requis: true, min: 1 } });
  const r = await transaction(async (db) => {
    const b = (await db.query('SELECT id, numero, statut FROM bon_commande WHERE numero = $1 FOR UPDATE', [req.params.numero])).rows[0];
    if (!b) throw introuvable('Bon de commande');
    if (b.statut !== 'ENVOYE') throw new ErreurHttp(409, 'Seul un bon envoyé au fournisseur se réceptionne.');
    let articles = 0;
    for (const l of d.lignes) {
      const q = Number(l.quantite_recue);
      if (!Number.isInteger(q) || q < 0) throw new ErreurHttp(400, 'Quantité reçue invalide.');
      if (q === 0) continue;
      const ok = await db.query('UPDATE ligne_bon_commande SET quantite_recue = quantite_recue + $3 WHERE bon_id = $1 AND produit_id = $2 RETURNING prix_achat_ht', [b.id, l.produit_id, q]);
      if (!ok.rowCount) throw new ErreurHttp(400, 'Un produit ne figure pas sur ce bon.');
      // Le stock monte, et la fiche produit retient le dernier prix payé : il sert au coût des ventes et à la valeur du stock
      await db.query('UPDATE produit SET stock = stock + $2, prix_achat_ht = $3 WHERE id = $1', [l.produit_id, q, ok.rows[0].prix_achat_ht]);
      await db.query("INSERT INTO mouvement_stock (produit_id, type, quantite, document, utilisateur_id) VALUES ($1, 'ENTREE', $2, $3, $4)", [l.produit_id, q, b.numero, req.utilisateur.id]);
      articles += q;
    }
    const prevenus = await prevenirRetours(db, d.lignes.filter((l) => Number(l.quantite_recue) > 0).map((l) => Number(l.produit_id)));
    const reste = (await db.query('SELECT count(*)::int AS n FROM ligne_bon_commande WHERE bon_id = $1 AND quantite_recue < quantite', [b.id])).rows[0].n;
    // La date de réception (la dernière, si le fournisseur livre en plusieurs fois) : l'achat et sa TVA déductible datent de ce jour
    await db.query(`UPDATE bon_commande SET date_reception = aujourdhui(), statut = CASE WHEN $2 = 0 THEN 'RECU' ELSE statut END WHERE id = $1`, [b.id, reste]);
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a réceptionné le bon', entite: 'bon_commande', code: b.numero, details: `${articles} articles entrés en stock${reste ? `, ${reste} produits encore attendus` : ''}${prevenus ? `, ${prevenus} clients prévenus du retour` : ''}` });
    return { numero: b.numero, statut: reste === 0 ? 'RECU' : 'ENVOYE', articles, produits_attendus: reste };
  });
  viderCache();
  res.json(r);
});

// ------------------------------------------------------------------ inventaires
inventaires.get('/', peut('stock'), async (req, res) => {
  res.json(await tous(
    `SELECT i.numero, i.rayon, i.statut, i.ouvert_le, i.valide_le, u.nom AS cree_par,
            (SELECT count(*) FROM ligne_inventaire l WHERE l.inventaire_id = i.id)::int AS nb,
            (SELECT count(stock_compte) FROM ligne_inventaire l WHERE l.inventaire_id = i.id)::int AS comptes,
            -- un écart d'inventaire se chiffre à ce que les articles ont coûté (prix d'achat)
            (SELECT coalesce(sum((l.stock_compte - l.stock_theorique) * coalesce(p.prix_achat_ht, p.prix_unitaire)), 0) FROM ligne_inventaire l JOIN produit p ON p.id = l.produit_id
              WHERE l.inventaire_id = i.id AND l.stock_compte IS NOT NULL) AS ecart_valeur
       FROM inventaire i LEFT JOIN utilisateur u ON u.id = i.cree_par ORDER BY i.id DESC`,
  ));
});

inventaires.get('/:numero', peut('stock'), async (req, res) => {
  const i = await un('SELECT i.*, u.nom AS cree_par_nom FROM inventaire i LEFT JOIN utilisateur u ON u.id = i.cree_par WHERE i.numero = $1', [req.params.numero]);
  if (!i) throw introuvable('Inventaire');
  i.lignes = await tous(
    `SELECT p.id, p.code, p.designation, p.prix_unitaire, coalesce(p.prix_achat_ht, p.prix_unitaire) AS prix_achat_ht, l.stock_theorique, l.stock_compte, p.stock AS stock_actuel
       FROM ligne_inventaire l JOIN produit p ON p.id = l.produit_id WHERE l.inventaire_id = $1 ORDER BY p.designation`, [i.id],
  );
  res.json(i);
});

// POST /api/inventaires { rayon } : ouvre un comptage avec le stock théorique de chaque produit du rayon
inventaires.post('/', peut('stock', 'modifier'), async (req, res) => {
  const d = valider(req.body, { rayon: { type: 'texte', requis: true, max: 80 } });
  const i = await transaction(async (db) => {
    const ouvert = (await db.query("SELECT numero FROM inventaire WHERE statut = 'EN_COURS' AND rayon = $1", [d.rayon])).rows[0];
    if (ouvert) throw new ErreurHttp(409, `L'inventaire ${ouvert.numero} de ce rayon est déjà en cours.`);
    const r = (await db.query('INSERT INTO inventaire (rayon, cree_par) VALUES ($1, $2) RETURNING id, numero', [d.rayon, req.utilisateur.id])).rows[0];
    const n = await db.query('INSERT INTO ligne_inventaire (inventaire_id, produit_id, stock_theorique) SELECT $1, id, stock FROM produit WHERE rayon = $2 AND NOT archive', [r.id, d.rayon]);
    if (!n.rowCount) throw new ErreurHttp(400, 'Aucun produit dans ce rayon.');
    await journaliser(db, { utilisateur: req.utilisateur, action: "a ouvert l'inventaire", entite: 'stock', code: r.numero, details: d.rayon });
    return r;
  });
  res.status(201).json(i);
});

// PATCH /api/inventaires/:numero/lignes/:code { stock_compte }
inventaires.patch('/:numero/lignes/:code', peut('stock', 'modifier'), async (req, res) => {
  const { stock_compte } = valider(req.body, { stock_compte: { type: 'entier', min: 0 } });
  const r = await un(
    `UPDATE ligne_inventaire l SET stock_compte = $3 FROM inventaire i, produit p
      WHERE i.id = l.inventaire_id AND p.id = l.produit_id AND i.numero = $1 AND p.code = $2 AND i.statut = 'EN_COURS' RETURNING l.stock_theorique, l.stock_compte`,
    [req.params.numero, req.params.code, stock_compte ?? null],
  );
  if (!r) throw new ErreurHttp(409, 'Inventaire clos ou produit absent de l’inventaire.');
  res.json(r);
});

// POST /api/inventaires/:numero/valider : chaque écart devient un ajustement de stock
inventaires.post('/:numero/valider', peut('stock', 'modifier'), async (req, res) => {
  const r = await transaction(async (db) => {
    const i = (await db.query("SELECT id, numero FROM inventaire WHERE numero = $1 AND statut = 'EN_COURS' FOR UPDATE", [req.params.numero])).rows[0];
    if (!i) throw new ErreurHttp(409, 'Cet inventaire n’est pas en cours.');
    const ecarts = (await db.query(
      'SELECT produit_id, stock_compte - stock_theorique AS ecart FROM ligne_inventaire WHERE inventaire_id = $1 AND stock_compte IS NOT NULL AND stock_compte <> stock_theorique', [i.id],
    )).rows;
    for (const e of ecarts) {
      await db.query('UPDATE produit SET stock = greatest(stock + $2, 0) WHERE id = $1', [e.produit_id, e.ecart]);
      await db.query("INSERT INTO mouvement_stock (produit_id, type, quantite, document, utilisateur_id) VALUES ($1, 'AJUSTEMENT', $2, $3, $4)", [e.produit_id, e.ecart, i.numero, req.utilisateur.id]);
    }
    await surveillerStock(db, ecarts.filter((e) => e.ecart < 0).map((e) => e.produit_id), { cause: `l’inventaire ${i.numero}` });
    await prevenirRetours(db, ecarts.filter((e) => e.ecart > 0).map((e) => e.produit_id));
    await db.query("UPDATE inventaire SET statut = 'VALIDE', valide_le = maintenant() WHERE id = $1", [i.id]);
    await journaliser(db, { utilisateur: req.utilisateur, action: "a validé l'inventaire", entite: 'stock', code: i.numero, details: `${ecarts.length} ajustements` });
    return { numero: i.numero, ajustements: ecarts.length };
  });
  viderCache();
  res.json(r);
});
