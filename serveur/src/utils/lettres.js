// Montant en toutes lettres, comme l'exige une facture : 2538.78 → « deux mille cinq cent trente-huit dirhams et soixante-dix-huit centimes ».
const U = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
const D = { 2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante' };

function jusqua99(n) {
  if (n <= 16) return U[n];
  if (n < 20) return 'dix-' + U[n - 10];
  const d = Math.floor(n / 10);
  const u = n % 10;
  if (d === 7) return u === 1 ? 'soixante et onze' : 'soixante-' + jusqua99(10 + u);
  if (d === 8) return u === 0 ? 'quatre-vingts' : 'quatre-vingt-' + U[u];
  if (d === 9) return 'quatre-vingt-' + jusqua99(10 + u);
  if (u === 0) return D[d];
  return D[d] + (u === 1 ? ' et un' : '-' + U[u]);
}

function jusqua999(n) {
  const c = Math.floor(n / 100);
  const r = n % 100;
  if (!c) return jusqua99(r);
  const cent = c === 1 ? 'cent' : U[c] + ' cent';
  if (!r) return cent + (c > 1 ? 's' : '');
  return cent + ' ' + jusqua99(r);
}

function entier(n) {
  if (n === 0) return 'zéro';
  const parts = [];
  const millions = Math.floor(n / 1_000_000);
  const milliers = Math.floor((n % 1_000_000) / 1000);
  const reste = n % 1000;
  if (millions) parts.push(millions === 1 ? 'un million' : jusqua999(millions).replace(/s$/, '') + ' millions');
  if (milliers) parts.push(milliers === 1 ? 'mille' : jusqua999(milliers).replace(/s$/, '') + ' mille');
  if (reste) parts.push(jusqua999(reste));
  return parts.join(' ');
}

export function enLettres(montant) {
  const centimesTotal = Math.round(Number(montant) * 100);
  const dirhams = Math.floor(centimesTotal / 100);
  const centimes = centimesTotal % 100;
  let texte = `${entier(dirhams)} dirham${dirhams > 1 ? 's' : ''}`;
  if (centimes) texte += ` et ${entier(centimes)} centime${centimes > 1 ? 's' : ''}`;
  return texte;
}
