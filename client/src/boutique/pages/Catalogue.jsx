// Le catalogue : les familles, les rayons, les filtres et les cartes produits.
// Tous les filtres vivent dans l'adresse (/catalogue?famille=PA&rayon=Cahiers&dispo=1) : le lien se partage,
// et le bouton « retour » du navigateur retrouve la même vue.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, avecParametres } from '../../api.js';
import { useApi } from '../../hooks/useApi.js';
import { useFiltres } from '../../hooks/useFiltres.js';
import { useBoutique } from '../Gabarit.jsx';
import { FAMILLE } from '../../libelles.js';
import { mad } from '../../format.js';
import Icone from '../../composants/Icone.jsx';
import { Nour } from '../../composants/Marque.jsx';
import Modale from '../../composants/Modale.jsx';
import { Erreur } from '../../composants/Etats.jsx';
import { Interrupteur } from '../../composants/Formulaire.jsx';
import { CarteArticle } from '../Article.jsx';
import { useLangue } from '../../langue.jsx';
import { surChangement } from '../../direct.js';

const PAR_PAGE = 24;

const TEXTES = {
  '': ['Tout le catalogue', 'Toutes les références de Comptoir. Prix TTC, livrés partout au Maroc.'],
  PA: ['Papeterie', 'Papier, cahiers, blocs, enveloppes et fiches. Prix TTC, livrés partout au Maroc.', 'Toute la papeterie'],
  FO: ['Fourniture', 'Écriture, géométrie, classement et petit matériel. Prix TTC, livrés partout au Maroc.', 'Toute la fourniture'],
  BU: ['Bureautique', 'Calculatrices, agrafage, consommables et petit équipement. Prix TTC, livrés partout au Maroc.', 'Toute la bureautique'],
  LI: ['Librairie', 'Dictionnaires, atlas, parascolaire et romans jeunesse. Prix TTC, livrés partout au Maroc.', 'Toute la librairie'],
};

const TRIS = [['', 'Pertinence'], ['prix', 'Prix croissant'], ['prix-desc', 'Prix décroissant'], ['nouveautes', 'Nouveautés']];

/**
 * Les produits page après page : « Afficher 24 articles de plus » ajoute la page suivante à la suite.
 * Si les filtres changent pendant un chargement, la réponse arrivée trop tard est ignorée.
 */
function useProduits(parametres) {
  const base = avecParametres('/boutique/produits', { ...parametres, par: PAR_PAGE });
  const actuelle = useRef(base);
  const [etat, setEtat] = useState({ produits: [], total: 0, page: 0, chargement: true, erreur: null });
  const [version, setVersion] = useState(0);
  const pageDe = (n) => `${base}${base.includes('?') ? '&' : '?'}page=${n}`;

  // Une commande ailleurs a changé le stock : on relit d'un coup tout ce qui est déjà affiché (sans revenir en haut)
  const charges = etat.produits.length;
  useEffect(() => surChangement(() => {
    const demandee = base;
    api.get(avecParametres('/boutique/produits', { ...parametres, par: Math.min(Math.max(charges, PAR_PAGE), 60), page: 1 }))
      .then((r) => {
        if (actuelle.current !== demandee) return;
        const frais = new Map(r.produits.map((p) => [p.code, p])); // on met à jour les cartes déjà là, sans en retirer
        setEtat((e) => ({ ...e, produits: e.produits.map((p) => frais.get(p.code) ?? p), total: r.total }));
      })
      .catch(() => {});
  }), [base, charges]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    actuelle.current = base;
    setEtat((e) => ({ ...e, chargement: true, erreur: null }));
    api.get(pageDe(1))
      .then((r) => actuelle.current === base && setEtat({ produits: r.produits, total: r.total, page: 1, chargement: false, erreur: null }))
      .catch((erreur) => actuelle.current === base && setEtat({ produits: [], total: 0, page: 0, chargement: false, erreur }));
  }, [base, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const suite = useCallback(async () => {
    const demandee = base;
    setEtat((e) => ({ ...e, chargement: true }));
    try {
      const r = await api.get(pageDe(etat.page + 1));
      if (actuelle.current === demandee) setEtat((e) => ({ ...e, produits: [...e.produits, ...r.produits], page: r.page, chargement: false }));
    } catch (erreur) {
      setEtat((e) => ({ ...e, erreur, chargement: false }));
    }
  }, [base, etat.page]); // eslint-disable-line react-hooks/exhaustive-deps

  return { ...etat, suite, recharger: () => setVersion((v) => v + 1) };
}

/** Le panneau des filtres : à gauche sur ordinateur, dans une fenêtre sur téléphone. */
function Filtres({ f, changer, familles }) {
  const { ouvrirNour } = useBoutique();
  const { t } = useLangue();
  const [min, setMin] = useState(f.min ?? '');
  const [max, setMax] = useState(f.max ?? '');
  useEffect(() => { setMin(f.min ?? ''); setMax(f.max ?? ''); }, [f.min, f.max]);
  const appliquerPrix = () => changer({ min: min.replace(',', '.').trim(), max: max.replace(',', '.').trim() });
  const famille = familles?.find((x) => x.famille === f.famille);

  return (
    <>
      <nav aria-labelledby="cat-rayons">
        <h2 id="cat-rayons" className="cat-sh">{famille ? t('Rayons') : t('Familles')}</h2>
        <ul className="cat-rayons">
          {famille ? (
            <>
              <li><Link className={!f.rayon ? 'on' : ''} aria-current={!f.rayon ? 'page' : undefined} to={avecParametres('/catalogue', { ...f, rayon: '' })}>{t(TEXTES[f.famille][2])}<span>{famille.nombre}</span></Link></li>
              {famille.rayons.map((r) => (
                <li key={r.rayon}>
                  <Link className={f.rayon === r.rayon ? 'on' : ''} aria-current={f.rayon === r.rayon ? 'page' : undefined} to={avecParametres('/catalogue', { ...f, rayon: r.rayon })}>{t(r.rayon)}<span>{r.nombre}</span></Link>
                </li>
              ))}
            </>
          ) : (
            <>
              <li><Link className="on" aria-current="page" to={avecParametres('/catalogue', { ...f, famille: '', rayon: '' })}>{t('Tout le catalogue')}<span>{familles?.reduce((s, x) => s + x.nombre, 0)}</span></Link></li>
              {Object.keys(FAMILLE).map((code) => {
                const x = familles?.find((y) => y.famille === code);
                return x && <li key={code}><Link to={avecParametres('/catalogue', { ...f, famille: code, rayon: '' })}>{t(x.libelle)}<span>{x.nombre}</span></Link></li>;
              })}
            </>
          )}
        </ul>
      </nav>
      <div className="cat-sep" />
      <h2 className="cat-sh">{t('Prix')}</h2>
      <form className="cat-prix" onSubmit={(e) => { e.preventDefault(); appliquerPrix(); }}>
        <label><span className="sr">{t('Prix minimum')}</span><input type="text" inputMode="decimal" placeholder={t('Min')} value={min} onChange={(e) => setMin(e.target.value)} onBlur={appliquerPrix} /><span>{t('MAD')}</span></label>
        <span className="mut" style={{ fontSize: 13.5 }}>{t('à')}</span>
        <label><span className="sr">{t('Prix maximum')}</span><input type="text" inputMode="decimal" placeholder={t('Max')} value={max} onChange={(e) => setMax(e.target.value)} onBlur={appliquerPrix} /><span>{t('MAD')}</span></label>
        <button type="submit" hidden>{t('Appliquer')}</button>
      </form>
      <div className="cat-sep" />
      <div className="cat-rw">
        <span id="cat-stock">{t('En stock seulement')}</span>
        <Interrupteur actif={f.dispo === '1'} onChange={(v) => changer({ dispo: v ? '1' : '' })} label={t('En stock seulement')} />
      </div>
      <div className="cat-rw">
        <span id="cat-ht">{t('Prix affichés')}</span>
        <span className="cat-mini" role="group" aria-labelledby="cat-ht">
          <button type="button" aria-pressed={f.prix !== 'ht'} onClick={() => changer({ prix: '' })}>{t('TTC')}</button>
          <button type="button" aria-pressed={f.prix === 'ht'} onClick={() => changer({ prix: 'ht' })}>{t('HT')}</button>
        </span>
      </div>
      <div className="cat-sep" />
      <div className="cat-nour">
        <p style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, fontWeight: 650 }}><Nour taille={28} />{t('Une liste scolaire ?')}</p>
        <p className="mut" style={{ fontSize: 13.5, lineHeight: 1.45, marginTop: 8 }}>{t('Prenez-la en photo. Nour retrouve chaque article et l’ajoute à votre liste.')}</p>
        <button className="btn b-paper" type="button" onClick={() => ouvrirNour({ photo: true })} style={{ width: '100%', height: 42, marginTop: 14, fontSize: 14 }}>
          <Icone nom="camera" />{t('Photographier une liste')}
        </button>
      </div>
    </>
  );
}

export default function Catalogue() {
  const [f, changer] = useFiltres({});
  const { ouvrirNour } = useBoutique();
  const familles = useApi('/boutique/rayons').donnees;
  const { t } = useLangue();
  const [filtresOuverts, setFiltresOuverts] = useState(false);
  const { produits, total, page, chargement, erreur, suite, recharger } = useProduits({
    famille: f.famille, rayon: f.rayon, q: f.q, dispo: f.dispo, min: f.min, max: f.max, tri: f.tri,
  });
  const [titre, sousTitre] = (TEXTES[f.famille] ?? TEXTES['']).map((x) => t(x));
  const filtresActifs = [f.rayon, f.dispo, f.min, f.max].filter(Boolean).length;
  const reste = total - produits.length;

  return (
    <main className="wrap cat-page">
      <div className="cat-tete">
        <div>
          {f.q ? (
            <>
              <h1 className="cat-h1 disp">« {f.q} »</h1>
              <p className="mut" style={{ fontSize: 16, marginTop: 10 }}>
                {f.famille ? t('Les articles les plus proches de votre recherche, en {famille}.', { famille: titre.toLowerCase() }) : t('Les articles les plus proches de votre recherche.')} <button className="lk" type="button" style={{ fontSize: 16 }} onClick={() => changer({ q: '' })}>{t('Effacer la recherche')}</button>
              </p>
            </>
          ) : (
            <>
              <h1 className="cat-h1 disp">{f.rayon ? t(f.rayon) : titre}</h1>
              <p className="mut" style={{ fontSize: 16, marginTop: 10 }}>{f.rayon ? t('{famille}, rayon {rayon}. Prix TTC, livrés partout au Maroc.', { famille: titre, rayon: t(f.rayon) }) : sousTitre}</p>
            </>
          )}
        </div>
        <div className="cat-segw">
          <nav className="seg glass" aria-label={t('Familles du catalogue')}>
            <Link className={!f.famille ? 'on' : ''} aria-current={!f.famille ? 'page' : undefined} to={avecParametres('/catalogue', { ...f, famille: '', rayon: '' })}>{t('Tout')}</Link>
            {Object.entries(FAMILLE).map(([code, x]) => (
              <Link key={code} className={f.famille === code ? 'on' : ''} aria-current={f.famille === code ? 'page' : undefined} to={avecParametres('/catalogue', { ...f, famille: code, rayon: '' })}>{t(x.libelle)}</Link>
            ))}
          </nav>
        </div>
      </div>

      <div className="cat-corps">
        <aside className="cat-cote" aria-label={t('Filtres')}><Filtres f={f} changer={changer} familles={familles} /></aside>

        <section aria-labelledby="cat-resultats">
          <div className="cat-barre">
            <p id="cat-resultats" className="mut num" style={{ fontSize: 14.5, whiteSpace: 'nowrap' }} aria-live="polite">{page ? t.p(total, '{n} article', '{n} articles') : ' '}</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button className="btn b-paper cat-filtres-btn" type="button" onClick={() => setFiltresOuverts(true)}>
                <Icone nom="filter" />{t('Filtres')}{filtresActifs > 0 && <span className="compteur" style={{ minWidth: 22, height: 22, fontSize: 12 }}>{filtresActifs}</span>}
              </button>
              <label className="cat-tri-l mut" htmlFor="cat-tri">{t('Trier par')}</label>
              <select id="cat-tri" className="choix" value={f.tri ?? ''} onChange={(e) => changer({ tri: e.target.value })}>
                {TRIS.map(([v, libelle]) => <option key={v} value={v}>{v === '' && !f.q ? t('Les plus vendus') : t(libelle)}</option>)}
              </select>
            </div>
          </div>

          <Erreur erreur={erreur} recharger={recharger} />
          {!page && chargement ? (
            <ul className="vitrine" aria-hidden="true">
              {Array.from({ length: 8 }, (_, i) => <li key={i} className="art"><div className="art-tuile squelette" /><div className="art-corps"><p className="squelette" style={{ height: 16, width: '80%' }} /><p className="squelette" style={{ height: 12, width: '50%', marginTop: 8 }} /></div></li>)}
            </ul>
          ) : page && produits.length === 0 ? (
            <div className="cat-vide paper">
              <h2 className="serif" style={{ fontSize: 30, fontStyle: 'italic', fontWeight: 400 }}>{t('Rien sur cette étagère.')}</h2>
              <p className="mut" style={{ marginTop: 8, maxWidth: 440 }}>{f.q ? t('Aucun article ne correspond à « {q} ».', { q: f.q }) : t('Aucun article ne correspond à ces filtres.')} {t('Élargissez la recherche, ou décrivez ce qu’il vous faut à Nour : elle connaît tout le catalogue.')}</p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 20 }}>
                <Link className="btn b-paper" to="/catalogue">{t('Effacer les filtres')}</Link>
                <button className="btn b-ink" type="button" onClick={() => ouvrirNour({ brouillon: f.q ?? '' })}><Nour taille={24} />{t('Demander à Nour')}</button>
              </div>
            </div>
          ) : (
            <>
              <ul className="vitrine cascade">
                {produits.map((p) => <CarteArticle key={p.code} produit={p} prixHt={f.prix === 'ht'} />)}
              </ul>
              {page > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, marginTop: 40 }}>
                  <p className="mut num" style={{ fontSize: 14 }}>{t('{n} articles sur {total}', { n: mad(produits.length, 0), total: mad(total, 0) })}</p>
                  {reste > 0 && (
                    <button className="btn b-paper" type="button" onClick={suite} disabled={chargement}>
                      {chargement ? t('Chargement…') : t.p(Math.min(reste, PAR_PAGE), 'Afficher {n} article de plus', 'Afficher {n} articles de plus')}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {filtresOuverts && (
        <Modale titre={t('Filtres')} sousTitre={page ? t.p(total, '{n} article', '{n} articles') : undefined} onFermer={() => setFiltresOuverts(false)} largeur={420}>
          <div className="cat-cote-modale"><Filtres f={f} changer={changer} familles={familles} /></div>
          <button className="btn b-ink" type="button" style={{ width: '100%', marginTop: 20 }} onClick={() => setFiltresOuverts(false)}>
            {page ? t.p(total, 'Voir {n} article', 'Voir {n} articles') : t('Voir les articles')}
          </button>
        </Modale>
      )}
    </main>
  );
}
