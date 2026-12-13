// Toutes les adresses du site, en un coup d'œil : la boutique (publique) puis l'espace équipe (/equipe).
import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router';

// La boutique
import { EspaceBoutique, GabaritBoutique } from './boutique/Gabarit.jsx';
import Accueil from './boutique/pages/Accueil.jsx';
import Catalogue from './boutique/pages/Catalogue.jsx';
import FicheProduit from './boutique/pages/FicheProduit.jsx';
import MaListe from './boutique/pages/MaListe.jsx';
import BonDeCommande from './boutique/pages/BonDeCommande.jsx';
import Merci from './boutique/pages/Merci.jsx';
import Suivi from './boutique/pages/Suivi.jsx';
import Connexion from './boutique/pages/Connexion.jsx';
import Inscription from './boutique/pages/Inscription.jsx';
import MotDePasse from './boutique/pages/MotDePasse.jsx';
import NouveauMotDePasse from './boutique/pages/NouveauMotDePasse.jsx';
import Compte from './boutique/pages/Compte.jsx';
import Professionnels from './boutique/pages/Professionnels.jsx';
import NourPage from './boutique/pages/NourPage.jsx';
import Introuvable from './boutique/pages/Introuvable.jsx';
import Livraison from './boutique/pages/Livraison.jsx';

// L'espace équipe : chaque page est chargée à la demande (lazy). Un visiteur de la boutique
// ne télécharge jamais le code du back-office ; Vite en fait des fichiers séparés.
import { EspaceEquipe, GabaritEquipe, Protege } from './equipe/Gabarit.jsx';
const ConnexionEquipe = lazy(() => import('./equipe/pages/Connexion.jsx'));
const TableauDeBord = lazy(() => import('./equipe/pages/TableauDeBord.jsx'));
const Profil = lazy(() => import('./equipe/pages/Profil.jsx'));
const Commandes = lazy(() => import('./equipe/pages/commandes/Commandes.jsx'));
const CommandeDetail = lazy(() => import('./equipe/pages/commandes/CommandeDetail.jsx'));
const NouvelleCommande = lazy(() => import('./equipe/pages/commandes/NouvelleCommande.jsx'));
const Preparation = lazy(() => import('./equipe/pages/commandes/Preparation.jsx'));
const Clients = lazy(() => import('./equipe/pages/clients/Clients.jsx'));
const ClientFiche = lazy(() => import('./equipe/pages/clients/ClientFiche.jsx'));
const ClientFormulaire = lazy(() => import('./equipe/pages/clients/ClientFormulaire.jsx'));
const Produits = lazy(() => import('./equipe/pages/catalogue/Produits.jsx'));
const ProduitFormulaire = lazy(() => import('./equipe/pages/catalogue/ProduitFormulaire.jsx'));
const Fournisseurs = lazy(() => import('./equipe/pages/catalogue/Fournisseurs.jsx'));
const Stock = lazy(() => import('./equipe/pages/catalogue/Stock.jsx'));
const Approvisionnements = lazy(() => import('./equipe/pages/catalogue/Approvisionnements.jsx'));
const Inventaire = lazy(() => import('./equipe/pages/catalogue/Inventaire.jsx'));
const Factures = lazy(() => import('./equipe/pages/finance/Factures.jsx'));
const Avoirs = lazy(() => import('./equipe/pages/finance/Avoirs.jsx'));
const Rapports = lazy(() => import('./equipe/pages/finance/Rapports.jsx'));
const ChiffreAffaires = lazy(() => import('./equipe/pages/finance/ChiffreAffaires.jsx'));
const Statistiques = lazy(() => import('./equipe/pages/administration/Statistiques.jsx'));
const Utilisateurs = lazy(() => import('./equipe/pages/administration/Utilisateurs.jsx'));
const Exports = lazy(() => import('./equipe/pages/administration/Exports.jsx'));
const Emails = lazy(() => import('./equipe/pages/administration/Emails.jsx'));
const Journal = lazy(() => import('./equipe/pages/administration/Journal.jsx'));
const Parametres = lazy(() => import('./equipe/pages/administration/Parametres.jsx'));

/** Raccourci : la page, protégée par le droit du module (voir serveur/src/droits.js). */
const page = (module, element, action = 'lire') => <Protege module={module} action={action}>{element}</Protege>;

export default function App() {
  return (
    <Routes>
      <Route element={<EspaceBoutique />}>
        <Route element={<GabaritBoutique enTete={false} />}>
          <Route index element={<Accueil />} />
        </Route>
        <Route element={<GabaritBoutique />}>
          <Route path="catalogue" element={<Catalogue />} />
          <Route path="produits/:code" element={<FicheProduit />} />
          <Route path="liste" element={<MaListe />} />
          <Route path="commande" element={<BonDeCommande />} />
          <Route path="commande/:numero/merci" element={<Merci />} />
          <Route path="suivi" element={<Suivi />} />
          <Route path="compte" element={<Compte />} />
          <Route path="professionnels" element={<Professionnels />} />
          <Route path="livraison" element={<Livraison />} />
        </Route>
        <Route element={<GabaritBoutique pied={false} />}>
          <Route path="connexion" element={<Connexion />} />
          <Route path="inscription" element={<Inscription />} />
          <Route path="mot-de-passe" element={<MotDePasse />} />
          <Route path="mot-de-passe/nouveau" element={<NouveauMotDePasse />} />
          <Route path="nour" element={<NourPage />} />
          <Route path="*" element={<Introuvable />} />
        </Route>
      </Route>

      <Route path="equipe" element={<EspaceEquipe />}>
        <Route path="connexion" element={<ConnexionEquipe />} />
        <Route element={<GabaritEquipe />}>
          <Route index element={page('tableau', <TableauDeBord />)} />
          <Route path="profil" element={<Profil />} />
          <Route path="commandes" element={page('commandes', <Commandes />)} />
          <Route path="commandes/nouvelle" element={page('commandes', <NouvelleCommande />, 'modifier')} />
          <Route path="commandes/:numero" element={page('commandes', <CommandeDetail />)} />
          <Route path="commandes/:numero/modifier" element={page('commandes', <NouvelleCommande />, 'modifier')} />
          <Route path="preparation/:numero" element={page('commandes', <Preparation />, 'preparer')} />
          <Route path="clients" element={page('clients', <Clients />)} />
          <Route path="clients/nouveau" element={page('clients', <ClientFormulaire />, 'modifier')} />
          <Route path="clients/:code" element={page('clients', <ClientFiche />)} />
          <Route path="clients/:code/modifier" element={page('clients', <ClientFormulaire />, 'modifier')} />
          <Route path="produits" element={page('produits', <Produits />)} />
          <Route path="produits/nouveau" element={page('produits', <ProduitFormulaire />, 'modifier')} />
          <Route path="produits/:code" element={page('produits', <ProduitFormulaire />)} />
          <Route path="fournisseurs" element={page('produits', <Fournisseurs />)} />
          <Route path="stock" element={page('stock', <Stock />)} />
          <Route path="approvisionnements" element={page('stock', <Approvisionnements />)} />
          <Route path="inventaire" element={page('stock', <Inventaire />)} />
          <Route path="factures" element={page('factures', <Factures />)} />
          <Route path="avoirs" element={page('factures', <Avoirs />)} />
          <Route path="rapports" element={page('rapports', <Rapports />)} />
          <Route path="chiffre-affaires" element={page('rapports', <ChiffreAffaires />)} />
          <Route path="statistiques" element={page('rapports', <Statistiques />)} />
          <Route path="utilisateurs" element={page('administration', <Utilisateurs />)} />
          <Route path="exports" element={page('exports', <Exports />)} />
          <Route path="emails" element={page('administration', <Emails />)} />
          <Route path="journal" element={page('administration', <Journal />)} />
          <Route path="parametres" element={page('administration', <Parametres />)} />
          <Route path="*" element={<Navigate to="/equipe" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
