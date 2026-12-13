// Les briques d'un produit dans la boutique : son visuel, sa carte dans le catalogue, le compteur de quantité,
// et la petite fenêtre « M'avertir » quand il est en rupture.
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { stockDe, useMaListe } from '../contextes/MaListe.jsx';
import { useClient } from '../contextes/SessionClient.jsx';
import { useToast } from '../contextes/Toast.jsx';
import { mad } from '../format.js';
import Icone from '../composants/Icone.jsx';
import Modale from '../composants/Modale.jsx';
import { Champ, ErreurFormulaire } from '../composants/Formulaire.jsx';
import { imageProduit } from '../composants/Vignette.jsx';
import { ALLONGEES, BANDE, angle, etatStock, nomEtDetail } from './produit.js';
import { remplir, useLangue } from '../langue.jsx';

/**
 * L'image du produit, posée de biais. Sans image, une étiquette écrite à la main la remplace :
 * 25 produits sur 310 ont une illustration, les autres ont leur fiche bristol.
 */
export function Visuel({ produit, grand = false }) {
  const { t } = useLangue();
  const allongee = ALLONGEES.has(produit.image);
  if (produit.image) {
    const style = grand
      ? { maxWidth: allongee ? 440 : 330, maxHeight: 470, transform: `rotate(${allongee ? -18 : angle(produit, 4)}deg)` }
      : { maxWidth: allongee ? '86%' : '72%', maxHeight: 158, transform: `rotate(${allongee ? -16 + angle(produit, 4) : angle(produit)}deg)` };
    return <img className="art-img" src={imageProduit(produit.image)} alt="" style={{ ...style, opacity: produit.disponible > 0 ? 1 : 0.7 }} />;
  }
  const [nom] = nomEtDetail(produit);
  return (
    <span className={`etiquette ${grand ? 'grande' : ''}`} aria-hidden="true" style={{ '--bande': BANDE[produit.famille] ?? '#8DBDE8', transform: `rotate(${angle(produit, 5)}deg)` }}>
      <span className="etq-r">{t(produit.rayon)}</span>
      <span className="etq-n serif">{nom}</span>
      <span className="etq-c num">{produit.code}</span>
    </span>
  );
}

/**
 * − 3 + : la quantité d'un produit. Sur la carte du catalogue, descendre à 0 retire le produit de la liste.
 * max : le stock ; au-delà, le « + » se grise et son infobulle dit pourquoi.
 */
export function Pas({ valeur, onChange, nom, min = 0, max = Infinity, grand = false }) {
  const { t } = useLangue();
  const auMax = valeur >= max;
  return (
    <span className={`pas ${grand ? 'grand' : ''}`} role="group" aria-label={t('Quantité, {nom}', { nom })}>
      <button type="button" aria-label={valeur - 1 < 1 && min === 0 ? t('Retirer {nom} de ma liste', { nom }) : t('Un de moins, {nom}', { nom })} disabled={valeur <= min} onClick={() => onChange(valeur - 1)}>
        <Icone nom="minus" taille={grand ? 18 : 16} epaisseur={2} />
      </button>
      <b className="num" aria-live="polite" key={valeur}>{valeur}</b>
      <button type="button" aria-label={auMax ? t('Plus de stock pour en ajouter, {nom}', { nom }) : t('Un de plus, {nom}', { nom })} title={auMax ? t('Il n’y en a que {n} en stock', { n: max }) : undefined} disabled={auMax} onClick={() => onChange(valeur + 1)}>
        <Icone nom="plus" taille={grand ? 18 : 16} epaisseur={2} />
      </button>
    </span>
  );
}

/**
 * Ajouter à la liste, et dire ce qui s'est passé : ajouté, ou limité par le stock.
 * const ajouterEtDire = useAjout();  ajouterEtDire(produit, 3, 'Cahier 96 pages')
 */
export function useAjout() {
  const { ajouter } = useMaListe();
  const toast = useToast();
  const { t } = useLangue();
  return (produit, quantite = 1, nom = produit.designation) => {
    const ajoute = ajouter(produit, quantite);
    const stock = stockDe(produit);
    if (ajoute === quantite) toast(quantite > 1 ? t('{n} × {nom} ajoutés à votre liste', { n: quantite, nom }) : t('{nom} ajouté à votre liste', { nom }));
    else if (ajoute > 0) toast(t('Il n’en restait que {stock} : {n} ajoutés, votre liste a tout le stock', { stock, n: ajoute }));
    else toast(stock > 1 ? t('{nom} : les {n} derniers sont déjà sur votre liste', { nom, n: stock }) : stock === 1 ? t('{nom} : le dernier est déjà sur votre liste', { nom }) : t('{nom} n’est plus en stock', { nom }), 'err');
    return ajoute;
  };
}

/** Le message quand le stock a limité une liste entière (Nour, liste enregistrée, liste de l'accueil). */
export function messageLimites(limites, t = remplir) {
  if (!limites.length) return null;
  if (limites.length === 1) {
    const l = limites[0];
    return l.stock > 0 ? t('{nom} : il n’en reste que {n}, la liste en garde {n}', { nom: l.designation, n: l.stock }) : t('{nom} n’est plus en stock : pas ajouté', { nom: l.designation });
  }
  return t('Le stock a limité {n} produits : {liste}', { n: limites.length, liste: limites.map((l) => `${l.designation} (${l.stock})`).join(', ') });
}

/** « M'avertir » : une adresse e-mail, et Comptoir écrit au retour du produit (table alerte_retour). */
export function Avertir({ produit, onFermer }) {
  const { client } = useClient();
  const toast = useToast();
  const [email, setEmail] = useState(client?.email ?? '');
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const { t } = useLangue();
  const etat = etatStock(produit, t);

  async function envoyer(e) {
    e.preventDefault();
    setEnvoi(true);
    try {
      const r = await api.post(`/boutique/produits/${produit.code}/alerte`, { email });
      toast(t(r.message));
      onFermer();
    } catch (err) {
      setErreur(err);
      setEnvoi(false);
    }
  }

  return (
    <Modale titre={t('Être prévenu du retour')} sousTitre={`${produit.designation}. ${etat.texte}.`} onFermer={onFermer} largeur={440}>
      <form onSubmit={envoyer} style={{ display: 'grid', gap: 16 }}>
        <Champ label={t('Votre adresse e-mail')} erreur={erreur?.champs?.email} aide={t('Un seul e-mail, le jour du retour. Rien d’autre.')}>
          <input type="email" dir="ltr" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </Champ>
        {erreur && !erreur.champs?.email && <ErreurFormulaire erreur={erreur} />}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn b-ghost" type="button" onClick={onFermer}>{t('Annuler')}</button>
          <button className="btn b-ink" type="submit" disabled={envoi}>{envoi ? t('Envoi…') : t('M’avertir')}</button>
        </div>
      </form>
    </Modale>
  );
}

/** La carte d'un produit dans le catalogue (et dans les suggestions des pages « liste vide » et « introuvable »). */
export function CarteArticle({ produit: p, prixHt = false }) {
  const { lignes, changerQuantite } = useMaListe();
  const ajouterEtDire = useAjout();
  const [avertir, setAvertir] = useState(false);
  const { t } = useLangue();
  const quantite = lignes.find((l) => l.code === p.code)?.quantite ?? 0;
  const [nom, detail] = nomEtDetail(p);
  const stock = etatStock(p, t);

  return (
    <li className="art">
      <div className="art-tuile">
        {quantite > 0 && <span className="art-drapeau">{t('Sur ma liste')}</span>}
        <Visuel produit={p} />
      </div>
      <div className="art-corps">
        <h3 className="art-nom"><Link to={`/produits/${p.code}`}>{nom}</Link></h3>
        <p className="art-detail">{detail}</p>
        {stock.ton !== 'ok' && <p className={`art-stock ${stock.ton}`}><Icone nom={stock.ton === 'rupture' ? 'clock' : 'box'} taille={15} />{stock.texte}</p>}
        <div className="art-pied">
          <p className="art-prix"><b>{mad(prixHt ? p.prix_unitaire : p.prix_ttc)}</b><span>{t('MAD')}{prixHt ? ` ${t('HT')}` : ''}</span></p>
          {stock.ton === 'rupture'
            ? <button className="btn b-paper art-avertir" type="button" onClick={() => setAvertir(true)} aria-label={t('M’avertir du retour, {nom}', { nom })}><Icone nom="bell" taille={16} />{t('M’avertir')}</button>
            : quantite > 0
              ? <Pas valeur={quantite} nom={nom} max={stockDe(p)} onChange={(q) => changerQuantite(p.code, q)} />
              : (
                <button className="art-plus" type="button" aria-label={t('Ajouter {nom} à ma liste', { nom })} onClick={() => ajouterEtDire(p, 1, nom)}>
                  <Icone nom="plus" taille={19} epaisseur={2} />
                </button>
              )}
        </div>
      </div>
      {avertir && <Avertir produit={p} onFermer={() => setAvertir(false)} />}
    </li>
  );
}
