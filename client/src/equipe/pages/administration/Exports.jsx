// Les exports : chaque table de la base en CSV, Excel ou PDF. Le serveur fabrique le fichier (routes/exports.js)
// et enregistre l'export dans l'historique et le journal.
import { useEffect, useState } from 'react';
import { avecParametres } from '../../../api.js';
import { useApi } from '../../../hooks/useApi.js';
import { useGabarit, Barre } from '../../Gabarit.jsx';
import { mad, dateHeure } from '../../../format.js';
import Icone from '../../../composants/Icone.jsx';
import { Champ } from '../../../composants/Formulaire.jsx';
import { Chargement } from '../../../composants/Etats.jsx';

const ICONES = { commandes: 'orders', lignes: 'list', clients: 'clients', produits: 'box', fournisseurs: 'truck', factures: 'invoice', paiements: 'cash', mouvements: 'layers', journal: 'journal' };
const FORMATS = [['csv', 'CSV'], ['xlsx', 'Excel'], ['pdf', 'PDF']];

/** Le premier et le dernier jour du mois précédent la date de référence. */
function moisPrecedent(aujourdhui) {
  const d = new Date(`${aujourdhui ?? new Date().toISOString().slice(0, 10)}T12:00:00Z`);
  const debut = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
  const fin = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0));
  return [debut.toISOString().slice(0, 10), fin.toISOString().slice(0, 10)];
}

export default function Exports() {
  const { donnees, recharger } = useApi('/exports');
  const { compteurs } = useGabarit();
  const [jeu, setJeu] = useState('factures');
  const [format, setFormat] = useState('xlsx');
  const [periode, setPeriode] = useState(['', '']);
  const [colonnes, setColonnes] = useState(null);

  useEffect(() => { if (compteurs?.aujourdhui) setPeriode(moisPrecedent(compteurs.aujourdhui)); }, [compteurs?.aujourdhui]);
  const choisi = donnees?.jeux.find((j) => j.cle === jeu);
  useEffect(() => { if (choisi) setColonnes(choisi.colonnes.map((c) => c.cle)); }, [choisi]);

  const lien = (cle, f, avecFiltres) => avecParametres(`/api/exports/${cle}`, {
    format: f,
    ...(avecFiltres && choisi?.periode ? { du: periode[0], au: periode[1] } : {}),
    ...(avecFiltres && colonnes && colonnes.length !== choisi?.colonnes.length ? { colonnes: colonnes.join(',') } : {}),
  });
  // Le téléchargement est un simple lien : le cookie de session part avec, le serveur vérifie le droit « exports ».
  const apresTelechargement = () => setTimeout(recharger, 1200);

  return (
    <>
      <Barre titre="Exports" sousTitre="Toutes les données de la base, en CSV, Excel ou PDF. Chaque export est enregistré dans le journal." />
      {!donnees ? <Chargement /> : (
        <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) 380px', gap: 16 }}>
          <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
            <ul style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 12 }}>
              {donnees.jeux.map((j) => (
                <li key={j.cle} className="panel" style={{ padding: '16px 18px', borderRadius: 18, ...(j.cle === jeu ? { boxShadow: '0 0 0 2px #1C2B4B, 0 14px 34px -20px rgba(18,46,58,.3)' } : {}) }}>
                  <button type="button" onClick={() => setJeu(j.cle)} style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: 0, border: 0, background: 'none', textAlign: 'left' }}>
                    <span className="pl nd p-draft" style={{ width: 36, height: 36, padding: 0, justifyContent: 'center', borderRadius: 11 }}><Icone nom={ICONES[j.cle] ?? 'file'} taille={18} /></span>
                    <span style={{ flex: 1, lineHeight: 1.3 }}><b style={{ fontSize: 15 }}>{j.titre}</b><span className="mut num" style={{ display: 'block', fontSize: 12.5 }}>{mad(j.lignes, 0)} lignes</span></span>
                  </button>
                  <p className="mut" style={{ fontSize: 13, marginTop: 10, minHeight: 38 }}>{j.colonnes.map((c) => c.libelle).join(', ')}</p>
                  <p style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                    {FORMATS.map(([f, t]) => <a key={f} className="btn b-paper xs" href={lien(j.cle, f, false)} download onClick={apresTelechargement}>{t}</a>)}
                  </p>
                </li>
              ))}
            </ul>
            <section className="panel scrollx" aria-labelledby="historique" style={{ padding: '18px 0 6px' }}>
              <h2 id="historique" style={{ fontSize: 16, fontWeight: 650, padding: '0 20px 10px' }}>Derniers exports</h2>
              <table className="tbl">
                <thead><tr><th>Date</th><th>Données</th><th>Format</th><th className="r">Lignes</th><th>Par</th></tr></thead>
                <tbody>
                  {donnees.historique.map((e, i) => (
                    <tr key={i}>
                      <td className="num">{dateHeure(e.date_export)}</td>
                      <td><b style={{ fontWeight: 600 }}>{donnees.jeux.find((j) => j.cle === e.jeu)?.titre ?? e.jeu}</b><span className="sub">{e.periode}</span></td>
                      <td><span className="ch">{e.format === 'XLSX' ? 'Excel' : e.format}</span></td>
                      <td className="r num">{mad(e.nb_lignes, 0)}</td>
                      <td>{e.utilisateur}{e.planifie && <span className="sub">planifié</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          <aside className="panel" aria-labelledby="nouvel-export" style={{ position: 'sticky', top: 14, padding: '20px 20px 18px' }}>
            <h2 id="nouvel-export" style={{ fontSize: 17, fontWeight: 700 }}>Nouvel export</h2>
            <Champ label="Données" style={{ marginTop: 16 }}>
              <select value={jeu} onChange={(e) => setJeu(e.target.value)}>{donnees.jeux.map((j) => <option key={j.cle} value={j.cle}>{j.titre}</option>)}</select>
            </Champ>
            {choisi?.periode && (
              <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10, marginTop: 14 }}>
                <Champ label="Du"><input type="date" value={periode[0]} onChange={(e) => setPeriode([e.target.value, periode[1]])} /></Champ>
                <Champ label="Au"><input type="date" value={periode[1]} onChange={(e) => setPeriode([periode[0], e.target.value])} /></Champ>
              </div>
            )}
            <p style={{ fontSize: 13, fontWeight: 600, margin: '14px 0 6px' }}>Colonnes</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {choisi?.colonnes.map((c) => {
                const on = colonnes?.includes(c.cle);
                return (
                  <button key={c.cle} type="button" aria-pressed={on} className={`btn xs ${on ? 'b-ink' : 'b-paper'}`} style={{ gap: 5 }}
                    onClick={() => setColonnes(on ? colonnes.filter((x) => x !== c.cle) : [...colonnes, c.cle])}>
                    {on && <Icone nom="check" taille={13} epaisseur={2.4} />}{c.libelle}
                  </button>
                );
              })}
            </div>
            <p style={{ fontSize: 13, fontWeight: 600, margin: '14px 0 6px' }}>Format</p>
            <div className="seg" role="radiogroup" aria-label="Format" style={{ display: 'flex' }}>
              {FORMATS.map(([f, t]) => <button key={f} type="button" role="radio" aria-checked={format === f} aria-pressed={format === f} style={{ flex: 1, justifyContent: 'center' }} onClick={() => setFormat(f)}>{t}</button>)}
            </div>
            <a className="btn b-ink" href={lien(jeu, format, true)} download onClick={apresTelechargement} style={{ width: '100%', marginTop: 18, pointerEvents: colonnes?.length ? 'auto' : 'none', opacity: colonnes?.length ? 1 : 0.5 }}>
              <Icone nom="download" taille={18} />Exporter {choisi?.titre.toLowerCase()}
            </a>
            <p className="mut" style={{ fontSize: 12.5, marginTop: 10 }}>Fichier : {jeu}{choisi?.periode && periode[0] ? `-${periode[0]}` : ''}.{format}</p>
          </aside>
        </div>
      )}
    </>
  );
}
