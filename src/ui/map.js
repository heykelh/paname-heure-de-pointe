// ============================================================
//  LE PLAN — toutes les lignes aux vraies positions, dans un canvas.
//  Zoom : deux doigts, molette, boutons + / − · déplacement au doigt.
//  Ligne choisie : elle reste vive, les autres pâlissent, ses noms s'affichent.
//  Toucher : la station la plus proche dans un rayon de 24 px (zone de 48 px).
// ============================================================
import { LINES, LINE_ST, ST, isMetro } from '../data/network.js';

const TOUCH = 24, FONT = '"Press Start 2P", monospace';
let cv, g, W = 0, H = 0, dpr = 1, onPick = () => {}, state = { line: null, from: null, to: null };
const view = { x: 0, y: 0, k: .02, min: .01, max: .4 };   // centre (mètres) et échelle (pixels par mètre)
let EDGES = null, DOTS = null, hits = [], anim = 0;

// Tronçons sans doublon ; quand plusieurs lignes suivent le même tracé, on les décale
function prepare() {
  const pairs = new Map(), seen = new Set();
  Object.keys(LINES).forEach(L => LINES[L].courses.forEach(co => { for (let i = 1; i < co.length; i++) {
    const [a, b] = co[i - 1] < co[i] ? [co[i - 1], co[i]] : [co[i], co[i - 1]], k = L + a + b;
    if (seen.has(k)) continue; seen.add(k);
    const p = [ST[a].x, ST[a].y, ST[b].x, ST[b].y], pk = p.join();
    (pairs.get(pk) || pairs.set(pk, []).get(pk)).push({ L, p });
  } }));
  EDGES = [];
  pairs.forEach(list => list.forEach((e, i) => EDGES.push({ ...e, lane: i - (list.length - 1) / 2 })));
  // une pastille par position (gare RER et station de métro reliées = même endroit)
  const by = new Map();
  Object.keys(ST).forEach(id => { const k = ST[id].x + ',' + ST[id].y; (by.get(k) || by.set(k, []).get(k)).push(id); });
  DOTS = [...by.values()].map(ids => ({ ids, x: ST[ids[0]].x, y: ST[ids[0]].y, lines: [...new Set(ids.flatMap(id => ST[id].lines))] }));
}
const sx = x => (x - view.x) * view.k + W / 2, sy = y => (y - view.y) * view.k + H / 2;
const wx = x => (x - W / 2) / view.k + view.x, wy = y => (y - H / 2) / view.k + view.y;

function limit() {
  view.k = Math.max(view.min, Math.min(view.max, view.k));
  view.x = Math.max(-11500, Math.min(11800, view.x)); view.y = Math.max(-11500, Math.min(15000, view.y));
}
// Cadre le plan sur une liste de stations
export function fit(ids, pad = 34) {
  if (!cv) return; measure();
  const xs = ids.map(i => ST[i].x), ys = ids.map(i => ST[i].y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  view.x = (x0 + x1) / 2; view.y = (y0 + y1) / 2;
  view.k = Math.min((W - 2 * pad) / Math.max(1500, x1 - x0), (H - 2 * pad) / Math.max(1500, y1 - y0));
  limit(); redraw();
}
// Vue d'ensemble : Paris et la proche banlieue (on dézoome pour voir le reste)
export function fitAll() { fit(Object.keys(ST).filter(id => Math.abs(ST[id].x) < 7200 && ST[id].y > -6000 && ST[id].y < 5800), 10); }
export function centerOn(id) { measure(); view.x = ST[id].x; view.y = ST[id].y; view.k = Math.max(view.k, .06); limit(); redraw(); }
export function zoom(f, px = W / 2, py = H / 2) {
  const x = wx(px), y = wy(py); view.k *= f; limit();
  view.x = x - (px - W / 2) / view.k; view.y = y - (py - H / 2) / view.k; limit(); redraw();
}
export function setMap(o) { Object.assign(state, o); redraw(); }
function measure() {
  const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(3, window.devicePixelRatio || 1);
  if (!w || (w === W && h === H && d === dpr && cv.width)) return;
  W = w; H = h; dpr = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d);
  view.min = Math.min(w / 25000, h / 28500);
}
export function redraw() { if (!anim) anim = requestAnimationFrame(() => { anim = 0; draw(); }); }

function draw() {
  if (!cv || !cv.clientWidth) return; measure(); if (!EDGES) prepare();
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#0B1026'; g.fillRect(0, 0, W, H);
  const lw = Math.max(1.6, Math.min(6, view.k * 70)), sel = state.line;
  g.lineCap = 'round';
  const edge = e => {
    let [a, b, c, d] = e.p; a = sx(a); b = sy(b); c = sx(c); d = sy(d);
    const n = Math.hypot(c - a, d - b) || 1, o = e.lane * (lw + .6), ox = -(d - b) / n * o, oy = (c - a) / n * o;
    g.beginPath(); g.moveTo(a + ox, b + oy); g.lineTo(c + ox, d + oy); g.stroke();
  };
  // d'abord les lignes pâles, puis la ligne choisie par-dessus (le RER est plus épais)
  EDGES.forEach(e => { if (e.L === sel) return; g.globalAlpha = sel ? .22 : 1; g.strokeStyle = LINES[e.L].c; g.lineWidth = isMetro(e.L) ? lw : lw * 1.5; edge(e); });
  g.globalAlpha = 1;
  if (sel) EDGES.forEach(e => { if (e.L !== sel) return; g.strokeStyle = LINES[sel].c; g.lineWidth = lw + 3; edge({ ...e, lane: 0 }); });
  // stations
  hits = []; const names = [], close = view.k > .085;
  DOTS.forEach(d => {
    const x = sx(d.x), y = sy(d.y); if (x < -20 || y < -20 || x > W + 20 || y > H + 20) return;
    const on = !sel || d.lines.includes(sel), hub = d.lines.length > 1, chosen = d.ids.includes(state.from) || d.ids.includes(state.to);
    hits.push({ d, x, y, on: on && (hub || !!sel || view.k >= .034) });
    if (!on && !close && !chosen) return;
    if (!sel && !hub && !chosen && view.k < .034) return;   // vue d'ensemble : seulement les correspondances
    const r = chosen ? 7 : (hub ? 1.5 : 1) * Math.max(1.5, Math.min(4.5, view.k * 60)) * (sel && on ? 1.3 : 1);
    g.globalAlpha = on || chosen ? 1 : .35;
    g.fillStyle = '#000'; g.fillRect(x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 2); g.fillStyle = chosen ? '#F8B800' : '#F8F8F8'; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    if (chosen || (sel && on) || close) names.push({ d, x, y, r, p: chosen ? 0 : sel && on ? 1 : hub ? 2 : 3 });
  });
  g.globalAlpha = 1;
  // noms : les plus importants d'abord, jamais l'un sur l'autre
  const fs = 7, used = []; g.font = fs + 'px ' + FONT; g.textBaseline = 'middle';
  names.sort((a, b) => a.p - b.p).forEach(n => {
    const t = ST[n.d.ids.find(i => i === state.from || i === state.to) || n.d.ids[0]].n, w = g.measureText(t).width;
    for (const [tx, ty] of [[n.x + n.r + 4, n.y], [n.x - n.r - 4 - w, n.y], [n.x - w / 2, n.y - n.r - 7], [n.x - w / 2, n.y + n.r + 8]]) {
      const b = [tx - 2, ty - 5, tx + w + 2, ty + 5];
      if (b[0] < 0 || b[2] > W || b[1] < 0 || b[3] > H || used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1])) continue;
      used.push(b); g.fillStyle = 'rgba(11,16,38,.78)'; g.fillRect(b[0], b[1], w + 4, 10); g.fillStyle = n.p === 0 ? '#F8B800' : n.p === 3 && sel ? '#8C9AC8' : '#F8F8F8'; g.fillText(t, tx, ty + .5); break;
    }
  });
}
function pickAt(x, y) {
  let best = null;
  hits.forEach(h => { const d = Math.hypot(h.x - x, h.y - y) + (h.on ? 0 : 14); if (d < TOUCH && (!best || d < best.v)) best = { v: d, h }; });
  if (!best) return;
  const ids = best.h.d.ids, L = state.line;
  onPick(ids.find(i => L && ST[i].lines.includes(L)) || ids.find(i => i.startsWith('m_')) || ids[0]);
}
export function initMap(canvas, pick) {
  cv = canvas; g = cv.getContext('2d'); onPick = pick;
  const pts = new Map(); let moved = 0, dist = 0;
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', e => { pts.set(e.pointerId, pos(e)); if (pts.size === 1) moved = 0; else { moved = 99; const [a, b] = [...pts.values()]; dist = Math.hypot(a[0] - b[0], a[1] - b[1]); } try { cv.setPointerCapture(e.pointerId); } catch (_) {} });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const p = pos(e), o = pts.get(e.pointerId); pts.set(e.pointerId, p);
    if (pts.size === 1) { moved += Math.hypot(p[0] - o[0], p[1] - o[1]); if (moved > 6) { view.x -= (p[0] - o[0]) / view.k; view.y -= (p[1] - o[1]) / view.k; limit(); redraw(); } return; }
    const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    view.x -= (p[0] - o[0]) / 2 / view.k; view.y -= (p[1] - o[1]) / 2 / view.k;
    if (dist > 0 && d > 0) zoom(d / dist, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    dist = d;
  });
  const up = e => { if (!pts.has(e.pointerId)) return; const p = pos(e), solo = pts.size === 1; pts.delete(e.pointerId); if (solo && moved <= 6 && e.type === 'pointerup') pickAt(p[0], p[1]); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); const p = pos(e); zoom(Math.exp(-e.deltaY * .0016), p[0], p[1]); }, { passive: false });
  cv.addEventListener('keydown', e => {
    const s = 60 / view.k, k = e.key, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[k];
    if (m) { view.x += m[0]; view.y += m[1]; limit(); redraw(); } else if (k === '+' || k === '=') zoom(1.4); else if (k === '-') zoom(1 / 1.4); else return;
    e.preventDefault();
  });
  addEventListener('resize', redraw);
  if (document.fonts) document.fonts.ready.then(redraw);
}
export const mapDebug = { view, screenOf: id => [sx(ST[id].x), sy(ST[id].y)] };
