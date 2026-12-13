// Le bon de commande : les coordonnées, la livraison, le paiement, puis « Confirmer la commande ».
// À droite, le ticket récapitule la liste. Le serveur recalcule tout (prix, remise, livraison) : le navigateur
// n'envoie que les codes produits et les quantités (règle R5, voir serveur/src/services/commandes.js).
import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { api } from '../../api.js';
import { useMaListe } from '../../contextes/MaListe.jsx';
import { useClient } from '../../contextes/SessionClient.jsx';
import { useBoutique } from '../Gabarit.jsx';
import { mad, jourLong, jourSemaine, heure, dateLongue } from '../../format.js';
import { Logo } from '../../composants/Marque.jsx';
import { imageProduit } from '../../composants/Vignette.jsx';
import { totaux } from './MaListe.jsx';
import { useLangue } from '../../langue.jsx';

/** La coche tracée à la main dans une case du bon. */
const Coche = () => <svg viewBox="0 0 30 30" aria-hidden="true"><path d="M5 17.5c2.4 1.7 4.1 3.6 5.6 6C14.2 15.2 19 8.7 27 3.5" /></svg>;

/** Une case à cocher (ou un bouton radio) du bon : le vrai champ est invisible, la case dessinée le remplace. */
function Case({ type = 'radio', name, checked, onChange, disabled, children, className = '' }) {
  return (
    <label className={`bdc-cb ${disabled ? 'dis' : ''} ${className}`}>
      <input type={type} name={name} checked={checked} onChange={onChange} disabled={disabled} />
      <span className="bdc-box">{checked && <Coche />}</span>
      {children}
    </label>
  );
}

/** Une ligne du formulaire, sur pointillés, comme un formulaire papier. */
function Ligne({ libelle, erreur, children }) {
  return (
    <div className="bdc-champ">
      <label className={`bdc-fl ${erreur ? 'err' : ''}`}><span className="bdc-fk">{libelle}</span>{children}</label>
      {erreur && <p className="bdc-err" role="alert">{erreur}</p>}
    </div>
  );
}

const VIDE = { nom: '', telephone: '', email: '', rue: '', code_postal: '', ville: '' };

export default function BonDeCommande() {
  const { lignes, introuvables, titre, listeId, articles, garderIntrouvables, ajusterAuStock } = useMaListe();
  const { client, connexion, deconnexion } = useClient();
  const { infos } = useBoutique();
  const naviguer = useNavigate();
  const [coord, setCoord] = useState(VIDE);
  const [deja, setDeja] = useState(false); // « Déjà client » : la connexion s'affiche dans le bon
  const [acces, setAcces] = useState({ identifiant: '', mot_de_passe: '' });
  const [erreurAcces, setErreurAcces] = useState(null);
  const [condition, setCondition] = useState('LIV');
  const [note, setNote] = useState('');
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const { t } = useLangue();

  // Un client connecté retrouve ses coordonnées déjà remplies
  useEffect(() => {
    if (client) setCoord((c) => ({ ...c, ...Object.fromEntries(Object.keys(VIDE).map((k) => [k, client[k] ?? c[k] ?? ''])) }));
  }, [client]);
  useEffect(() => { if (!client?.compte_pro) setCondition('LIV'); }, [client]);

  if (lignes.length === 0 && !envoi) return <Navigate to="/liste" replace />;

  const remise = Number(client?.remise_speciale ?? 0);
  const tot = totaux(lignes, { remise, pro: Boolean(client?.compte_pro), frais: infos?.frais_livraison_ttc ?? 30, seuil: infos?.livraison_offerte_des_ttc ?? 500 });
  const champs = erreur?.champs ?? {};
  const changer = (cle) => (e) => setCoord((c) => ({ ...c, [cle]: e.target.value }));

  async function seConnecter(e) {
    e.preventDefault();
    setErreurAcces(null);
    try {
      await connexion(acces.identifiant, acces.mot_de_passe);
      setDeja(false);
    } catch (err) {
      setErreurAcces(t(err.message));
    }
  }

  async function confirmer(e) {
    e.preventDefault();
    setEnvoi(true);
    setErreur(null);
    try {
      const commande = await api.post('/boutique/commandes', {
        lignes: lignes.map(({ code, quantite }) => ({ code, quantite })),
        condition, note: note.trim() || undefined, liste_id: listeId ?? undefined,
        client: { ...coord, email: coord.email.trim() || undefined, code_postal: coord.code_postal.trim() || undefined },
      });
      // De quoi afficher la confirmation, même après un rechargement de la page
      try { sessionStorage.setItem('comptoir.commande', JSON.stringify({ numero: commande.numero, telephone: coord.telephone })); } catch { /* stockage indisponible */ }
      naviguer(`/commande/${commande.numero}/merci`, { state: { telephone: coord.telephone, liste: titre, email: coord.email.trim() || null } });
      garderIntrouvables();
    } catch (err) {
      setErreur(err);
      setEnvoi(false);
      document.querySelector('.bdc-erreur, .bdc-err')?.scrollIntoView({ block: 'center' });
    }
  }

  return (
    <main className="wrap bdc-page">
      <img className="obj s1 bdc-deco" src={imageProduit('gomme.svg')} alt="" style={{ left: 34, top: 1010, width: 100, transform: 'rotate(-16deg)' }} />
      <div className="bdc-duo">
        <div style={{ position: 'relative' }}>
          <div className="bdc-copie" aria-hidden="true" />
          <form className="bdc-bon paper" aria-labelledby="bon-titre" onSubmit={confirmer} noValidate>
            <div className="bdc-tete">
              <div>
                <p className="mut" style={{ fontSize: 13 }}>{t('Comptoir, fournitures de bureau et scolaires, Safi')}</p>
                <h1 id="bon-titre" className="serif bdc-h1">{t('Bon de commande')}</h1>
              </div>
              <dl className="bdc-meta">
                <div><dt>{t('Date')}</dt><dd className="encre">{infos ? dateLongue(infos.aujourdhui) : ''}</dd></div>
                <div><dt>{t('Liste')}</dt><dd className="encre">{titre || t('Ma liste')}</dd></div>
                <div><dt>{t('Numéro')}</dt><dd className="mut">{t('donné à la confirmation')}</dd></div>
              </dl>
            </div>

            {erreur?.details?.manques ? (
              // Le stock a bougé pendant que la liste attendait : on montre quoi, et on ajuste en un clic
              <div className="alerte err bdc-erreur" role="alert" style={{ marginTop: 24, display: 'grid', gap: 10 }}>
                <p style={{ fontWeight: 600 }}>{t(erreur.message)}</p>
                <ul style={{ display: 'grid', gap: 4, fontSize: 14 }}>
                  {erreur.details.manques.map((m) => (
                    <li key={m.code}>{m.designation} : {m.disponible ? t('{q} demandés, {n} en stock', { q: m.quantite, n: m.disponible }) : t('{q} demandés, plus en stock', { q: m.quantite })}</li>
                  ))}
                </ul>
                <p>
                  <button className="btn b-ink sm" type="button" onClick={() => {
                    ajusterAuStock(new Map(erreur.details.manques.map((m) => [m.code, m.disponible])));
                    setErreur(null);
                  }}>{t('Ajuster ma liste et continuer')}</button>
                </p>
              </div>
            ) : erreur && !Object.keys(champs).length && <p className="alerte err bdc-erreur" role="alert" style={{ marginTop: 24 }}>{t(erreur.message)}</p>}
            {Object.keys(champs).length > 0 && <p className="alerte err bdc-erreur" role="alert" style={{ marginTop: 24 }}>{t('Quelques lignes du bon sont à corriger.')}</p>}

            <fieldset className="bdc-sec" style={{ marginTop: 32 }}>
              <legend className="bdc-lg"><span className="bdc-no">1</span>{t('Vos coordonnées')}</legend>
              {client ? (
                <p style={{ fontSize: 15, marginTop: 10 }}>
                  {client.compte_pro ? t('Connecté en tant que {nom}, compte professionnel.', { nom: client.nom }) : t('Connecté en tant que {nom}.', { nom: client.nom })} <button className="lk" type="button" onClick={deconnexion} style={{ fontSize: 15 }}>{t('Ce n’est pas vous ?')}</button>
                </p>
              ) : (
                <div className="bdc-cbrow" role="radiogroup" aria-label={t('Vous êtes')}>
                  <Case name="client" checked={!deja} onChange={() => setDeja(false)}>{t('Première commande')}</Case>
                  <Case name="client" checked={deja} onChange={() => setDeja(true)}>{t('Déjà client')}</Case>
                </div>
              )}
              {deja && !client ? (
                <div className="bdc-acces">
                  <div className="bdc-g2">
                    <Ligne libelle={t('E-mail ou téléphone')}><input className="bdc-fi" dir="ltr" autoComplete="username" value={acces.identifiant} onChange={(e) => setAcces((a) => ({ ...a, identifiant: e.target.value }))} /></Ligne>
                    <Ligne libelle={t('Mot de passe')}><input className="bdc-fi" type="password" autoComplete="current-password" value={acces.mot_de_passe} onChange={(e) => setAcces((a) => ({ ...a, mot_de_passe: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter') seConnecter(e); }} /></Ligne>
                  </div>
                  {erreurAcces && <p className="bdc-err" role="alert">{erreurAcces}</p>}
                  <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', marginTop: 16 }}>
                    <button className="btn b-ink sm" type="button" onClick={seConnecter}>{t('Me connecter')}</button>
                    <Link className="lk" to="/mot-de-passe">{t('Mot de passe oublié')}</Link>
                  </div>
                </div>
              ) : (
                <>
                  <div className="bdc-g2">
                    <Ligne libelle={t('Nom et prénom')} erreur={champs.nom && t(champs.nom)}><input className="bdc-fi" autoComplete="name" value={coord.nom} onChange={changer('nom')} required /></Ligne>
                    <Ligne libelle={t('Téléphone')} erreur={champs.telephone && t(champs.telephone)}><input className="bdc-fi num" type="tel" dir="ltr" autoComplete="tel" value={coord.telephone} onChange={changer('telephone')} required /></Ligne>
                  </div>
                  <Ligne libelle={t('E-mail')} erreur={champs.email && t(champs.email)}><input className="bdc-fi" type="email" dir="ltr" autoComplete="email" value={coord.email} onChange={changer('email')} placeholder={t('pour recevoir la confirmation')} /></Ligne>
                  {!client && <p className="bdc-hint">{t('Pas besoin de compte pour commander. Avec cette adresse, vous pourrez en ouvrir un plus tard et y retrouver cette commande.')}</p>}
                </>
              )}
            </fieldset>
            <div className="bdc-rule" aria-hidden="true" />

            <fieldset className="bdc-sec">
              <legend className="bdc-lg"><span className="bdc-no">2</span>{t('Livraison')}</legend>
              <Ligne libelle={t('Adresse')} erreur={champs.rue && t(champs.rue)}><input className="bdc-fi" autoComplete="street-address" value={coord.rue} onChange={changer('rue')} required /></Ligne>
              <div className="bdc-g2">
                <Ligne libelle={t('Ville')} erreur={champs.ville && t(champs.ville)}><input className="bdc-fi" autoComplete="address-level2" value={coord.ville} onChange={changer('ville')} required /></Ligne>
                <Ligne libelle={t('Code postal')} erreur={champs.code_postal && t(champs.code_postal)}><input className="bdc-fi num" inputMode="numeric" autoComplete="postal-code" value={coord.code_postal} onChange={changer('code_postal')} /></Ligne>
              </div>
              <p className="bdc-ln2" style={{ marginTop: 14 }}>
                <span className="bdc-ot">{infos ? t('À domicile, livrée {jour}', { jour: jourSemaine(infos.livraison_prevue) }) : t('À domicile, livrée sous 48 heures')}</span><span className="bdc-ld" /><span className="bdc-op">{tot.livraison ? `${mad(tot.livraison)} ${t('MAD')}` : t('offerte')}</span>
              </p>
              <p className="bdc-hint" style={{ marginTop: 4 }}>
                {client?.compte_pro ? t('Livraison offerte pour les comptes professionnels.')
                  : tot.manque > 0 ? t('Livraison offerte dès {seuil} MAD. Il manque {n} MAD à votre liste.', { seuil: mad(infos?.livraison_offerte_des_ttc ?? 500, 0), n: mad(tot.manque) }) : t('Votre liste dépasse le seuil : la livraison est offerte.')}
              </p>
              <Ligne libelle={t('Note pour le livreur')}><input className="bdc-fi" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('facultative')} maxLength={500} /></Ligne>
            </fieldset>
            <div className="bdc-rule" aria-hidden="true" />

            <fieldset className="bdc-sec">
              <legend className="bdc-lg"><span className="bdc-no">3</span>{t('Paiement')}</legend>
              <div className="bdc-opts" role="radiogroup" aria-label={t('Moyen de paiement')} style={{ marginTop: 8 }}>
                <Case name="paiement" className="bdc-ln2" checked={condition === 'LIV'} onChange={() => setCondition('LIV')}><span className="bdc-ot">{t('À la livraison, en espèces ou par carte')}</span></Case>
                <Case name="paiement" className="bdc-ln2" checked={condition === 'T30'} onChange={() => setCondition('T30')} disabled={!client?.compte_pro}>
                  <span className="bdc-ot">{t('À 30 jours, sur facture')}</span><span className="bdc-ld" />
                  <span className="bdc-op" style={{ fontWeight: 500 }}>{client?.compte_pro ? t('votre compte professionnel') : t('comptes professionnels validés')}</span>
                </Case>
              </div>
              {!client?.compte_pro && <p className="bdc-hint">{t('Un établissement ?')} <Link to="/professionnels">{t('Demandez un compte professionnel')}</Link> {t(': remise et paiement à 30 jours.')}</p>}
            </fieldset>

            <div className="bdc-sign">
              <div>
                <p style={{ fontSize: 16, fontWeight: 650 }}>{t('Bon pour commande')}</p>
                <p className="mut" style={{ fontSize: 14.5, marginTop: 4 }}>{t('Fait à')} <span className="encre">{coord.ville || '…'}</span>, {t('le')} <span className="encre">{infos ? dateLongue(infos.aujourdhui) : ''}</span></p>
                <button className="btn b-ink" type="submit" disabled={envoi || (deja && !client)} style={{ height: 54, padding: '0 34px', fontSize: 16, marginTop: 20 }}>
                  {envoi ? t('Envoi du bon…') : t('Confirmer la commande')}
                </button>
                <p className="mut" style={{ fontSize: 13, marginTop: 12, maxWidth: 400 }}>
                  {condition === 'T30' ? t('Vous recevrez la facture de {n} MAD, payable à 30 jours.', { n: mad(tot.total) }) : t('Vous paierez {n} MAD à la livraison.', { n: mad(tot.total) })} {t('En confirmant, vous acceptez les conditions de vente de Comptoir.')}
                </p>
              </div>
              <div className="bdc-cachet" aria-hidden="true">{t('Cachet')}<br />{t('de Comptoir')}</div>
            </div>
          </form>
        </div>

        <div>
          <aside className="bdc-ticket-cadre" aria-labelledby="tk-titre">
            <img className="obj" src={imageProduit('trombone.svg')} alt="" style={{ left: 28, top: -24, width: 30, transform: 'rotate(-5deg)', zIndex: 2 }} />
            <div className="bdc-ticket">
              <div style={{ textAlign: 'center' }}>
                <span style={{ display: 'inline-flex' }}><Logo taille={28} /></span>
                <p style={{ fontSize: 16, fontWeight: 700, marginTop: 4 }}>Comptoir</p>
                <p className="mut" style={{ fontSize: 12.5 }}>{t('Fournitures de bureau et scolaires, Safi')}</p>
              </div>
              <div className="bdc-dash" />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                <h2 id="tk-titre" style={{ fontSize: 15, fontWeight: 650 }}>{t('Récapitulatif')}</h2>
                <Link to="/liste" style={{ fontSize: 13.5, fontWeight: 600 }}>{t('Modifier')}</Link>
              </div>
              <p className="mut num" style={{ fontSize: 12.5 }}>{infos ? `${jourLong(infos.aujourdhui).replace(/^./, (c) => c.toUpperCase())}, ${heure(new Date())}` : ''}</p>
              <ul className="bdc-tkl">
                {lignes.map((l) => (
                  <li key={l.code}>
                    <span className="q">{l.quantite}</span>
                    <span>{l.designation}{l.quantite > 1 && <small>{t('{prix} l’unité', { prix: mad(l.prix_ttc) })}</small>}</span>
                    <span className="p">{mad(l.quantite * l.prix_ttc)}</span>
                  </li>
                ))}
              </ul>
              {introuvables.length > 0 && (
                <p className="mut" style={{ fontSize: 12.5, marginTop: 8 }}>
                  {introuvables.length === 1 ? t('« {texte} », introuvable, n’est pas compté.', { texte: introuvables[0].texte }) : t('{n} lignes introuvables ne sont pas comptées.', { n: introuvables.length })}
                </p>
              )}
              <div className="bdc-dash" />
              <dl className="bdc-tkt">
                <div><dt>{t.p(articles, 'Sous-total, {n} article', 'Sous-total, {n} articles')}</dt><dd>{mad(tot.sousTotal)}</dd></div>
                {tot.montantRemise > 0 && <div><dt>{t('Remise professionnelle, {n} %', { n: remise })}</dt><dd>−{mad(tot.montantRemise)}</dd></div>}
                <div><dt>{t('Livraison')} {infos ? jourSemaine(infos.livraison_prevue).split(' ')[0] : ''}</dt><dd>{tot.livraison ? mad(tot.livraison) : t('offerte')}</dd></div>
                <div className="big"><dt>{t('Total TTC')}</dt><dd>{mad(tot.total)}</dd></div>
                <div className="sm"><dt>{t('dont TVA')}</dt><dd>{mad(tot.total - tot.ht)}</dd></div>
                <div className="sm"><dt>{t('Montant hors taxes')}</dt><dd>{mad(tot.ht)}</dd></div>
              </dl>
              <div className="bdc-dash" />
              <p style={{ textAlign: 'center', fontSize: 14, fontWeight: 600 }}>{condition === 'T30' ? t('À payer sous 30 jours') : t('À payer à la livraison')}</p>
              <p className="num" style={{ textAlign: 'center', fontSize: 36, fontWeight: 700, letterSpacing: '-.02em', lineHeight: 1.15, marginTop: 4 }}>{mad(tot.total)} {t('MAD')}</p>
              <p className="mut" style={{ textAlign: 'center', fontSize: 12.5, marginTop: 4 }}>{condition === 'T30' ? t('Par virement ou chèque, à réception de la facture.') : t('En espèces ou par carte, au livreur.')}</p>
            </div>
          </aside>
        </div>
      </div>
      <img className="obj s1 bdc-deco" src={imageProduit('stylo.svg')} alt="" style={{ left: 836, bottom: 60, width: 330, transform: 'rotate(-21deg)', zIndex: 4 }} />
    </main>
  );
}
