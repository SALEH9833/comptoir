// Une commande au comptoir, en trois étapes : le client, les produits, le récapitulatif.
// La même page modifie un brouillon (/equipe/commandes/:numero/modifier).
// Le prix n'est jamais envoyé : le serveur le lit dans le catalogue (règle R5 du sujet).
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { api, avecParametres } from '../../../api.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAttente } from '../../../hooks/useAttente.js';
import { useToast } from '../../../contextes/Toast.jsx';
import { useGabarit, Barre } from '../../Gabarit.jsx';
import { mad, initiales, pluriel } from '../../../format.js';
import { FAMILLE, TYPE_CLIENT } from '../../../libelles.js';
import Icone from '../../../composants/Icone.jsx';
import Vignette from '../../../composants/Vignette.jsx';
import Pastille from '../../../composants/Pastille.jsx';
import { Avatar } from '../../../composants/Marque.jsx';
import { Segment, ErreurFormulaire } from '../../../composants/Formulaire.jsx';
import { Chargement, Vide } from '../../../composants/Etats.jsx';
import Modale from '../../../composants/Modale.jsx';

function Etapes({ etape, client, lignes }) {
  const libelles = [
    ['Client', client ? client.nom : 'À choisir'],
    ['Produits', lignes.length ? pluriel(lignes.length, 'produit choisi', 'produits choisis') : 'Aucun produit'],
    ['Récapitulatif', 'Paiement et note'],
  ];
  return (
    <ol style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
      {libelles.map(([titre, sous], i) => {
        const n = i + 1;
        return (
          <li key={titre} style={{ display: 'contents' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {n < etape && <span style={{ width: 30, height: 30, borderRadius: '50%', background: '#1C7A63', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><Icone nom="check" taille={13} epaisseur={2.6} /></span>}
              {n === etape && <span style={{ width: 30, height: 30, borderRadius: '50%', background: '#1C2B4B', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, flex: 'none' }}>{n}</span>}
              {n > etape && <span style={{ width: 30, height: 30, borderRadius: '50%', boxShadow: 'inset 0 0 0 1.5px rgba(28,43,75,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 600, color: '#566778', flex: 'none' }}>{n}</span>}
              <span style={{ lineHeight: 1.25 }}><b style={{ display: 'block', fontSize: 14.5, fontWeight: n === etape ? 700 : 600 }}>{titre}</b><span className="mut" style={{ fontSize: 12.5 }}>{sous}</span></span>
            </span>
            {n < 3 && <span className="wide" style={{ flex: 1, height: 2, minWidth: 40, background: 'rgba(28,43,75,.12)' }} />}
          </li>
        );
      })}
    </ol>
  );
}

function ChoixClient({ onChoisir }) {
  const [texte, setTexte] = useState('');
  const q = useAttente(texte);
  const { donnees } = useApi(avecParametres('/clients', { q, par: 12, tri: q ? 'nom' : 'derniere' }));
  return (
    <section className="panel" style={{ padding: '20px 0 8px', marginTop: 16 }} aria-labelledby="titre-client">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 20px 14px', flexWrap: 'wrap' }}>
        <h2 id="titre-client" style={{ fontSize: 16, fontWeight: 650, marginRight: 'auto' }}>Pour quel client ?</h2>
        <span className="in" style={{ width: 320, maxWidth: '100%', height: 38 }}>
          <Icone nom="search" taille={17} style={{ color: '#566778' }} />
          <input type="search" autoFocus aria-label="Chercher un client" placeholder="Nom, code, ville ou ICE" value={texte} onChange={(e) => setTexte(e.target.value)} />
        </span>
        <Link className="btn b-paper sm" to="/equipe/clients/nouveau"><Icone nom="plus" taille={16} />Nouveau client</Link>
      </div>
      {!donnees ? <Chargement /> : donnees.clients.length === 0 ? <Vide titre="Aucun client trouvé" /> : (
        <ul>
          {donnees.clients.map((c) => {
            const t = TYPE_CLIENT[c.type_client];
            return (
              <li key={c.code}>
                <button type="button" onClick={() => onChoisir(c)} style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '11px 20px', border: 0, borderTop: '1px solid rgba(28,43,75,.07)', background: 'transparent', textAlign: 'left' }}>
                  <Avatar texte={initiales(c.nom)} fond={t.fond} encre={t.encre} />
                  <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}><b style={{ fontWeight: 600 }}>{c.nom}</b><span className="mut" style={{ display: 'block', fontSize: 12.5 }}>{c.code}, {c.ville}, {t.libelle.toLowerCase()}</span></span>
                  {c.remise_speciale > 0 && <Pastille classe="p-done" point={false}>Remise {c.remise_speciale} %</Pastille>}
                  {c.compte_pro && <Pastille classe="p-conf" point={false}>Compte pro</Pastille>}
                  <Icone nom="chev" taille={17} style={{ color: '#566778' }} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Quantite({ valeur, onChange, nom }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', height: 32, borderRadius: 999, background: '#FBFDFD', boxShadow: '0 0 0 1px rgba(28,43,75,.16)' }}>
      <button type="button" aria-label={`Retirer un ${nom}`} onClick={() => onChange(valeur - 1)} style={{ width: 32, height: 32, border: 0, background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icone nom="minus" taille={15} epaisseur={2} /></button>
      <input aria-label={`Quantité de ${nom}`} className="num" inputMode="numeric" value={valeur} onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '')) || 0)}
        style={{ width: 38, border: 0, outline: 0, background: 'transparent', textAlign: 'center', fontWeight: 700, fontSize: 14 }} />
      <button type="button" aria-label={`Ajouter un ${nom}`} onClick={() => onChange(valeur + 1)} style={{ width: 32, height: 32, border: 0, background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icone nom="plus" taille={15} epaisseur={2} /></button>
    </span>
  );
}

export default function NouvelleCommande() {
  const { numero } = useParams();              // présent quand on modifie un brouillon
  const [params] = useSearchParams();
  const naviguer = useNavigate();
  const toast = useToast();
  const { rechargerCompteurs } = useGabarit();
  const [etape, setEtape] = useState(1);
  const [client, setClient] = useState(null);
  const [lignes, setLignes] = useState([]);    // [{ produit, quantite }]
  const [condition, setCondition] = useState('LIV');
  const [note, setNote] = useState('');
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [manques, setManques] = useState(null); // le stock ne suit pas à la confirmation : brouillon, ou confirmer quand même

  // Catalogue de l'étape 2
  const [texte, setTexte] = useState('');
  const [famille, setFamille] = useState('');
  const q = useAttente(texte);
  const catalogue = useApi(etape === 2 ? avecParametres('/produits', { q, famille, par: 30 }) : null);

  // Préremplir : ?client=Cli-000014 (depuis une fiche client), ou le brouillon à modifier
  useEffect(() => {
    const code = params.get('client');
    if (code && !numero) api.get(`/clients/${code}`).then((c) => { setClient(c); setEtape(2); }).catch(() => {});
  }, [params, numero]);
  useEffect(() => {
    if (!numero) return;
    api.get(`/commandes/${numero}`).then(async (c) => {
      setClient(await api.get(`/clients/${c.client_code}`));
      setLignes(c.lignes.map((l) => ({ produit: { ...l, id: l.id }, quantite: l.quantite })));
      setCondition(c.condition);
      setNote(c.note ?? '');
      setEtape(2);
    });
  }, [numero]);

  const totaux = useMemo(() => {
    const sous = lignes.reduce((s, l) => s + l.quantite * l.produit.prix_unitaire, 0);
    const remise = Math.round(sous * (client?.remise_speciale ?? 0)) / 100;
    const net = sous - remise;
    const tva = Math.round(net * 20) / 100;
    return { sous, remise, net, tva, ttc: net + tva, articles: lignes.reduce((s, l) => s + l.quantite, 0) };
  }, [lignes, client]);

  const quantiteDe = (code) => lignes.find((l) => l.produit.code === code)?.quantite ?? 0;
  function changerQuantite(produit, quantite) {
    setLignes((ls) => {
      if (quantite <= 0) return ls.filter((l) => l.produit.code !== produit.code);
      if (ls.some((l) => l.produit.code === produit.code)) return ls.map((l) => (l.produit.code === produit.code ? { ...l, quantite } : l));
      return [...ls, { produit, quantite }];
    });
  }

  async function enregistrer(confirmer, forcer = false) {
    setErreur(null);
    setEnvoi(true);
    const corps = { client_id: client.id, condition, note, confirmer, forcer, lignes: lignes.map((l) => ({ produit_id: l.produit.id, quantite: l.quantite })) };
    try {
      let n = numero;
      if (numero) {
        await api.put(`/commandes/${numero}`, corps);
        if (confirmer) await api.patch(`/commandes/${numero}/statut`, { statut: 'CONFIRMEE', forcer });
      } else {
        n = (await api.post('/commandes', corps)).numero;
      }
      toast(confirmer ? `${n} confirmée, stock réservé${forcer ? ' ; le magasin commande le manque' : ''}` : `Brouillon ${n} enregistré`);
      rechargerCompteurs();
      naviguer(`/equipe/commandes/${n}`);
    } catch (e) {
      if (e.details?.manques) setManques(e.details.manques);
      else setErreur(e);
    } finally {
      setEnvoi(false);
    }
  }

  // Les lignes qui demandent plus que le stock libre (rien n'est bloqué au comptoir : on prévient)
  const libreDe = (p) => Number(p.vendable ?? p.disponible ?? 0);
  const enManque = lignes.filter((l) => l.quantite > libreDe(l.produit));

  const t = client ? TYPE_CLIENT[client.type_client] : null;
  return (
    <>
      <Barre titre={numero ? `Modifier ${numero}` : 'Nouvelle commande'} fil={[['Commandes', '/equipe/commandes'], [numero ? numero : 'Nouvelle commande au comptoir']]}>
        {etape > 1 && <button className="btn b-paper sm" type="button" disabled={!lignes.length || envoi} onClick={() => enregistrer(false)}>Enregistrer le brouillon</button>}
        {etape === 2 && <button className="btn b-ink sm" type="button" disabled={!lignes.length} onClick={() => setEtape(3)}>Continuer</button>}
        {etape === 3 && <button className="btn b-ink sm" type="button" disabled={envoi} onClick={() => enregistrer(true)}><Icone nom="check" taille={17} />Confirmer la commande</button>}
      </Barre>

      <section className="panel" aria-label="Étapes" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20, padding: '18px 22px', flexWrap: 'wrap' }}>
        <Etapes etape={etape} client={client} lignes={lignes} />
        {client && (
          <p style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Avatar texte={initiales(client.nom)} fond={t.fond} encre={t.encre} taille={36} />
            <span style={{ lineHeight: 1.25 }}><b style={{ fontSize: 14.5 }}>{client.nom}</b><br /><span className="mut" style={{ fontSize: 12.5 }}>{t.libelle}{client.remise_speciale ? `, remise ${client.remise_speciale} %` : ''}</span></span>
            {!numero && <button className="btn b-paper xs" type="button" style={{ marginLeft: 6 }} onClick={() => setEtape(1)}>Changer</button>}
          </p>
        )}
      </section>

      <ErreurFormulaire erreur={erreur} style={{ marginTop: 16 }} />

      {etape === 1 && <ChoixClient onChoisir={(c) => { api.get(`/clients/${c.code}`).then(setClient); setCondition(c.compte_pro ? 'T30' : 'LIV'); setEtape(2); }} />}

      {etape > 1 && (
        <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) 360px', gap: 16, marginTop: 16 }}>
          {etape === 2 ? (
            <section className="panel scrollx" aria-labelledby="titre-cat" style={{ padding: '20px 0 8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 20px 14px', flexWrap: 'wrap' }}>
                <h2 id="titre-cat" style={{ fontSize: 16, fontWeight: 650, marginRight: 'auto' }}>Catalogue</h2>
                <span className="in" style={{ width: 290, maxWidth: '100%', height: 38 }}>
                  <Icone nom="search" taille={17} style={{ color: '#566778' }} />
                  <input type="search" aria-label="Chercher un produit" placeholder="Produit ou référence" value={texte} onChange={(e) => setTexte(e.target.value)} />
                </span>
              </div>
              <div style={{ margin: '0 20px 12px', overflowX: 'auto' }}>
                <Segment label="Famille" valeur={famille} onChange={setFamille} options={[['', 'Toutes'], ...Object.entries(FAMILLE).map(([k, f]) => [k, f.libelle])]} />
              </div>
              {!catalogue.donnees ? <Chargement /> : (
                <table className="tbl">
                  <thead><tr><th>Produit</th><th>Stock</th><th className="r">Prix HT</th><th className="r"><span className="sr">Action</span></th></tr></thead>
                  <tbody>
                    {catalogue.donnees.produits.map((p) => {
                      const dans = quantiteDe(p.code);
                      return (
                        <tr key={p.code}>
                          <td><span style={{ display: 'flex', alignItems: 'center', gap: 12 }}><Vignette image={p.image} /><span><b style={{ fontWeight: 600 }}>{p.designation}</b><span className="sub">{p.code}</span></span></span></td>
                          <td>{libreDe(p) <= 0 ? <Pastille classe="p-late">Rupture</Pastille> : libreDe(p) < p.seuil_alerte ? <Pastille classe="p-warn">{libreDe(p)} libres</Pastille> : <Pastille classe="p-done">{mad(libreDe(p), 0)} libres</Pastille>}</td>
                          <td className="r num"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icone nom="lock" taille={14} style={{ color: '#566778' }} />{mad(p.prix_unitaire)}</span></td>
                          <td className="r">
                            {dans > 0 ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', height: 32, borderRadius: 999, background: '#CDEFE3', color: '#16624F', fontSize: 13, fontWeight: 650, padding: '0 12px', gap: 6 }}>
                                <Icone nom="check" taille={14} epaisseur={2.4} /><span className="num">{dans}</span><span className="sr"> dans la commande</span>
                              </span>
                            ) : (
                              <button className={`btn ${libreDe(p) <= 0 ? 'b-paper' : 'b-ink'} xs`} type="button" onClick={() => changerQuantite(p, 1)}
                                title={libreDe(p) <= 0 ? 'Plus de stock libre : la commande attendra le fournisseur' : undefined}>
                                <Icone nom="plus" taille={15} epaisseur={2} />{libreDe(p) <= 0 ? 'Sur commande' : 'Ajouter'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </section>
          ) : (
            <section className="panel" aria-labelledby="titre-recap" style={{ padding: '22px 24px' }}>
              <h2 id="titre-recap" style={{ fontSize: 16, fontWeight: 650 }}>Paiement</h2>
              <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
                {[['LIV', 'À la livraison', 'Le client paie à la réception : espèces, chèque ou carte.'], ['T30', 'À 30 jours', client.compte_pro ? 'Facture payable sous 30 jours, compte professionnel validé.' : 'Réservé aux comptes professionnels.']].map(([v, titre, aide]) => (
                  <label key={v} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '14px 16px', borderRadius: 16, boxShadow: `0 0 0 ${condition === v ? 2 : 1}px ${condition === v ? '#1C2B4B' : 'rgba(28,43,75,.16)'}`, opacity: v === 'T30' && !client.compte_pro ? 0.5 : 1, cursor: 'pointer' }}>
                    <input type="radio" name="condition" value={v} checked={condition === v} disabled={v === 'T30' && !client.compte_pro} onChange={() => setCondition(v)} style={{ marginTop: 4 }} />
                    <span><b style={{ fontWeight: 650 }}>{titre}</b><span className="mut" style={{ display: 'block', fontSize: 13.5 }}>{aide}</span></span>
                  </label>
                ))}
              </div>
              <label className="fld" style={{ marginTop: 20 }}>
                <span>Note interne</span>
                <span className="in zone"><textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Livraison, contact, consignes pour le magasin" /></span>
              </label>
              <p className="mut" style={{ fontSize: 13.5, marginTop: 16 }}>À la confirmation, les quantités sont réservées en stock. La facture est émise à l’expédition.</p>
              <p style={{ marginTop: 14 }}><button className="lk" type="button" onClick={() => setEtape(2)}><Icone nom="back" taille={15} />Revenir aux produits</button></p>
            </section>
          )}

          <aside className="panel" aria-labelledby="titre-commande" style={{ position: 'sticky', top: 14, padding: '20px 20px 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <h2 id="titre-commande" style={{ fontSize: 16, fontWeight: 650 }}>Commande</h2>
              <span className="mut num" style={{ fontSize: 13 }}>{pluriel(lignes.length, 'produit')}, {pluriel(totaux.articles, 'article')}</span>
            </div>
            {lignes.length === 0 && <p className="mut" style={{ fontSize: 14, padding: '18px 0' }}>Ajoutez des produits depuis le catalogue.</p>}
            <ul style={{ marginTop: 8 }}>
              {lignes.map(({ produit: p, quantite }) => (
                <li key={p.code} style={{ padding: '12px 0', borderTop: '1px solid rgba(28,43,75,.07)' }}>
                  <p style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 14 }}><b style={{ fontWeight: 600 }}>{p.designation}</b><b className="num">{mad(p.prix_unitaire * quantite)}</b></p>
                  <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
                    <span className="mut num" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13 }}><Icone nom="lock" taille={13} />{mad(p.prix_unitaire)} HT l’unité</span>
                    <Quantite valeur={quantite} nom={p.designation} onChange={(q2) => changerQuantite(p, q2)} />
                  </p>
                  {quantite > libreDe(p) && (
                    <p style={{ fontSize: 12.5, marginTop: 6, color: '#943457', fontWeight: 600 }}>
                      {libreDe(p) > 0 ? `Seulement ${libreDe(p)} libres : ${quantite - libreDe(p)} à commander au fournisseur` : 'Plus de stock libre : tout est à commander au fournisseur'}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            {lignes.length > 0 && (
              <>
                <div style={{ marginTop: 6, paddingTop: 10, borderTop: '1px solid rgba(28,43,75,.07)' }}>
                  {[['Sous-total HT', totaux.sous], client?.remise_speciale > 0 && [`Remise client ${client.remise_speciale} %`, -totaux.remise], ['Net HT', totaux.net], ['TVA 20 %', totaux.tva]].filter(Boolean).map(([l, v]) => (
                    <p key={l} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 14 }}><span className="mut">{l}</span><span className="num">{mad(v)}</span></p>
                  ))}
                </div>
                <p style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 8, paddingTop: 10, borderTop: '1.5px dashed rgba(28,43,75,.22)' }}>
                  <b>Total TTC</b><b className="num" style={{ fontSize: 20 }}>{mad(totaux.ttc)} <span style={{ fontSize: 13, color: '#566778' }}>MAD</span></b>
                </p>
                <p className="mut" style={{ fontSize: 13, marginTop: 8 }}>Total indicatif : le serveur recalcule tout à partir du catalogue.</p>
                {enManque.length > 0 && <p className="alerte" style={{ marginTop: 12, fontSize: 13 }}>{pluriel(enManque.length, 'produit dépasse', 'produits dépassent')} le stock libre. À la confirmation, vous choisirez : attendre le fournisseur ou garder le brouillon.</p>}
              </>
            )}
          </aside>
        </div>
      )}
      {manques && (
        <Modale titre="Stock insuffisant" sousTitre={`${pluriel(manques.length, 'produit dépasse', 'produits dépassent')} le stock libre.`} onFermer={() => setManques(null)}>
          <ul>
            {manques.map((m) => (
              <li key={m.code} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '9px 0', borderTop: '1px solid rgba(28,43,75,.07)', fontSize: 14 }}>
                <span>{m.designation}</span><span className="num"><b>{m.quantite}</b> demandés, <b style={{ color: '#943457' }}>{m.disponible}</b> libres</span>
              </li>
            ))}
          </ul>
          <p className="mut" style={{ fontSize: 13.5, marginTop: 12 }}>Confirmer quand même : le magasinier est prévenu et commande le manque ; la commande partira après la réception du fournisseur.</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 18, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button className="btn b-paper sm" type="button" disabled={envoi} onClick={() => { setManques(null); enregistrer(false); }}>{numero ? 'Enregistrer sans confirmer' : 'Garder en brouillon'}</button>
            <button className="btn b-ink sm" type="button" disabled={envoi} onClick={() => { setManques(null); enregistrer(true, true); }}>Confirmer quand même</button>
          </div>
        </Modale>
      )}
    </>
  );
}
