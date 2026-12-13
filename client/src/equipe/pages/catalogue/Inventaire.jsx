// L'inventaire d'un rayon : on compte, on saisit, puis on valide. Chaque écart devient un ajustement de stock.
import { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { useSearchParams } from 'react-router';
import { api } from '../../../api.js';
import { useApi } from '../../../hooks/useApi.js';
import { useEquipe } from '../../../contextes/SessionEquipe.jsx';
import { useToast } from '../../../contextes/Toast.jsx';
import { useGabarit, Barre } from '../../Gabarit.jsx';
import { mad, dateCourte, pluriel } from '../../../format.js';
import Icone from '../../../composants/Icone.jsx';
import Modale from '../../../composants/Modale.jsx';
import { Champ } from '../../../composants/Formulaire.jsx';
import { Chargement, Vide } from '../../../composants/Etats.jsx';

const signe = (n) => (n > 0 ? '+' : n < 0 ? '−' : '');

/** Une ligne de comptage : la saisie part au serveur quand on quitte le champ. */
function LigneComptage({ l, numero, modifiable, onSaisi }) {
  const [valeur, setValeur] = useState(l.stock_compte ?? '');
  const toast = useToast();
  useEffect(() => { setValeur(l.stock_compte ?? ''); }, [l.stock_compte]);
  const ecart = l.stock_compte == null ? null : l.stock_compte - l.stock_theorique;

  async function enregistrer() {
    const v = valeur === '' ? null : Number(valeur);
    if (v === (l.stock_compte ?? null)) return;
    try {
      await api.patch(`/inventaires/${numero}/lignes/${l.code}`, { stock_compte: v });
      onSaisi();
    } catch (e) { toast(e.message, 'err'); }
  }

  return (
    <tr>
      <td><b style={{ fontWeight: 600 }}>{l.designation}</b><span className="sub num">{l.code}</span></td>
      <td className="r num">{l.stock_theorique}</td>
      <td className="r">
        <span className="in" style={{ width: 84, height: 36, padding: '0 10px', display: 'inline-flex', ...(ecart ? { boxShadow: '0 0 0 1.5px #A3AE3C' } : {}) }}>
          <input className="num" inputMode="numeric" placeholder="—" aria-label={`Quantité comptée, ${l.designation}`} value={valeur} disabled={!modifiable}
            onChange={(e) => setValeur(e.target.value.replace(/\D/g, ''))} onBlur={enregistrer} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            style={{ textAlign: 'right', fontWeight: 600 }} />
        </span>
      </td>
      <td className="r">
        {ecart === null ? <span className="mut">à compter</span> : (
          <><b className="num" style={{ color: ecart < 0 ? '#943457' : ecart > 0 ? '#16624F' : '#566778' }}>{ecart ? `${signe(ecart)}${Math.abs(ecart)}` : '0'}</b>
            {ecart !== 0 && <span className="sub num">{signe(ecart)}{mad(Math.abs(ecart * l.prix_unitaire))} MAD</span>}</>
        )}
      </td>
    </tr>
  );
}

export default function Inventaire() {
  const [params, setParams] = useSearchParams();
  const liste = useApi('/inventaires');
  const references = useApi('/references');
  const enCours = liste.donnees?.find((i) => i.statut === 'EN_COURS');
  const numero = params.get('inventaire') ?? enCours?.numero;
  const fiche = useApi(numero ? `/inventaires/${numero}` : null);
  const { peut } = useEquipe();
  const { rechargerCompteurs } = useGabarit();
  const toast = useToast();
  const [texte, setTexte] = useState('');
  const [ouvrir, setOuvrir] = useState(false);
  const [rayon, setRayon] = useState('');
  const [valider, setValider] = useState(false);
  const modifiable = peut('stock', 'modifier') && fiche.donnees?.statut === 'EN_COURS';

  const i = fiche.donnees;
  const calcul = useMemo(() => {
    if (!i) return null;
    const comptes = i.lignes.filter((l) => l.stock_compte != null);
    const ecarts = comptes.filter((l) => l.stock_compte !== l.stock_theorique);
    return { comptes: comptes.length, ecarts: ecarts.length, valeur: ecarts.reduce((s, l) => s + (l.stock_compte - l.stock_theorique) * l.prix_unitaire, 0) };
  }, [i]);
  const lignes = i?.lignes.filter((l) => `${l.code} ${l.designation}`.toLowerCase().includes(texte.toLowerCase())) ?? [];
  const rayons = [...new Set((references.donnees?.rayons ?? []).map((r) => r.rayon))].sort();

  async function ouvrirInventaire() {
    try {
      const r = await api.post('/inventaires', { rayon });
      toast(`Inventaire ${r.numero} ouvert`);
      setOuvrir(false);
      liste.recharger();
      setParams({ inventaire: r.numero });
    } catch (e) { toast(e.message, 'err'); }
  }

  async function validerInventaire() {
    try {
      const r = await api.post(`/inventaires/${numero}/valider`);
      toast(`Inventaire validé : ${pluriel(r.ajustements, 'ajustement')} de stock`);
      setValider(false);
      fiche.recharger(); liste.recharger(); rechargerCompteurs();
    } catch (e) { toast(e.message, 'err'); }
  }

  const precedents = (liste.donnees ?? []).filter((x) => x.numero !== numero);
  return (
    <>
      <Barre titre={i ? `Inventaire ${i.numero}, rayon ${i.rayon.toLowerCase()}` : 'Inventaire'}
        sousTitre={i ? `Ouvert le ${dateCourte(i.ouvert_le)} par ${i.cree_par_nom ?? 'l’équipe'}. ${i.statut === 'VALIDE' ? `Validé le ${dateCourte(i.valide_le)}.` : 'On compte, on saisit, puis on valide : les écarts deviennent des ajustements de stock.'}` : 'Aucun inventaire en cours.'}>
        {i && <button className="btn b-paper sm" type="button" onClick={() => { flushSync(() => setTexte('')); window.print(); }}><Icone nom="print" taille={17} />Feuille de comptage</button>}
        {peut('stock', 'modifier') && !enCours && <button className="btn b-paper sm" type="button" onClick={() => setOuvrir(true)}><Icone nom="plus" taille={17} />Ouvrir un inventaire</button>}
        {modifiable && <button className="btn b-ink sm" type="button" disabled={!calcul?.comptes} onClick={() => setValider(true)}><Icone nom="check" taille={16} epaisseur={2.2} />Valider l’inventaire</button>}
      </Barre>

      {!liste.donnees ? <Chargement /> : !i ? (
        fiche.chargement ? <Chargement /> : <section className="panel"><Vide icone="list" titre="Aucun inventaire">Ouvrez l’inventaire d’un rayon pour compter le stock réel.</Vide></section>
      ) : (
        <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: 16 }}>
          <section className="panel scrollx" aria-label="Comptage" style={{ padding: '16px 0 6px' }}>
            <p className="seulement-impression" style={{ padding: '0 20px 12px', fontSize: 12 }}>Feuille de comptage. Compté par : ________________  Le : ____ / ____ / ________</p>
            <div className="ne-pas-imprimer" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '0 20px 14px', flexWrap: 'wrap' }}>
              <span className="in" style={{ width: 260, maxWidth: '100%', height: 38 }}>
                <Icone nom="search" taille={17} style={{ color: '#566778' }} />
                <input type="search" aria-label="Chercher un produit" placeholder="Code ou désignation" value={texte} onChange={(e) => setTexte(e.target.value)} />
              </span>
              <span style={{ flex: 1, minWidth: 200, display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5 }}>
                <span className="bar" style={{ flex: 1, height: 6 }}><span style={{ width: `${(calcul.comptes / i.lignes.length) * 100}%`, background: '#1C7A63' }} /></span>
                <b className="num">{calcul.comptes} sur {i.lignes.length}</b> comptés
              </span>
            </div>
            <table className="tbl">
              <thead><tr><th>Produit</th><th className="r">Stock théorique</th><th className="r">Compté</th><th className="r">Écart</th></tr></thead>
              <tbody>{lignes.map((l) => <LigneComptage key={l.code} l={l} numero={i.numero} modifiable={modifiable} onSaisi={fiche.recharger} />)}</tbody>
            </table>
          </section>

          <aside className="ne-pas-imprimer" style={{ display: 'grid', gap: 16 }}>
            <section className="panel" style={{ padding: '18px 20px' }}>
              <h2 style={{ fontSize: 15, fontWeight: 650 }}>Écarts constatés</h2>
              <p className="num" style={{ fontSize: 26, fontWeight: 700, letterSpacing: '-.02em', marginTop: 8, color: calcul.valeur < 0 ? '#943457' : calcul.valeur > 0 ? '#16624F' : undefined }}>
                {signe(calcul.valeur)}{mad(Math.abs(calcul.valeur))}<span style={{ fontSize: 14, color: '#566778', marginLeft: 4 }}>MAD</span>
              </p>
              <p className="mut" style={{ fontSize: 13 }}>{pluriel(calcul.ecarts, 'produit')} sur {calcul.comptes} comptés, au prix de vente HT</p>
              <p style={{ fontSize: 13, marginTop: 12, padding: '10px 12px', borderRadius: 12, background: 'rgba(28,43,75,.04)' }}>À la validation, chaque écart crée un mouvement d’ajustement, et le stock prend la valeur comptée. Tout passe en une seule transaction.</p>
            </section>
            {precedents.length > 0 && (
              <section className="panel" style={{ padding: '18px 20px 10px' }}>
                <h2 style={{ fontSize: 15, fontWeight: 650 }}>Inventaires précédents</h2>
                <ul style={{ marginTop: 6 }}>
                  {precedents.map((x) => (
                    <li key={x.numero}>
                      <button type="button" onClick={() => setParams({ inventaire: x.numero })} style={{ display: 'flex', width: '100%', justifyContent: 'space-between', gap: 10, padding: '9px 0', border: 0, borderTop: '1px solid rgba(28,43,75,.07)', background: 'none', textAlign: 'left', fontSize: 13.5 }}>
                        <span><b style={{ fontWeight: 600 }}>{x.numero}</b>, {x.rayon.toLowerCase()}<span className="mut" style={{ display: 'block', fontSize: 12.5 }}>{x.statut === 'VALIDE' ? `validé le ${dateCourte(x.valide_le)}` : 'en cours'}, {pluriel(x.nb, 'produit')}</span></span>
                        <b className="num" style={{ color: x.ecart_valeur < 0 ? '#943457' : '#16624F' }}>{signe(x.ecart_valeur)}{mad(Math.abs(x.ecart_valeur))}</b>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        </div>
      )}

      {ouvrir && (
        <Modale titre="Ouvrir un inventaire" sousTitre="On fige le stock théorique de chaque produit du rayon, puis on compte." onFermer={() => setOuvrir(false)}>
          <Champ label="Rayon">
            <select value={rayon} onChange={(e) => setRayon(e.target.value)}>
              <option value="">Choisir un rayon</option>
              {rayons.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </Champ>
          <div style={{ display: 'flex', gap: 8, marginTop: 18, justifyContent: 'flex-end' }}>
            <button className="btn b-paper sm" type="button" onClick={() => setOuvrir(false)}>Annuler</button>
            <button className="btn b-ink sm" type="button" disabled={!rayon} onClick={ouvrirInventaire}>Ouvrir</button>
          </div>
        </Modale>
      )}
      {valider && calcul && (
        <Modale titre="Valider l’inventaire ?" sousTitre={`${pluriel(calcul.ecarts, 'écart')} pour ${signe(calcul.valeur)}${mad(Math.abs(calcul.valeur))} MAD.`} onFermer={() => setValider(false)}>
          <p style={{ fontSize: 14 }}>Le stock de chaque produit compté prend la valeur saisie. Les produits non comptés ({i.lignes.length - calcul.comptes}) ne changent pas. Un inventaire validé ne se modifie plus.</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 18, justifyContent: 'flex-end' }}>
            <button className="btn b-paper sm" type="button" onClick={() => setValider(false)}>Revenir</button>
            <button className="btn b-ink sm" type="button" onClick={validerInventaire}>Valider</button>
          </div>
        </Modale>
      )}
    </>
  );
}
