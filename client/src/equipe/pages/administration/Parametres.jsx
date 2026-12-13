// Paramètres : l'entreprise (en-tête des factures), la boutique, Nour et ses permissions, la date de démonstration.
// Chaque réglage est une ligne de la table parametre (clé, valeur) ; les permissions de Nour, la table nour_permission.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../../api.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../contextes/Toast.jsx';
import { useGabarit, Barre } from '../../Gabarit.jsx';
import { mad } from '../../../format.js';
import Icone from '../../../composants/Icone.jsx';
import { Nour } from '../../../composants/Marque.jsx';
import { Champ, Interrupteur, Segment } from '../../../composants/Formulaire.jsx';
import { Chargement } from '../../../composants/Etats.jsx';

const ROLES_NOUR = [['VISITEUR', 'Visiteur'], ['CLIENT', 'Client'], ['COMMERCIAL', 'Commercial'], ['MAGASINIER', 'Magasinier'], ['COMPTABLE', 'Comptable'], ['ADMIN', 'Admin']];
const ACTIONS_NOUR = [
  ['chercher_produits', 'Chercher des produits'], ['remplir_liste', 'Remplir une liste'], ['creer_brouillon_commande', 'Créer des brouillons de commande'],
  ['preparer_bon_approvisionnement', 'Préparer des bons d’approvisionnement'], ['envoyer_relance', 'Préparer des relances'],
];
const SECTIONS = [['entreprise', 'building', 'Entreprise'], ['boutique', 'globe', 'Boutique en ligne'], ['nour', null, 'Assistant Nour'], ['demo', 'cal', 'Démonstration']];

function Rangee({ libelle, sous, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20, padding: '16px 20px', borderTop: '1px solid rgba(28,43,75,.07)', flexWrap: 'wrap' }}>
      <div style={{ lineHeight: 1.35, minWidth: 220, flex: 1 }}><p style={{ fontWeight: 600, fontSize: 14.5 }}>{libelle}</p>{sous && <p className="mut" style={{ fontSize: 13 }}>{sous}</p>}</div>
      {children}
    </div>
  );
}

export default function Parametres() {
  const { donnees, recharger } = useApi('/parametres');
  const { rechargerCompteurs } = useGabarit();
  const toast = useToast();
  const [p, setP] = useState(null);
  const [permissions, setPermissions] = useState([]);
  useEffect(() => { if (donnees) { setP(donnees.parametres); setPermissions(donnees.nour); } }, [donnees]);

  if (!p) return <Chargement />;
  const champ = (cle) => ({ value: p[cle] ?? '', onChange: (e) => setP({ ...p, [cle]: e.target.value }) });

  async function enregistrer(cles, message = 'Paramètres enregistrés') {
    try {
      await api.put('/parametres', Object.fromEntries(cles.map((c) => [c, p[c] ?? ''])));
      toast(message);
      recharger(); rechargerCompteurs();
    } catch (e) { toast(e.message, 'err'); }
  }
  // Les langues de la boutique et de Nour : « fr,ar,en,darija » (le français ne se retire pas)
  const langues = (p?.nour_langues ?? 'fr,ar,en,darija').split(',').filter(Boolean);
  function basculerLangue(k) {
    const suite = langues.includes(k) ? langues.filter((l) => l !== k) : [...langues, k];
    const valeur = ['fr', 'ar', 'en', 'darija'].filter((l) => l === 'fr' || suite.includes(l)).join(',');
    setP((x) => ({ ...x, nour_langues: valeur }));
    api.put('/parametres', { nour_langues: valeur })
      .then(() => toast(langues.includes(k) ? 'Langue retirée de la boutique et de Nour' : 'Langue ajoutée à la boutique et à Nour'))
      .catch((e) => { toast(e.message, 'err'); recharger(); });
  }

  async function basculerPermission(role, action, autorise) {
    setPermissions((ps) => ps.map((x) => (x.role === role && x.action === action ? { ...x, autorise } : x)));
    try { await api.put('/parametres/nour', [{ role, action, autorise }]); } catch (e) { toast(e.message, 'err'); recharger(); }
  }
  const permis = (role, action) => permissions.find((x) => x.role === role && x.action === action)?.autorise ?? false;

  return (
    <>
      <Barre titre="Paramètres" />
      <div className="g2" style={{ gridTemplateColumns: '260px minmax(0, 1fr)', gap: 16, marginTop: -8 }}>
        <nav className="panel wide" aria-label="Catégories de réglages" style={{ padding: '10px 8px', position: 'sticky', top: 14 }}>
          <ul>
            {SECTIONS.map(([id, icone, titre]) => (
              <li key={id}>
                <a href={`#${id}`} style={{ display: 'flex', alignItems: 'center', gap: 11, height: 40, padding: '0 10px', borderRadius: 11, textDecoration: 'none', fontSize: 14.5, fontWeight: 500 }}>
                  {icone ? <span style={{ width: 26, height: 26, borderRadius: 8, background: '#E7EFF8', color: '#2B5788', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icone nom={icone} taille={16} /></span> : <Nour taille={26} />}{titre}
                </a>
              </li>
            ))}
            <li style={{ height: 1, background: 'rgba(28,43,75,.08)', margin: '6px 8px' }} />
            {[['/equipe/utilisateurs', 'key', 'Utilisateurs et rôles'], ['/equipe/exports', 'swap', 'Import et export'], ['/equipe/journal', 'journal', 'Journal d’activité']].map(([lien, icone, titre]) => (
              <li key={lien}><Link to={lien} style={{ display: 'flex', alignItems: 'center', gap: 11, height: 40, padding: '0 10px', borderRadius: 11, textDecoration: 'none', fontSize: 14.5, fontWeight: 500 }}>
                <span style={{ width: 26, height: 26, borderRadius: 8, background: '#E6ECEF', color: '#4C5D69', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icone nom={icone} taille={16} /></span>{titre}</Link></li>
            ))}
          </ul>
        </nav>

        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <section id="entreprise" className="panel" style={{ padding: '22px 22px' }}>
            <h2 style={{ fontSize: 17, fontWeight: 700 }}>Entreprise</h2>
            <p className="mut" style={{ fontSize: 13.5 }}>Ces informations figurent en tête des factures, bons de livraison et avoirs en PDF.</p>
            <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 14, marginTop: 16 }}>
              <Champ label="Raison sociale"><input {...champ('entreprise_nom')} /></Champ>
              <Champ label="Adresse"><input {...champ('entreprise_adresse')} /></Champ>
              <Champ label="ICE"><input {...champ('entreprise_ice')} inputMode="numeric" /></Champ>
              <Champ label="Identifiant fiscal (IF)"><input {...champ('entreprise_if')} /></Champ>
              <Champ label="Registre du commerce (RC)"><input {...champ('entreprise_rc')} /></Champ>
            </div>
            <button className="btn b-paper sm" type="button" style={{ marginTop: 16 }} onClick={() => enregistrer(['entreprise_nom', 'entreprise_adresse', 'entreprise_ice', 'entreprise_if', 'entreprise_rc'])}>Enregistrer</button>
          </section>

          <section id="boutique" className="panel" style={{ padding: '22px 22px' }}>
            <h2 style={{ fontSize: 17, fontWeight: 700 }}>Boutique en ligne</h2>
            <p className="mut" style={{ fontSize: 13.5 }}>Les frais s’ajoutent aux commandes web des particuliers sous le seuil de gratuité.</p>
            <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 14, marginTop: 16 }}>
              <Champ label="Frais de livraison HT"><input {...champ('frais_livraison_ht')} inputMode="decimal" /><span className="mut">MAD</span></Champ>
              <Champ label="Livraison offerte dès (TTC)"><input {...champ('livraison_offerte_des_ttc')} inputMode="decimal" /><span className="mut">MAD</span></Champ>
            </div>
            <p className="mut" style={{ fontSize: 13, marginTop: 10 }}>Aujourd’hui : {mad(p.frais_livraison_ht)} MAD HT sous {mad(p.livraison_offerte_des_ttc, 0)} MAD TTC.</p>
            <button className="btn b-paper sm" type="button" style={{ marginTop: 14 }} onClick={() => enregistrer(['frais_livraison_ht', 'livraison_offerte_des_ttc'])}>Enregistrer</button>
          </section>

          <section id="nour" className="panel" style={{ padding: '22px 20px 4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, paddingBottom: 18 }}>
              <Nour taille={52} />
              <div><h2 style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-.02em' }}>Assistant Nour</h2><p className="mut" style={{ fontSize: 14 }}>Aide les visiteurs, les clients et l’équipe. Agit seulement après confirmation.</p></div>
            </div>
            <Rangee libelle="Activer Nour" sous="Visible sur la boutique et dans l’espace équipe.">
              <Interrupteur actif={p.nour_actif !== 'false'} label="Activer Nour" onChange={(v) => { setP({ ...p, nour_actif: String(v) }); api.put('/parametres', { nour_actif: String(v) }).then(() => toast(v ? 'Nour est activée' : 'Nour est en pause')); }} />
            </Rangee>
            <Rangee libelle="Ton des réponses" sous="Chaleureux pour la boutique, plus direct pour l’équipe.">
              <Segment label="Ton" valeur={p.nour_ton ?? 'CHALEUREUX'} options={[['FORMEL', 'Formel'], ['CHALEUREUX', 'Chaleureux']]}
                onChange={(v) => { setP({ ...p, nour_ton: v }); api.put('/parametres', { nour_ton: v }).then(() => toast('Ton enregistré')); }} />
            </Rangee>
            <Rangee libelle="Langues" sous="Le sélecteur de la boutique propose ces langues, et Nour y répond. Le darija sert seulement à Nour (avec Gemini) ; le français reste toujours actif.">
              <div role="group" aria-label="Langues" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                {[['fr', 'Français'], ['ar', 'العربية'], ['en', 'English'], ['darija', 'Darija']].map(([k, l]) => {
                  const actif = langues.includes(k);
                  return (
                    <button key={k} type="button" className={`btn xs ${actif ? 'b-ink' : 'b-paper'}`} style={{ gap: 6 }} lang={k === 'ar' ? 'ar' : undefined}
                      aria-pressed={actif} disabled={k === 'fr'} title={k === 'fr' ? 'Le français reste toujours actif' : undefined} onClick={() => basculerLangue(k)}>
                      {actif && <Icone nom="check" taille={14} epaisseur={2.4} />}{l}
                    </button>
                  );
                })}
              </div>
            </Rangee>
            <Rangee libelle="Confirmation avant chaque action" sous="Obligatoire dès qu’une action modifie des données.">
              <span className="pl nd p-draft" style={{ gap: 6 }}><Icone nom="lock" taille={13} />Toujours activée</span>
            </Rangee>
          </section>

          <section className="panel scrollx" aria-labelledby="permissions" style={{ padding: '20px 0 8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '0 20px 12px', gap: 12, flexWrap: 'wrap' }}>
              <div><h2 id="permissions" style={{ fontSize: 16, fontWeight: 650 }}>Ce que Nour peut faire, par rôle</h2><p className="mut" style={{ fontSize: 13 }}>Nour ne fait jamais plus que ce que le rôle permet déjà : le serveur vérifie aussi les droits.</p></div>
              <Link className="lk" to="/equipe/journal">Journal de l’assistant</Link>
            </div>
            <table className="tbl">
              <thead><tr><th>Action</th>{ROLES_NOUR.map(([, r]) => <th key={r} className="c">{r}</th>)}</tr></thead>
              <tbody>
                {ACTIONS_NOUR.map(([action, libelle]) => (
                  <tr key={action}>
                    <td style={{ fontWeight: 500 }}>{libelle}</td>
                    {ROLES_NOUR.map(([role, r]) => (
                      <td key={role} className="c"><Interrupteur petit actif={permis(role, action)} label={`${libelle}, ${r}`} onChange={(v) => basculerPermission(role, action, v)} /></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section id="demo" className="panel" style={{ padding: '22px 22px' }}>
            <h2 style={{ fontSize: 17, fontWeight: 700 }}>Démonstration</h2>
            <p className="mut" style={{ fontSize: 13.5 }}>Les données de démonstration racontent le jeudi 5 novembre 2026. Cette date sert de « aujourd’hui » à toute l’application : échéances, retards, tableau de bord. Videz le champ pour revenir à la vraie date.</p>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', marginTop: 16, flexWrap: 'wrap' }}>
              <Champ label="Date du jour" style={{ width: 220 }}><input type="date" {...champ('aujourdhui')} /></Champ>
              <button className="btn b-paper sm" type="button" onClick={() => enregistrer(['aujourdhui'], p.aujourdhui ? `Nous sommes le ${p.aujourdhui}` : 'Retour à la vraie date')}>Appliquer</button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
