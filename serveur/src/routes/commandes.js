// Commandes (équipe) : liste filtrée, détail, création au comptoir, changement de statut, préparation.
import { Router } from 'express';
import { tous, un, transaction } from '../db.js';
import { aLeDroit, peut } from '../droits.js';
import { ErreurHttp, interdit, introuvable, valider } from '../utils/erreurs.js';
import { creerCommande, remplacerLignes, changerStatut, DROIT_POUR } from '../services/commandes.js';
import { journaliser } from '../services/suivi.js';
import { pdfBonLivraison, pdfBonCommandeClient, pdfBonsPreparation } from '../services/pdf.js';

const router = Router();
const STATUTS = ['BROUILLON', 'NOUVELLE', 'CONFIRMEE', 'EN_PREPARATION', 'EXPEDIEE', 'LIVREE', 'ANNULEE'];

// GET /api/commandes?statut=NOUVELLE&canal=WEB&condition=T30&q=lycée&du=2026-10-01&au=2026-11-05&page=1
router.get('/', peut('commandes'), async (req, res) => {
  const conditions = ['TRUE'];
  const valeurs = [];
  const ajouter = (sql, v) => { valeurs.push(v); conditions.push(sql.replaceAll('?', `$${valeurs.length}`)); };
  if (req.query.canal) ajouter('v.canal = ?', req.query.canal);
  if (req.query.condition) ajouter('v.condition = ?', req.query.condition);
  if (req.query.client) ajouter('v.client_code = ?', req.query.client);
  if (req.query.q) ajouter("(v.numero ILIKE '%' || ? || '%' OR v.client_nom ILIKE '%' || ? || '%' OR v.client_ville ILIKE '%' || ? || '%')", req.query.q);
  if (req.query.du) ajouter('v.date_commande >= ?::date', req.query.du);
  if (req.query.au) ajouter("v.date_commande < ?::date + 1", req.query.au);
  const sansStatut = conditions.join(' AND ');
  // Les compteurs des onglets ignorent le filtre de statut
  const parStatut = await tous(`SELECT v.statut, count(*)::int AS n FROM v_commande v WHERE ${sansStatut} GROUP BY v.statut`, valeurs);
  if (req.query.statut && STATUTS.includes(req.query.statut)) ajouter('v.statut = ?', req.query.statut);
  const where = conditions.join(' AND ');
  const page = Math.max(Number(req.query.page) || 1, 1);
  const parPage = Math.min(Number(req.query.par) || 20, 100);
  const [{ total }] = await tous(`SELECT count(*)::int AS total FROM v_commande v WHERE ${where}`, valeurs);
  const commandes = await tous(
    `SELECT v.id, v.numero, v.date_commande, v.canal, v.client_code, v.client_nom, v.client_ville, v.nb_produits, v.nb_articles, v.total_ttc,
            v.condition, v.statut, f.numero AS facture, f.date_echeance
       FROM v_commande_ttc v LEFT JOIN facture f ON f.commande_id = v.id
      WHERE ${where} ORDER BY v.date_commande DESC LIMIT ${parPage} OFFSET ${(page - 1) * parPage}`, valeurs,
  );
  res.json({ total, page, parPage, commandes, parStatut: Object.fromEntries(parStatut.map((s) => [s.statut, s.n])) });
});

// GET /api/commandes/bons-preparation.pdf?numeros=Com-001190,Com-001191 : les bons de préparation, une commande par page.
// Sans numéros : toutes les commandes confirmées ou en préparation (la tournée du jour), les plus anciennes d'abord.
// (déclarée avant /:numero, sinon Express prendrait « bons-preparation.pdf » pour un numéro de commande)
router.get('/bons-preparation.pdf', peut('commandes'), async (req, res) => {
  const demandes = String(req.query.numeros ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const numeros = demandes.length
    ? demandes
    : (await tous("SELECT numero FROM commande WHERE statut IN ('CONFIRMEE', 'EN_PREPARATION') ORDER BY date_commande")).map((c) => c.numero);
  await pdfBonsPreparation(res, numeros, `bons-preparation-${numeros.length}`);
});

router.get('/:numero', peut('commandes'), async (req, res) => {
  const c = await un(
    `SELECT v.*, c.adresse_livraison, c.date_livraison_prevue, c.note, cl.telephone, cl.email, cl.contact, cl.compte_pro, cl.plafond_encours,
            u.nom AS cree_par, f.numero AS facture, f.date_echeance, vf.statut AS facture_statut, vf.reste
       FROM v_commande_ttc v JOIN commande c ON c.id = v.id JOIN client cl ON cl.id = v.client_id
       LEFT JOIN utilisateur u ON u.id = c.cree_par LEFT JOIN facture f ON f.commande_id = c.id LEFT JOIN v_facture vf ON vf.id = f.id
      WHERE v.numero = $1`, [req.params.numero],
  );
  if (!c) throw introuvable('Commande');
  [c.lignes, c.historique] = await Promise.all([
    tous(
      `SELECT p.id, p.code, p.designation, p.image, p.rayon, l.prix_unitaire_ht AS prix_unitaire, l.taux_tva, l.quantite, l.prepare, s.stock, s.disponible, s.vendable,
              round(l.quantite * l.prix_unitaire_ht, 2) AS total_ht, -- le prix du jour de la commande, pas celui du catalogue aujourd'hui
              -- Ce qui manque pour passer à l'étape suivante : confirmer (stock libre) ou expédier (stock du magasin)
              CASE WHEN $2 = 'BROUILLON' THEN greatest(l.quantite - s.libre, 0)
                   WHEN $2 = 'NOUVELLE' THEN least(greatest(-s.libre, 0), l.quantite)
                   WHEN $2 IN ('CONFIRMEE', 'EN_PREPARATION') THEN greatest(l.quantite - s.stock, 0)
                   ELSE 0 END::int AS manque
         FROM ligne_commande l JOIN produit p ON p.id = l.produit_id JOIN v_stock s ON s.id = p.id
        WHERE l.commande_id = $1 ORDER BY p.rayon, p.designation`, [c.id, c.statut]),
    tous('SELECT date_action, acteur, action, details FROM journal WHERE entite = $1 AND entite_code = $2 ORDER BY date_action', ['commande', c.numero]),
  ]);
  res.json(c);
});

const REGLES = {
  client_id: { type: 'entier', requis: true, message: 'Choisissez le client.' },
  condition: { type: 'choix', valeurs: ['LIV', 'T30'], defaut: 'LIV' },
  lignes: { type: 'liste', requis: true, min: 1, message: 'Ajoutez au moins un produit.' },
  note: { type: 'texte', max: 500 },
  confirmer: { type: 'booleen', defaut: false },
  forcer: { type: 'booleen', defaut: false }, // confirmer malgré un stock insuffisant (le magasin est prévenu)
};

// POST /api/commandes : commande au comptoir, en brouillon ou confirmée tout de suite
router.post('/', peut('commandes', 'modifier'), async (req, res) => {
  const d = valider(req.body, REGLES);
  const resultat = await transaction(async (db) => {
    const lignes = d.lignes.map((l) => ({ produitId: Number(l.produit_id), quantite: Number(l.quantite) }));
    const commande = await creerCommande(db, { clientId: d.client_id, condition: d.condition, canal: 'COMPTOIR', statut: 'BROUILLON', lignes, note: d.note, creePar: req.utilisateur.id });
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a créé la commande au comptoir', entite: 'commande', code: commande.numero });
    if (d.confirmer) await changerStatut(db, commande.numero, 'CONFIRMEE', req.utilisateur, { forcer: d.forcer });
    return commande;
  });
  res.status(201).json(resultat);
});

// PUT /api/commandes/:numero : modifier un brouillon ou une commande pas encore confirmée
router.put('/:numero', peut('commandes', 'modifier'), async (req, res) => {
  const d = valider(req.body, REGLES);
  const r = await transaction(async (db) => {
    const c = (await db.query('SELECT id, numero, statut FROM commande WHERE numero = $1 FOR UPDATE', [req.params.numero])).rows[0];
    if (!c) throw introuvable('Commande');
    if (!['BROUILLON', 'NOUVELLE'].includes(c.statut)) throw new ErreurHttp(409, 'Seule une commande non confirmée se modifie.');
    const remise = (await db.query('SELECT remise_speciale FROM client WHERE id = $1', [d.client_id])).rows[0]?.remise_speciale ?? 0;
    await db.query('UPDATE commande SET client_id = $2, condition = $3, note = $4, remise_appliquee = $5 WHERE id = $1', [c.id, d.client_id, d.condition, d.note, remise]);
    await remplacerLignes(db, c.id, d.lignes.map((l) => ({ produitId: Number(l.produit_id), quantite: Number(l.quantite) })));
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a modifié la commande', entite: 'commande', code: c.numero });
    return { numero: c.numero };
  });
  res.json(r);
});

// PATCH /api/commandes/:numero/statut { statut: 'CONFIRMEE' | 'EN_PREPARATION' | 'EXPEDIEE' | 'LIVREE' | 'ANNULEE', ... }
router.patch('/:numero/statut', async (req, res) => {
  const { statut, motif, forcer, toutPreparer, paiement } = req.body ?? {};
  if (!STATUTS.includes(statut)) throw new ErreurHttp(400, 'Statut inconnu.');
  if (!aLeDroit(req.utilisateur.role, 'commandes', DROIT_POUR[statut] ?? 'modifier')) throw interdit();
  const r = await transaction((db) => changerStatut(db, req.params.numero, statut, req.utilisateur, { motif, forcer, toutPreparer, paiement }));
  res.json(r);
});

// PATCH /api/commandes/:numero/lignes/:code { prepare: true } : la préparation, ligne par ligne
router.patch('/:numero/lignes/:code', peut('commandes', 'preparer'), async (req, res) => {
  const r = await un(
    `UPDATE ligne_commande l SET prepare = $3 FROM commande c, produit p
      WHERE c.id = l.commande_id AND p.id = l.produit_id AND c.numero = $1 AND p.code = $2 AND c.statut IN ('CONFIRMEE', 'EN_PREPARATION')
      RETURNING l.prepare`, [req.params.numero, req.params.code, req.body?.prepare !== false],
  );
  if (!r) throw new ErreurHttp(409, 'Cette ligne ne peut pas être préparée (commande non confirmée ?).');
  res.json(r);
});

// Les documents d'une commande : bon de commande (avec les prix), bon de préparation (pour le magasin), bon de livraison (sans prix)
router.get('/:numero/bon-commande.pdf', peut('commandes'), async (req, res) => {
  await pdfBonCommandeClient(res, req.params.numero);
});

router.get('/:numero/bon-preparation.pdf', peut('commandes'), async (req, res) => {
  await pdfBonsPreparation(res, [req.params.numero], `Preparation-${req.params.numero}`);
});

router.get('/:numero/bon-livraison.pdf', peut('commandes'), async (req, res) => {
  await pdfBonLivraison(res, req.params.numero);
});

export default router;
