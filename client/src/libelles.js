// Les codes de la base et ce que l'écran affiche : libellé et couleur de pastille (classe CSS).

export const STATUT_COMMANDE = {
  BROUILLON: { libelle: 'Brouillon', classe: 'p-draft' },
  NOUVELLE: { libelle: 'Nouvelle web', classe: 'p-new' },
  CONFIRMEE: { libelle: 'Confirmée', classe: 'p-conf' },
  EN_PREPARATION: { libelle: 'En préparation', classe: 'p-prep' },
  EXPEDIEE: { libelle: 'Expédiée', classe: 'p-ship' },
  LIVREE: { libelle: 'Livrée', classe: 'p-done' },
  ANNULEE: { libelle: 'Annulée', classe: 'p-late' },
};

// Ce que voit le client dans la boutique (suivi, espace client)
export const STATUT_CLIENT = {
  BROUILLON: 'En cours de saisie', NOUVELLE: 'Reçue', CONFIRMEE: 'Confirmée', EN_PREPARATION: 'En préparation',
  EXPEDIEE: 'En route', LIVREE: 'Livrée', ANNULEE: 'Annulée',
};

export const STATUT_FACTURE = {
  EMISE: { libelle: 'Émise', classe: 'p-new' },
  PARTIELLE: { libelle: 'Partielle', classe: 'p-warn' },
  PAYEE: { libelle: 'Payée', classe: 'p-done' },
  EN_RETARD: { libelle: 'En retard', classe: 'p-late' },
  ANNULEE: { libelle: 'Annulée', classe: 'p-draft' },
};

export const STATUT_BON = {
  BROUILLON: { libelle: 'Brouillon', classe: 'p-draft' },
  ENVOYE: { libelle: 'Envoyé', classe: 'p-new' },
  RECU: { libelle: 'Reçu', classe: 'p-prep' },
  PAYE: { libelle: 'Payé', classe: 'p-done' },
  ANNULE: { libelle: 'Annulé', classe: 'p-late' },
};

export const TYPE_CLIENT = {
  PU: { libelle: 'Secteur public', classe: 't-pub', fond: '#E3E9EE', encre: '#3E5566' },
  PA: { libelle: 'Particulier', classe: 't-par', fond: '#D5EFF0', encre: '#155F63' },
  LI: { libelle: 'Profession libérale', classe: 't-lib', fond: '#E5E4FA', encre: '#474DA6' },
  AS: { libelle: 'Association', classe: 't-ass', fond: '#F5E2EA', encre: '#943457' },
  DI: { libelle: 'Divers', classe: 't-div', fond: '#E6ECEF', encre: '#4C5D69' },
};

export const FAMILLE = {
  PA: { libelle: 'Papeterie', classe: 'f-pap' },
  FO: { libelle: 'Fourniture', classe: 'f-fou' },
  BU: { libelle: 'Bureautique', classe: 'f-bur' },
  LI: { libelle: 'Librairie', classe: 'f-lib' },
};

export const CONDITION = { LIV: 'À la livraison', T30: 'À 30 jours' };
export const CANAL = { WEB: 'Web', COMPTOIR: 'Comptoir' };

export const ROLE = {
  ADMIN: { libelle: 'Administrateur', fond: '#E7EFF8', encre: '#2B5788' },
  COMMERCIAL: { libelle: 'Commerciale', fond: '#D5EFF0', encre: '#155F63' },
  MAGASINIER: { libelle: 'Magasinier', fond: '#E5E4FA', encre: '#474DA6' },
  COMPTABLE: { libelle: 'Comptable', fond: '#F5E2EA', encre: '#943457' },
};

export const MODE_PAIEMENT = { ESPECES: 'Espèces', CHEQUE: 'Chèque', VIREMENT: 'Virement', CARTE: 'Carte', EFFET: 'Effet' };
export const MOTIF_AVOIR = { RETOUR: 'Retour de marchandise', CASSE: 'Article abîmé', ERREUR: 'Erreur de facturation', GESTE: 'Geste commercial' };
export const REMBOURSEMENT = { DEDUIT: 'Déduit de la facture', ESPECES: 'Remboursé en espèces', VIREMENT: 'Remboursé par virement', CHEQUE: 'Remboursé par chèque' };
export const TYPE_MOUVEMENT = {
  ENTREE: { libelle: 'Entrée', classe: 'p-done' },
  SORTIE: { libelle: 'Sortie', classe: 'p-ship' },
  AJUSTEMENT: { libelle: 'Ajustement', classe: 'p-warn' },
  RETOUR: { libelle: 'Retour', classe: 'p-prep' },
  RESERVATION: { libelle: 'Réservation', classe: 'p-conf' },
};
