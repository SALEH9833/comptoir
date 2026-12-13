// La fiche d'un produit : /produits/Pr-000031.
// À gauche, le produit posé sur le bureau (et ses autres vues) ; à droite, sa fiche papier avec le prix et le bouton.
// Dessous : les caractéristiques, la livraison, et les produits souvent commandés avec lui.
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useApi } from '../../hooks/useApi.js';
import { stockDe, useMaListe } from '../../contextes/MaListe.jsx';
import { useBoutique } from '../Gabarit.jsx';
import { mad, jourSemaine } from '../../format.js';
import Icone from '../../composants/Icone.jsx';
import { Nour } from '../../composants/Marque.jsx';
import { Chargement } from '../../composants/Etats.jsx';
import { imageProduit } from '../../composants/Vignette.jsx';
import { Avertir, Pas, Visuel, useAjout } from '../Article.jsx';
import { caracteristiques, etatStock, nomEtDetail } from '../produit.js';
import Introuvable from './Introuvable.jsx';
import { useLangue } from '../../langue.jsx';

// À quoi sert un produit de ce rayon (quand la base n'a pas de description)
const USAGES = {
  Papier: 'Pour l’imprimante, le copieur et les travaux de classe.',
  Cahiers: 'Pour la classe, du primaire au lycée.',
  'Blocs et notes': 'Pour noter, rappeler et organiser le bureau.',
  Enveloppes: 'Pour le courrier, les factures et les envois.',
  'Fiches et bristol': 'Pour réviser, ficher et créer.',
  Écriture: 'Pour écrire, souligner et corriger.',
  Géométrie: 'Pour les mathématiques et le dessin technique.',
  Classement: 'Pour ranger et archiver les documents.',
  'Petit matériel': 'Pour la trousse et le bureau.',
  Calculatrices: 'Pour le collège, le lycée et le bureau.',
  'Agrafage et perforation': 'Pour assembler et classer les feuilles.',
  Consommables: 'Pour l’imprimante et les machines du bureau.',
  'Petit équipement': 'Pour équiper le bureau.',
  'Atlas et cartes': 'Pour la géographie, en classe et à la maison.',
  Dictionnaires: 'Pour la classe et la maison.',
  Parascolaire: 'Pour réviser et s’entraîner à la maison.',
  'Romans jeunesse': 'Pour la lecture en classe et à la maison.',
};

// Les dimensions d'un format de papier, en centimètres, pour la vue « format »
const FORMATS = { A3: [29.7, 42], A4: [21, 29.7], A5: [14.8, 21], A6: [10.5, 14.8] };
const cm = (n) => `${String(n).replace('.', ',')} cm`;

/** La largeur et la hauteur du produit quand la désignation les donne (« A4 », « 24 × 32 »). */
function dimensions(designation) {
  const format = designation.match(/\b(A[3-6])\b/);
  if (format) return { nom: format[1], l: FORMATS[format[1]][0], h: FORMATS[format[1]][1] };
  const dim = designation.match(/(\d+(?:,\d+)?)\s*×\s*(\d+(?:,\d+)?)/);
  if (!dim) return null;
  const [l, h] = [Number(dim[1].replace(',', '.')), Number(dim[2].replace(',', '.'))];
  return l > 40 ? { nom: `${dim[1]} × ${dim[2]}`, l: l / 10, h: h / 10 } : { nom: `${dim[1]} × ${dim[2]}`, l, h }; // 76 × 76 : des millimètres
}

/** La feuille au format réel (à l'échelle), avec ses deux cotes. */
function Format({ dim }) {
  const echelle = Math.min(420 / dim.h, 330 / dim.l);
  const [l, h] = [dim.l * echelle, dim.h * echelle];
  return (
    <div className="fiche-format" style={{ width: l + 40, height: h + 44 }}>
      <span className="feuille-format" style={{ width: l, height: h }}><b className="disp">{dim.nom}</b></span>
      <span className="cote verticale" style={{ left: l + 16, height: h }}><span className="num">{cm(dim.h)}</span></span>
      <span className="cote horizontale" style={{ top: h + 16, width: l }}><span className="num">{cm(dim.l)}</span></span>
    </div>
  );
}

/** Le produit par lot : trois exemplaires posés en éventail. */
function Lot({ produit }) {
  return (
    <div className="fiche-lot">
      {[-14, -3, 9].map((r, i) => (
        <span key={r} style={{ transform: `translate(${(i - 1) * 70}px, ${Math.abs(i - 1) * 16}px) rotate(${r}deg) scale(.72)`, zIndex: i === 1 ? 2 : 1 }}>
          <Visuel produit={produit} grand />
        </span>
      ))}
    </div>
  );
}

/** Une petite photo tirée sur papier, pour passer d'une vue à l'autre. */
function Tirage({ actif, onClick, libelle, children, angle }) {
  return (
    <button className="tirage" type="button" aria-pressed={actif} aria-label={libelle} title={libelle} onClick={onClick} style={{ transform: `rotate(${angle}deg)` }}>
      <span className="ph">{children}</span>
    </button>
  );
}

function SouventAvec({ produits, titre }) {
  const { lignes } = useMaListe();
  const ajouterEtDire = useAjout();
  const { t } = useLangue();
  if (!produits.length) return null;
  return (
    <section className="fiche-avec" aria-labelledby="fiche-avec">
      <h2 id="fiche-avec" className="serif">{titre}</h2>
      <div className="fiche-rels">
        {produits.map((p, i) => {
          const [nom] = nomEtDetail(p);
          const q = lignes.find((l) => l.code === p.code)?.quantite ?? 0;
          return (
            <div key={p.code} className="fiche-rel">
              <Link to={`/produits/${p.code}`} className="fiche-rel-visuel" aria-label={nom} style={{ '--r': `${[-8, 6, -4, 5][i]}deg` }}>
                <Visuel produit={p} grand />
              </Link>
              <div className="fiche-tag glass">
                <span style={{ minWidth: 0 }}><b className="ell" style={{ display: 'block', fontWeight: 600 }}>{nom}</b><span className="mut num">{mad(p.prix_ttc)} {t('MAD')}{q > 0 ? `, ${t('{n} sur votre liste', { n: q })}` : ''}</span></span>
                <button className="ta" type="button" aria-label={t('Ajouter {nom} à ma liste', { nom })} title={q >= stockDe(p) ? (p.disponible > 0 ? t('Tout le stock est sur votre liste') : t('Plus en stock')) : undefined}
                  disabled={q >= stockDe(p)} onClick={() => ajouterEtDire(p, 1, nom)}>
                  <Icone nom="plus" taille={16} epaisseur={2} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** La clé remet la fiche à zéro (vue, quantité) quand on passe d'un produit à un autre par « Souvent dans la même commande ». */
export default function FicheProduit() {
  const { code } = useParams();
  return <Fiche key={code} code={code} />;
}

function Fiche({ code }) {
  const { donnees: p, erreur } = useApi(`/boutique/produits/${code}`);
  const { lignes } = useMaListe();
  const ajouterEtDire = useAjout();
  const { ouvrirNour, infos } = useBoutique();
  const { t } = useLangue();
  const [vue, setVue] = useState('produit');
  const [parLot, setParLot] = useState(false);
  const [quantite, setQuantite] = useState(1);
  const [avertir, setAvertir] = useState(false);

  if (erreur?.statut === 404) return <Introuvable quoi="produit" />;
  if (erreur) return <main className="wrap"><p className="alerte err">{erreur.message}</p></main>;
  if (!p) return <main className="wrap"><Chargement /></main>;

  const [nom, detail] = nomEtDetail(p);
  const stock = etatStock(p, t);
  const dim = dimensions(p.designation);
  const lot = p.prix_ttc >= 20 ? 5 : 10; // vendu aussi par 5 (ou par 10 pour les petits prix)
  const deja = lignes.find((l) => l.code === p.code)?.quantite ?? 0;
  // Ce qu'on peut encore ajouter : le stock moins ce qui est déjà sur la liste
  const restant = Math.max(stockDe(p) - deja, 0);
  const lotPossible = restant >= lot;
  const parLotEffectif = parLot && lotPossible;
  const maxPas = parLotEffectif ? Math.floor(restant / lot) : restant;
  const q = Math.min(quantite, Math.max(maxPas, 1));
  const unites = q * (parLotEffectif ? lot : 1);
  // La description vient de la base (en français) ; sans elle, la boutique la compose avec le rayon
  const description = p.description ?? `${detail.charAt(0).toUpperCase()}${detail.slice(1)}. ${USAGES[p.rayon] ? t(USAGES[p.rayon]) : ''}`;
  const livraison = infos ? t('Commandé avant 16 h, livré {jour}', { jour: jourSemaine(infos.livraison_prevue) }) : t('Livré en 48 heures');
  const vues = [['produit', t('Le produit')], ['lot', t('Par {n}', { n: lot })], ...(dim ? [['format', t('Le format {nom}', { nom: dim.nom })]] : [])];
  const legendes = {
    produit: p.image ? t('{nom}, tel qu’il arrive chez vous.', { nom }) : t('{nom}. La photo arrive bientôt : la fiche reste l’étiquette du rayon.', { nom }),
    lot: t('Par {n} : {prix} MAD TTC.', { n: lot, prix: mad(p.prix_ttc * lot) }),
    format: dim && t('Taille réelle d’une feuille {nom} : {l} × {h}.', { nom: dim.nom, l: cm(dim.l), h: cm(dim.h) }),
  };

  function ajouterALaListe() {
    ajouterEtDire(p, unites, nom);
    setQuantite(1);
  }

  return (
    <main className="fiche">
      <nav className="fiche-pad fiche-fil" aria-label={t('Fil d’Ariane')}>
        <Link to="/catalogue" className="mut">{t('Catalogue')}</Link><span className="mut" aria-hidden="true">/</span>
        <Link to={`/catalogue?famille=${p.famille}`} className="mut">{t(p.famille_libelle)}</Link><span className="mut" aria-hidden="true">/</span>
        <Link to={`/catalogue?famille=${p.famille}&rayon=${encodeURIComponent(p.rayon)}`} className="mut">{t(p.rayon)}</Link><span className="mut" aria-hidden="true">/</span>
        <span aria-current="page">{nom}</span>
      </nav>

      <div className="fiche-haut fiche-pad">
        <section className="fiche-scene" aria-label={t('Le produit et ses vues')}>
          <div className="fiche-tirages">
            {vues.map(([v, libelle], i) => (
              <Tirage key={v} actif={vue === v} libelle={libelle} angle={[-3, 2.5, -1.5][i]} onClick={() => setVue(v)}>
                {v === 'produit' && (p.image ? <img src={imageProduit(p.image)} alt="" style={{ maxWidth: 58, maxHeight: 66 }} /> : <span className="mini-etq" />)}
                {v === 'lot' && <span className="num" style={{ fontSize: 22, fontWeight: 700 }}>×{lot}</span>}
                {v === 'format' && <span className="mini-format"><b>{dim.nom.length > 3 ? '' : dim.nom}</b></span>}
              </Tirage>
            ))}
          </div>
          <div className="fiche-plateau">
            {vue === 'produit' && <div className="fiche-pose"><Visuel produit={p} grand /></div>}
            {vue === 'lot' && <Lot produit={p} />}
            {vue === 'format' && dim && <Format dim={dim} />}
          </div>
          <img className="obj s1 fiche-deco" src={imageProduit(p.famille === 'LI' || p.image === 'stylo.svg' ? 'crayons.svg' : 'stylo.svg')} alt="" />
          <p className="fiche-legende mut" aria-live="polite">{legendes[vue]}</p>
        </section>

        <section className="fiche-carte paper" aria-labelledby="titre-produit">
          <span className="bande" aria-hidden="true" /><span className="bande2" aria-hidden="true" />
          <div className="mut" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13.5 }}>
            <span>{t('{famille}, rayon {rayon}', { famille: t(p.famille_libelle), rayon: t(p.rayon) })}</span>
            <span className="num">{p.code}</span>
          </div>
          <h1 id="titre-produit" className="fiche-h1 disp">{nom}</h1>
          <p className="mut" style={{ fontSize: 16, marginTop: 10 }}>{description}</p>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 22 }}>
            <p className="num disp" style={{ fontSize: 46, fontWeight: 700, letterSpacing: '-.03em', lineHeight: 1 }}>{mad(p.prix_ttc)}</p>
            <p className="mut" style={{ fontSize: 18, fontWeight: 600 }}>{t('MAD')}</p>
          </div>
          <p className="mut num" style={{ fontSize: 14, marginTop: 4 }}>{t('{prix} MAD hors taxes', { prix: mad(p.prix_unitaire) })}</p>

          <div className="fiche-lignes">
            <p className={stock.ton === 'rupture' ? 'rupture' : ''}><Icone nom={stock.ton === 'rupture' ? 'clock' : 'box'} />{stock.texte}</p>
            <p><Icone nom="truck" />{stock.ton === 'rupture' ? t('Livré dans les 48 heures suivant son retour') : livraison}</p>
          </div>

          {stock.ton === 'rupture' ? (
            <div style={{ marginTop: 20 }}>
              <button className="btn b-ink" type="button" style={{ width: '100%', height: 52, fontSize: 16 }} onClick={() => setAvertir(true)}>
                <Icone nom="bell" />{t('M’avertir de son retour')}
              </button>
              <p className="mut" style={{ fontSize: 13.5, marginTop: 12 }}>{t('Un seul e-mail, le jour où il revient en rayon.')}</p>
            </div>
          ) : (
            <>
              <fieldset className="fiche-cond">
                <legend>{t('Conditionnement')}</legend>
                <div style={{ display: 'grid', gap: 8 }}>
                  {[[false, t('À l’unité'), p.prix_ttc], [true, t('Par {n}', { n: lot }), p.prix_ttc * lot]].map(([v, texte, prix]) => (
                    <label key={String(v)} className={`fiche-opt ${parLotEffectif === v ? 'on' : ''} ${v && !lotPossible ? 'off' : ''}`} title={v && !lotPossible ? t('Il en reste moins de {n}', { n: lot }) : undefined}>
                      <input type="radio" name="conditionnement" checked={parLotEffectif === v} disabled={v && !lotPossible} onChange={() => { setParLot(v); setQuantite(1); }} />
                      <span className="rad" /><span style={{ flex: 1 }}>{texte}</span><span className="num" style={{ fontWeight: 600 }}>{mad(prix)} {t('MAD')}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {restant > 0 ? (
                <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                  <Pas grand valeur={q} min={1} max={maxPas} nom={parLotEffectif ? t('lot de {n}', { n: lot }) : nom} onChange={setQuantite} />
                  <button className="btn b-ink" type="button" style={{ flex: 1, height: 52, fontSize: 16 }} onClick={ajouterALaListe}>
                    {unites > 1 ? t('Ajouter à ma liste, {n}', { n: unites }) : t('Ajouter à ma liste')}
                  </button>
                </div>
              ) : (
                <p className="alerte" style={{ marginTop: 20 }}>{t('Tout le stock est déjà sur votre liste : {n} sur {n}.', { n: deja })}</p>
              )}
              {deja > 0 && <p style={{ fontSize: 14, marginTop: 12 }}><Icone nom="check" taille={16} style={{ color: '#1C7A63', verticalAlign: '-3px', marginInlineEnd: 6 }} />{restant > 0 && restant < 16 ? t('Déjà {n} sur votre liste, encore {r} possibles.', { n: deja, r: restant }) : t('Déjà {n} sur votre liste.', { n: deja })} <Link to="/liste" style={{ fontWeight: 600 }}>{t('Voir ma liste')}</Link></p>}
            </>
          )}

          <p className="mut" style={{ fontSize: 13.5, marginTop: 16 }}>{t('Compte professionnel : votre remise s’applique au total de la liste.')} <Link to="/professionnels" style={{ fontWeight: 600 }}>{t('En savoir plus')}</Link></p>
          <button type="button" className="fiche-nour" onClick={() => ouvrirNour({ brouillon: t('À propos de « {nom} » ({code}) : ', { nom, code: p.code }) })}>
            <Nour taille={24} /><span>{t('Poser une question à Nour sur ce produit')}</span>
          </button>
        </section>
      </div>

      <div className="fiche-bas fiche-pad">
        <section className="fiche-specs paper" aria-labelledby="fiche-carac">
          <h2 id="fiche-carac" className="serif">{t('Caractéristiques')}</h2>
          <dl>
            {caracteristiques(p, t).map(([libelle, valeur]) => (
              <div key={libelle} className="fiche-spec"><dt>{libelle}</dt><span className="lead" /><dd className="num">{valeur}</dd></div>
            ))}
          </dl>
        </section>
        <aside className="fiche-note" aria-label={t('Livraison et paiement')}>
          <p style={{ fontSize: 17, fontWeight: 650, lineHeight: 1.35 }}>{livraison}.</p>
          <p style={{ fontSize: 14, lineHeight: 1.45, color: '#2F5A4E', marginTop: 12 }}>
            {t('Livraison {frais} MAD, offerte dès {seuil} MAD. Vous payez à la réception, en espèces ou par carte.', { frais: mad(infos?.frais_livraison_ttc ?? 30), seuil: mad(infos?.livraison_offerte_des_ttc ?? 500, 0) })}
          </p>
        </aside>
      </div>

      <div className="fiche-pad">
        {p.ensemble.length > 0
          ? <SouventAvec produits={p.ensemble} titre={t('Souvent dans la même commande')} />
          : <SouventAvec produits={p.similaires} titre={t('Dans le même rayon : {rayon}', { rayon: t(p.rayon).toLowerCase() })} />}
      </div>

      {avertir && <Avertir produit={p} onFermer={() => setAvertir(false)} />}
    </main>
  );
}
