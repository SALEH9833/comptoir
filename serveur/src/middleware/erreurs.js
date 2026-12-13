// Toutes les erreurs finissent ici et repartent en JSON : { erreur, details? }.

export function routeInconnue(req, res) {
  res.status(404).json({ erreur: `Aucune route ${req.method} ${req.originalUrl}.` });
}

const CONTRAINTES = {
  client_email_key: 'Un client utilise déjà cette adresse e-mail.',
  client_ice_check: "L'ICE compte 15 chiffres.",
  client_remise_speciale_check: 'La remise doit être entre 0 et 100.',
  produit_prix_unitaire_check: 'Le prix doit être supérieur à 0.',
  produit_stock_check: 'Stock insuffisant : il ne peut pas devenir négatif.',
  utilisateur_email_key: 'Cette adresse e-mail est déjà utilisée par un membre de l’équipe.',
  paiement_montant_check: 'Le montant doit être supérieur à 0.',
};

// eslint-disable-next-line no-unused-vars
export function gestionErreurs(err, req, res, next) {
  if (err.statut) {
    return res.status(err.statut).json({ erreur: err.message, ...(err.details ? { details: err.details } : {}) });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ erreur: 'Le corps de la requête n’est pas du JSON valide.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ erreur: 'Le fichier envoyé est trop lourd (8 Mo au plus).' });

  // Erreurs PostgreSQL (codes SQLSTATE) : on les traduit pour l'écran.
  if (err.code === 'P0001') return res.status(400).json({ erreur: err.message }); // RAISE EXCEPTION, ex. T30 réservé aux pros
  if (err.code === '23505') return res.status(409).json({ erreur: CONTRAINTES[err.constraint] ?? 'Cette valeur existe déjà.' });
  if (err.code === '23514') return res.status(400).json({ erreur: CONTRAINTES[err.constraint] ?? 'Une règle de la base refuse cette valeur.' });
  if (err.code === '23503') return res.status(400).json({ erreur: 'Une référence n’existe pas (client, produit ou fournisseur).' });
  if (err.code === '23502') return res.status(400).json({ erreur: `Le champ ${err.column} est obligatoire.` });
  if (err.code === '22P02') return res.status(400).json({ erreur: 'Valeur au mauvais format.' });

  console.error(err);
  res.status(500).json({ erreur: 'Erreur du serveur. Réessayez dans un instant.' });
}
