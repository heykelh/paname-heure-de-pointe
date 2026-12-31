// ============================================================
//  TRAJETS À PIED des correspondances, de quai à quai.
//  Données réelles : correspondances.json (OpenStreetMap via UnderParis, ODbL).
//  trajet(…) renvoie { m, f, e } :
//   m : longueur en mètres · f : 'releve' | 'partiel' | 'suppose' | 'genere' | 'meme_quai'
//   e : étapes ['c', mètres, virage] (virage : positif = à droite), ['s' escalier | 'e' escalator, mètres, 1 monte / -1 descend]
//  Les correspondances sans tracé sont générées avec une graine fixe : toujours le même couloir.
// ============================================================
import THEME from '../theme/index.js';

const CORR = THEME.network.corr || { trajets: {}, manquantes: [] };
const QUAI = { m: 0, f: 'meme_quai', e: [] };
const MISSING = new Set(CORR.manquantes.flatMap(([a, b]) => [a.join('/') + '>' + b.join('/'), b.join('/') + '>' + a.join('/')]));
const CACHE = {};

export function trajet(s1, l1, s2, l2) {
  if (s1 === s2 && l1 === l2) return QUAI;       // changement de branche ou de sens
  const k = s1 + '/' + l1 + '>' + s2 + '/' + l2;
  if (CORR.trajets[k]) return CORR.trajets[k];
  if (MISSING.has(k)) return CACHE[k] = CACHE[k] || generate(s1 + '/' + l1, s2 + '/' + l2);
  if (!CORR.manquantes.length && s1 === s2) return CACHE[k] = CACHE[k] || generate(s1 + '/' + l1, s2 + '/' + l2);   // thème sans relevés
  return null;
}
export const isReal = t => t.f === 'releve';

// Générateur pseudo-aléatoire à graine (texte)
function seeded(str) { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
function generate(a, b) {
  const flip = a > b, r = seeded(flip ? b + a : a + b);
  const m = Math.round(60 + r() * 120), turns = 2 + Math.floor(r() * 3), stairs = 1 + Math.floor(r() * 2);
  const parts = Array.from({ length: turns + 1 }, () => .5 + r()), ds = Array.from({ length: stairs }, () => 8 + Math.round(r() * 8));
  const walk = m - ds.reduce((x, y) => x + y, 0), sum = parts.reduce((x, y) => x + y, 0);
  const ANG = [30, 45, 60, 75, 90, 105];
  let e = parts.map((p, i) => ['c', Math.max(5, Math.round(walk * p / sum)), i ? ANG[Math.floor(r() * ANG.length)] * (r() < .5 ? -1 : 1) : 0]);
  let up = r() < .5 ? 1 : -1;
  ds.forEach((d, i) => { const at = 1 + Math.floor(r() * (e.length - 1)); e.splice(at, 0, [r() < .3 ? 'e' : 's', d, i ? -up : up]); });
  if (flip) e = reverse(e);
  return { m: e.reduce((s, x) => s + x[1], 0), f: 'genere', e };
}
// Même chemin dans l'autre sens : ordre inversé, virages et pentes opposés
function reverse(e) {
  const out = []; let next = 0;
  for (let i = e.length - 1; i >= 0; i--) {
    const x = e[i];
    if (x[0] === 'c') { out.push(['c', x[1], next]); next = -x[2]; } else out.push([x[0], x[1], -x[2]]);
  }
  return out;
}
