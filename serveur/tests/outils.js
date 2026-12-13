// Outils partagés par les tests : un « navigateur » qui garde ses cookies, et la connexion d'un membre de l'équipe.
import assert from 'node:assert/strict';

export const API = process.env.API_URL ?? 'http://localhost:3001/api';

export function navigateur() {
  const cookies = new Map();
  return async function appel(methode, chemin, corps) {
    const r = await fetch(API + chemin, {
      method: methode,
      headers: { 'content-type': 'application/json', cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') },
      body: corps ? JSON.stringify(corps) : undefined,
    });
    for (const c of r.headers.getSetCookie()) {
      const [paire] = c.split(';');
      const [nom, valeur] = paire.split('=');
      if (valeur) cookies.set(nom, valeur); else cookies.delete(nom);
    }
    const type = r.headers.get('content-type') ?? '';
    const donnees = type.includes('json') ? await r.json() : await r.arrayBuffer();
    return { statut: r.status, donnees, type };
  };
}

export async function equipe(email) {
  const n = navigateur();
  const r = await n('POST', '/auth/equipe/connexion', { email, mot_de_passe: 'comptoir2026' });
  assert.equal(r.statut, 200, JSON.stringify(r.donnees));
  return n;
}
