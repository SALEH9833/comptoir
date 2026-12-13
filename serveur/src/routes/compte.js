// L'espace du client connecté : ses commandes, ses factures, ses listes.
import { Router } from 'express';
import { tous, un, transaction } from '../db.js';
import { client } from '../middleware/auth.js';
import { ErreurHttp, introuvable, valider } from '../utils/erreurs.js';
import { journaliser, notifier } from '../services/suivi.js';
import { VERBES } from '../services/commandes.js';
import { pdfFacture } from '../services/pdf.js';
import { remplirListe, viderCache } from '../services/catalogue.js';
import { prevenirRetours } from '../services/approvisionnement.js';

const router = Router();
router.use(client);

router.get('/', async (req, res) => {
  res.json(await un(
    `SELECT cl.id, cl.code, cl.nom, cl.email, cl.telephone, cl.rue, cl.code_postal, cl.ville, cl.type_client, cl.compte_pro, cl.remise_speciale, cl.cree_le,
            (SELECT count(*) FROM commande c WHERE c.client_id = cl.id AND c.statut <> 'ANNULEE') AS nb_commandes
       FROM client cl WHERE cl.id = $1`, [req.client.id],
  ));
});

router.put('/', async (req, res) => {
  const d = valider(req.body, {
    nom: { type: 'texte', requis: true, max: 120 }, telephone: { type: 'texte', max: 30 },
    rue: { type: 'texte', max: 160 }, code_postal: { type: 'texte', max: 10 }, ville: { type: 'texte', requis: true, max: 80 },
  });
  res.json(await un(
    `UPDATE client SET nom = $2, telephone = $3, rue = $4, code_postal = $5, ville = $6 WHERE id = $1
     RETURNING id, code, nom, email, telephone, rue, code_postal, ville`,
    [req.client.id, d.nom, d.telephone, d.rue, d.code_postal, d.ville],
  ));
});

router.get('/commandes', async (req, res) => {
  const commandes = await tous(
    `SELECT v.numero, v.date_commande, v.statut, v.condition, v.nb_articles, v.total_ttc, c.date_livraison_prevue,
            f.numero AS facture, vf.statut AS facture_statut, vf.reste,
            (SELECT json_agg(x) FROM (SELECT p.code, p.designation, p.image FROM ligne_commande l JOIN produit p ON p.id = l.produit_id
                                      WHERE l.commande_id = v.id ORDER BY l.quantite DESC LIMIT 5) x) AS apercu,
            (SELECT titre FROM liste li WHERE li.commande_id = v.id LIMIT 1) AS liste,
            (SELECT json_agg(json_build_object('action', j.action, 'date', j.date_action) ORDER BY j.date_action)
               FROM journal j WHERE j.entite = 'commande' AND j.entite_code = v.numero) AS journal
       FROM v_commande_ttc v JOIN commande c ON c.id = v.id
       LEFT JOIN facture f ON f.commande_id = v.id LEFT JOIN v_facture vf ON vf.id = f.id
      WHERE v.client_id = $1 ORDER BY v.date_commande DESC`, [req.client.id],
  );
  // Les étapes datées de chaque commande, pour la frise (comme le suivi de la boutique)
  const statutDe = Object.fromEntries(Object.entries(VERBES).map(([statut, verbe]) => [verbe, statut]));
  for (const c of commandes) {
    c.etapes = (c.journal ?? []).filter((e) => statutDe[e.action]).map((e) => ({ statut: statutDe[e.action], date: e.date }));
    delete c.journal;
  }
  res.json(commandes);
});

// POST /api/compte/commandes/Com-001207/annuler : tant que l'équipe ne l'a pas confirmée, le client peut annuler
router.post('/commandes/:numero/annuler', async (req, res) => {
  const r = await transaction(async (db) => {
    const c = (await db.query('SELECT id, numero, statut FROM commande WHERE numero = $1 AND client_id = $2 FOR UPDATE', [req.params.numero, req.client.id])).rows[0];
    if (!c) throw introuvable('Commande');
    if (c.statut !== 'NOUVELLE') throw new ErreurHttp(409, 'Cette commande est déjà confirmée : appelez-nous au 05 12 34 56 78 pour la modifier.');
    await db.query("UPDATE commande SET statut = 'ANNULEE' WHERE id = $1", [c.id]);
    await journaliser(db, { acteur: 'Boutique', action: VERBES.ANNULEE, entite: 'commande', code: c.numero, details: 'à la demande du client' });
    await notifier(db, { role: 'COMMERCIAL', type: 'COMMANDE', titre: `${c.numero} annulée par le client`, texte: 'Depuis son espace, avant confirmation', lien: `/equipe/commandes/${c.numero}` });
    // Les articles qu'elle attendait redeviennent disponibles pour les autres
    const produits = (await db.query('SELECT produit_id FROM ligne_commande WHERE commande_id = $1', [c.id])).rows.map((l) => l.produit_id);
    await prevenirRetours(db, produits);
    return { numero: c.numero, statut: 'ANNULEE' };
  });
  viderCache();
  res.json(r);
});

router.get('/factures/:numero/pdf', async (req, res) => {
  await pdfFacture(res, req.params.numero, req.client.id);
});

// ------------------------------------------------------------------ listes enregistrées
router.get('/listes', async (req, res) => {
  res.json(await tous(
    `SELECT li.id, li.titre, li.sous_titre, li.source, li.cree_le, c.numero AS commande,
            (SELECT json_agg(json_build_object('texte', l.texte_saisi, 'quantite', l.quantite, 'code', p.code, 'designation', p.designation, 'image', p.image,
                     'prix_ttc', round(p.prix_unitaire * (1 + p.taux_tva / 100), 2), 'disponible', s.vendable) ORDER BY l.position)
               FROM ligne_liste l LEFT JOIN produit p ON p.id = l.produit_id LEFT JOIN v_stock s ON s.id = p.id WHERE l.liste_id = li.id) AS lignes
       FROM liste li LEFT JOIN commande c ON c.id = li.commande_id WHERE li.client_id = $1 ORDER BY li.cree_le DESC`, [req.client.id],
  ));
});

router.post('/listes', async (req, res) => {
  const d = valider(req.body, {
    titre: { type: 'texte', requis: true, max: 80 }, sous_titre: { type: 'texte', max: 80 },
    source: { type: 'choix', valeurs: ['SAISIE', 'PHOTO', 'NOUR'], defaut: 'SAISIE' }, lignes: { type: 'liste', requis: true, min: 1 },
  });
  // Les lignes sans produit choisi sont rapprochées du catalogue
  const lignes = await Promise.all(d.lignes.map(async (l) => {
    if (l.code) return { texte: l.texte ?? l.designation ?? l.code, quantite: Number(l.quantite) || 1, code: l.code };
    const [r] = await remplirListe([{ texte: l.texte, quantite: l.quantite }]);
    return { texte: l.texte, quantite: r.quantite, code: r.produit?.code ?? null };
  }));
  const liste = await transaction(async (db) => {
    const li = (await db.query('INSERT INTO liste (client_id, titre, sous_titre, source) VALUES ($1, $2, $3, $4) RETURNING id, titre', [req.client.id, d.titre, d.sous_titre, d.source])).rows[0];
    let position = 1;
    for (const l of lignes) {
      await db.query(
        'INSERT INTO ligne_liste (liste_id, position, texte_saisi, produit_id, quantite) VALUES ($1, $2, $3, (SELECT id FROM produit WHERE code = $4), $5)',
        [li.id, position++, l.texte, l.code, l.quantite],
      );
    }
    return li;
  });
  res.status(201).json(liste);
});

router.delete('/listes/:id', async (req, res) => {
  const r = await un('DELETE FROM liste WHERE id = $1 AND client_id = $2 AND commande_id IS NULL RETURNING id', [req.params.id, req.client.id]);
  if (!r) throw introuvable('Liste');
  res.json({ ok: true });
});

export default router;
