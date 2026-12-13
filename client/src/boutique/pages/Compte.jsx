// L'espace client : les commandes (en cours et passées), les listes enregistrées, les factures,
// l'adresse de livraison et la sécurité. Tout vient de /api/compte, réservé au client connecté.
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { api } from '../../api.js';
import { useApi } from '../../hooks/useApi.js';
import { useClient } from '../../contextes/SessionClient.jsx';
import { useMaListe } from '../../contextes/MaListe.jsx';
import { useToast } from '../../contextes/Toast.jsx';
import { useBoutique } from '../Gabarit.jsx';
import { mad, mois, jourCourt, dateLongue, heure, initiales, telephone as telLisible, telephoneNational } from '../../format.js';
import { STATUT_CLIENT, STATUT_FACTURE } from '../../libelles.js';
import Icone from '../../composants/Icone.jsx';
import { Avatar } from '../../composants/Marque.jsx';
import Pastille from '../../composants/Pastille.jsx';
import Modale from '../../composants/Modale.jsx';
import { Champ, ErreurFormulaire } from '../../composants/Formulaire.jsx';
import { Chargement, Erreur } from '../../composants/Etats.jsx';
import { imageProduit } from '../../composants/Vignette.jsx';
import { FriseHorizontale } from '../Frise.jsx';
import { nomEtDetail } from '../produit.js';
import { messageLimites } from '../Article.jsx';
import { useLangue } from '../../langue.jsx';

const EN_COURS = ['NOUVELLE', 'CONFIRMEE', 'EN_PREPARATION', 'EXPEDIEE'];
const SECTIONS = [['commandes', 'orders', 'Mes commandes'], ['listes', 'list', 'Mes listes'], ['factures', 'invoice', 'Mes factures'], ['adresse', 'map', 'Adresse'], ['securite', 'lock', 'Profil et sécurité']];

function CommandeEnCours({ c, onAnnulee }) {
  const toast = useToast();
  const { t } = useLangue();
  const [annuler, setAnnuler] = useState(false);
  const [erreur, setErreur] = useState(null);
  const apercu = c.apercu ?? [];

  async function confirmerAnnulation() {
    try {
      await api.post(`/compte/commandes/${c.numero}/annuler`);
      toast(t('{numero} annulée', { numero: c.numero }));
      setAnnuler(false);
      onAnnulee();
    } catch (err) {
      setErreur(err);
    }
  }

  return (
    <article className="panel compte-cmd" aria-labelledby={`cmd-${c.numero}`}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
        <div>
          <p style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <b id={`cmd-${c.numero}`} style={{ fontSize: 19, letterSpacing: '-.01em' }}>{c.numero}</b>
            <Pastille type="commande" statut={c.statut}>{t(STATUT_CLIENT[c.statut])}</Pastille>
          </p>
          <p className="mut" style={{ fontSize: 14, marginTop: 4 }}>{t('Passée le {date} à {heure}', { date: dateLongue(c.date_commande), heure: heure(c.date_commande) })}{c.liste ? `, ${c.liste}` : ''}</p>
        </div>
        <div style={{ textAlign: 'end' }}>
          <p className="num" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-.02em' }}>{mad(c.total_ttc)} {t('MAD')}</p>
          <p className="mut" style={{ fontSize: 13 }}>{c.condition === 'T30' ? t('Facture à 30 jours') : t('À payer à la livraison')}</p>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 18, flexWrap: 'wrap' }}>
        {apercu.map((p) => (
          <Link key={p.code} to={`/produits/${p.code}`} className="th" title={p.designation} style={{ width: 52, height: 52, borderRadius: 12 }}>
            {p.image ? <img src={imageProduit(p.image)} alt={p.designation} style={{ maxHeight: 42, maxWidth: 44 }} /> : <Icone nom="tag" taille={18} />}
          </Link>
        ))}
        <span className="mut" style={{ fontSize: 13.5, marginInlineStart: 6 }}>{t.p(c.nb_articles, '{n} article', '{n} articles')}</span>
      </div>
      <div className="compte-etapes"><FriseHorizontale commande={c} /></div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 20, flexWrap: 'wrap' }}>
        <Link className="btn b-ink sm" to={`/suivi?numero=${c.numero}`}>{t('Suivre la livraison')}</Link>
        <span style={{ flex: 1 }} />
        {c.statut === 'NOUVELLE' && <button className="lk" type="button" style={{ fontSize: 14, color: '#943457' }} onClick={() => setAnnuler(true)}>{t('Annuler la commande')}</button>}
      </div>
      <p className="mut" style={{ fontSize: 13, marginTop: 10 }}>{c.statut === 'NOUVELLE' ? t('Vous pouvez l’annuler tant que l’équipe ne l’a pas confirmée.') : t('Une question ? Appelez le 05 12 34 56 78 ou écrivez à Nour.')}</p>
      {annuler && (
        <Modale titre={t('Annuler {numero} ?', { numero: c.numero })} sousTitre={t('Rien ne vous sera facturé. Les produits restent dans le catalogue.')} onFermer={() => setAnnuler(false)} largeur={440}>
          <ErreurFormulaire erreur={erreur} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: erreur ? 14 : 0 }}>
            <button className="btn b-ghost" type="button" onClick={() => setAnnuler(false)}>{t('Garder la commande')}</button>
            <button className="btn b-rose" type="button" onClick={confirmerAnnulation}>{t('Annuler la commande')}</button>
          </div>
        </Modale>
      )}
    </article>
  );
}

function CarteListe({ l, angle, onSupprimee }) {
  const { ajouterPlusieurs } = useMaListe();
  const toast = useToast();
  const { t } = useLangue();
  const naviguer = useNavigate();
  const lignes = l.lignes ?? [];
  const trouves = lignes.filter((x) => x.code);
  const manquent = lignes.length - trouves.length;

  function charger() {
    const limites = ajouterPlusieurs(trouves.map((x) => ({ produit: x, quantite: x.quantite })), {
      titre: l.titre, sousTitre: l.sous_titre, source: l.source,
      introuvables: lignes.filter((x) => !x.code).map((x) => ({ texte: x.texte, quantite: x.quantite })),
    });
    toast(messageLimites(limites, t) ?? t('{titre} ajoutée à Ma liste', { titre: l.titre }));
    naviguer('/liste');
  }

  async function supprimer() {
    try {
      await api.supprimer(`/compte/listes/${l.id}`);
      toast(t('Liste supprimée'));
      onSupprimee();
    } catch (err) {
      toast(t(err.message), 'err');
    }
  }

  return (
    <article className="compte-liste" style={{ transform: `rotate(${angle}deg)` }}>
      {!l.commande && <button className="btn b-ghost ib suppr" type="button" aria-label={t('Supprimer {titre}', { titre: l.titre })} title={t('Supprimer la liste')} onClick={supprimer}><Icone nom="x" taille={14} /></button>}
      <div className="compte-liste-feuille">
        <p className="cl-ln"><b style={{ fontSize: 15.5 }} className="ell">{l.titre}</b></p>
        <p className="cl-ln mut" style={{ fontSize: 12.5 }}>{l.sous_titre || t('Créée le {date}', { date: jourCourt(l.cree_le) })}</p>
        {lignes.slice(0, 3).map((x, i) => (
          <p key={i} className="cl-ln cl-art"><span className="num">{x.quantite}</span><span className="ell">{x.code ? nomEtDetail(x)[0] : x.texte}</span></p>
        ))}
        <p className="cl-pied">
          <span className="mut">{l.commande ? t('Commandée, {numero}', { numero: l.commande }) : `${t.p(trouves.length, '{n} produit', '{n} produits')}${manquent ? `, ${t('{n} à trouver', { n: manquent })}` : ''}`}</span>
          <button className="btn b-paper xs" type="button" onClick={charger}>{l.commande ? t('Recommander') : t('Continuer')}</button>
        </p>
      </div>
    </article>
  );
}

function Adresse({ client, onEnregistre }) {
  const toast = useToast();
  const { t } = useLangue();
  const [edition, setEdition] = useState(false);
  const [d, setD] = useState(null);
  const [erreur, setErreur] = useState(null);
  const ouvrir = () => { setD({ nom: client.nom, telephone: client.telephone ?? '', rue: client.rue ?? '', code_postal: client.code_postal ?? '', ville: client.ville ?? '' }); setEdition(true); };
  const champ = (cle) => ({ value: d[cle], onChange: (e) => setD((x) => ({ ...x, [cle]: e.target.value })) });

  async function enregistrer(e) {
    e.preventDefault();
    try {
      await api.put('/compte', { ...d, telephone: telephoneNational(d.telephone) });
      toast(t('Adresse enregistrée'));
      setEdition(false);
      onEnregistre();
    } catch (err) {
      setErreur(err);
    }
  }

  if (edition) {
    return (
      <form className="panel compte-adresse-form" onSubmit={enregistrer}>
        <div className="g-2">
          <Champ label={t('Nom')} erreur={erreur?.champs?.nom}><input {...champ('nom')} autoComplete="name" /></Champ>
          <Champ label={t('Téléphone')} erreur={erreur?.champs?.telephone}><input {...champ('telephone')} type="tel" dir="ltr" className="num" autoComplete="tel" /></Champ>
        </div>
        <Champ label={t('Adresse')} erreur={erreur?.champs?.rue}><input {...champ('rue')} autoComplete="street-address" /></Champ>
        <div className="g-2">
          <Champ label={t('Ville')} erreur={erreur?.champs?.ville}><input {...champ('ville')} autoComplete="address-level2" /></Champ>
          <Champ label={t('Code postal')} erreur={erreur?.champs?.code_postal}><input {...champ('code_postal')} inputMode="numeric" autoComplete="postal-code" /></Champ>
        </div>
        {erreur && !Object.keys(erreur.champs ?? {}).length && <ErreurFormulaire erreur={erreur} />}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn b-ghost sm" type="button" onClick={() => setEdition(false)}>{t('Annuler')}</button>
          <button className="btn b-ink sm" type="submit">{t('Enregistrer')}</button>
        </div>
      </form>
    );
  }
  return (
    <div className="panel compte-adresse">
      <span className="compte-ico"><Icone nom="map" /></span>
      <p style={{ flex: 1, lineHeight: 1.4, minWidth: 0 }}>
        <b>{client.nom}</b><br />
        <span className="mut" style={{ fontSize: 14 }}>{[client.rue, [client.code_postal, client.ville].filter(Boolean).join(' '), telLisible(client.telephone)].filter(Boolean).join(', ') || t('Aucune adresse enregistrée')}</span>
      </p>
      <button className="btn b-paper sm" type="button" onClick={ouvrir}>{t('Modifier')}</button>
    </div>
  );
}

export default function Compte() {
  const { client, setClient, deconnexion } = useClient();
  const { ouvrirNour } = useBoutique();
  const toast = useToast();
  const naviguer = useNavigate();
  const profil = useApi(client ? '/compte' : null);
  const commandes = useApi(client ? '/compte/commandes' : null);
  const listes = useApi(client ? '/compte/listes' : null);
  const [lienMdp, setLienMdp] = useState(null);
  const { t } = useLangue();

  if (client === undefined) return <main className="wrap"><Chargement /></main>;
  if (client === null) return <Navigate to="/connexion" replace state={{ depuis: '/compte' }} />;

  const moi = profil.donnees ?? client;
  const toutes = commandes.donnees ?? [];
  const enCours = toutes.filter((c) => EN_COURS.includes(c.statut));
  const passees = toutes.filter((c) => !EN_COURS.includes(c.statut));
  const factures = toutes.filter((c) => c.facture);

  async function changerMotDePasse() {
    try {
      const r = await api.post('/auth/mot-de-passe/oubli', { email: moi.email, espace: 'client' });
      setLienMdp(t(r.message));
    } catch (err) {
      toast(t(err.message), 'err');
    }
  }

  async function sortir() {
    await deconnexion();
    toast(t('À bientôt'));
    naviguer('/');
  }

  return (
    <main className="wrap">
      <div className="compte-grille">
        <aside className="compte-cote">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 4px' }}>
            <Avatar texte={initiales(moi.nom)} fond="#D5EFF0" encre="#155F63" taille={48} />
            <p style={{ lineHeight: 1.3, minWidth: 0 }}>
              <b style={{ fontSize: 16 }}>{moi.nom}</b><br />
              <span className="mut" style={{ fontSize: 13 }}>{moi.compte_pro ? t('Compte professionnel, remise {n} %', { n: Number(moi.remise_speciale) }) : moi.cree_le ? t('Client depuis {mois}', { mois: mois(moi.cree_le) }) : t('Client Comptoir')}</span>
            </p>
          </div>
          <nav aria-label={t('Mon espace')} className="compte-nav">
            {SECTIONS.map(([id, icone, libelle]) => <a key={id} href={`#${id}`}><Icone nom={icone} />{t(libelle)}</a>)}
            <button type="button" onClick={sortir} className="sortir"><Icone nom="logout" />{t('Se déconnecter')}</button>
          </nav>
        </aside>

        <div style={{ minWidth: 0 }}>
          <section id="commandes" aria-labelledby="t-commandes">
            <h1 id="t-commandes" className="disp compte-h1">{t('Mes commandes')}</h1>
            <p className="mut" style={{ fontSize: 15.5, marginTop: 10 }}>
              {commandes.donnees ? `${enCours.length ? t.p(enCours.length, '{n} commande en cours.', '{n} commandes en cours.') : t('Aucune commande en cours.')} ${t('Les factures arrivent ici après chaque livraison.')}` : ' '}
            </p>
            <Erreur erreur={commandes.erreur} recharger={commandes.recharger} />
            {!commandes.donnees && !commandes.erreur && <Chargement />}
            {enCours.map((c) => <CommandeEnCours key={c.numero} c={c} onAnnulee={commandes.recharger} />)}
            {commandes.donnees && toutes.length === 0 && (
              <div className="panel" style={{ marginTop: 24, padding: '24px 26px' }}>
                <p style={{ fontWeight: 600 }}>{t('Pas encore de commande.')}</p>
                <p className="mut" style={{ fontSize: 14.5, marginTop: 4 }}>{t('Remplissez votre liste depuis le catalogue, ou envoyez une photo de la liste de l’école à Nour.')}</p>
                <Link className="btn b-ink sm" to="/catalogue" style={{ marginTop: 14 }}>{t('Parcourir le catalogue')}</Link>
              </div>
            )}
            {passees.length > 0 && (
              <div className="panel" style={{ marginTop: 24, padding: '6px 0' }}>
                <div className="scrollx">
                  <table className="compte-table">
                    <caption className="sr">{t('Commandes passées')}</caption>
                    <thead><tr><th>{t('Commande')}</th><th>{t('Date')}</th><th>{t('Statut')}</th><th className="r">{t('Articles')}</th><th className="r">{t('Total TTC')}</th><th /></tr></thead>
                    <tbody>
                      {passees.map((c) => (
                        <tr key={c.numero}>
                          <td><Link to={`/suivi?numero=${c.numero}`} style={{ fontWeight: 600 }}>{c.numero}</Link></td>
                          <td className="mut">{dateLongue(c.date_commande)}</td>
                          <td><Pastille type="commande" statut={c.statut}>{t(STATUT_CLIENT[c.statut])}</Pastille></td>
                          <td className="r num">{c.nb_articles}</td>
                          <td className="r num" style={{ fontWeight: 600 }}>{mad(c.total_ttc)}</td>
                          <td className="r">{c.facture && <a className="lk" href={`/api/compte/factures/${c.facture}/pdf`} target="_blank" rel="noreferrer"><Icone nom="download" taille={15} />{t('Facture')}</a>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          <section id="listes" aria-labelledby="t-listes" className="compte-section">
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
              <h2 id="t-listes" className="disp compte-h2">{t('Mes listes')}</h2>
              <button className="lk" type="button" style={{ fontSize: 14 }} onClick={() => ouvrirNour({ photo: true })}><Icone nom="camera" taille={16} />{t('Photographier une liste')}</button>
            </div>
            <div className="compte-listes">
              {listes.donnees?.map((l, i) => <CarteListe key={l.id} l={l} angle={[-0.8, 0.6, -0.4, 0.8][i % 4]} onSupprimee={listes.recharger} />)}
              <button type="button" className="compte-nouvelle" onClick={() => ouvrirNour()}>
                <span className="compte-ico rond"><Icone nom="plus" /></span>
                <b style={{ fontSize: 15 }}>{t('Nouvelle liste')}</b>
                <span className="mut" style={{ fontSize: 13, maxWidth: 200 }}>{t('Écrivez-la ou envoyez une photo à Nour. Enregistrez-la depuis Ma liste.')}</span>
              </button>
            </div>
          </section>

          <section id="factures" aria-labelledby="t-factures" className="compte-section">
            <h2 id="t-factures" className="disp compte-h2">{t('Mes factures')}</h2>
            {factures.length === 0 ? (
              <p className="mut" style={{ fontSize: 14.5, marginTop: 10 }}>{t('Aucune facture pour l’instant : elle est émise à la livraison.')}</p>
            ) : (
              <div className="panel" style={{ marginTop: 18, padding: '6px 0' }}>
                <div className="scrollx">
                  <table className="compte-table">
                    <caption className="sr">{t('Factures')}</caption>
                    <thead><tr><th>{t('Facture')}</th><th>{t('Commande')}</th><th>{t('Statut')}</th><th className="r">{t('Reste à payer')}</th><th className="r">{t('Montant TTC')}</th><th /></tr></thead>
                    <tbody>
                      {factures.map((c) => (
                        <tr key={c.facture}>
                          <td style={{ fontWeight: 600 }}>{c.facture}</td>
                          <td className="mut">{c.numero}</td>
                          <td><Pastille type="facture" statut={c.facture_statut}>{t(STATUT_FACTURE[c.facture_statut]?.libelle ?? c.facture_statut)}</Pastille></td>
                          <td className="r num">{mad(Math.max(Number(c.reste) || 0, 0))}</td>
                          <td className="r num" style={{ fontWeight: 600 }}>{mad(c.total_ttc)}</td>
                          <td className="r"><a className="lk" href={`/api/compte/factures/${c.facture}/pdf`} target="_blank" rel="noreferrer"><Icone nom="download" taille={15} />PDF</a></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          <section id="adresse" aria-labelledby="t-adresse" className="compte-section">
            <h2 id="t-adresse" className="disp compte-h2">{t('Adresse de livraison')}</h2>
            <div style={{ marginTop: 18, maxWidth: 620 }}>
              <Adresse client={moi} onEnregistre={async () => { profil.recharger(); setClient(await api.get('/auth/client/moi')); }} />
            </div>
          </section>

          <section id="securite" aria-labelledby="t-securite" className="compte-section">
            <h2 id="t-securite" className="disp compte-h2">{t('Profil et sécurité')}</h2>
            <dl className="panel compte-profil">
              <div><dt className="mut">{t('E-mail')}</dt><dd dir="ltr" style={{ textAlign: 'start' }}>{moi.email}</dd></div>
              <div><dt className="mut">{t('Compte')}</dt><dd>{moi.compte_pro ? t('Professionnel, remise de {n} % et paiement à 30 jours', { n: Number(moi.remise_speciale) }) : <>{t('Particulier.')} <Link to="/professionnels" style={{ fontWeight: 600 }}>{t('Passer en compte professionnel')}</Link></>}</dd></div>
              <div>
                <dt className="mut">{t('Mot de passe')}</dt>
                <dd>
                  {lienMdp ? <span>{lienMdp}</span> : <button className="lk" type="button" onClick={changerMotDePasse}>{t('Recevoir un lien pour le changer')}</button>}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </main>
  );
}
