// La recherche rapide (⌘K) : commandes, clients, produits et factures, selon les droits du rôle.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useApi } from '../hooks/useApi.js';
import { useAttente } from '../hooks/useAttente.js';
import { useEquipe } from '../contextes/SessionEquipe.jsx';
import { useGabarit } from './Gabarit.jsx';
import { avecParametres } from '../api.js';
import { mad, initiales, dateCourte } from '../format.js';
import { STATUT_COMMANDE, STATUT_FACTURE, TYPE_CLIENT } from '../libelles.js';
import Icone from '../composants/Icone.jsx';
import { Avatar, Nour } from '../composants/Marque.jsx';

/** Met en valeur la partie du texte qui correspond à la recherche. */
function Surligne({ texte, cherche }) {
  const i = String(texte).toLowerCase().indexOf(cherche.toLowerCase());
  if (!cherche || i < 0) return texte;
  return <>{texte.slice(0, i)}<mark style={{ background: 'rgba(43,170,138,.28)', color: 'inherit', borderRadius: 3, padding: '0 1px' }}>{texte.slice(i, i + cherche.length)}</mark>{texte.slice(i + cherche.length)}</>;
}

const pictogramme = (icone, fond, encre) => (
  <span style={{ width: 34, height: 34, borderRadius: 10, background: fond, color: encre, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
    <Icone nom={icone} taille={17} />
  </span>
);

export default function Recherche({ onFermer }) {
  const [texte, setTexte] = useState('');
  const [actif, setActif] = useState(0);
  const cherche = useAttente(texte.trim(), 200);
  const { donnees } = useApi(cherche.length >= 2 ? avecParametres('/recherche', { q: cherche }) : null);
  const { peut } = useEquipe();
  const { basculer } = useGabarit();
  const naviguer = useNavigate();
  const champ = useRef();

  useEffect(() => { champ.current?.focus(); }, []);

  // Une seule liste de résultats, groupés, pour la navigation au clavier.
  const groupes = useMemo(() => {
    if (!donnees || cherche.length < 2) return [];
    const g = [];
    if (donnees.clients.length) g.push(['Clients', donnees.clients.map((c) => ({
      cle: c.code, lien: `/equipe/clients/${c.code}`, titre: c.nom, sous: `${c.code}, ${c.ville}, ${TYPE_CLIENT[c.type_client]?.libelle.toLowerCase()}`,
      picto: <Avatar texte={initiales(c.nom)} fond={TYPE_CLIENT[c.type_client]?.fond} encre={TYPE_CLIENT[c.type_client]?.encre} />,
    }))]);
    if (donnees.commandes.length) g.push(['Commandes', donnees.commandes.map((c) => ({
      cle: c.numero, lien: `/equipe/commandes/${c.numero}`, titre: c.numero, sous: `${c.client_nom}, ${STATUT_COMMANDE[c.statut].libelle.toLowerCase()}, le ${dateCourte(c.date_commande)}`,
      picto: pictogramme('orders', '#D5EFF0', '#155F63'), droite: mad(c.total_ttc),
    }))]);
    if (donnees.factures.length) g.push(['Factures', donnees.factures.map((f) => ({
      cle: f.numero, lien: `/equipe/factures?facture=${f.numero}`, titre: f.numero, sous: `${f.client_nom}, ${STATUT_FACTURE[f.statut].libelle.toLowerCase()}, échéance ${dateCourte(f.date_echeance)}`,
      picto: pictogramme('invoice', '#E1EEFB', '#22548F'), droite: mad(f.reste),
    }))]);
    if (donnees.produits.length) g.push(['Produits', donnees.produits.map((p) => ({
      cle: p.code, lien: `/equipe/produits/${p.code}`, titre: p.designation, sous: `${p.code}, ${p.stock} en stock`,
      picto: pictogramme('box', '#E6ECEF', '#1C2B4B'), droite: mad(p.prix_unitaire),
    }))]);
    const actions = [];
    const client = donnees.clients[0];
    if (client && peut('commandes', 'modifier')) {
      actions.push({ cle: 'nouvelle', lien: `/equipe/commandes/nouvelle?client=${client.code}`, titre: `Nouvelle commande pour ${client.nom}`, sous: 'Au comptoir', picto: pictogramme('plus', '#E6ECEF', '#1C2B4B') });
    }
    actions.push({ cle: 'nour', action: () => basculer('nour'), titre: 'Demander à Nour', sous: `« ${cherche} »`, picto: <Nour taille={34} />, droite: <span className="kbd">⌘J</span> });
    g.push(['Actions', actions]);
    return g;
  }, [donnees, cherche, peut, basculer]);

  const liste = groupes.flatMap(([, r]) => r);
  useEffect(() => { setActif(0); }, [cherche]);

  function ouvrir(r) {
    if (!r) return;
    if (r.action) r.action(); else naviguer(r.lien);
    if (!r.action) onFermer();
  }

  function clavier(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActif((a) => Math.min(a + 1, liste.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActif((a) => Math.max(a - 1, 0)); }
    if (e.key === 'Enter') { e.preventDefault(); ouvrir(liste[actif]); }
  }

  let index = -1;
  return (
    <div className="voile" style={{ alignItems: 'flex-start', paddingTop: '12vh', background: 'rgba(22,36,60,.28)' }} onMouseDown={(e) => e.target === e.currentTarget && onFermer()}>
      <div role="dialog" aria-label="Recherche rapide" className="glass" style={{ width: 660, maxWidth: '100%', borderRadius: 26, background: 'rgba(251,253,253,.92)', padding: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, height: 56, padding: '0 14px' }}>
          <Icone nom="search" taille={22} style={{ color: '#566778' }} />
          <input ref={champ} type="search" aria-label="Rechercher" placeholder="Une commande, un client, un produit, une facture" value={texte}
            onChange={(e) => setTexte(e.target.value)} onKeyDown={clavier}
            style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: 'transparent', fontSize: 20, fontWeight: 500 }} />
          <span className="kbd">esc</span>
        </div>
        <div className="hr" style={{ margin: '0 6px' }} />
        <div style={{ padding: '8px 4px 4px', maxHeight: '58vh', overflowY: 'auto' }}>
          {cherche.length < 2 && <p className="mut" style={{ fontSize: 14, padding: '14px 12px' }}>Tapez au moins deux lettres : « Com-0012 », « lycée », « cahier ».</p>}
          {groupes.map(([titre, resultats]) => (
            <div key={titre}>
              <p className="mut" style={{ fontSize: 12.5, padding: '8px 12px 6px' }}>{titre}</p>
              <ul>
                {resultats.map((r) => {
                  index += 1;
                  const i = index;
                  return (
                    <li key={r.cle}>
                      <button type="button" onClick={() => ouvrir(r)} onMouseEnter={() => setActif(i)}
                        style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', height: 54, padding: '0 12px', border: 0, borderRadius: 14, textAlign: 'left', background: i === actif ? 'rgba(155,232,211,.45)' : 'transparent' }}>
                        {r.picto}
                        <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
                          <b className="ell" style={{ display: 'block', fontSize: 14.5, fontWeight: 600 }}><Surligne texte={r.titre} cherche={cherche} /></b>
                          <span className="mut ell" style={{ display: 'block', fontSize: 12.5 }}><Surligne texte={r.sous} cherche={cherche} /></span>
                        </span>
                        {typeof r.droite === 'string' ? <b className="num" style={{ fontSize: 13.5 }}>{r.droite}</b> : r.droite}
                        {i === actif && <span className="kbd">↵</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 18, padding: '12px 16px 8px', borderTop: '1px solid rgba(28,43,75,.08)', fontSize: 12.5, color: '#566778' }}>
          <span><span className="kbd">↑</span> <span className="kbd">↓</span> naviguer</span><span><span className="kbd">↵</span> ouvrir</span><span><span className="kbd">esc</span> fermer</span>
        </div>
      </div>
    </div>
  );
}
