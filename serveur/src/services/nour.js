// Nour, l'assistante de Comptoir.
// Avec une clé Gemini : le modèle choisit les outils (function calling) et rédige la réponse.
// Sans clé : un mode simple reconnaît quelques mots-clés et appelle les mêmes outils.
// Les outils lisent la base ; ceux qui écrivent ne font que des PROPOSITIONS, confirmées ensuite par une personne.
import { GoogleGenAI } from '@google/genai';
import { config } from '../config.js';
import { pool, tous, un, transaction } from '../db.js';
import { aLeDroit } from '../droits.js';
import { ErreurHttp } from '../utils/erreurs.js';
import { chercher, remplirListe } from './catalogue.js';
import { versFrancais } from './glossaire.js';
import { creerCommande } from './commandes.js';
import { preparerBons } from './approvisionnement.js';
import { journaliser, notifier } from './suivi.js';
import { envoyer, modeles } from './emails.js';
import { mad } from '../utils/format.js';

const ai = config.geminiKey ? new GoogleGenAI({ apiKey: config.geminiKey }) : null;
export const modeNour = () => (ai ? 'gemini' : 'simple');

// ------------------------------------------------------------------ les outils
// permission : la clé de nour_permission (réglée dans Paramètres).
// lecture : le module que le rôle doit pouvoir lire. droit : le droit qu'il faudra pour confirmer la proposition.
const OUTILS = {
  chercher_produits: {
    description: 'Cherche des produits du catalogue (prix TTC, disponibilité). À utiliser pour toute question sur un article.',
    parametres: { type: 'object', properties: { texte: { type: 'string', description: 'Ce que la personne cherche, par exemple « cahier 96 pages »' } }, required: ['texte'] },
    permission: 'chercher_produits',
    async executer({ texte }) {
      const produits = await chercher(texte, 6);
      return { carte: { type: 'produits', produits }, resultat: produits.map((p) => ({ code: p.code, designation: p.designation, prix_ttc: p.prix_ttc, disponible: p.disponible })) };
    },
  },
  remplir_liste: {
    description: "Transforme une liste de fournitures (une ligne par article, avec la quantité) en produits du catalogue. Le résultat est proposé, la personne l'ajoute à sa liste.",
    parametres: { type: 'object', properties: { lignes: { type: 'array', items: { type: 'string' }, description: 'Les lignes de la liste, par exemple « 8 cahiers 96 pages grands carreaux »' } }, required: ['lignes'] },
    permission: 'remplir_liste',
    async executer({ lignes }, ctx) {
      const resultat = await remplirListe(lignes.map((t) => ({ texte: t })));
      const trouves = resultat.filter((l) => l.produit).length;
      await enregistrer(ctx, 'remplir_liste', { lignes: lignes.length }, 'CONFIRMEE', `${trouves} produits trouvés sur ${lignes.length}`);
      return { carte: { type: 'liste', lignes: resultat }, resultat: { trouves, total: lignes.length, manquants: resultat.filter((l) => !l.produit).map((l) => l.texte) } };
    },
  },
  produits_en_alerte: {
    description: "Liste les produits sous le seuil d'alerte ou en rupture, par fournisseur.",
    parametres: { type: 'object', properties: {} },
    lecture: 'stock',
    async executer() {
      const alertes = await tous(
        `SELECT a.code, a.designation, a.stock, a.vendable, a.seuil_alerte, a.rupture, a.fournisseur_nom,
                EXISTS (SELECT 1 FROM ligne_bon_commande lb JOIN bon_commande b ON b.id = lb.bon_id WHERE lb.produit_id = a.id AND b.statut IN ('BROUILLON', 'ENVOYE')) AS deja_commande
           FROM v_stock_alerte a ORDER BY a.rupture DESC, a.vendable::numeric / nullif(a.seuil_alerte, 0)`,
      );
      return { carte: { type: 'alertes', alertes }, resultat: alertes };
    },
  },
  preparer_bons_commande: {
    description: "Prépare des bons de commande fournisseur (brouillons) pour les produits en alerte qui ne sont pas déjà commandés. Rien n'est envoyé avant confirmation.",
    parametres: { type: 'object', properties: {} },
    permission: 'preparer_bon_approvisionnement',
    droit: ['stock', 'modifier'],
    async executer(_, ctx) {
      const bons = await transaction((db) => preparerBons(db, { utilisateurId: ctx.utilisateur?.id ?? null, parNour: true }));
      const resume = await tous(
        `SELECT b.numero, f.nom AS fournisseur, count(*)::int AS nb_produits, sum(lb.quantite * lb.prix_achat_ht) AS montant_ht
           FROM bon_commande b JOIN fournisseur f ON f.id = b.fournisseur_id JOIN ligne_bon_commande lb ON lb.bon_id = b.id
          WHERE b.statut = 'BROUILLON' AND b.propose_par_nour GROUP BY b.id, f.nom ORDER BY b.numero`,
      );
      const action = await enregistrer(ctx, 'preparer_bon_approvisionnement', { bons: resume.map((b) => b.numero) }, 'PROPOSEE', null);
      if (bons.length) await notifier(pool, { role: 'MAGASINIER', type: 'NOUR', titre: `Nour a préparé ${resume.length} bons de commande`, texte: 'À valider avant envoi aux fournisseurs', lien: '/equipe/approvisionnements' });
      return { carte: { type: 'bons', bons: resume, action }, resultat: { nouveaux: bons, a_valider: resume } };
    },
  },
  chercher_commandes: {
    description: 'Retrouve des commandes par numéro, client ou statut (NOUVELLE, CONFIRMEE, EN_PREPARATION, EXPEDIEE, LIVREE).',
    parametres: { type: 'object', properties: { texte: { type: 'string' }, statut: { type: 'string' } } },
    lecture: 'commandes',
    async executer({ texte = '', statut = null }) {
      const commandes = await tous(
        `SELECT numero, client_nom, client_ville, statut, total_ttc, date_commande FROM v_commande_ttc
          WHERE ($1 = '' OR numero ILIKE '%' || $1 || '%' OR client_nom ILIKE '%' || $1 || '%') AND ($2::text IS NULL OR statut = $2)
          ORDER BY date_commande DESC LIMIT 6`, [texte, statut],
      );
      return { carte: { type: 'commandes', commandes }, resultat: commandes };
    },
  },
  factures_en_retard: {
    description: 'Liste les factures en retard de paiement, avec le nombre de jours de retard.',
    parametres: { type: 'object', properties: {} },
    lecture: 'factures',
    async executer() {
      const factures = await tous("SELECT numero, client_nom, reste, jours_retard, date_echeance FROM v_facture WHERE statut = 'EN_RETARD' ORDER BY jours_retard DESC");
      return { carte: { type: 'factures', factures }, resultat: factures };
    },
  },
  chiffre_affaires: {
    description: "Chiffre d'affaires HT et nombre de commandes sur les N derniers jours, comparé à la même période l'an passé.",
    parametres: { type: 'object', properties: { jours: { type: 'number', description: 'Nombre de jours, 30 par défaut' } } },
    lecture: 'rapports',
    async executer({ jours = 30 }) {
      // Le même chiffre que le tableau de bord : le facturé, avoirs déduits ; les commandes, elles, se comptent à leur date
      const r = await un(
        `SELECT (SELECT sum(ht) FROM v_ca WHERE date > aujourdhui() - $1::int) AS ca,
                (SELECT count(*) FROM v_vente WHERE date_commande::date > aujourdhui() - $1::int) AS commandes,
                (SELECT sum(ht) FROM v_ca WHERE date > aujourdhui() - 365 - $1::int AND date <= aujourdhui() - 365) AS ca_an_passe`,
        [Math.min(Math.max(Number(jours) || 30, 1), 365)],
      );
      return { carte: { type: 'chiffres', ...r, jours }, resultat: r };
    },
  },
  creer_brouillon_commande: {
    description: "Crée une commande en brouillon pour un client professionnel, à partir de lignes de texte. La commerciale la vérifie avant de la confirmer.",
    parametres: { type: 'object', properties: { client: { type: 'string', description: 'Nom ou code du client' }, lignes: { type: 'array', items: { type: 'string' } } }, required: ['client', 'lignes'] },
    permission: 'creer_brouillon_commande',
    droit: ['commandes', 'modifier'],
    async executer({ client, lignes }, ctx) {
      const cl = await un("SELECT id, code, nom FROM client WHERE (nom ILIKE '%' || $1 || '%' OR code = $1) AND NOT archive ORDER BY compte_pro DESC LIMIT 1", [client]);
      if (!cl) return { resultat: { erreur: `Aucun client ne correspond à « ${client} ».` } };
      const trouvees = (await remplirListe(lignes.map((t) => ({ texte: t })))).filter((l) => l.produit);
      if (!trouvees.length) return { resultat: { erreur: 'Aucun produit reconnu dans ces lignes.' } };
      const commande = await transaction(async (db) => {
        const c = await creerCommande(db, { clientId: cl.id, lignes: trouvees.map((l) => ({ produitId: l.produit.id, quantite: l.quantite })), note: 'Brouillon préparé par Nour', creePar: ctx.utilisateur?.id });
        await journaliser(db, { acteur: 'Nour', action: 'a préparé un brouillon de commande', entite: 'commande', code: c.numero, details: cl.nom });
        return c;
      });
      const action = await enregistrer(ctx, 'creer_brouillon_commande', { commande: commande.numero }, 'PROPOSEE', null);
      return { carte: { type: 'commande', numero: commande.numero, client: cl.nom, lignes: trouvees, action }, resultat: { numero: commande.numero, client: cl.nom, lignes: trouvees.length } };
    },
  },
  preparer_relances: {
    description: 'Prépare les e-mails de relance des factures en retard. Ils partent après confirmation.',
    parametres: { type: 'object', properties: {} },
    permission: 'envoyer_relance',
    droit: ['factures', 'modifier'],
    async executer(_, ctx) {
      const factures = await tous("SELECT vf.numero, vf.client_nom, vf.reste, vf.jours_retard, cl.email FROM v_facture vf JOIN client cl ON cl.id = vf.client_id WHERE vf.statut = 'EN_RETARD' ORDER BY vf.jours_retard DESC");
      const action = await enregistrer(ctx, 'envoyer_relance', { factures: factures.filter((f) => f.email).map((f) => f.numero) }, 'PROPOSEE', null);
      return { carte: { type: 'relances', factures, action }, resultat: { a_relancer: factures.length, sans_email: factures.filter((f) => !f.email).length } };
    },
  },
};

async function enregistrer(ctx, outil, args, statut, resultat) {
  const r = await un(
    'INSERT INTO nour_action (role, utilisateur_id, client_id, demande, outil, arguments, statut, resultat) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id, statut',
    [ctx.role, ctx.utilisateur?.id ?? null, ctx.client?.id ?? null, ctx.demande.slice(0, 500), outil, JSON.stringify(args), statut, resultat],
  );
  return r;
}

/** Les outils permis pour ce rôle : permissions de Nour (Paramètres) et droits de lecture de l'équipe. */
async function outilsPermis(role) {
  const permissions = Object.fromEntries((await tous('SELECT action, autorise FROM nour_permission WHERE role = $1', [role])).map((p) => [p.action, p.autorise]));
  const equipe = !['VISITEUR', 'CLIENT'].includes(role);
  return Object.entries(OUTILS).filter(([, o]) => {
    if (o.lecture && !(equipe && aLeDroit(role, o.lecture))) return false;
    if (o.droit && !aLeDroit(role, ...o.droit)) return false;
    return o.permission ? permissions[o.permission] === true : true;
  }).map(([nom]) => nom);
}

// ------------------------------------------------------------------ ce que Nour dit dans la boutique, en trois langues
// Avec Gemini, le modèle répond dans la langue de la personne. Sans clé (mode simple), les phrases sont ici.
const PHRASES = {
  pause: { fr: 'Nour est en pause pour le moment.', ar: 'نور في استراحة الآن.', en: 'Nour is taking a break right now.' },
  trouve: { fr: 'Voici ce que j’ai trouvé.', ar: 'إليك ما وجدته.', en: 'Here is what I found.' },
  liste: {
    fr: 'J’ai trouvé {trouves} produits sur {total}.{manque} Vérifiez les quantités avant d’ajouter à votre liste.',
    ar: 'وجدت {trouves} من أصل {total} منتجات.{manque} تحقق من الكميات قبل الإضافة إلى قائمتك.',
    en: 'I found {trouves} products out of {total}.{manque} Check the quantities before adding them to your list.',
  },
  manque: { fr: ' Il me manque : {liste}.', ar: ' لم أجد: {liste}.', en: ' I couldn’t find: {liste}.' },
  proches: { fr: 'Voici ce qui ressemble le plus à votre demande.', ar: 'إليك أقرب ما يطابق طلبك.', en: 'Here is what comes closest to your request.' },
  rien: {
    fr: 'Je n’ai rien trouvé. Essayez avec d’autres mots, par exemple « cahier 96 pages ».',
    ar: 'لم أجد شيئًا. جرّب كلمات أخرى، مثلًا «دفتر 96 صفحة».',
    en: 'I found nothing. Try other words, for example “notebook 96 pages”.',
  },
  aide: {
    fr: 'Je peux chercher des produits et remplir votre liste : écrivez ce qu’il vous faut, ou collez la liste de l’école.',
    ar: 'أستطيع البحث عن المنتجات وملء قائمتك: اكتب ما تحتاجه، أو الصق لائحة المدرسة.',
    en: 'I can look for products and fill your list: write what you need, or paste the school list.',
  },
};
const NOMS_LANGUES = { fr: 'français', ar: 'arabe', en: 'anglais' };

/** Une phrase de PHRASES dans la langue de la boutique, avec ses {valeurs}. */
function dire(ctx, cle, valeurs = {}) {
  const texte = PHRASES[cle][ctx.langue] ?? PHRASES[cle].fr;
  return texte.replace(/\{(\w+)\}/g, (m, v) => String(valeurs[v] ?? m));
}

// ------------------------------------------------------------------ la conversation
/**
 * messages = [{ role: 'user' | 'model', texte }]
 * ctx = { role: 'VISITEUR' | 'CLIENT' | 'COMMERCIAL' | …, utilisateur?, client? }
 * Renvoie { texte, cartes: [...] }
 */
export async function discuter(messages, ctx) {
  const reglages = await un("SELECT (SELECT valeur FROM parametre WHERE cle = 'nour_actif') AS actif, (SELECT valeur FROM parametre WHERE cle = 'nour_langues') AS langues");
  const langues = (reglages?.langues ?? 'fr,ar,en,darija').split(',');
  if (ctx.langue && !langues.includes(ctx.langue)) ctx.langue = 'fr'; // une langue retirée dans les paramètres
  if (reglages?.actif === 'false') return { texte: dire(ctx, 'pause'), cartes: [] };
  const dernier = messages.at(-1)?.texte ?? '';
  ctx.demande = dernier;
  const permis = await outilsPermis(ctx.role);
  const cartes = [];
  const executer = async (nom, args) => {
    if (!permis.includes(nom)) return { erreur: 'Cet outil n’est pas autorisé pour ce rôle.' };
    const { carte, resultat } = await OUTILS[nom].executer(args ?? {}, ctx);
    if (carte) cartes.push(carte);
    return resultat;
  };

  if (!ai) return modeSimple(dernier, ctx, permis, executer, cartes);

  const { j: jour, ton } = await un("SELECT aujourdhui() AS j, (SELECT valeur FROM parametre WHERE cle = 'nour_ton') AS ton");
  const consigne = `Tu es Nour, l'assistante de Comptoir, une papeterie de Safi (Maroc) qui vend aux familles, aux écoles et aux entreprises.
Réponds dans la langue de la personne si c'est l'une de celles-ci : ${['fr', ...langues.filter((l) => l !== 'fr')].map((l) => ({ fr: 'français', ar: 'arabe', en: 'anglais', darija: 'darija' })[l]).join(', ')} ; sinon en français. Phrases courtes ${ton === 'FORMEL' ? 'et un ton professionnel, en vouvoyant' : 'et chaleureuses'}, sans liste à puces inutile.
Utilise toujours les outils pour les prix, les stocks, les commandes et les chiffres : n'invente jamais une donnée.
Les bons de commande, brouillons et relances sont des propositions : dis clairement que la personne doit les confirmer.
Nous sommes le ${jour}. Tu parles avec : ${ctx.role === 'VISITEUR' ? 'un visiteur de la boutique' : ctx.role === 'CLIENT' ? 'un client de la boutique' : `${ctx.utilisateur?.nom}, ${ctx.role.toLowerCase()}`}.${ctx.langue && ctx.langue !== 'fr' ? `
La boutique est affichée en ${NOMS_LANGUES[ctx.langue]} : réponds en ${NOMS_LANGUES[ctx.langue]}, sauf si la personne écrit dans une autre langue. Les noms des produits restent en français, comme dans le catalogue.` : ''}`;
  const declarations = permis.map((nom) => ({ name: nom, description: OUTILS[nom].description, parametersJsonSchema: OUTILS[nom].parametres }));
  const contents = messages.slice(-12).map((m) => ({ role: m.role === 'model' ? 'model' : 'user', parts: [{ text: m.texte }] }));
  try {
    for (let tour = 0; tour < 4; tour += 1) {
      const reponse = await ai.models.generateContent({
        model: config.geminiModel, contents,
        config: { systemInstruction: consigne, tools: declarations.length ? [{ functionDeclarations: declarations }] : undefined, temperature: 0.4 },
      });
      const appels = reponse.functionCalls ?? [];
      if (!appels.length) return { texte: reponse.text ?? '', cartes, mode: 'gemini' };
      contents.push(reponse.candidates[0].content);
      const parts = [];
      for (const appel of appels) {
        const resultat = await executer(appel.name, appel.args);
        parts.push({ functionResponse: { id: appel.id, name: appel.name, response: { resultat } } });
      }
      contents.push({ role: 'user', parts });
    }
    return { texte: dire(ctx, 'trouve'), cartes, mode: 'gemini' };
  } catch (e) {
    console.error('Gemini indisponible, passage en mode simple :', e.message);
    return modeSimple(dernier, ctx, permis, executer, cartes);
  }
}

/** Sans clé Gemini : quelques mots-clés suffisent pour la démonstration en classe. */
async function modeSimple(message, ctx, permis, executer, cartes) {
  const m = versFrancais(message).toLowerCase(); // « لائحة », « class » : les mots-clés se lisent en français
  const a = (nom) => permis.includes(nom);
  const lignes = message.split(/\n|;/).map((l) => l.trim()).filter(Boolean);
  if (a('preparer_bons_commande') && /(pr[ée]pare|commande[rz]?|bon)/.test(m) && /(alerte|rupture|stock|fournisseur|bon)/.test(m)) {
    const r = await executer('preparer_bons_commande', {});
    return { texte: `J'ai préparé ${r.a_valider.length} bons de commande pour les produits en alerte. Rien ne part avant votre confirmation.`, cartes, mode: 'simple' };
  }
  if (a('produits_en_alerte') && /(rupture|alerte|stock|presque|manque)/.test(m)) {
    const r = await executer('produits_en_alerte', {});
    const ruptures = r.filter((x) => x.rupture).length;
    return { texte: `${r.length} produits sont sous le seuil d'alerte, dont ${ruptures} en rupture. Voulez-vous que je prépare les bons de commande ?`, cartes, mode: 'simple' };
  }
  if (a('preparer_relances') && /relanc/.test(m)) {
    const r = await executer('preparer_relances', {});
    return { texte: `${r.a_relancer} factures sont en retard. Les relances partiront par e-mail quand vous confirmerez.`, cartes, mode: 'simple' };
  }
  if (a('factures_en_retard') && /(retard|impay|doit|encours)/.test(m)) {
    const r = await executer('factures_en_retard', {});
    return { texte: `${r.length} factures sont en retard, pour ${mad(r.reduce((s, f) => s + f.reste, 0))} MAD.`, cartes, mode: 'simple' };
  }
  if (a('chiffre_affaires') && /(chiffre|ventes|ca\b|vendu)/.test(m)) {
    const r = await executer('chiffre_affaires', { jours: Number(m.match(/(\d+)\s*jours/)?.[1]) || 30 });
    return { texte: `Sur la période, le chiffre d'affaires est de ${mad(r.ca)} MAD HT pour ${r.commandes} commandes.`, cartes, mode: 'simple' };
  }
  if (a('chercher_commandes') && /(com-\d+|commande)/.test(m)) {
    const numero = message.match(/com-\d+/i)?.[0] ?? '';
    const statut = /confirmer|nouvelle/.test(m) ? 'NOUVELLE' : /pr[ée]par/.test(m) ? 'EN_PREPARATION' : null;
    const r = await executer('chercher_commandes', { texte: numero, statut });
    if (statut === 'NOUVELLE') return { texte: r.length ? 'Voici les commandes web qui attendent votre confirmation, de la plus récente à la plus ancienne.' : 'Aucune commande web n’attend de confirmation.', cartes, mode: 'simple' };
    return { texte: numero ? `Voici la commande ${numero.toUpperCase()}.` : 'Voici les dernières commandes.', cartes, mode: 'simple' };
  }
  if (a('remplir_liste') && (lignes.length > 1 || /\d+\s+\w+.*,/.test(message) || /(classe|liste)/.test(m))) {
    const source = lignes.length > 1 ? lignes : /classe/.test(m) ? ['2 cahiers 96 pages par élève', '1 lot de stylos bleus', 'papier pour la photocopieuse'] : message.split(',');
    const r = await executer('remplir_liste', { lignes: source });
    const manque = r.manquants.length ? dire(ctx, 'manque', { liste: r.manquants.join(', ') }) : '';
    return { texte: dire(ctx, 'liste', { trouves: r.trouves, total: r.total, manque }), cartes, mode: 'simple' };
  }
  if (a('chercher_produits')) {
    const r = await executer('chercher_produits', { texte: message });
    return { texte: dire(ctx, r.length ? 'proches' : 'rien'), cartes, mode: 'simple' };
  }
  if (ctx.role === 'VISITEUR' || ctx.role === 'CLIENT') return { texte: dire(ctx, 'aide'), cartes, mode: 'simple' };
  return { texte: 'Je peux chercher des produits, remplir une liste, et pour l’équipe : le stock, les commandes et les factures.', cartes, mode: 'simple' };
}

// ------------------------------------------------------------------ confirmer ou annuler une proposition
export async function confirmer(id, utilisateur, decision = 'CONFIRMEE') {
  return transaction(async (db) => {
    const a = (await db.query("SELECT * FROM nour_action WHERE id = $1 AND statut = 'PROPOSEE' FOR UPDATE", [id])).rows[0];
    if (!a) throw new ErreurHttp(404, 'Proposition introuvable ou déjà traitée.');
    const outil = Object.values(OUTILS).find((o) => o.permission === a.outil);
    if (!outil?.droit || !aLeDroit(utilisateur.role, ...outil.droit)) {
      throw new ErreurHttp(403, 'Votre rôle ne permet pas de confirmer cette proposition.');
    }
    let resultat = 'Annulée';
    if (decision === 'CONFIRMEE') {
      if (a.outil === 'preparer_bon_approvisionnement') {
        const r = await db.query("UPDATE bon_commande SET statut = 'ENVOYE' WHERE numero = ANY($1::text[]) AND statut = 'BROUILLON' RETURNING numero", [a.arguments.bons ?? []]);
        resultat = `${r.rowCount} bons envoyés aux fournisseurs`;
      } else if (a.outil === 'envoyer_relance') {
        const factures = await db.query("SELECT vf.*, cl.email FROM v_facture vf JOIN client cl ON cl.id = vf.client_id WHERE vf.numero = ANY($1::text[])", [a.arguments.factures ?? []]);
        for (const f of factures.rows) await envoyer(db, { a: f.email, ...modeles.relance(f), code: f.numero });
        resultat = `${factures.rowCount} relances envoyées`;
      } else {
        resultat = 'Brouillon gardé pour vérification';
      }
    } else if (a.outil === 'preparer_bon_approvisionnement') {
      await db.query("UPDATE bon_commande SET statut = 'ANNULE' WHERE numero = ANY($1::text[]) AND statut = 'BROUILLON'", [a.arguments.bons ?? []]);
    } else if (a.outil === 'creer_brouillon_commande') {
      await db.query("UPDATE commande SET statut = 'ANNULEE' WHERE numero = $1 AND statut = 'BROUILLON'", [a.arguments.commande]);
    }
    await db.query('UPDATE nour_action SET statut = $2, resultat = $3 WHERE id = $1', [id, decision, resultat]);
    await journaliser(db, { utilisateur, action: decision === 'CONFIRMEE' ? 'a confirmé une proposition de Nour' : 'a refusé une proposition de Nour', entite: 'nour', details: resultat });
    return { id, statut: decision, resultat };
  });
}

/** La photo d'une liste : Gemini la recopie ligne par ligne. Sans clé, la liste de démonstration (Yasmine). */
export async function lirePhoto(imageDataUrl) {
  if (!ai) {
    const demo = await tous("SELECT l.texte_saisi AS texte, l.quantite FROM ligne_liste l JOIN liste li ON li.id = l.liste_id WHERE li.source = 'PHOTO' ORDER BY li.id, l.position LIMIT 20");
    return { mode: 'demonstration', lignes: await remplirListe(demo) };
  }
  const [entete, donnees] = String(imageDataUrl).split(',');
  const mimeType = entete.match(/data:(.*);base64/)?.[1] ?? 'image/jpeg';
  const reponse = await ai.models.generateContent({
    model: config.geminiModel,
    contents: [{ role: 'user', parts: [
      { inlineData: { mimeType, data: donnees } },
      { text: 'Recopie cette liste de fournitures scolaires : une ligne par article, avec la quantité au début (par exemple « 8 cahiers 96 pages grands carreaux »). Rien d’autre.' },
    ] }],
  });
  const lignes = (reponse.text ?? '').split('\n').map((l) => l.replace(/^[-*•\d.)\s]+(?=\d)/, '').trim()).filter(Boolean);
  return { mode: 'gemini', lignes: await remplirListe(lignes) };
}
