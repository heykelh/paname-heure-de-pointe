// ============================================================
//  DESSIN DES COULOIRS RÉELS : murs carrelés, virages, escaliers,
//  escalators, panneaux et fil de couleur au sol. Le couloir entier est
//  dessiné une seule fois sur une bande, puis on la fait défiler.
//  + le mini-plan (le vrai tracé, vu du dessus).
// ============================================================
import { CFG } from '../config.js';
import { ctx } from '../core/canvas.js';
import { game } from '../core/state.js';
import { H } from '../core/utils.js';
import { LINES, dirShort } from '../data/network.js';
import { planPos, U0 } from '../game/couloir.js';
import THEME from '../theme/index.js';
import { drawTiny } from './font.js';
import { ENAMEL, faience, floorTiles, lineBadge, poster } from './sprites.js';
import { crisp } from './text.js';

const PAD = 160, COL = THEME.colors;
let cache = { geo: null, strip: null, mini: null };

// Flèche de virage : k = 'g' gauche, 'd' droite, 'G'/'D' demi-tour
function arrow(g, x, y, turn, col = '#F8F8F8') {
  const s = Math.sign(turn), sharp = Math.abs(turn) >= 135, soft = Math.abs(turn) < 70;
  g.fillStyle = col;
  if (soft) { for (let i = 0; i < 7; i++) g.fillRect(x + s * (i - 3), y + 3 - i, 2, 2); g.fillRect(s > 0 ? x : x - 3, y - 4, 5, 2); g.fillRect(x + s * 4, y - 4, 2, 5); return; }
  if (sharp) { g.fillRect(x - s * 4, y - 2, 2, 7); g.fillRect(x - 4, y - 4, 9, 2); g.fillRect(x + s * 4, y - 3, 2, 6); g.fillRect(x + s * 4 - 2, y + 2, 6, 2); g.fillRect(x + s * 4, y + 4, 2, 1); return; }
  g.fillRect(x - s * 4, y - 1, 2, 6); g.fillRect(x - 4, y - 2, 9, 2); g.fillRect(x + s * 3, y - 5, 2, 8); g.fillRect(x + s * 5, y - 3, 1, 4);
}
// Plaque émaillée : pastille de la ligne + flèche (ou direction)
function sign(g, cx, y, leg, turn) {
  const dir = turn ? '' : dirShort(leg), t = turn ? null : crisp(dir, '#F8F8F8'), w = turn ? 36 : 22 + t.width;
  const x = Math.round(Math.max(1, Math.min(179 - w, cx - w / 2)));
  g.fillStyle = '#000'; g.fillRect(x - 1, y - 1, w + 2, 17); g.fillStyle = '#F8F8F8'; g.fillRect(x, y, w, 15); g.fillStyle = ENAMEL; g.fillRect(x + 1, y + 1, w - 2, 13);
  lineBadge(g, leg.line, x + 9, y + 7);
  if (turn) arrow(g, x + 25, y + 7, turn); else g.drawImage(t, x + 17, y + 4);
}
function buildStrip(G, leg) {
  const h = Math.ceil((G.total + 260 + PAD) / 2), c = document.createElement('canvas'); c.width = 180; c.height = h;
  const g = c.getContext('2d'), top = G.total + 260, row = u => Math.round((top - u) / 2), lc = LINES[leg.line].c;   // rangée de la bande pour une distance u
  floorTiles(g, 0, 0, 180, h);
  const idx = r => Math.max(0, Math.min(G.n - 1, Math.floor((top - r * 2 + PAD) / 2)));
  // fil de couleur au sol : on le suit jusqu'au quai
  g.fillStyle = lc;
  if (!G.quai) for (let r = 0; r < h; r++) { const i = idx(r), m = Math.round((G.lo[i] + G.hi[i]) / 4), p = Math.round((G.lo[Math.max(0, i - 1)] + G.hi[Math.max(0, i - 1)]) / 4); g.fillRect(Math.min(m, p) - 1, r, Math.abs(m - p) + 3, 1); }
  // escaliers et escalators
  for (const s of G.S) {
    if (s.type !== 's' && s.type !== 'e') continue;
    const y0 = row(s.b), y1 = row(s.a), x0 = s.type === 'e' ? 92 : 12, up = s.dir > 0;
    g.fillStyle = '#A9A89E'; g.fillRect(x0, y0, 168 - x0, y1 - y0);
    for (let y = y0, k = 0; y < y1; y += 6, k++) {
      g.fillStyle = up ? '#D8D6CA' : '#8E8D84'; g.fillRect(x0, y, 168 - x0, 2);
      g.fillStyle = '#C8A23A'; g.fillRect(x0, y + 2, 168 - x0, 1);            // nez de marche
      g.fillStyle = up ? '#77766E' : '#C6C4B8'; g.fillRect(x0, y + 4, 168 - x0, 1);
    }
    g.fillStyle = '#1A1A1A'; g.fillRect(x0, y0, 168 - x0, 1); g.fillRect(x0, y1 - 1, 168 - x0, 1);
    // flèche de pente : monte ou descend
    for (let y = y0 + 14; y < y1 - 10; y += 34) { const cx = s.type === 'e' ? 128 : 90; g.fillStyle = 'rgba(29,42,92,.55)'; for (let i = 0; i < 5; i++) { const yy = up ? y + i : y + 4 - i; g.fillRect(cx - i, yy, 1 + 2 * i, 1); } g.fillRect(cx - 1, up ? y + 5 : y - 4, 3, 4); }
  }
  // murs : on recopie du carrelage de chaque côté du passage, rangée par rangée
  const tile = document.createElement('canvas'); tile.width = 180; tile.height = 64; faience(tile.getContext('2d'), 0, 0, 180, 64);
  let pl = null, pr = null;
  for (let r = 0; r < h; r++) {
    const i = idx(r), l = Math.round(G.lo[i] / 2), q = Math.round(G.hi[i] / 2);
    if (l > 0) g.drawImage(tile, 0, r % 64, l, 1, 0, r, l, 1);
    if (q < 180) g.drawImage(tile, q, r % 64, 180 - q, 1, q, r, 180 - q, 1);
    // frise orange au bord, ombre au pied du mur
    const l0 = pl === null ? l : pl, q0 = pr === null ? q : pr;
    g.fillStyle = COL.frieze; g.fillRect(Math.min(l, l0) - 2, r, Math.abs(l - l0) + 2, 1); g.fillRect(Math.min(q, q0), r, Math.abs(q - q0) + 2, 1);
    g.fillStyle = '#3A3A3A'; g.fillRect(Math.max(l, l0 < l ? l : l0), r, 1, 1); g.fillRect(Math.min(q, q0 > q ? q : q0) - 1, r, 1, 1);
    pl = l; pr = q;
  }
  // même quai : la voie d'en face, sur le côté
  if (G.quai) {
    g.fillStyle = '#2E2A26'; g.fillRect(0, 0, 18, h); g.fillStyle = '#6A4A2A'; for (let y = 0; y < h; y += 6) g.fillRect(2, y, 14, 2);
    g.fillStyle = '#B8BCC4'; g.fillRect(5, 0, 2, h); g.fillRect(12, 0, 2, h); g.fillStyle = '#E8E4D8'; g.fillRect(18, 0, 4, h); g.fillStyle = '#F2C230'; g.fillRect(22, 0, 2, h);
  }
  // affiches là où le mur est assez épais
  for (let r = 30, k = 0; r < h - 30; r += 58, k++) {
    const i = idx(r), j = idx(r + 22), l = Math.min(G.lo[i], G.lo[j]) / 2, q = Math.max(G.hi[i], G.hi[j]) / 2;
    if (l >= 12 && !G.quai) poster(g, Math.round(l) - 13 > 0 ? Math.round(l) - 13 : 0, r, k);
    if (q <= 168) poster(g, Math.min(170, Math.round(q) + 3), r + 20, k + 3);
  }
  // panneaux : un par virage (avant le virage), et la direction au départ
  if (!G.quai) sign(g, 90, row(210), leg, 0);
  for (const s of G.S) if (s.type === 'c' && Math.abs(s.turn) >= 25 && s.a > 0) { const i = Math.floor((s.a - 26 + PAD) / 2); sign(g, (G.lo[i] + G.hi[i]) / 4, row(s.a - 6), leg, s.turn); }
  return { c, top };
}
function buildMini(G) {
  const N = 34, c = document.createElement('canvas'); c.width = N; c.height = N; const g = c.getContext('2d');
  const xs = G.plan.pts.map(p => p[0]), ys = G.plan.pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = (N - 9) / Math.max(20, x1 - x0, y1 - y0), ox = N / 2 - (x0 + x1) / 2 * k, oy = N / 2 - (y0 + y1) / 2 * k, map = p => [Math.round(p[0] * k + ox), Math.round(p[1] * k + oy)];
  g.fillStyle = '#F8F8F8'; g.fillRect(0, 0, N, N); g.fillStyle = '#0B1026'; g.fillRect(1, 1, N - 2, N - 2);
  const pts = G.plan.pts.map(map);
  const seg = (a, b, col, dash) => { const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1); g.fillStyle = col; for (let i = 0; i <= n; i++) if (!dash || i % 2 === 0) g.fillRect(Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n), 2, 2); };
  G.plan.kinds.forEach((t, i) => seg(pts[i], pts[i + 1], t === 'c' ? '#8C9AC8' : '#F2C230', false));   // escaliers et escalators en jaune
  return { c, map, end: pts[pts.length - 1] };
}
function ready() {
  const P = game.phase, G = P.geo, leg = game.run.legs[game.run.leg];
  if (cache.geo !== G) cache = { geo: G, strip: buildStrip(G, leg), mini: G.quai ? null : buildMini(G) };
  return cache;
}
// Le couloir qui défile + les marches d'escalator qui bougent
export function drawCouloir() {
  const P = game.phase, G = P.geo, { strip } = ready();
  ctx.drawImage(strip.c, 0, Math.round((P.prog + U0 - strip.top) / 2));
  for (const s of G.S) {
    if (s.type !== 'e') continue;
    const y0 = Math.round((P.prog + U0 - s.b) / 2), y1 = Math.round((P.prog + U0 - s.a) / 2);
    if (y1 < 0 || y0 > H / 2) continue;
    ctx.save(); ctx.beginPath(); ctx.rect(15, y0, 77, y1 - y0); ctx.clip();
    ctx.fillStyle = '#1A1A1A'; ctx.fillRect(15, y0, 73, y1 - y0); ctx.fillStyle = '#9EA2A8'; ctx.fillRect(18, y0, 67, y1 - y0);
    const o = Math.floor(P.t * 14) % 6;     // les marches filent dans le sens de la marche (vers le haut de l'écran)
    for (let y = y0 - o; y < y1; y += 6) { ctx.fillStyle = s.dir > 0 ? '#6E7278' : '#7A7468'; ctx.fillRect(18, y, 67, 2); ctx.fillStyle = '#F2C230'; ctx.fillRect(18, y, 2, 1); ctx.fillRect(83, y, 2, 1); }
    ctx.fillStyle = '#F2C230'; ctx.fillRect(18, y0, 67, 2); ctx.fillRect(18, y1 - 2, 67, 2);
    ctx.restore();
  }
}
// Mini-plan en bas à droite : le vrai tracé, avec un point pour vous
export function drawMiniPlan() {
  const P = game.phase; if (!P.geo || P.geo.quai) return;
  const { mini } = ready(), x = 143, y = 273;
  ctx.save(); ctx.globalAlpha = .88; ctx.drawImage(mini.c, x, y); ctx.restore();
  const lc = LINES[game.run.legs[game.run.leg].line].c;
  ctx.fillStyle = '#F8F8F8'; ctx.fillRect(x + mini.end[0] - 1, y + mini.end[1] - 1, 4, 4); ctx.fillStyle = lc; ctx.fillRect(x + mini.end[0], y + mini.end[1], 2, 2);   // l'arrivée, à la couleur de la ligne
  const p = mini.map(planPos(P.geo, P.prog + U0 - P.pl.y)), on = Math.floor(P.t * 4) % 2;
  ctx.fillStyle = '#000'; ctx.fillRect(x + p[0] - 1, y + p[1] - 1, 4, 4); ctx.fillStyle = on ? '#F8F8F8' : '#58D854'; ctx.fillRect(x + p[0], y + p[1], 2, 2);
  ctx.fillStyle = '#0B1026'; ctx.fillRect(x, y - 8, 34, 8); drawTiny(ctx, P.geo.t.m + ' M', x + 17, y - 6, '#F8D878', 'center', null);
}
