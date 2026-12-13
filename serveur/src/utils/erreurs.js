// Une erreur qui connaît son code HTTP : le middleware d'erreurs la transforme en réponse JSON.
export class ErreurHttp extends Error {
  constructor(statut, message, details) {
    super(message);
    this.statut = statut;
    this.details = details;
  }
}

export const introuvable = (quoi) => new ErreurHttp(404, `${quoi} introuvable.`);
export const interdit = (message = 'Votre rôle ne permet pas cette action.') => new ErreurHttp(403, message);
export const conflit = (message, details) => new ErreurHttp(409, message, details);

/**
 * Validation simple du corps d'une requête.
 * regles = { nom: { type: 'texte', requis: true, max: 120 }, remise: { type: 'entier', min: 0, max: 100 } }
 * Renvoie un objet propre, ou lève une erreur 400 qui liste les champs à corriger.
 */
export function valider(corps = {}, regles) {
  const propre = {};
  const champs = {};
  for (const [nom, r] of Object.entries(regles)) {
    let v = corps[nom];
    if (typeof v === 'string') v = v.trim();
    const vide = v === undefined || v === null || v === '';
    if (vide) {
      if (r.requis) champs[nom] = r.message ?? 'Ce champ est obligatoire.';
      else if (r.defaut !== undefined) propre[nom] = r.defaut;
      else if (nom in corps) propre[nom] = null;
      continue;
    }
    switch (r.type) {
      case 'entier':
      case 'nombre': {
        const n = typeof v === 'number' ? v : Number(String(v).replace(/\s/g, '').replace(',', '.'));
        if (!Number.isFinite(n) || (r.type === 'entier' && !Number.isInteger(n))) { champs[nom] = r.message ?? 'Indiquez un nombre.'; break; }
        if (r.min !== undefined && n < r.min) { champs[nom] = r.message ?? `Au moins ${r.min}.`; break; }
        if (r.max !== undefined && n > r.max) { champs[nom] = r.message ?? `Au plus ${r.max}.`; break; }
        propre[nom] = n;
        break;
      }
      case 'booleen':
        propre[nom] = v === true || v === 'true' || v === 1 || v === '1';
        break;
      case 'choix':
        if (!r.valeurs.includes(v)) champs[nom] = r.message ?? `Valeur attendue : ${r.valeurs.join(', ')}.`;
        else propre[nom] = v;
        break;
      case 'email':
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) champs[nom] = 'Adresse e-mail invalide.';
        else propre[nom] = String(v).toLowerCase();
        break;
      case 'date':
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) champs[nom] = 'Date attendue au format AAAA-MM-JJ.';
        else propre[nom] = v;
        break;
      case 'liste':
        if (!Array.isArray(v) || (r.min && v.length < r.min)) champs[nom] = r.message ?? 'Liste vide.';
        else propre[nom] = v;
        break;
      default: {
        const t = String(v);
        if (r.max && t.length > r.max) champs[nom] = `${r.max} caractères au plus.`;
        else if (r.min && t.length < r.min) champs[nom] = r.message ?? `${r.min} caractères au moins.`;
        else if (r.motif && !r.motif.test(t)) champs[nom] = r.message ?? 'Format invalide.';
        else propre[nom] = t;
      }
    }
  }
  if (Object.keys(champs).length) throw new ErreurHttp(400, 'Certains champs sont à corriger.', { champs });
  return propre;
}
