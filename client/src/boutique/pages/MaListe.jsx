// « Ma liste » : la feuille Seyès sur son porte-bloc. On y règle les quantités, on choisit pour les lignes
// que le catalogue n'a pas reconnues, on voit le total exact (remise pro, livraison, TVA), puis on commande.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api, avecParametres } from '../../api.js';
import { useApi } from '../../hooks/useApi.js';
import { useMaListe } from '../../contextes/MaListe.jsx';
import { useClient } from '../../contextes/SessionClient.jsx';
import { useToast } from '../../contextes/Toast.jsx';
import { useBoutique } from '../Gabarit.jsx';
import { mad, jourLong } from '../../format.js';
import Icone from '../../composants/Icone.jsx';
import { Nour } from '../../composants/Marque.jsx';
import { imageProduit } from '../../composants/Vignette.jsx';
import { CarteArticle, messageLimites, useAjout } from '../Article.jsx';
import { nomEtDetail } from '../produit.js';
import { useLangue } from '../../langue.jsx';

const premiereMajuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** Le calcul du bas de la feuille : le même que celui du serveur (services/commandes.js), pour l'afficher avant de commander. */
export function totaux(lignes, { remise = 0, pro = false, frais = 30, seuil = 500, tva = {} } = {}) {
  const sousTotal = lignes.reduce((s, l) => s + l.quantite * l.prix_ttc, 0);
  const montantRemise = Math.round(sousTotal * remise) / 100;
  const apresRemise = sousTotal - montantRemise;
  const livraison = pro || apresRemise >= seuil || lignes.length === 0 ? 0 : frais;
  const total = Math.round((apresRemise + livraison) * 100) / 100;
  // Hors taxes : chaque ligne avec son propre taux (20 % par défaut), la livraison à 20 %
  const ht = lignes.reduce((s, l) => s + (l.quantite * l.prix_ttc * (1 - remise / 100)) / (1 + (tva[l.code] ?? 20) / 100), 0) + livraison / 1.2;
  return { sousTotal, montantRemise, livraison, total, ht: Math.round(ht * 100) / 100, manque: Math.max(seuil - apresRemise, 0) };
}

/** La pince métallique du porte-bloc. */
function Pince() {
  return (
    <svg className="pb-pince" viewBox="0 0 232 92" aria-hidden="true">
      <defs>
        <linearGradient id="pb-plaque" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F6F9FA" /><stop offset=".55" stopColor="#D2DCE1" /><stop offset="1" stopColor="#A5B4BD" /></linearGradient>
        <linearGradient id="pb-rouleau" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#B9C6CD" /><stop offset=".45" stopColor="#F5F8F9" /><stop offset="1" stopColor="#8C9DA7" /></linearGradient>
        <linearGradient id="pb-fil" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#93A4AE" /></linearGradient>
        <radialGradient id="pb-rivet" cx=".35" cy=".3" r=".75"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#8FA0AA" /></radialGradient>
      </defs>
      <path d="M80 40V17a13 13 0 0 1 13-13h46a13 13 0 0 1 13 13v23" fill="none" stroke="#8193A0" strokeWidth="7.5" strokeLinecap="round" />
      <path d="M80 40V17a13 13 0 0 1 13-13h46a13 13 0 0 1 13 13v23" fill="none" stroke="url(#pb-fil)" strokeWidth="4.6" strokeLinecap="round" />
      <path d="M28 24h176c8.8 0 16 7.2 16 16v24c0 3-2 5-5 5H17c-3 0-5-2-5-5V40c0-8.8 7.2-16 16-16z" fill="url(#pb-plaque)" stroke="#8D9EA8" />
      <path d="M44 47h144" stroke="#FFFFFF" strokeOpacity=".8" strokeWidth="2" strokeLinecap="round" />
      <path d="M44 50h144" stroke="#7F919B" strokeOpacity=".45" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="71" y="30" width="18" height="13" rx="4" fill="url(#pb-rouleau)" stroke="#8D9EA8" />
      <rect x="143" y="30" width="18" height="13" rx="4" fill="url(#pb-rouleau)" stroke="#8D9EA8" />
      <circle cx="34" cy="40" r="5.5" fill="url(#pb-rivet)" stroke="#8D9EA8" />
      <circle cx="198" cy="40" r="5.5" fill="url(#pb-rivet)" stroke="#8D9EA8" />
      <rect x="6" y="64" width="220" height="15" rx="7.5" fill="url(#pb-rouleau)" stroke="#8D9EA8" />
    </svg>
  );
}

/** Une ligne de produit : la coche, la quantité (un clic pour la modifier), le nom, le prix. */
function LigneProduit({ ligne, frais, enEdition, onEdition, absent }) {
  const { changerQuantite, retirer } = useMaListe();
  const { t } = useLangue();
  const plus = useRef();
  const p = { ...ligne, ...frais };
  const nom = p.designation;
  const disponible = Number(p.disponible ?? 0);
  useEffect(() => { if (enEdition) plus.current?.focus(); }, [enEdition]);

  // Le stock du jour (frais) décide : une ligne ne part pas en commande au-delà de ce que le magasin peut livrer
  let note = null;
  if (absent) note = <span className="pb-up alerte-txt">{t('n’est plus vendu, retirez-le')}</span>;
  else if (frais && disponible <= 0) note = <span className="pb-up alerte-txt">{t('plus en stock, retirez-le')}</span>;
  else if (frais && disponible < ligne.quantite) {
    note = (
      <span className="pb-up alerte-txt">{t('plus que {n} en stock', { n: disponible })}{' '}
        <button className="pb-ajuste" type="button" onClick={() => changerQuantite(ligne.code, disponible)}>{t('ramener à {n}', { n: disponible })}</button>
      </span>
    );
  } else if (frais && disponible <= 15) note = <span className="pb-up">{t('plus que {n} en stock', { n: disponible })}</span>;
  else if (ligne.quantite > 1) note = <span className={`pb-up ${enEdition ? 'fonce' : ''}`}>{t('{prix} l’unité', { prix: mad(p.prix_ttc) })}</span>;
  const auMax = Boolean(frais) && ligne.quantite >= disponible;

  return (
    <li className={`pb-ln ${enEdition ? 'on' : ''}`} onBlur={(e) => { if (enEdition && !e.currentTarget.contains(e.relatedTarget)) onEdition(null); }}
      onKeyDown={(e) => { if (e.key === 'Escape') onEdition(null); }}>
      <span className="pb-mg">
        {enEdition || absent
          ? <button className="pb-rm" type="button" aria-label={t('Retirer {nom} de la liste', { nom })} onClick={() => retirer(ligne.code)}><Icone nom="x" taille={13} epaisseur={2} /></button>
          : <Icone nom="check" className="pb-ok" />}
      </span>
      {enEdition ? (
        <span className="pb-stp" role="group" aria-label={t('Quantité, {nom}', { nom })}>
          <button type="button" aria-label={t('Un de moins')} onClick={() => changerQuantite(ligne.code, ligne.quantite - 1)}><Icone nom="minus" taille={13} epaisseur={2} /></button>
          <b className="num" aria-live="polite">{ligne.quantite}</b>
          <button ref={plus} type="button" aria-label={auMax ? t('Plus de stock pour en ajouter') : t('Un de plus')} title={auMax ? t('Il n’y en a que {n} en stock', { n: disponible }) : undefined} disabled={auMax} onClick={() => changerQuantite(ligne.code, ligne.quantite + 1)}><Icone nom="plus" taille={13} epaisseur={2} /></button>
        </span>
      ) : (
        <button className="pb-qb num" type="button" aria-label={t('Quantité {n}, modifier', { n: ligne.quantite })} onClick={() => onEdition(ligne.code)}>{ligne.quantite}</button>
      )}
      <Link className="pb-nm" to={`/produits/${ligne.code}`}>{nom}</Link>
      {note}
      <span className="pb-ld" />
      <span className="pb-pr">{mad(ligne.quantite * p.prix_ttc)}</span>
    </li>
  );
}

/** La boîte de Nour pour une ligne introuvable : deux produits proches, « Choisir » ou « Retirer ». */
function PistesNour({ introuvable }) {
  const { choisir, retirerIntrouvable } = useMaListe();
  const toast = useToast();
  const { t } = useLangue();
  const [pistes, setPistes] = useState(introuvable.alternatives ?? null);
  useEffect(() => {
    if (introuvable.alternatives) return undefined;
    let fini = false;
    api.post('/boutique/lignes', { texte: introuvable.texte })
      .then(([r]) => !fini && setPistes([r.produit, ...r.alternatives].filter(Boolean).slice(0, 2)))
      .catch(() => !fini && setPistes([]));
    return () => { fini = true; };
  }, [introuvable]);
  const quoi = introuvable.texte;

  return (
    <div className="liste-nour glass" role="group" aria-labelledby="pistes-titre">
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', paddingBottom: 12 }}>
        <Nour taille={26} />
        <p id="pistes-titre" style={{ fontSize: 14, lineHeight: 1.4 }}>
          <b style={{ fontWeight: 650 }}>{t('Pas de « {quoi} » au catalogue.', { quoi })}</b>{' '}
          {pistes === null ? t('Je cherche ce qui s’en approche…') : pistes.length ? (pistes.length > 1 ? t('Deux produits proches :') : t('Un produit proche :')) : t('Rien d’approchant. Décrivez-le autrement, ou retirez-le.')}
        </p>
      </div>
      {pistes?.length > 0 && (
        <ul>
          {pistes.map((p) => {
            const [nom, detail] = nomEtDetail(p);
            return (
              <li key={p.code} className="liste-alt">
                <span className="liste-ath">{p.image ? <img src={imageProduit(p.image)} alt="" /> : <Icone nom="tag" taille={18} />}</span>
                <span style={{ flex: 1, minWidth: 0, lineHeight: 1.35 }}>
                  <Link to={`/produits/${p.code}`} style={{ display: 'block', fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>{nom}</Link>
                  <span className="mut num" style={{ display: 'block', fontSize: 13 }}><b style={{ color: '#1C2B4B', fontWeight: 650 }}>{mad(p.prix_ttc)} {t('MAD')}</b>, {detail}</span>
                </span>
                <button className="btn b-paper xs" type="button" aria-label={t('Choisir {nom}', { nom })} disabled={p.disponible <= 0} title={p.disponible <= 0 ? t('Plus en stock') : undefined}
                  onClick={() => { choisir(introuvable.texte, p); toast(t('{nom} remplace « {quoi} »', { nom, quoi })); }}>{t('Choisir')}</button>
              </li>
            );
          })}
        </ul>
      )}
      <button className="lk" type="button" style={{ marginTop: 4, height: 32, textDecoration: 'underline', textDecorationColor: 'rgba(28,43,75,.4)', textUnderlineOffset: 3 }}
        onClick={() => retirerIntrouvable(introuvable.texte)}>{t('Retirer « {quoi} » de la liste', { quoi })}</button>
    </div>
  );
}

/** Les listes enregistrées dans l'espace client : on en recharge une d'un clic. */
function ListesEnregistrees() {
  const { client } = useClient();
  const { donnees } = useApi(client ? '/compte/listes' : null);
  const { ajouterPlusieurs } = useMaListe();
  const toast = useToast();
  const { t } = useLangue();
  const listes = donnees?.filter((l) => !l.commande).slice(0, 3) ?? [];
  if (!listes.length) return null;

  function charger(l) {
    const trouves = l.lignes.filter((x) => x.code);
    const limites = ajouterPlusieurs(trouves.map((x) => ({ produit: x, quantite: x.quantite })), {
      titre: l.titre, sousTitre: l.sous_titre, source: l.source,
      introuvables: l.lignes.filter((x) => !x.code).map((x) => ({ texte: x.texte, quantite: x.quantite })),
    });
    toast(messageLimites(limites, t) ?? t.p(trouves.length, '{titre} : {n} produit ajouté', '{titre} : {n} produits ajoutés', { titre: l.titre }));
  }

  return (
    <section className="liste-enreg paper" aria-labelledby="enreg-titre">
      <h2 id="enreg-titre" className="serif">{t('Vos listes enregistrées')}</h2>
      <ul>
        {listes.map((l) => (
          <li key={l.id}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <b className="ell" style={{ display: 'block', fontWeight: 600 }}>{l.titre}</b>
              <span className="mut" style={{ fontSize: 13 }}>{[l.sous_titre, t.p(l.lignes?.length ?? 0, '{n} ligne', '{n} lignes')].filter(Boolean).join(', ')}</span>
            </span>
            <button className="btn b-paper xs" type="button" onClick={() => charger(l)}>{t('Ajouter')}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ListeVide() {
  const { ouvrirNour, infos } = useBoutique();
  const { t } = useLangue();
  const populaires = useApi('/boutique/produits?tri=populaire&par=4&dispo=1').donnees;
  return (
    <main className="wrap liste-vide">
      <div className="liste-vide-haut">
        <section className="liste-vide-feuille feuille-seyes" aria-labelledby="vide-titre">
          <p className="mut" style={{ fontSize: 13 }}>{infos ? premiereMajuscule(jourLong(infos.aujourdhui)) : ' '}</p>
          <h1 id="vide-titre" className="disp">{t('Votre liste est vide.')}</h1>
          <p style={{ fontSize: 15 }}>{t('Prenez une liste en photo, ou ajoutez des articles depuis le catalogue.')}</p>
          <div className="liste-vide-boutons">
            <button className="btn b-ink" type="button" onClick={() => ouvrirNour({ photo: true })}><Icone nom="camera" />{t('Photographier une liste')}</button>
            <Link className="btn b-paper" to="/catalogue">{t('Parcourir le catalogue')}</Link>
          </div>
        </section>
        <img className="obj s1" src={imageProduit('stylo.svg')} alt="" style={{ right: 40, bottom: -36, width: 300, transform: 'rotate(-16deg)' }} />
        <img className="obj s1" src={imageProduit('gomme.svg')} alt="" style={{ right: -30, bottom: 30, width: 92, transform: 'rotate(14deg)' }} />
        <div className="liste-vide-cote"><ListesEnregistrees /></div>
      </div>
      {populaires?.produits?.length > 0 && (
        <section style={{ marginTop: 96 }} aria-labelledby="populaires">
          <h2 id="populaires" className="serif" style={{ fontSize: 34, fontStyle: 'italic', fontWeight: 400 }}>{t('Ce que les familles commandent en ce moment')}</h2>
          <ul className="vitrine cascade" style={{ marginTop: 20 }}>{populaires.produits.map((p) => <CarteArticle key={p.code} produit={p} />)}</ul>
        </section>
      )}
    </main>
  );
}

export default function MaListe() {
  const liste = useMaListe();
  if (liste.lignes.length === 0 && liste.introuvables.length === 0) return <ListeVide />;
  return <PorteBloc />;
}

function PorteBloc() {
  const { lignes, introuvables, titre, sousTitre, source, articles, listeId, renommer, rafraichir, ajusterAuStock, ajouterIntrouvable, lier } = useMaListe();
  const ajouterEtDire = useAjout();
  const { client } = useClient();
  const { infos } = useBoutique();
  const { t } = useLangue();
  const toast = useToast();
  const naviguer = useNavigate();
  const [edition, setEdition] = useState(null);
  const [choisi, setChoisi] = useState(null); // l'introuvable dont Nour montre les pistes
  const [ajout, setAjout] = useState('');
  const [recherche, setRecherche] = useState(false);
  const [enregistree, setEnregistree] = useState(false);

  // Les prix et les stocks du jour, pour les produits de la liste
  const codes = lignes.map((l) => l.code).sort().join(',');
  const frais = useApi(codes ? avecParametres('/boutique/produits', { codes, par: 60 }) : null).donnees;
  useEffect(() => { if (frais) rafraichir(frais.produits); }, [frais, rafraichir]);
  useEffect(() => { setEnregistree(false); }, [lignes, introuvables, titre]);
  const parCode = useMemo(() => new Map((frais?.produits ?? []).map((p) => [p.code, p])), [frais]);
  const absents = frais ? lignes.filter((l) => !parCode.has(l.code)).map((l) => l.code) : [];
  // Les lignes qui demandent plus que le stock du jour : la commande attend qu'on les ajuste
  const trop = frais ? lignes.filter((l) => parCode.has(l.code) && l.quantite > Number(parCode.get(l.code).disponible ?? 0)) : [];
  function ajusterTout() {
    ajusterAuStock(new Map(trop.map((l) => [l.code, Number(parCode.get(l.code).disponible ?? 0)])));
    toast(t.p(trop.length, '{n} ligne ramenée au stock du jour', '{n} lignes ramenées au stock du jour'));
  }

  const remise = Number(client?.remise_speciale ?? 0);
  const tot = totaux(lignes, {
    remise, pro: Boolean(client?.compte_pro), frais: infos?.frais_livraison_ttc ?? 30, seuil: infos?.livraison_offerte_des_ttc ?? 500,
    tva: Object.fromEntries([...parCode].map(([c, p]) => [c, Number(p.taux_tva)])),
  });
  const piste = introuvables.find((x) => x.texte === choisi) ?? introuvables[0];

  async function ajouterLigne(e) {
    e.preventDefault();
    if (!ajout.trim() || recherche) return;
    setRecherche(true);
    try {
      const [r] = await api.post('/boutique/lignes', { texte: ajout.trim() });
      if (r.produit) {
        ajouterEtDire(r.produit, r.quantite, nomEtDetail(r.produit)[0]);
      } else {
        const texte = r.texte.replace(/^\d+\s*(x\s+)?/i, '');
        ajouterIntrouvable({ texte, quantite: r.quantite, alternatives: r.alternatives });
        setChoisi(texte);
        toast(t('« {texte} » : Nour propose des produits proches', { texte }));
      }
      setAjout('');
    } catch (err) {
      toast(t(err.message), 'err');
    } finally {
      setRecherche(false);
    }
  }

  function texteDeLaListe() {
    const corps = lignes.map((l) => `${l.quantite} × ${l.designation}, ${mad(l.quantite * l.prix_ttc)} ${t('MAD')}`);
    const reste = introuvables.map((x) => `${x.quantite} × ${x.texte} (${t('à trouver')})`);
    return [[titre || t('Ma liste'), sousTitre].filter(Boolean).join(', '), '', ...corps, ...reste, '', t('Total TTC : {total} MAD', { total: mad(tot.total) }), `${window.location.origin}/liste`].join('\n');
  }

  async function copier() {
    try {
      await navigator.clipboard.writeText(texteDeLaListe());
      toast(t('Liste copiée : collez-la dans un message'));
    } catch {
      toast(t('Copie impossible dans ce navigateur'), 'err');
    }
  }

  async function enregistrer() {
    try {
      const r = await api.post('/compte/listes', {
        titre: titre || t('Ma liste'), sous_titre: sousTitre || null, source: source ?? 'SAISIE',
        lignes: [...lignes.map((l) => ({ code: l.code, quantite: l.quantite, texte: l.designation })), ...introuvables.map((x) => ({ texte: x.texte, quantite: x.quantite }))],
      });
      lier(r.id);
      setEnregistree(true);
      toast(t('Liste enregistrée dans votre espace'));
    } catch (err) {
      toast(t(err.message), 'err');
    }
  }

  const trouvesSur = lignes.length + introuvables.length;
  return (
    <main className="wrap liste-page">
      <div className="liste-cote">
        <div>
          <h1 className="disp liste-h1">{t('Ma liste')}</h1>
          <p className="mut" style={{ fontSize: 16, marginTop: 10, maxWidth: 380 }}>{t('Réglez les quantités sur la feuille, puis commandez. Vous payez à la réception.')}</p>
        </div>
        {piste && <PistesNour key={piste.texte} introuvable={piste} />}
        <div className="liste-note" aria-live="polite">
          {client?.compte_pro ? (
            <p style={{ fontSize: 16, fontWeight: 650, lineHeight: 1.3 }}>{remise > 0 ? t('Compte professionnel : livraison offerte, remise de {n} %.', { n: remise }) : t('Compte professionnel : livraison offerte.')}</p>
          ) : tot.manque > 0 ? (
            <>
              <p style={{ fontSize: 16, fontWeight: 650, lineHeight: 1.3 }}>{t('Encore {n} MAD et la livraison est offerte.', { n: mad(tot.manque) })}</p>
              <div aria-hidden="true" className="liste-jauge"><span style={{ width: `${Math.min(100, ((tot.sousTotal - tot.montantRemise) / (infos?.livraison_offerte_des_ttc ?? 500)) * 100)}%` }} /></div>
              <p className="num" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 7, fontSize: 12, color: '#2F5A4E' }}><span>{mad(tot.sousTotal - tot.montantRemise)}</span><span>{mad(infos?.livraison_offerte_des_ttc ?? 500, 0)} {t('MAD')}</span></p>
            </>
          ) : (
            <p style={{ fontSize: 16, fontWeight: 650, lineHeight: 1.3 }}>{t('La livraison est offerte sur cette liste.')}</p>
          )}
        </div>
        <ListesEnregistrees />
      </div>

      <div className="porte-bloc">
        <Pince />
        <section className="pb-feuille feuille-seyes" aria-labelledby="liste-titre">
          <div className="pb-ln" aria-hidden="true"><span className="pb-mg" /></div>
          <div className="pb-ln pb-outils">
            <span className="pb-mg" />
            <span className="mut pb-nm" style={{ fontSize: 13.5 }}>{infos ? premiereMajuscule(jourLong(infos.aujourdhui)) : ''}</span>
            <span style={{ flex: 1 }} />
            <button className="lk" type="button" onClick={() => window.print()}><Icone nom="print" taille={16} />{t('Imprimer')}</button>
            <button className="lk" type="button" onClick={copier} style={{ marginInlineStart: 18 }}><Icone nom="list" taille={16} />{t('Copier')}</button>
            {client && <button className="lk" type="button" onClick={enregistrer} disabled={enregistree} style={{ marginInlineStart: 18 }}><Icone nom={enregistree ? 'check' : 'download'} taille={16} />{enregistree ? t('Enregistrée') : t('Enregistrer')}</button>}
          </div>
          <div className="pb-ln">
            <span className="pb-mg" />
            <input id="liste-titre" className="pb-titre" aria-label={t('Nom de la liste')} placeholder={t('Ma liste')} value={titre} onChange={(e) => renommer(e.target.value)} maxLength={80} size={Math.max(8, titre.length)} />
            {sousTitre && <span className="mut pb-nm" style={{ fontSize: 15, marginInlineStart: 10, flex: '0 1 auto' }}>{sousTitre}</span>}
            <span style={{ flex: 1 }} />
            <span className="mut num pb-compte" style={{ fontSize: 13.5, whiteSpace: 'nowrap' }}>{t.p(lignes.length, '{n} produit', '{n} produits')}, {t.p(articles, '{n} article', '{n} articles')}</span>
          </div>
          {(source === 'PHOTO' || source === 'NOUR') && (
            <div className="pb-ln">
              <span className="pb-mg"><Nour taille={18} /></span>
              <span className="mut pb-nm" style={{ fontSize: 13 }}>
                {source === 'PHOTO' ? t('Recopiée par Nour depuis votre photo. {n} produits trouvés sur {total}.', { n: lignes.length, total: trouvesSur }) : t.p(lignes.length, 'Préparée avec Nour. {n} produit.', 'Préparée avec Nour. {n} produits.')}
              </span>
            </div>
          )}
          <div className="pb-ln" aria-hidden="true"><span className="pb-mg" /></div>

          <ul aria-label={t('Articles de la liste')} className="cascade">
            {lignes.map((l) => (
              <LigneProduit key={l.code} ligne={l} frais={parCode.get(l.code)} absent={absents.includes(l.code)} enEdition={edition === l.code} onEdition={setEdition} />
            ))}
            {introuvables.map((x) => (
              <li key={x.texte} className={`pb-ln pb-introuvable ${piste?.texte === x.texte ? 'choisi' : ''}`}>
                <span className="pb-mg"><span className="pb-q" aria-hidden="true">?</span></span>
                <span className="pb-qb pb-qb-vide num" aria-hidden="true">{x.quantite}</span>
                <button type="button" className="pb-nm pb-vague" onClick={() => setChoisi(x.texte)}><span className="sr">{t('Introuvable :')} </span>{premiereMajuscule(x.texte)}</button>
                <span className="pb-ld" style={{ borderColor: 'transparent' }} />
                <span className="mut" style={{ fontSize: 13 }}>{t('introuvable')}</span>
              </li>
            ))}
          </ul>
          <form className="pb-ln" onSubmit={ajouterLigne}>
            <span className="pb-mg"><Icone nom={recherche ? 'clock' : 'plus'} taille={16} /></span>
            <input type="text" className="pb-ajout" aria-label={t('Ajouter un article à la liste')} placeholder={t('Ajouter un article, par exemple « 2 gommes »')} value={ajout} onChange={(e) => setAjout(e.target.value)} disabled={recherche} />
          </form>
          <div className="pb-ln" aria-hidden="true"><span className="pb-mg" /></div>

          <div className="pb-ln"><span className="pb-mg" /><span>{t.p(articles, 'Sous-total, {n} article', 'Sous-total, {n} articles')}</span><span className="pb-ld" /><span className="pb-pr">{mad(tot.sousTotal)}</span></div>
          {tot.montantRemise > 0 && <div className="pb-ln"><span className="pb-mg" /><span>{t('Remise professionnelle, {n} %', { n: remise })}</span><span className="pb-ld" /><span className="pb-pr">−{mad(tot.montantRemise)}</span></div>}
          <div className="pb-ln"><span className="pb-mg" /><span>{t('Livraison en 48 à 72 h')}</span><span className="pb-ld" /><span className="pb-pr">{tot.livraison ? mad(tot.livraison) : t('offerte')}</span></div>
          <div className="pb-ln"><span className="pb-mg" /><span style={{ fontWeight: 600 }}>{t('Total TTC')}</span><span className="pb-ld" style={{ borderColor: 'transparent' }} /><span className="pb-pr pb-total">{mad(tot.total)} {t('MAD')}</span></div>
          <div className="pb-ln"><span className="pb-mg" /><span className="mut num pb-nm" style={{ fontSize: 12.5 }}>{t('dont {tva} MAD de TVA, soit {ht} MAD hors taxes.', { tva: mad(tot.total - tot.ht), ht: mad(tot.ht) })}</span></div>
          <div className="pb-ln" aria-hidden="true"><span className="pb-mg" /></div>

          <div className="pb-actions">
            <button className="btn b-ink" type="button" disabled={lignes.length === 0 || absents.length > 0 || trop.length > 0} onClick={() => naviguer('/commande')} style={{ height: 50, padding: '0 30px' }}>{t('Commander la liste')}</button>
            <Link className="btn b-paper" to="/catalogue" style={{ height: 50 }}>{t('Continuer mes achats')}</Link>
          </div>
          <div className="pb-ln pb-note">
            <span className="pb-mg" />
            <span className="mut" style={{ fontSize: 13 }}>
              {absents.length > 0 ? t('Retirez d’abord les produits qui ne sont plus vendus.')
                : trop.length > 0 ? <>{t.p(trop.length, 'Le stock a baissé pour {n} produit.', 'Le stock a baissé pour {n} produits.')} <button className="pb-ajuste" type="button" onClick={ajusterTout}>{t('Ajuster les quantités')}</button></>
                : introuvables.length > 0 ? t('Les lignes introuvables ne partent pas en commande. Paiement à la réception.')
                  : client ? t('Paiement à la réception, en espèces ou par carte.') : t('Paiement à la réception. Pas besoin de compte pour commander.')}
            </span>
          </div>
          {listeId && <span className="sr">{t('Liste enregistrée numéro {n}', { n: listeId })}</span>}
        </section>
        <img className="obj s1 pb-stylo" src={imageProduit('stylo.svg')} alt="" />
      </div>
    </main>
  );
}
