// Les e-mails envoyés aux clients et à l'équipe.
// Chaque e-mail est enregistré dans la table email (visible dans Équipe > E-mails).
// Si SMTP_URL est rempli dans .env, il part aussi pour de vrai avec nodemailer.
import nodemailer from 'nodemailer';
import { config } from '../config.js';
import { mad, dateFr, jourLong, prenom } from '../utils/format.js';

const transport = config.smtpUrl ? nodemailer.createTransport(config.smtpUrl) : null;

function echapper(t) {
  return String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

const para = (t) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.55">${t}</p>`;

/** Même gabarit que les e-mails de démonstration de la base. */
export function gabarit(titre, corps, action) {
  const bouton = action
    ? `<p style="margin:28px 0 8px"><a href="${action.lien}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#1C2B4B;color:#ffffff;text-decoration:none;font-weight:600">${echapper(action.texte)}</a></p>`
    : '';
  return '<div style="background:#E8EEF0;padding:32px 16px;font-family:-apple-system,Segoe UI,Arial,sans-serif;color:#1C2B4B">'
    + '<div style="max-width:560px;margin:0 auto;background:#FBFDFD;border-radius:18px;padding:32px 34px">'
    + '<p style="margin:0 0 22px;font-weight:700;font-size:16px">Comptoir</p>'
    + `<h1 style="margin:0 0 14px;font-size:22px;line-height:1.25">${echapper(titre)}</h1>${corps}${bouton}`
    + '<p style="margin:28px 0 0;font-size:12px;color:#566778">Comptoir SARL, 12 avenue des Artisans, 46000 Safi. 05 12 34 56 78.</p>'
    + '</div></div>';
}

/** Enregistre puis envoie (si SMTP est configuré). Ne bloque jamais la requête en cas d'échec d'envoi. */
export async function envoyer(db, { a, sujet, modele, html, code = null }) {
  if (!a) return null;
  let statut = 'ENVOYE';
  if (transport) {
    try {
      await transport.sendMail({ from: config.expediteur, to: a, subject: sujet, html });
    } catch (e) {
      console.error('Envoi de l’e-mail impossible :', e.message);
      statut = 'ECHEC';
    }
  }
  const r = await db.query(
    'INSERT INTO email (destinataire, sujet, modele, html, statut, entite_code) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
    [a, sujet, modele, html, statut, code],
  );
  return r.rows[0].id;
}

const lien = (chemin) => `${config.appUrl}${chemin}`;

export const modeles = {
  confirmationCommande: (c) => ({
    sujet: `Votre commande ${c.numero} est bien reçue`,
    modele: 'CONFIRMATION_COMMANDE',
    html: gabarit(`Merci ${echapper(prenom(c.client_nom))}, votre commande est reçue`,
      para(`Commande ${c.numero}, ${c.nb_articles} article${c.nb_articles > 1 ? 's' : ''}.`)
      + para(`Total : <b>${mad(c.total_ttc)} MAD</b>, ${c.condition === 'T30' ? 'à payer sous 30 jours' : 'à payer à la livraison'}.`)
      + para(`Nous la confirmons rapidement. Livraison prévue le ${jourLong(c.date_livraison_prevue)}.`),
      { texte: 'Suivre ma commande', lien: lien(`/suivi?numero=${c.numero}`) }),
  }),
  expedition: (c) => ({
    sujet: `Votre commande ${c.numero} est en route`,
    modele: 'EXPEDITION',
    html: gabarit('Votre commande est en route',
      para(`La commande ${c.numero} a quitté Safi. Livraison prévue le ${jourLong(c.date_livraison_prevue)}${c.client_ville ? ` à ${echapper(c.client_ville)}` : ''}.`),
      { texte: 'Suivre la livraison', lien: lien(`/suivi?numero=${c.numero}`) }),
  }),
  recuPaiement: (f, p) => ({
    sujet: `Reçu de paiement, facture ${f.numero}`,
    modele: 'RECU_PAIEMENT',
    html: gabarit('Paiement bien reçu',
      para(`Nous avons reçu ${mad(p.montant)} MAD pour la facture ${f.numero}${p.reference ? ` (${echapper(p.reference)})` : ''}.`)
      + para(f.reste > 0 ? `Il reste ${mad(f.reste)} MAD à régler avant le ${dateFr(f.date_echeance)}.` : 'La facture est entièrement réglée. Merci de votre confiance.'),
      { texte: 'Voir mes factures', lien: lien('/compte') }),
  }),
  relance: (f) => ({
    sujet: `Relance : facture ${f.numero} en retard`,
    modele: 'RELANCE',
    html: gabarit('Une facture attend votre règlement',
      para(`La facture ${f.numero} de ${mad(f.reste)} MAD est arrivée à échéance le ${dateFr(f.date_echeance)}.`)
      + para('Merci de nous faire parvenir votre règlement, ou de nous appeler si quelque chose ne va pas.')),
  }),
  avoir: (a) => ({
    sujet: `Avoir ${a.numero} sur la facture ${a.facture}`,
    modele: 'AVOIR',
    html: gabarit('Un avoir a été établi',
      para(`Nous avons établi l'avoir ${a.numero} de ${mad(a.montant_ttc)} MAD sur la facture ${a.facture}.`)
      + para(a.remboursement === 'DEDUIT' ? 'Il est déduit du montant restant à payer.' : 'Le remboursement suit sous quelques jours.')),
  }),
  motDePasse: (nom, url) => ({
    sujet: 'Choisir un nouveau mot de passe',
    modele: 'MOT_DE_PASSE',
    html: gabarit('Mot de passe oublié',
      para(`Bonjour ${echapper(prenom(nom))}, vous avez demandé à changer votre mot de passe. Le lien reste valable une heure.`)
      + para("Si ce n'est pas vous, ignorez cet e-mail : rien ne change."),
      { texte: 'Choisir un mot de passe', lien: url }),
  }),
  bienvenue: (nom) => ({
    sujet: 'Bienvenue chez Comptoir',
    modele: 'BIENVENUE',
    html: gabarit(`Bienvenue, ${echapper(prenom(nom))}`,
      para('Votre compte est prêt. Vous pouvez enregistrer vos listes, suivre vos commandes et retrouver vos factures.'),
      { texte: 'Voir mon espace', lien: lien('/compte') }),
  }),
  invitation: (nom, role, url) => ({
    sujet: 'Votre accès à l’espace équipe de Comptoir',
    modele: 'INVITATION',
    html: gabarit(`Bienvenue dans l'équipe, ${echapper(prenom(nom))}`,
      para(`Un compte ${echapper(role)} vous a été ouvert. Choisissez votre mot de passe pour vous connecter. Le lien reste valable 48 heures.`),
      { texte: 'Choisir mon mot de passe', lien: url }),
  }),
  retourStock: (p) => ({
    sujet: `${p.designation} est de retour`,
    modele: 'RETOUR_STOCK',
    html: gabarit(`${echapper(p.designation)} est de retour`,
      para('Vous nous aviez demandé de vous prévenir : ce produit est de nouveau en stock à Safi.')
      + para(`Prix : <b>${mad(p.prix_ttc)} MAD</b> TTC. Les quantités partent vite à cette période de l’année.`),
      { texte: 'Voir le produit', lien: lien(`/produits/${p.code}`) }),
  }),
  demandePro: (raison) => ({
    sujet: 'Nous avons bien reçu votre demande',
    modele: 'DEMANDE_PRO',
    html: gabarit('Merci, nous revenons vers vous',
      para(`Votre demande de compte professionnel pour ${echapper(raison)} est bien arrivée. Sara vous appelle sous deux jours ouvrés.`)),
  }),
};
