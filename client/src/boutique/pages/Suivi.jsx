// Suivre une commande sans compte : le numéro et le téléphone suffisent (GET /api/boutique/suivi).
// Un client connecté n'a pas besoin du téléphone : le serveur reconnaît ses commandes.
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, avecParametres } from '../../api.js';
import { useApi } from '../../hooks/useApi.js';
import { useClient } from '../../contextes/SessionClient.jsx';
import { useBoutique } from '../Gabarit.jsx';
import { mad, jourSemaine } from '../../format.js';
import { useLangue } from '../../langue.jsx';
import { surChangement } from '../../direct.js';
import { STATUT_CLIENT } from '../../libelles.js';
import Pastille from '../../composants/Pastille.jsx';
import { Chargement } from '../../composants/Etats.jsx';
import Frise from '../Frise.jsx';
import { telephoneDe } from './Merci.jsx';

/** « Karim El Idrissi » → « Karim E. » : la page de suivi ne montre pas le nom complet. */
const discret = (nom) => {
  const [prenom, ...reste] = String(nom ?? '').split(' ');
  return reste.length ? `${prenom} ${reste[0][0]}.` : prenom;
};

function Resultat({ c }) {
  const { ouvrirNour } = useBoutique();
  const { t } = useLangue();
  const quartier = (c.adresse_livraison ?? '').split(',').slice(0, 2).join(',');
  const payee = c.facture_statut === 'PAYEE';
  return (
    <div className="suivi-grille">
      <section className="panel" aria-labelledby="suivi-res" style={{ padding: '28px 30px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <p style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <b id="suivi-res" style={{ fontSize: 21, letterSpacing: '-.01em' }}>{c.numero}</b>
              <Pastille type="commande" statut={c.statut}>{t(STATUT_CLIENT[c.statut])}</Pastille>
            </p>
            <p className="mut" style={{ fontSize: 14.5, marginTop: 4 }}>{discret(c.client_nom)}, {c.client_ville}</p>
          </div>
          {c.statut !== 'ANNULEE' && (
            <div style={{ textAlign: 'end' }}>
              <p className="mut" style={{ fontSize: 13 }}>{c.statut === 'LIVREE' ? t('Livrée') : t('Livraison prévue')}</p>
              <p className="disp" style={{ fontSize: 26, fontWeight: 700, letterSpacing: '-.03em', lineHeight: 1.1 }}>{jourSemaine(c.date_livraison_prevue).replace(/^./, (x) => x.toUpperCase())}</p>
            </div>
          )}
        </div>
        <div className="hr" style={{ margin: '22px 0 24px' }} />
        <Frise commande={c} />
        <div className="hr" style={{ margin: '6px 0 20px' }} />
        <dl className="suivi-dl">
          <div>
            <dt className="mut">{c.condition === 'T30' ? t('Facture à 30 jours') : payee ? t('Payée') : t('À payer à la livraison')}</dt>
            <dd className="num" style={{ fontWeight: 650, fontSize: 16 }}>{mad(c.total_ttc)} {t('MAD')}</dd>
            <dd className="mut" style={{ fontSize: 13 }}>{c.facture ? t('Facture {numero}', { numero: c.facture }) : c.condition === 'T30' ? t('Facture à la livraison') : t('En espèces ou par carte')}</dd>
          </div>
          <div>
            <dt className="mut">{t('Adresse')}</dt>
            <dd style={{ fontWeight: 600 }}>{quartier || c.client_ville}</dd>
            <dd className="mut" style={{ fontSize: 13 }}>{t('Une erreur ? Appelez le 05 12 34 56 78 avant l’expédition.')}</dd>
          </div>
          <div>
            <dt className="mut">{t('Une question ?')}</dt>
            <dd style={{ fontWeight: 600 }}>{t('Nour répond tout de suite')}</dd>
            <dd><button className="lk" type="button" style={{ fontSize: 13 }} onClick={() => ouvrirNour({ brouillon: t('Ma commande {numero} : ', { numero: c.numero }) })}>{t('Écrire à Nour')}</button></dd>
          </div>
        </dl>
      </section>
      <aside className="panel" aria-labelledby="suivi-colis" style={{ padding: '24px 26px' }}>
        <h2 id="suivi-colis" style={{ fontSize: 16, fontWeight: 650 }}>{t('Dans le colis')}</h2>
        <p className="mut" style={{ fontSize: 13.5 }}>{t.p(c.lignes.length, '{n} produit', '{n} produits')}, {t.p(c.nb_articles, '{n} article', '{n} articles')}</p>
        <ul style={{ marginTop: 12 }}>
          {c.lignes.map((l) => (
            <li key={l.code} className="suivi-ligne">
              <span className="num" style={{ fontWeight: 700, textAlign: 'end' }}>{l.quantite}</span>
              <Link to={`/produits/${l.code}`} style={{ minWidth: 0, textDecoration: 'none' }}>{l.designation}</Link>
              <span className="num" style={{ fontWeight: 600 }}>{mad(l.total_ttc)}</span>
            </li>
          ))}
        </ul>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 14, paddingTop: 12, borderTop: '1.5px dashed rgba(28,43,75,.25)' }}>
          <span style={{ fontWeight: 600 }}>{Number(c.frais_livraison_ht) ? t('Total TTC, livraison comprise') : t('Total TTC')}</span>
          <b className="num" style={{ fontSize: 18 }}>{mad(c.total_ttc)}</b>
        </div>
      </aside>
    </div>
  );
}

export default function Suivi() {
  const [params, setParams] = useSearchParams();
  const { client } = useClient();
  const numeroUrl = params.get('numero') ?? '';
  const [numero, setNumero] = useState(numeroUrl);
  const [tel, setTel] = useState(() => telephoneDe(numeroUrl, null));
  const [demande, setDemande] = useState(null); // { numero, telephone } : la recherche lancée
  const [etat, setEtat] = useState({ commande: null, erreur: null, attente: false });
  const recentes = useApi(client ? '/compte/commandes' : null).donnees;
  const { t } = useLangue();

  async function suivre(n, telephone, discret = false) {
    if (!n.trim()) return;
    setDemande({ numero: n.trim(), telephone });
    if (!discret) setEtat({ commande: null, erreur: null, attente: true });
    try {
      const commande = await api.get(avecParametres('/boutique/suivi', { numero: n.trim(), telephone }));
      setEtat({ commande, erreur: null, attente: false });
    } catch (erreur) {
      if (!discret) setEtat({ commande: null, erreur, attente: false });
    }
  }

  // Arrivée depuis le pied de page, l'e-mail ou la page « merci » : ?numero=Com-001206
  useEffect(() => {
    setNumero(numeroUrl);
    const telephone = telephoneDe(numeroUrl, null);
    if (telephone) setTel(telephone);
    if (numeroUrl && (telephone || client)) suivre(numeroUrl, telephone);
  }, [numeroUrl, client]); // eslint-disable-line react-hooks/exhaustive-deps

  // Le suivi en direct : tant que la commande n'est ni livrée ni annulée, on la relit toutes les 30 secondes
  const enCours = etat.commande && !['LIVREE', 'ANNULEE'].includes(etat.commande.statut);
  useEffect(() => {
    if (!enCours || !demande) return undefined;
    const relire = () => suivre(demande.numero, demande.telephone, true);
    const id = setInterval(() => { if (document.visibilityState === 'visible') relire(); }, 30_000);
    const fin = surChangement(relire);
    return () => { clearInterval(id); fin(); };
  }, [enCours, demande]); // eslint-disable-line react-hooks/exhaustive-deps

  function envoyer(e) {
    e.preventDefault();
    setParams(numero.trim() ? { numero: numero.trim() } : {}, { replace: true });
    suivre(numero, tel);
  }

  return (
    <main className="wrap">
      <h1 className="disp" style={{ fontSize: 48, fontWeight: 700, letterSpacing: '-.045em', lineHeight: 1 }}>{t('Suivre une commande')}</h1>
      <p className="mut" style={{ fontSize: 16, marginTop: 10 }}>{client ? t('Vos commandes se suivent sans téléphone. Choisissez-en une, ou tapez son numéro.') : t('Sans compte : le numéro de commande et le téléphone suffisent.')}</p>
      <form className="panel suivi-form" onSubmit={envoyer}>
        <label className="fld" style={{ flex: 1 }}><span>{t('Numéro de commande')}</span><span className="in"><input type="text" dir="ltr" value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="Com-001206" required /></span></label>
        <label className="fld" style={{ flex: 1 }}><span>{client ? t('Téléphone (facultatif)') : t('Téléphone')}</span><span className="in"><input type="tel" dir="ltr" className="num" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="06 12 34 56 78" autoComplete="tel" /></span></label>
        <button className="btn b-ink" type="submit" style={{ height: 44 }} disabled={etat.attente}>{t('Suivre')}</button>
      </form>
      {recentes?.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 14 }}>
          <span className="mut" style={{ fontSize: 13.5 }}>{t('Vos dernières commandes :')}</span>
          {recentes.slice(0, 4).map((c) => (
            <button key={c.numero} className={`btn xs ${demande?.numero === c.numero ? 'b-ink' : 'b-paper'}`} type="button" onClick={() => { setNumero(c.numero); setParams({ numero: c.numero }, { replace: true }); }}>
              {c.numero}, {t(STATUT_CLIENT[c.statut] ?? '').toLowerCase()}
            </button>
          ))}
        </div>
      )}

      <div style={{ marginTop: 28 }}>
        {etat.attente && <Chargement texte={t('Recherche de la commande…')} />}
        {etat.erreur && (
          <div className="alerte err" role="alert" style={{ maxWidth: 860 }}>
            <span>{etat.erreur.statut === 404 ? `${t(etat.erreur.message)} ${t('Vérifiez le numéro (dans l’e-mail de confirmation) et le téléphone donné à la commande.')}` : t(etat.erreur.message)}</span>
          </div>
        )}
        {etat.commande && <Resultat c={etat.commande} />}
      </div>
    </main>
  );
}
