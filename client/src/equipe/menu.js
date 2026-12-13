// Le menu de l'espace équipe. Chaque lien n'apparaît que si le rôle a le droit de lire son module
// (les mêmes modules que serveur/src/droits.js). « pastille » : le compteur affiché à droite du lien.

export const MENU = [
  { groupe: 'Général', liens: [
    { libelle: 'Tableau de bord', icone: 'home', chemin: '/equipe', module: 'tableau', fin: true },
  ] },
  { groupe: 'Ventes', liens: [
    { libelle: 'Commandes', icone: 'orders', chemin: '/equipe/commandes', module: 'commandes', pastille: 'nouvelles', ton: 'bd-new' },
    { libelle: 'Clients', icone: 'clients', chemin: '/equipe/clients', module: 'clients' },
  ] },
  { groupe: 'Catalogue', liens: [
    { libelle: 'Produits', icone: 'box', chemin: '/equipe/produits', module: 'produits' },
    { libelle: 'Fournisseurs', icone: 'truck', chemin: '/equipe/fournisseurs', module: 'produits' },
    { libelle: 'Stock', icone: 'layers', chemin: '/equipe/stock', module: 'stock', pastille: 'alertes', ton: 'bd-warn' },
    { libelle: 'Approvisionnements', icone: 'restock', chemin: '/equipe/approvisionnements', module: 'stock' },
    { libelle: 'Inventaire', icone: 'list', chemin: '/equipe/inventaire', module: 'stock' },
  ] },
  { groupe: 'Finance', liens: [
    { libelle: 'Factures', icone: 'invoice', chemin: '/equipe/factures', module: 'factures', pastille: 'retards', ton: 'bd-late' },
    { libelle: 'Avoirs', icone: 'repeat', chemin: '/equipe/avoirs', module: 'factures' },
    { libelle: 'CA et TVA', icone: 'percent', chemin: '/equipe/chiffre-affaires', module: 'rapports' },
    { libelle: 'Rapports', icone: 'reports', chemin: '/equipe/rapports', module: 'rapports' },
  ] },
  { groupe: 'Administration', liens: [
    { libelle: 'Statistiques', icone: 'chart', chemin: '/equipe/statistiques', module: 'rapports' },
    { libelle: 'Utilisateurs', icone: 'key', chemin: '/equipe/utilisateurs', module: 'administration' },
    { libelle: 'Exports', icone: 'download', chemin: '/equipe/exports', module: 'exports' },
    { libelle: 'E-mails', icone: 'mail', chemin: '/equipe/emails', module: 'administration' },
    { libelle: 'Journal d’activité', icone: 'journal', chemin: '/equipe/journal', module: 'administration' },
    { libelle: 'Paramètres', icone: 'settings', chemin: '/equipe/parametres', module: 'administration' },
  ] },
];

// La barre d'onglets du téléphone : le magasinier n'a pas les mêmes besoins que la commerciale.
export const ONGLETS_TELEPHONE = {
  MAGASINIER: [
    { libelle: 'Accueil', icone: 'home', chemin: '/equipe', fin: true },
    { libelle: 'Préparer', icone: 'box', chemin: '/equipe/commandes?statut=CONFIRMEE' },
    { libelle: 'Stock', icone: 'layers', chemin: '/equipe/stock' },
    { libelle: 'Réception', icone: 'restock', chemin: '/equipe/approvisionnements' },
  ],
  AUTRES: [
    { libelle: 'Accueil', icone: 'home', chemin: '/equipe', fin: true },
    { libelle: 'Commandes', icone: 'orders', chemin: '/equipe/commandes' },
    { libelle: 'Produits', icone: 'box', chemin: '/equipe/produits' },
    { libelle: 'Clients', icone: 'clients', chemin: '/equipe/clients' },
  ],
};
