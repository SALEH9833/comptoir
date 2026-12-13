// Nour dans la boutique : elle cherche des articles, transforme une liste (tapée ou photographiée) en produits,
// et n'ajoute rien à « Ma liste » sans un clic de la personne.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { useConversation } from '../hooks/useConversation.js';
import { useMaListe } from '../contextes/MaListe.jsx';
import { useToast } from '../contextes/Toast.jsx';
import { useLangue } from '../langue.jsx';
import Icone from '../composants/Icone.jsx';
import { Nour } from '../composants/Marque.jsx';
import { Fil, Saisie } from '../composants/FilNour.jsx';
import CarteNour from '../composants/CartesNour.jsx';
import { messageLimites, useAjout } from './Article.jsx';

const SUGGESTIONS = ['Équiper une classe de 30 élèves', '8 cahiers 96 pages\n2 stylos bleus\n1 règle 30 cm', 'Une calculatrice pour le collège'];

export default function NourBoutique({ onFermer, brouillon = '', photo: avecPhoto = false }) {
  const { t, langue } = useLangue();
  const extra = useMemo(() => ({ langue }), [langue]); // Nour répond dans la langue de la boutique
  const conv = useConversation('/nour/boutique', t('Bonjour, je suis Nour. Dites-moi ce qu’il vous faut, collez la liste de l’école, ou envoyez-en une photo : je trouve les articles et vous choisissez.'), extra);
  const { ajouterPlusieurs } = useMaListe();
  const ajouterEtDire = useAjout();
  const toast = useToast();
  const photo = useRef();
  const [lecture, setLecture] = useState(null); // la liste lue sur une photo

  // « Photographier une liste » (catalogue) : on ouvre directement l'appareil photo ou le choix du fichier.
  useEffect(() => { if (avecPhoto) photo.current?.click(); }, [avecPhoto]);

  /** Les lignes reconnues vont sur Ma liste ; les autres y restent en « introuvables », avec les pistes de Nour. */
  function ajouterListe(lignes, introuvables = [], source = 'NOUR') {
    const limites = ajouterPlusieurs(lignes.map((l) => ({ produit: l.produit, quantite: l.quantite })), {
      titre: source === 'PHOTO' ? t('Liste photographiée') : t('Liste préparée avec Nour'), source,
      introuvables: introuvables.map((l) => ({ texte: l.texte, quantite: l.quantite })),
    });
    toast(messageLimites(limites, t) ?? t.p(lignes.length, '{n} produit ajouté à votre liste', '{n} produits ajoutés à votre liste'));
  }

  async function envoyerPhoto(e) {
    const fichier = e.target.files?.[0];
    e.target.value = '';
    if (!fichier) return;
    if (fichier.size > 6_000_000) return toast(t('La photo est trop lourde (6 Mo au plus).'), 'err');
    setLecture({ attente: true });
    const image = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(fichier); });
    try {
      const r = await api.post('/nour/photo', { image });
      setLecture({ lignes: r.lignes, mode: r.mode });
    } catch (err) {
      setLecture(null);
      toast(t(err.message), 'err');
    }
  }

  return (
    <aside role="dialog" aria-labelledby="titre-nour-b" className="nour-boutique">
      <header style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '18px 18px 14px 20px', borderBottom: '1px solid rgba(28,43,75,.08)' }}>
        <Nour taille={36} />
        <div style={{ flex: 1, lineHeight: 1.25 }}><h2 id="titre-nour-b" style={{ fontSize: 16, fontWeight: 700 }}>Nour</h2><p className="mut" style={{ fontSize: 12.5 }}>{t('Assistante Comptoir')}</p></div>
        {!conv.vide && <button className="btn b-ghost xs" type="button" onClick={() => { conv.effacer(); setLecture(null); }}>{t('Recommencer')}</button>}
        <button className="btn b-paper ib" type="button" aria-label={t('Fermer Nour')} style={{ width: 36, height: 36 }} onClick={onFermer}><Icone nom="x" taille={17} /></button>
      </header>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '18px 18px 12px 20px', display: 'grid', alignContent: 'start', gap: 14 }}>
        <Fil messages={conv.messages} attente={conv.attente} espace="boutique" actions={{ onAjouter: (p, q) => ajouterEtDire(p, q), onAjouterListe: ajouterListe }}
          suggestions={SUGGESTIONS} onSuggestion={conv.envoyer} />
        {lecture?.attente && <p className="mut" style={{ fontSize: 13.5 }}>{t('Nour lit la photo…')}</p>}
        {lecture?.lignes && (
          <div style={{ display: 'grid', gap: 10 }}>
            <p style={{ fontSize: 14.5, lineHeight: 1.5 }}>{lecture.mode === 'demonstration' ? `${t('Sans clé Gemini, je vous montre la liste de démonstration.')} ` : ''}{t('Voici ce que j’ai lu sur la photo :')}</p>
            <CarteNour carte={{ type: 'liste', lignes: lecture.lignes }} espace="boutique" onAjouterListe={(l, i) => ajouterListe(l, i, 'PHOTO')} />
          </div>
        )}
        <p style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13.5, lineHeight: 1.45, padding: '12px 14px', borderRadius: 14, background: 'rgba(155,232,211,.28)' }}>
          <Icone nom="school" style={{ marginTop: 1, color: '#16624F' }} />
          <span>{t('Pour un établissement, un compte pro donne jusqu’à 15 % de remise et le paiement à 30 jours.')} <Link to="/professionnels" onClick={onFermer} style={{ fontWeight: 600 }}>{t('compte pro')}</Link></span>
        </p>
      </div>
      <div style={{ padding: '12px 16px 16px' }}>
        <input ref={photo} type="file" accept="image/*" capture="environment" hidden onChange={envoyerPhoto} />
        <Saisie onEnvoyer={conv.envoyer} attente={conv.attente} initial={brouillon}
          avant={<button className="btn b-ghost ib" type="button" aria-label={t('Envoyer la photo d’une liste')} title={t('Photo d’une liste')} style={{ color: '#566778', width: 38, height: 38 }} onClick={() => photo.current.click()}><Icone nom="camera" taille={20} /></button>} />
      </div>
    </aside>
  );
}
