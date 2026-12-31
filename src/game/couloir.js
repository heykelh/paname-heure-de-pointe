// ============================================================
//  LES VRAIS COULOIRS DE CORRESPONDANCE
//  Un trajet à pied (data/trajets.js) devient un couloir jouable :
//  chaque étape (couloir + virage, escalier, escalator) est un tronçon.
//  Le jeu défile toujours vers le haut ; c'est la forme du passage qui change.
//
//  u : distance parcourue dans le couloir (0 = là où le joueur descend du train)
//  y : position à l'écran. u = P.prog + U0 − y
//  bornes(y) : bords gauche et droit du passage. TOUT LE MONDE l'utilise
//  (joueur, foule, pièces, objets, rats, cortèges, projectiles).
// ============================================================
import { CFG } from '../config.js';
import { game } from '../core/state.js';
import { clamp, rnd } from '../core/utils.js';

export const U0 = 545;                   // y du joueur au début d'une correspondance
export const WIDE = [24, 336];           // couloir normal (phases 1 et 3 d'origine)
const PAD = 160, STEP = 2;               // table des bords : une valeur toutes les 2 unités (1 pixel)
const FIN = 585;                         // l'arrivée apparaît à y = −40

/* ---------- Des mètres aux unités de jeu ---------- */
// Fusionne les couloirs les plus courts s'il y a trop d'étapes (jamais les escaliers), puis répartit la longueur
export function layout(t, total, stepMin) {
  let S = t.e.map((x, i) => ({ type: x[0], m: x[1], turn: x[0] === 'c' ? x[2] || 0 : 0, dir: x[0] === 'c' ? 0 : x[2], src: [i] }));
  const max = Math.max(1, Math.floor(total / stepMin));
  while (S.length > max) {
    const c = S.map((s, i) => [s, i]).filter(([s]) => s.type === 'c');
    if (!c.length) break;
    const pairs = c.filter(([, i]) => (S[i - 1] && S[i - 1].type === 'c') || (S[i + 1] && S[i + 1].type === 'c'));
    const [s, i] = (pairs.length ? pairs : c).reduce((a, b) => b[0].m < a[0].m ? b : a);
    const near = [S[i - 1], S[i + 1]].filter(Boolean), into = near.filter(n => n.type === 'c').sort((a, b) => a.m - b.m)[0] || near[0];
    if (!into) break;
    into.m += s.m; into.src = into.src.concat(s.src).sort((a, b) => a - b);
    if (into.type === 'c' && Math.abs(s.turn) > Math.abs(into.turn)) into.turn = s.turn;   // on garde le virage le plus marqué
    S.splice(i, 1);
  }
  // au moins stepMin par étape, le reste au prorata des mètres ; total exact
  const fixed = new Set();
  for (;;) {
    const left = total - fixed.size * stepMin, m = S.filter(s => !fixed.has(s)).reduce((a, s) => a + s.m, 0);
    const low = S.filter(s => !fixed.has(s) && left * s.m / m < stepMin);
    if (!low.length || fixed.size + low.length >= S.length && !m) { S.forEach(s => { s.len = fixed.has(s) ? stepMin : left * s.m / m; }); break; }
    low.forEach(s => fixed.add(s));
    if (fixed.size === S.length) { S.forEach(s => { s.len = total / S.length; }); break; }
  }
  return S;
}
export const playedLength = (t, lenMul) => t.f === 'meme_quai' ? CFG.couloir.quai : clamp(CFG.couloir.base + CFG.couloir.perM * t.m, CFG.couloir.min, CFG.couloir.max) * lenMul;

// Construit la géométrie : tronçons + table des bords
export function buildGeo(t, lenMul = 1, greve = false) {
  const C = CFG.couloir, quai = t.f === 'meme_quai', total = playedLength(t, lenMul);
  const S = quai ? [{ type: 'q', m: 0, turn: 0, dir: 0, src: [], len: total }] : layout(t, total, C.stepMin);
  const min = greve ? C.passGreve : C.passMin, K = [[-PAD, 24, 336], [24, 24, 336]];   // points clés [u, gauche, droite]
  let u = 0, cx = 180;
  const key = (v, l, r) => K.push([Math.max(v, K[K.length - 1][0]), l, r]);
  S.forEach((s, i) => {
    s.a = u; s.b = u += s.len; s.pinch = 0;
    const a = s.a, b = s.b, A = Math.abs(s.turn), sg = Math.sign(s.turn);
    if (s.type === 'q') { key(a + 30, 44, 336); key(b - 10, 44, 336); return; }
    if (s.type === 'e') { cx = 180; key(a + 8, 30, 330); key(b - 6, 30, 330); return; }
    if (s.type === 's') { cx = 180; key(a + 8, 56, 304); key(b - 6, 56, 304); return; }
    let w = s.m >= 100 ? 190 : s.m >= 40 ? 226 : 268;       // long tunnel : étroit ; près des quais : large
    if (i === 0 || i === S.length - 1) w = Math.max(w, 250);
    if (greve) w = Math.max(w, 222);
    if (A >= 25 && A < 70) w = Math.min(w, 226);
    if (A >= 70) w = Math.max(w, 250);
    const room = (312 - w) / 2;
    if (A >= 25 && A < 70) cx = 180 + sg * Math.min(44, room);   // virage doux : le passage glisse du côté du virage
    cx = clamp(cx, 180 - room, 180 + room);
    const L = cx - w / 2, R = cx + w / 2, p = Math.max(min, w * .45);
    const shut = side => side > 0 ? [R - p, R] : [L, L + p];     // side > 0 : il ne reste que la droite
    if (A >= 135) {              // épingle : deux chicanes de suite
      key(a + 16, L, R); key(a + 32, ...shut(-sg)); key(a + 50, ...shut(-sg)); key(a + 66, L, R); key(a + 82, ...shut(sg)); key(a + 100, ...shut(sg)); key(a + 116, L, R);
      s.pinch = 122;
    } else if (A >= 70) {        // virage serré : chicane
      key(a + 20, L, R); key(a + 44, ...shut(sg)); key(a + 82, ...shut(sg)); key(a + 104, L, R);
      s.pinch = 110;
    } else key(a + (A ? 60 : 30), L, R);
    key(b, L, R);
  });
  key(total - 4, 24, 336); key(total + 400, 24, 336);
  const n = Math.ceil((total + 300 + PAD) / STEP), lo = new Float32Array(n), hi = new Float32Array(n);
  for (let i = 0, k = 0; i < n; i++) {
    const v = i * STEP - PAD;
    while (k < K.length - 2 && K[k + 1][0] <= v) k++;
    const [ua, la, ra] = K[k], [ub, lb, rb] = K[k + 1], q = ub > ua ? clamp((v - ua) / (ub - ua), 0, 1) : 1;
    lo[i] = la + (lb - la) * q; hi[i] = ra + (rb - ra) * q;
  }
  return { t, S, total, lo, hi, n, quai, plan: plan(t, S) };
}
// Installe le couloir dans la phase en cours
export function installGeo(P, geo) {
  P.geo = geo; P.len = geo.total - FIN;
  geo.S.filter(s => s.type === 'e').forEach(s => P.solids.push({ x: 176, y: U0 - s.b + 6, w: 8, h: s.len - 14, kind: 'rampe' }));   // rampe entre l'escalator et l'escalier fixe
}

/* ---------- Questions que pose le jeu ---------- */
export const uOf = y => game.phase.prog + U0 - y;
const at = (G, u) => clamp(Math.floor((u + PAD) / STEP), 0, G.n - 1);
export function bornes(y) {
  const G = game.phase.geo; if (!G) return WIDE;
  const i = at(G, uOf(y)); return [G.lo[i], G.hi[i]];
}
// Bords pour un corps de rayon r (on regarde aussi juste au-dessus et juste en dessous)
export function bornesCorps(y, r) {
  const G = game.phase.geo; if (!G) return WIDE;
  const u = uOf(y), k = r * .6; let l = 0, h = 360;
  for (const d of [-k, 0, k]) { const i = at(G, u + d); if (G.lo[i] > l) l = G.lo[i]; if (G.hi[i] < h) h = G.hi[i]; }
  return [l, h];
}
export function segAt(y) {
  const G = game.phase.geo; if (!G) return null;
  const u = uOf(y); return G.S.find(s => u >= s.a && u < s.b) || null;
}
// Place pour un cortège, un vendeur, une trottinette, quelqu'un d'immobile ? (ni chicane, ni escalier)
export function degage(y, marge = 40) {
  const G = game.phase.geo; if (!G) return true;
  const u = uOf(y);
  if (u - marge < 0 || u + marge > G.total) return false;
  return !G.S.some(s => u + marge > s.a && u - marge < (s.type === 'c' ? s.a + s.pinch : s.type === 'q' ? s.a : s.b));
}
// Un x au hasard dans le passage
export function xLibre(y, pad = 14) { const [l, r] = bornesCorps(y, pad); return rnd(l + pad, Math.max(l + pad, r - pad)); }
export function borneX(x, y, pad) {
  const [l, r] = bornesCorps(y, pad), s = segAt(y);
  x = clamp(x, l + pad, r - pad);
  if (s && s.type === 'e' && Math.abs(x - 180) < pad + 4) x = x < 180 ? 176 - pad : 184 + pad;   // pas sur la rampe centrale
  return x;
}

/* ---------- Mini-plan : le vrai tracé vu du dessus (mètres et virages) ---------- */
function plan(t, S) {
  const pts = [[0, 0]], kinds = []; let a = -Math.PI / 2, x = 0, y = 0;
  t.e.forEach(e => { if (e[0] === 'c') a += (e[2] || 0) * Math.PI / 180; x += Math.cos(a) * e[1]; y += Math.sin(a) * e[1]; pts.push([x, y]); kinds.push(e[0]); });
  return { pts, kinds };
}
// Où est le joueur sur le tracé réel ? (étape d'origine, fraction)
export function planPos(G, u) {
  const e = G.t.e; if (!e.length) return [0, 0];
  u = clamp(u, 0, G.total);
  const s = G.S.find(q => u < q.b) || G.S[G.S.length - 1], m = s.src.reduce((a, i) => a + e[i][1], 0) * clamp((u - s.a) / s.len, 0, 1);
  let k = 0; for (const i of s.src) { if (k + e[i][1] >= m) { const q = (m - k) / (e[i][1] || 1), [x0, y0] = G.plan.pts[i], [x1, y1] = G.plan.pts[i + 1]; return [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q]; } k += e[i][1]; }
  return G.plan.pts[s.src[s.src.length - 1] + 1];
}
