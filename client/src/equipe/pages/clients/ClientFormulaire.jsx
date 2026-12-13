// Créer ou modifier un client. Depuis une demande de compte pro (?demande=3), le formulaire est prérempli.
// Les erreurs viennent du serveur (valider() puis les contraintes SQL) et s'affichent sous chaque champ.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { api } from '../../../api.js';
import { useToast } from '../../../contextes/Toast.jsx';
import { Barre } from '../../Gabarit.jsx';
import { Section, Regles, Puces } from '../../Blocs.jsx';
import { Champ, Interrupteur, ErreurFormulaire } from '../../../composants/Formulaire.jsx';
import { TYPE_CLIENT } from '../../../libelles.js';
import { dateHeure } from '../../../format.js';
import Pastille from '../../../composants/Pastille.jsx';
import { Chargement } from '../../../composants/Etats.jsx';

const VIDE = { nom: '', type_client: 'PU', rue: '', code_postal: '', ville: 'Safi', remise_speciale: 0, ice: '', plafond_encours: '', compte_pro: false, contact: '', telephone: '', email: '', note: '' };
const TYPE_DEMANDE = { 'École primaire': 'PU', 'Collège': 'PU', Lycée: 'PU', Université: 'PU', Administration: 'PU', Entreprise: 'DI', Association: 'AS', 'Profession libérale': 'LI' };

export default function ClientFormulaire() {
  const { code } = useParams();
  const [params] = useSearchParams();
  const naviguer = useNavigate();
  const toast = useToast();
  const [d, setD] = useState(code ? null : VIDE);
  const [demande, setDemande] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    if (code) api.get(`/clients/${code}`).then((c) => setD({ ...VIDE, ...Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v ?? ''])) }));
  }, [code]);

  useEffect(() => {
    const id = Number(params.get('demande'));
    if (!id || code) return;
    api.get('/clients/demandes/pro').then((liste) => {
      const dem = liste.find((x) => x.id === id);
      if (!dem) return;
      setDemande(dem);
      setD((v) => ({
        ...v, nom: dem.raison_sociale, ville: dem.ville, ice: dem.ice ?? '', telephone: dem.telephone ?? '', email: dem.email ?? '',
        contact: [dem.contact, dem.fonction].filter(Boolean).join(', '), compte_pro: true, remise_speciale: 5,
        type_client: TYPE_DEMANDE[dem.type_etablissement] ?? 'PU', note: dem.message ?? '',
      }));
    });
  }, [params, code]);

  if (!d) return <Chargement />;
  const champ = (nom) => ({ value: d[nom] ?? '', onChange: (e) => setD({ ...d, [nom]: e.target.value }) });
  const err = erreur?.champs ?? {};

  async function enregistrer(e) {
    e.preventDefault();
    setErreur(null);
    setEnvoi(true);
    const corps = { ...d, demande_id: demande?.id, plafond_encours: d.plafond_encours === '' ? null : d.plafond_encours };
    try {
      const r = code ? await api.put(`/clients/${code}`, corps) : await api.post('/clients', corps);
      toast(code ? 'Client modifié' : `Client ${r.code} créé`);
      naviguer(`/equipe/clients/${r.code}`);
    } catch (x) {
      setErreur(x);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setEnvoi(false);
    }
  }

  const nbErreurs = Object.keys(err).length;
  return (
    <form onSubmit={enregistrer} noValidate>
      <Barre titre={code ? `Modifier ${d.nom}` : 'Nouveau client'} fil={[['Clients', '/equipe/clients'], ...(code ? [[code, `/equipe/clients/${code}`]] : []), [code ? 'Modifier' : 'Nouveau client']]}>
        <Link className="btn b-paper sm" to={code ? `/equipe/clients/${code}` : '/equipe/clients'}>Annuler</Link>
        <button className="btn b-ink sm" type="submit" disabled={envoi}>{envoi ? 'Enregistrement…' : 'Enregistrer le client'}</button>
      </Barre>
      {nbErreurs > 0 ? (
        <p className="alerte err" role="alert" style={{ margin: '-6px 0 16px', fontWeight: 600 }}>{nbErreurs > 1 ? `${nbErreurs} champs sont à corriger` : 'Un champ est à corriger'} avant d’enregistrer.</p>
      ) : <ErreurFormulaire erreur={erreur} style={{ margin: '-6px 0 16px' }} />}

      <div className="g2" style={{ gridTemplateColumns: 'minmax(0, 1fr) 340px', gap: 16 }}>
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <Section titre="Identité">
            <div style={{ display: 'grid', gridTemplateColumns: '200px minmax(0, 1fr)', gap: 14 }} className="g2">
              <label className="fld"><span>Code client</span><span className="in" style={{ background: 'rgba(28,43,75,.04)', boxShadow: 'none' }}><span className="num mut">{code ?? 'Cli-……'}</span></span><span className="aide">{code ? 'Ne change jamais' : 'Attribué à l’enregistrement'}</span></label>
              <Champ label="Nom ou raison sociale" erreur={err.nom}><input {...champ('nom')} required autoFocus={!code} /></Champ>
            </div>
            <div>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Type de client</p>
              <Puces label="Type de client" valeur={d.type_client} onChange={(v) => setD({ ...d, type_client: v })} options={Object.entries(TYPE_CLIENT).map(([k, t]) => [k, t.libelle])} />
              {err.type_client && <p className="msg-err" style={{ color: '#A23A60', fontSize: 12.5, fontWeight: 600, marginTop: 6 }}>{err.type_client}</p>}
            </div>
            <div className="g3" style={{ gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr)', gap: 14 }}>
              <Champ label="Rue" erreur={err.rue}><input {...champ('rue')} /></Champ>
              <Champ label="Code postal" erreur={err.code_postal}><input {...champ('code_postal')} inputMode="numeric" /></Champ>
              <Champ label="Ville" erreur={err.ville}><input {...champ('ville')} required /></Champ>
            </div>
          </Section>

          <Section titre="Conditions">
            <div className="g3" style={{ gap: 14 }}>
              <Champ label="Remise spéciale" erreur={err.remise_speciale} aide="Entre 0 et 100, appliquée à chaque commande">
                <input {...champ('remise_speciale')} inputMode="numeric" /><span className="mut">%</span>
              </Champ>
              <Champ label="ICE" erreur={err.ice} aide="15 chiffres, pour les factures des professionnels"><input {...champ('ice')} inputMode="numeric" maxLength={15} /></Champ>
              <Champ label="Plafond d’encours" erreur={err.plafond_encours} aide="Laisser vide : pas de plafond"><input {...champ('plafond_encours')} inputMode="decimal" /><span className="mut" style={{ fontSize: 14 }}>MAD</span></Champ>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '12px 14px', borderRadius: 12, background: 'rgba(28,43,75,.04)' }}>
              <span style={{ lineHeight: 1.35 }}>
                <span id="libelle-pro" style={{ fontSize: 14, fontWeight: 600 }}>Compte professionnel</span>
                <span className="mut" style={{ display: 'block', fontSize: 12.5 }}>Autorise le paiement à 30 jours (T30). Sans compte pro, la base refuse une commande T30.</span>
              </span>
              <Interrupteur petit actif={d.compte_pro} onChange={(v) => setD({ ...d, compte_pro: v })} label="Compte professionnel" />
            </div>
          </Section>

          <Section titre="Contact">
            <div className="g3" style={{ gap: 14 }}>
              <Champ label="Personne à contacter" erreur={err.contact}><input {...champ('contact')} /></Champ>
              <Champ label="Téléphone" erreur={err.telephone}><input {...champ('telephone')} type="tel" /></Champ>
              <Champ label="E-mail" erreur={err.email}><input {...champ('email')} type="email" /></Champ>
            </div>
            <Champ label="Note interne" zone erreur={err.note}><textarea {...champ('note')} rows={3} /></Champ>
          </Section>
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          {demande && (
            <section className="panel" style={{ padding: '18px 20px' }}>
              <Pastille classe="p-new" point={false}>Demande de compte pro</Pastille>
              <p style={{ fontSize: 15, fontWeight: 650, marginTop: 10 }}>{demande.raison_sociale}</p>
              <p className="mut" style={{ fontSize: 13 }}>Reçue le {dateHeure(demande.date_demande)} depuis la page Professionnels</p>
              <div style={{ display: 'grid', gap: 4, marginTop: 12, fontSize: 13.5 }}>
                <p style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span className="mut">Établissement</span><b>{demande.type_etablissement}</b></p>
                {demande.volume_annuel && <p style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span className="mut">Volume annuel</span><b>{demande.volume_annuel}</b></p>}
                {demande.message && <p><span className="mut">Message : </span>{demande.message}</p>}
              </div>
              <p className="mut" style={{ fontSize: 12.5, marginTop: 12 }}>Le formulaire est prérempli depuis la demande. L’enregistrement la passe à « acceptée ».</p>
            </section>
          )}
          <Regles items={[
            ['Type PU, PA, LI, AS ou DI', 'Clé étrangère vers la table type_client'],
            ['Remise entre 0 et 100', 'Contrainte CHECK sur remise_speciale'],
            ['ICE de 15 chiffres', 'Contrainte CHECK, vérifiée aussi par le serveur'],
            ['Paiement à 30 jours réservé aux pros', 'Déclencheur sur la table commande'],
          ]} />
        </div>
      </div>
    </form>
  );
}
