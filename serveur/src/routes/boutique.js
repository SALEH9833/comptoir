// La boutique en ligne, ouverte à tous : catalogue, commande, suivi, demande de compte pro.
import { Router } from 'express';
import { pool, tous, un, transaction } from '../db.js';
import { ErreurHttp, conflit, introuvable, valider } from '../utils/erreurs.js';
import { clientOptionnel } from '../middleware/auth.js';
import { creerCommande, annoncerCommandeWeb, VERBES } from '../services/commandes.js';
import { manquesDe, surveillerStock } from '../services/stock.js';
import { SEUIL_CONFIANCE, chercher, lireQuantite, viderCache } from '../services/catalogue.js';
import { journaliser, notifier, parametre } from '../services/suivi.js';
import { limite } from '../middleware/limite.js';
import { envoyer, modeles } from '../services/emails.js';

const router = Router();

const COLONNES_PRODUIT = `p.id, p.code, p.designation, p.famille, f.libelle AS famille_libelle, p.rayon, p.image, p.description,
  p.prix_unitaire, p.taux_tva, round(p.prix_unitaire * (1 + p.taux_tva / 100), 2) AS prix_ttc, s.vendable AS disponible, p.retour_prevu`;

// Ce qu'un visiteur voit d'un produit trouvé par la recherche (sans le stock physique ni le seuil d'alerte)
const PUBLIC = ({ code, designation, famille, rayon, image, prix_ttc, disponible }) => ({ code, designation, famille, rayon, image, prix_ttc, disponible });

// GET /api/boutique/infos : la date du jour de la boutique et les règles de livraison (bandeaux, fiche produit, bon de commande)
router.get('/infos', async (req, res) => {
  const jour = await un("SELECT aujourdhui() AS aujourdhui, aujourdhui() + 2 AS livraison_prevue");
  const fraisHt = Number(await parametre(pool, 'frais_livraison_ht', '25'));
  res.json({
    ...jour,
    frais_livraison_ttc: Math.round(fraisHt * 120) / 100, // les frais sont enregistrés hors taxes, la boutique affiche du TTC
    livraison_offerte_des_ttc: Number(await parametre(pool, 'livraison_offerte_des_ttc', '500')),
    // Les langues proposées par la boutique (Équipe › Paramètres › Nour) ; le français est toujours là
    langues: ['fr', ...String(await parametre(pool, 'nour_langues', 'fr,ar,en')).split(',').filter((l) => l === 'ar' || l === 'en')],
  });
});

// GET /api/boutique/rayons : les familles et leurs rayons, pour le menu du catalogue
router.get('/rayons', async (req, res) => {
  res.json(await tous(
    `SELECT f.code AS famille, f.libelle, json_agg(json_build_object('rayon', r.rayon, 'nombre', r.n) ORDER BY r.rayon) AS rayons, sum(r.n)::int AS nombre
       FROM famille f
       JOIN (SELECT famille, rayon, count(*) AS n FROM produit WHERE NOT archive GROUP BY famille, rayon) r ON r.famille = f.code
      GROUP BY f.code, f.libelle ORDER BY nombre DESC`,
  ));
});

// GET /api/boutique/produits?famille=PA&rayon=Cahiers&q=96 pages&tri=prix&page=1
// Les filtres s'ajoutent un par un à la requête, toujours avec des paramètres $n.
router.get('/produits', async (req, res) => {
  const conditions = ['NOT p.archive'];
  const valeurs = [];
  const ajouter = (sql, valeur) => { valeurs.push(valeur); conditions.push(sql.replace('?', `$${valeurs.length}`)); };
  if (req.query.famille) ajouter('p.famille = ?', req.query.famille);
  if (req.query.rayon) ajouter('p.rayon = ?', req.query.rayon);
  if (req.query.dispo === '1') conditions.push('s.vendable > 0');
  // Les produits d'une liste précise (Ma liste rafraîchit ses prix et ses stocks) : ?codes=Pr-000021,Pr-000031
  if (req.query.codes) ajouter('p.code = ANY(?::text[])', String(req.query.codes).split(',').slice(0, 100));
  // Prix TTC minimum et maximum (le filtre « Prix » du catalogue)
  if (req.query.min) ajouter('round(p.prix_unitaire * (1 + p.taux_tva / 100), 2) >= ?', Number(req.query.min) || 0);
  if (req.query.max) ajouter('round(p.prix_unitaire * (1 + p.taux_tva / 100), 2) <= ?', Number(req.query.max) || 0);
  let pertinence = null;
  if (req.query.q) {
    const trouves = await chercher(req.query.q, 60);
    ajouter('p.id = ANY(?::int[])', trouves.map((t) => t.id));
    pertinence = `array_position($${valeurs.length}::int[], p.id)`; // les plus proches de la recherche d'abord
  }
  const ordres = { prix: 'p.prix_unitaire', 'prix-desc': 'p.prix_unitaire DESC', nom: 'p.designation', populaire: 'ventes DESC, p.designation', nouveautes: 'p.cree_le DESC, p.id DESC' };
  const ordre = ordres[req.query.tri] ?? pertinence ?? ordres.populaire;
  const parPage = Math.min(Number(req.query.par) || 24, 60);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const where = conditions.join(' AND ');

  const [{ total }] = await tous(`SELECT count(*)::int AS total FROM produit p JOIN v_stock s ON s.id = p.id WHERE ${where}`, valeurs);
  const produits = await tous(
    `SELECT ${COLONNES_PRODUIT}, (SELECT count(*) FROM ligne_commande l WHERE l.produit_id = p.id) AS ventes
       FROM produit p JOIN v_stock s ON s.id = p.id JOIN famille f ON f.code = p.famille
      WHERE ${where} ORDER BY ${ordre} LIMIT ${parPage} OFFSET ${(page - 1) * parPage}`,
    valeurs,
  );
  res.json({ total, page, parPage, produits });
});

// GET /api/boutique/liste-exemple : la liste de démonstration de l'accueil (la photo de la liste de Yasmine, lue par Nour)
router.get('/liste-exemple', async (req, res) => {
  const liste = await un("SELECT id, titre, sous_titre, cree_le FROM liste WHERE source = 'PHOTO' ORDER BY id LIMIT 1");
  if (!liste) return res.json(null);
  liste.lignes = await tous(
    `SELECT l.texte_saisi AS texte, l.quantite, p.code, p.designation, p.image, s.vendable AS disponible, round(p.prix_unitaire * (1 + p.taux_tva / 100), 2) AS prix_ttc
       FROM ligne_liste l LEFT JOIN produit p ON p.id = l.produit_id LEFT JOIN v_stock s ON s.id = p.id
      WHERE l.liste_id = $1 ORDER BY l.position`, [liste.id],
  );
  // Pour une ligne introuvable, deux produits qui s'en approchent
  for (const l of liste.lignes) if (!l.code) l.alternatives = (await chercher(l.texte.replace(/^\d+\s*/, ''), 2)).map(PUBLIC);
  res.json(liste);
});

// POST /api/boutique/lignes { texte: '2 gommes\n1 règle 30 cm' } : chaque ligne tapée devient un produit (ou deux pistes)
router.post('/lignes', limite({ max: 60, minutes: 10 }), async (req, res) => {
  const { texte } = valider(req.body, { texte: { type: 'texte', requis: true, max: 2000, message: 'Écrivez au moins un article.' } });
  const lignes = texte.split(/\n+/).map((l) => l.trim()).filter(Boolean).slice(0, 40);
  const resultat = [];
  for (const ligne of lignes) {
    const { quantite, texte: cherche } = lireQuantite(ligne);
    const trouves = await chercher(cherche, 3);
    const produit = trouves[0]?.score >= SEUIL_CONFIANCE ? trouves[0] : null;
    resultat.push({
      texte: ligne, quantite,
      produit: produit && PUBLIC(produit),
      alternatives: trouves.filter((t) => t !== produit).slice(0, 2).map(PUBLIC),
    });
  }
  res.json(resultat);
});

// GET /api/boutique/produits/Pr-000021
router.get('/produits/:code', async (req, res) => {
  const p = await un(
    `SELECT ${COLONNES_PRODUIT} FROM produit p JOIN v_stock s ON s.id = p.id JOIN famille f ON f.code = p.famille
      WHERE p.code = $1 AND NOT p.archive`, [req.params.code],
  );
  if (!p) throw introuvable('Produit');
  // « Souvent ajoutés avec » : les produits qui reviennent le plus souvent dans les mêmes commandes que celui-ci
  p.ensemble = await tous(
    `WITH ensemble AS (
       SELECT b.produit_id, count(*) AS fois FROM ligne_commande a
         JOIN ligne_commande b ON b.commande_id = a.commande_id AND b.produit_id <> a.produit_id
        WHERE a.produit_id = $1 GROUP BY b.produit_id)
     SELECT ${COLONNES_PRODUIT}, e.fois FROM ensemble e
       JOIN produit p ON p.id = e.produit_id JOIN v_stock s ON s.id = p.id JOIN famille f ON f.code = p.famille
      WHERE NOT p.archive ORDER BY e.fois DESC, p.designation LIMIT 4`,
    [p.id],
  );
  // Le même rayon, du plus vendu au moins vendu (pour un produit encore jamais commandé)
  p.similaires = await tous(
    `SELECT ${COLONNES_PRODUIT} FROM produit p JOIN v_stock s ON s.id = p.id JOIN famille f ON f.code = p.famille
      WHERE p.rayon = $1 AND p.id <> $2 AND NOT p.archive ORDER BY (SELECT count(*) FROM ligne_commande l WHERE l.produit_id = p.id) DESC LIMIT 4`,
    [p.rayon, p.id],
  );
  res.json(p);
});

// POST /api/boutique/produits/Pr-000038/alerte { email } : « M'avertir » quand un produit en rupture revient
router.post('/produits/:code/alerte', limite({ max: 20, minutes: 15 }), clientOptionnel, async (req, res) => {
  const { email } = valider(req.body, { email: { type: 'email', requis: true, message: 'Indiquez une adresse e-mail valide.' } });
  const p = await un('SELECT id, designation, retour_prevu FROM produit WHERE code = $1 AND NOT archive', [req.params.code]);
  if (!p) throw introuvable('Produit');
  await un('INSERT INTO alerte_retour (produit_id, email) VALUES ($1, lower($2)) ON CONFLICT (produit_id, email) DO UPDATE SET prevenu_le = NULL RETURNING id', [p.id, email]);
  res.status(201).json({ message: `C’est noté. Nous vous écrirons à ${email} dès le retour du produit.` });
});

// POST /api/boutique/commandes : le bon de commande de la boutique
router.post('/commandes', clientOptionnel, async (req, res) => {
  const d = valider(req.body, {
    lignes: { type: 'liste', requis: true, min: 1, message: 'Votre liste est vide.' },
    condition: { type: 'choix', valeurs: ['LIV', 'T30'], defaut: 'LIV' },
    note: { type: 'texte', max: 500 },
    liste_id: { type: 'entier' },
  });
  const coord = valider(req.body.client ?? {}, {
    nom: { type: 'texte', requis: true, max: 120 },
    telephone: { type: 'texte', requis: true, motif: /^[+\d\s.-]{9,}$/, message: 'Numéro de téléphone invalide.' },
    email: { type: 'email' },
    rue: { type: 'texte', requis: true, max: 160 },
    code_postal: { type: 'texte', max: 10 },
    ville: { type: 'texte', requis: true, max: 80 },
  });

  const resultat = await transaction(async (db) => {
    // Le client : celui qui est connecté, sinon on le retrouve par son e-mail, sinon on le crée.
    let client = null;
    if (req.client) client = (await db.query('SELECT id, email, compte_pro FROM client WHERE id = $1', [req.client.id])).rows[0];
    if (!client && coord.email) client = (await db.query('SELECT id, email, compte_pro FROM client WHERE lower(email) = lower($1)', [coord.email])).rows[0];
    if (!client) {
      client = (await db.query(
        `INSERT INTO client (nom, telephone, email, rue, code_postal, ville, type_client, origine) VALUES ($1, $2, $3, $4, $5, $6, 'PA', 'BOUTIQUE') RETURNING id, email, compte_pro`,
        [coord.nom, coord.telephone, coord.email, coord.rue, coord.code_postal, coord.ville],
      )).rows[0];
    }
    if (d.condition === 'T30' && !client.compte_pro) throw new ErreurHttp(400, 'Le paiement à 30 jours est réservé aux comptes professionnels.');

    const produits = (await db.query('SELECT id, code FROM produit WHERE code = ANY($1::text[])', [d.lignes.map((l) => l.code)])).rows;
    const idDe = Object.fromEntries(produits.map((p) => [p.code, p.id]));
    const lignes = d.lignes.map((l) => ({ produitId: idDe[l.code], quantite: Number(l.quantite) }));
    if (lignes.some((l) => !l.produitId)) throw new ErreurHttp(400, 'Un produit de votre liste n’existe plus.');

    // Le stock : on ne promet pas ce que le magasin n'a plus (les produits restent verrouillés jusqu'à la fin de la transaction).
    const quantites = new Map();
    for (const l of lignes) quantites.set(l.produitId, (quantites.get(l.produitId) ?? 0) + l.quantite);
    const manques = await manquesDe(db, quantites);
    if (manques.length) {
      throw conflit(manques.length > 1
        ? `${manques.length} articles de votre liste ne sont plus disponibles en quantité suffisante.`
        : `${manques[0].designation} : ${manques[0].disponible ? `il n’en reste que ${manques[0].disponible}` : 'il n’en reste plus'}.`, { manques });
    }

    const adresse = [coord.rue, `${coord.code_postal ?? ''} ${coord.ville}`.trim()].join(', ');
    const commande = await creerCommande(db, { clientId: client.id, condition: d.condition, canal: 'WEB', statut: 'NOUVELLE', lignes, adresse, note: d.note });
    if (d.liste_id) await db.query('UPDATE liste SET commande_id = $1 WHERE id = $2', [commande.id, d.liste_id]);
    await surveillerStock(db, [...quantites.keys()], { cause: `la commande web ${commande.numero}` });
    return annoncerCommandeWeb(db, commande.id, client.email ?? coord.email);
  });
  viderCache();
  res.status(201).json(resultat);
});

// GET /api/boutique/suivi?numero=Com-001206&telephone=0612345678 : sans compte, le numéro et le téléphone suffisent
router.get('/suivi', clientOptionnel, async (req, res) => {
  const numero = String(req.query.numero ?? '').trim();
  const tel = String(req.query.telephone ?? '').replace(/\D/g, '').replace(/^212/, '0');
  const c = await un(
    `SELECT v.*, c.date_livraison_prevue, c.adresse_livraison, c.client_id, cl.telephone, f.numero AS facture, f.date_echeance, vf.statut AS facture_statut
       FROM v_commande_ttc v JOIN commande c ON c.id = v.id JOIN client cl ON cl.id = c.client_id
       LEFT JOIN facture f ON f.commande_id = c.id LEFT JOIN v_facture vf ON vf.id = f.id WHERE v.numero = $1`, [numero],
  );
  const autorise = c && (req.client?.id === c.client_id || (tel.length >= 9 && String(c.telephone ?? '').replace(/\D/g, '').endsWith(tel.slice(-9))));
  if (!autorise) throw new ErreurHttp(404, 'Aucune commande ne correspond à ce numéro et ce téléphone.');
  c.lignes = await tous(
    `SELECT p.code, p.designation, p.image, l.quantite, round(l.prix_unitaire_ht * (1 + l.taux_tva / 100) * (100 - $2) / 100.0 * l.quantite, 2) AS total_ttc
       FROM ligne_commande l JOIN produit p ON p.id = l.produit_id WHERE l.commande_id = $1 ORDER BY p.designation`, [c.id, c.remise_appliquee],
  );
  // Les étapes datées, relues dans le journal : { statut: 'CONFIRMEE', date: … }
  const statutDe = Object.fromEntries(Object.entries(VERBES).map(([statut, verbe]) => [verbe, statut]));
  statutDe['a créé la commande au comptoir'] = 'NOUVELLE';
  c.etapes = (await tous(
    `SELECT action, date_action FROM journal WHERE entite = 'commande' AND entite_code = $1 ORDER BY date_action`, [numero],
  )).filter((e) => statutDe[e.action]).map((e) => ({ statut: statutDe[e.action], date: e.date_action }));
  delete c.telephone;
  res.json(c);
});

// POST /api/boutique/demandes-pro : la page « Professionnels »
router.post('/demandes-pro', async (req, res) => {
  const d = valider(req.body, {
    type_etablissement: { type: 'texte', requis: true, max: 40 },
    raison_sociale: { type: 'texte', requis: true, max: 160 },
    ice: { type: 'texte', motif: /^\d{15}$/, message: "L'ICE compte 15 chiffres." },
    ville: { type: 'texte', requis: true, max: 80 },
    contact: { type: 'texte', requis: true, max: 120 },
    fonction: { type: 'texte', max: 80 },
    telephone: { type: 'texte', requis: true, max: 30 },
    email: { type: 'email', requis: true },
    volume_annuel: { type: 'texte', max: 60 },
    message: { type: 'texte', max: 1000 },
  });
  const demande = await transaction(async (db) => {
    const r = (await db.query(
      `INSERT INTO demande_pro (type_etablissement, raison_sociale, ice, ville, contact, fonction, telephone, email, volume_annuel, message)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
      [d.type_etablissement, d.raison_sociale, d.ice, d.ville, d.contact, d.fonction, d.telephone, d.email, d.volume_annuel, d.message],
    )).rows[0];
    await notifier(db, { type: 'DEMANDE_PRO', titre: 'Demande de compte professionnel', texte: `${d.raison_sociale}, ${d.ville}`, lien: `/equipe/clients/nouveau?demande=${r.id}` });
    await journaliser(db, { acteur: 'Boutique', action: 'a reçu une demande de compte pro', entite: 'client', details: d.raison_sociale });
    await envoyer(db, { a: d.email, ...modeles.demandePro(d.raison_sociale) });
    return r;
  });
  res.status(201).json({ id: demande.id, message: 'Demande reçue. Sara vous appelle sous deux jours ouvrés.' });
});

export default router;
