// Factures, paiements, relances et avoirs.
import { Router } from 'express';
import { tous, un, transaction } from '../db.js';
import { peut } from '../droits.js';
import { ErreurHttp, introuvable, valider } from '../utils/erreurs.js';
import { journaliser } from '../services/suivi.js';
import { envoyer, modeles } from '../services/emails.js';
import { pdfFacture, pdfAvoir } from '../services/pdf.js';
import { mad } from '../utils/format.js';

export const factures = Router();
export const avoirs = Router();

// GET /api/factures?statut=EN_RETARD&q=&page= ; « A_SUIVRE » = émises, partielles et en retard
factures.get('/', peut('factures'), async (req, res) => {
  const conditions = ['TRUE'];
  const valeurs = [];
  const ajouter = (sql, v) => { valeurs.push(v); conditions.push(sql.replaceAll('?', `$${valeurs.length}`)); };
  if (req.query.q) ajouter("(numero ILIKE '%' || ? || '%' OR client_nom ILIKE '%' || ? || '%' OR commande_numero ILIKE '%' || ? || '%')", req.query.q);
  if (req.query.client) ajouter('client_code = ?', req.query.client);
  if (req.query.statut === 'A_SUIVRE') conditions.push("statut IN ('EMISE', 'PARTIELLE', 'EN_RETARD')");
  else if (req.query.statut) ajouter('statut = ?', req.query.statut);
  const where = conditions.join(' AND ');
  const ordre = req.query.statut === 'PAYEE' || !req.query.statut ? 'date_facture DESC, id DESC' : 'date_echeance, id';
  const page = Math.max(Number(req.query.page) || 1, 1);
  const parPage = Math.min(Number(req.query.par) || 20, 100);
  const [{ total }] = await tous(`SELECT count(*)::int AS total FROM v_facture WHERE ${where}`, valeurs);
  const lignes = await tous(`SELECT * FROM v_facture WHERE ${where} ORDER BY ${ordre} LIMIT ${parPage} OFFSET ${(page - 1) * parPage}`, valeurs);
  const resume = await un(
    `SELECT sum(reste) FILTER (WHERE statut IN ('EMISE', 'PARTIELLE', 'EN_RETARD')) AS encours,
            sum(reste) FILTER (WHERE statut IN ('EMISE', 'PARTIELLE')) AS a_echoir,
            sum(reste) FILTER (WHERE statut = 'EN_RETARD' AND jours_retard BETWEEN 1 AND 30) AS r1_30,
            sum(reste) FILTER (WHERE statut = 'EN_RETARD' AND jours_retard BETWEEN 31 AND 60) AS r31_60,
            sum(reste) FILTER (WHERE statut = 'EN_RETARD' AND jours_retard > 60) AS r60,
            sum(reste) FILTER (WHERE statut = 'EN_RETARD') AS retard,
            count(*) FILTER (WHERE statut = 'EN_RETARD') AS nb_retard,
            max(jours_retard) FILTER (WHERE statut = 'EN_RETARD') AS retard_max
       FROM v_facture`,
  );
  const parStatut = await tous('SELECT statut, count(*)::int AS n FROM v_facture GROUP BY statut');
  resume.par_statut = Object.fromEntries(parStatut.map((s) => [s.statut, s.n]));
  res.json({ total, page, parPage, factures: lignes, resume });
});

factures.get('/:numero', peut('factures'), async (req, res) => {
  const f = await un('SELECT * FROM v_facture WHERE numero = $1', [req.params.numero]);
  if (!f) throw introuvable('Facture');
  [f.paiements, f.avoirs, f.lignes] = await Promise.all([
    tous('SELECT p.date_paiement, p.montant, p.mode, p.reference, u.nom AS saisi_par FROM paiement p LEFT JOIN utilisateur u ON u.id = p.saisi_par WHERE p.facture_id = $1 ORDER BY p.date_paiement', [f.id]),
    tous('SELECT numero, date_avoir, motif, montant_ttc, remboursement FROM avoir WHERE facture_id = $1 ORDER BY id', [f.id]),
    tous(
      `SELECT p.id, p.code, p.designation, l.quantite, l.prix_unitaire_ht AS prix_unitaire, l.taux_tva,
              round(l.prix_unitaire_ht * (100 - c.remise_appliquee) / 100.0, 2) AS prix_net_ht,
              coalesce((SELECT sum(la.quantite) FROM ligne_avoir la JOIN avoir a ON a.id = la.avoir_id WHERE a.facture_id = $2 AND la.produit_id = p.id), 0)::int AS deja_repris
         FROM ligne_commande l JOIN produit p ON p.id = l.produit_id JOIN commande c ON c.id = l.commande_id
        WHERE l.commande_id = $1 ORDER BY p.id`, [f.commande_id, f.id]),
  ]);
  res.json(f);
});

factures.get('/:numero/pdf', peut('factures'), async (req, res) => {
  await pdfFacture(res, req.params.numero);
});

// POST /api/factures/:numero/paiements { montant, mode, reference }
factures.post('/:numero/paiements', peut('factures', 'modifier'), async (req, res) => {
  const d = valider(req.body, {
    montant: { type: 'nombre', requis: true, min: 0.01 },
    mode: { type: 'choix', requis: true, valeurs: ['ESPECES', 'CHEQUE', 'VIREMENT', 'CARTE', 'EFFET'] },
    reference: { type: 'texte', max: 120 },
    date_paiement: { type: 'date' },
  });
  const r = await transaction(async (db) => {
    const f = (await db.query('SELECT vf.*, cl.email FROM v_facture vf JOIN client cl ON cl.id = vf.client_id WHERE vf.numero = $1', [req.params.numero])).rows[0];
    if (!f) throw introuvable('Facture');
    if (d.montant > f.reste + 0.001) throw new ErreurHttp(400, `Le montant dépasse le reste à payer (${mad(f.reste)} MAD).`);
    await db.query(
      'INSERT INTO paiement (facture_id, date_paiement, montant, mode, reference, saisi_par) VALUES ($1, coalesce($2::date, aujourdhui()), $3, $4, $5, $6)',
      [f.id, d.date_paiement, d.montant, d.mode, d.reference, req.utilisateur.id],
    );
    const apres = (await db.query('SELECT * FROM v_facture WHERE id = $1', [f.id])).rows[0];
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a enregistré un paiement', entite: 'facture', code: f.numero, details: `${f.client_nom}, ${mad(d.montant)} MAD` });
    await envoyer(db, { a: f.email, ...modeles.recuPaiement(apres, d), code: f.numero });
    return apres;
  });
  res.status(201).json(r);
});

// POST /api/factures/relances : relancer d'un coup toutes les factures en retard (clients avec e-mail)
factures.post('/relances', peut('factures', 'modifier'), async (req, res) => {
  const r = await transaction(async (db) => {
    const liste = (await db.query("SELECT vf.*, cl.email FROM v_facture vf JOIN client cl ON cl.id = vf.client_id WHERE vf.statut = 'EN_RETARD'")).rows;
    const avecEmail = liste.filter((f) => f.email);
    for (const f of avecEmail) await envoyer(db, { a: f.email, ...modeles.relance(f), code: f.numero });
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a relancé les factures en retard', entite: 'facture', details: `${avecEmail.length} e-mails` });
    return { envoyees: avecEmail.length, sans_email: liste.filter((f) => !f.email).map((f) => ({ numero: f.numero, client_nom: f.client_nom })) };
  });
  res.json(r);
});

// POST /api/factures/:numero/relance : e-mail de relance au client
factures.post('/:numero/relance', peut('factures', 'modifier'), async (req, res) => {
  const f = await un('SELECT vf.*, cl.email FROM v_facture vf JOIN client cl ON cl.id = vf.client_id WHERE vf.numero = $1', [req.params.numero]);
  if (!f) throw introuvable('Facture');
  if (!f.email) throw new ErreurHttp(400, 'Ce client n’a pas d’adresse e-mail : appelez-le.');
  await transaction(async (db) => {
    await envoyer(db, { a: f.email, ...modeles.relance(f), code: f.numero });
    await journaliser(db, { utilisateur: req.utilisateur, action: 'a relancé le client', entite: 'facture', code: f.numero, details: f.client_nom });
  });
  res.json({ message: `Relance envoyée à ${f.email}.` });
});

// ------------------------------------------------------------------ avoirs
avoirs.get('/', peut('factures'), async (req, res) => {
  res.json(await tous(
    `SELECT a.numero, a.date_avoir, a.motif, a.commentaire, a.montant_ht, a.montant_ttc, a.remboursement, f.numero AS facture, vf.client_nom,
            (SELECT count(*) FROM ligne_avoir l WHERE l.avoir_id = a.id) AS nb_lignes, u.nom AS cree_par
       FROM avoir a JOIN facture f ON f.id = a.facture_id JOIN v_facture vf ON vf.id = f.id LEFT JOIN utilisateur u ON u.id = a.cree_par
      ORDER BY a.id DESC LIMIT 100`,
  ));
});

avoirs.get('/:numero/pdf', peut('factures'), async (req, res) => {
  await pdfAvoir(res, req.params.numero);
});

// POST /api/avoirs { facture, motif, lignes: [{ code, quantite }], remis_en_stock, remboursement, commentaire }
avoirs.post('/', peut('factures', 'modifier'), async (req, res) => {
  const d = valider(req.body, {
    facture: { type: 'texte', requis: true },
    motif: { type: 'choix', requis: true, valeurs: ['RETOUR', 'CASSE', 'ERREUR', 'GESTE'] },
    lignes: { type: 'liste', requis: true, min: 1, message: 'Cochez au moins un article.' },
    remis_en_stock: { type: 'booleen', defaut: false },
    remboursement: { type: 'choix', valeurs: ['DEDUIT', 'ESPECES', 'VIREMENT', 'CHEQUE'], defaut: 'DEDUIT' },
    commentaire: { type: 'texte', max: 500 },
  });
  const r = await transaction(async (db) => {
    const f = (await db.query('SELECT vf.*, c.remise_appliquee, cl.email FROM v_facture vf JOIN commande c ON c.id = vf.commande_id JOIN client cl ON cl.id = vf.client_id WHERE vf.numero = $1', [d.facture])).rows[0];
    if (!f) throw introuvable('Facture');
    if (f.statut === 'ANNULEE') throw new ErreurHttp(409, 'Cette facture est déjà entièrement annulée.');
    // Chaque article repris ne dépasse pas ce qui a été facturé, moins ce qui a déjà été repris
    const factures = (await db.query(
      `SELECT p.id, p.code, l.quantite, l.taux_tva, round(l.prix_unitaire_ht * (100 - $2) / 100.0, 2) AS pu,
              coalesce((SELECT sum(la.quantite) FROM ligne_avoir la JOIN avoir a ON a.id = la.avoir_id WHERE a.facture_id = $3 AND la.produit_id = p.id), 0) AS repris
         FROM ligne_commande l JOIN produit p ON p.id = l.produit_id WHERE l.commande_id = $1`, [f.commande_id, f.remise_appliquee, f.id],
    )).rows;
    const lignes = d.lignes.filter((l) => Number(l.quantite) > 0).map((l) => {
      const fl = factures.find((x) => x.code === l.code);
      if (!fl) throw new ErreurHttp(400, `${l.code} ne figure pas sur la facture.`);
      if (Number(l.quantite) > fl.quantite - fl.repris) throw new ErreurHttp(400, `${l.code} : ${fl.quantite - fl.repris} au plus peuvent être repris.`);
      return { ...fl, q: Number(l.quantite) };
    });
    if (!lignes.length) throw new ErreurHttp(400, 'Cochez au moins un article.');
    // La TVA de l'avoir, taux par taux, comme sur la facture d'origine
    const parTaux = new Map();
    for (const l of lignes) parTaux.set(Number(l.taux_tva), (parTaux.get(Number(l.taux_tva)) ?? 0) + l.q * Number(l.pu));
    const centimes = (x) => Math.round((x + Number.EPSILON) * 100) / 100; // l'arrondi au centime, comme round(…, 2) en SQL
    const ht = centimes([...parTaux.values()].reduce((s, b) => s + centimes(b), 0));
    const tva = centimes([...parTaux].reduce((s, [taux, base]) => s + centimes(centimes(base) * taux / 100), 0));
    if (d.remboursement === 'DEDUIT' && ht + tva > f.reste + 0.001) throw new ErreurHttp(400, 'La facture est déjà payée : choisissez un mode de remboursement.');
    const a = (await db.query(
      `INSERT INTO avoir (facture_id, motif, commentaire, montant_ht, montant_tva, montant_ttc, remboursement, cree_par) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, numero, montant_ttc, remboursement`, [f.id, d.motif, d.commentaire, ht, tva, centimes(ht + tva), d.remboursement, req.utilisateur.id],
    )).rows[0];
    for (const l of lignes) {
      await db.query('INSERT INTO ligne_avoir (avoir_id, produit_id, quantite, prix_unitaire_ht, taux_tva, remis_en_stock) VALUES ($1, $2, $3, $4, $5, $6)', [a.id, l.id, l.q, l.pu, l.taux_tva, d.remis_en_stock]);
      if (d.remis_en_stock) {
        await db.query('UPDATE produit SET stock = stock + $2 WHERE id = $1', [l.id, l.q]);
        await db.query("INSERT INTO mouvement_stock (produit_id, type, quantite, document, utilisateur_id) VALUES ($1, 'RETOUR', $2, $3, $4)", [l.id, l.q, a.numero, req.utilisateur.id]);
      }
    }
    await journaliser(db, { utilisateur: req.utilisateur, action: "a créé l'avoir", entite: 'facture', code: a.numero, details: `${f.numero}, ${f.client_nom}, ${mad(a.montant_ttc)} MAD` });
    await envoyer(db, { a: f.email, ...modeles.avoir({ ...a, facture: f.numero }), code: a.numero });
    return a;
  });
  res.status(201).json(r);
});
