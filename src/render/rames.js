// ============================================================
//  LES RAMES : un seul dessin de wagon, des variantes de couleurs.
//  RER (large) et métro (plus étroit), quatre ambiances de métro :
//   ancien  : MF 67, MF 77 (chaleureux)     · moderne : MF 01, MP 89
//   auto    : MP 05, MP 14 (automatiques)   · neuf    : MF 19
//  Le modèle, les pneus et l'intercirculation viennent de reseau-metro.json.
//  + ce qu'on voit dehors : tunnel, ciel et immeubles, Seine.
// ============================================================
import { CFG } from '../config.js';
import { ctx } from '../core/canvas.js';
import { game } from '../core/state.js';
import { hash, HUD } from '../core/utils.js';
import { LINES } from '../data/network.js';
import { DOORS } from '../game/wagon.js';
import { drawTiny, tinyW } from './font.js';
import { B, body, faience } from './sprites.js';

const LOOKS = {
  rer:     { wall: '#ECECE8', floor: '#5A5C60', dots: ['#6E7074', '#4A4C50'], door: '#9AA0A8', doorFloor: '#4A4C50', seat: '#2B3E8C', seatHi: '#4A5EB0', motif: ['#00A88F', '#E2007A'], strap: '#E4572E', strapHi: '#F8905A' },
  ancien:  { wall: '#EADFC4', floor: '#7A6448', dots: ['#8E7858', '#66523A'], door: '#D8D2C0', doorFloor: '#5E4C36', seat: '#A8482A', seatHi: '#D0703E', motif: ['#F0C060', '#7A2E1A'], strap: '#8A5A34', strapHi: '#B8804E', bar: '#D8B060', light: '#F8D890', warm: 'rgba(248,184,80,.10)' },
  moderne: { wall: '#EEF2F2', floor: '#4E5E6C', dots: ['#62727F', '#42505C'], door: '#B8C4CC', doorFloor: '#3E4C58', seat: '#1F8478', seatHi: '#3CB4A4', motif: ['#F2C230', '#E8F4F0'], strap: '#2E6AA8', strapHi: '#5A96D0', bar: '#D0D8DC', light: '#E8F4F8', warm: null },
  auto:    { wall: '#F4F4F8', floor: '#3A3C4C', dots: ['#4C4E60', '#2E303E'], door: '#D8DCE8', doorFloor: '#2A2C3A', seat: '#6A3A8C', seatHi: '#9462B8', motif: ['#58D8C8', '#F078B0'], strap: '#C83A78', strapHi: '#E86AA0', bar: '#A8E060', light: '#D0E0F8', warm: 'rgba(120,160,248,.06)' },
  neuf:    { wall: '#FFFFFF', floor: '#8A98A4', dots: ['#9CAAB6', '#7A8894'], door: '#F0F4F8', doorFloor: '#6C7A86', seat: '#2470C8', seatHi: '#58A0F0', motif: ['#F8F8F8', '#78D8A0'], strap: '#18A890', strapHi: '#58D0BC', bar: '#F2C230', light: '#FFFFFF', warm: null }
};
const AMBIANCE = { 'MF 67': 'ancien', 'MF 77': 'ancien', 'MF 01': 'moderne', 'MP 89': 'moderne', 'MP 05': 'auto', 'MP 14': 'auto', 'MF 19': 'neuf' };
export const lookOf = L => LINES[L].metro ? AMBIANCE[LINES[L].rame.modele.split(' / ')[0]] || 'moderne' : 'rer';

let cache = { key: null, c: null }, planC = { key: null, c: null };
// La caisse vide (sol, murs, bout de voiture), dessinée une seule fois
function shell(P, L) {
  const W = P.wg, name = lookOf(L), k = L + name;
  if (cache.key === k) return cache.c;
  const K = LOOKS[name], lc = LINES[L].c, c = document.createElement('canvas'); c.width = 180; c.height = 320; const g = c.getContext('2d');
  const a = W.px0, b = W.px1, top = B(HUD);
  g.fillStyle = '#000'; g.fillRect(a, 0, b - a, 320);
  g.fillStyle = K.wall; g.fillRect(a + 1, 0, 4, 320); g.fillRect(b - 5, 0, 4, 320);
  g.fillStyle = lc; g.fillRect(a + 1, 0, W.metro ? 2 : 1, 320); g.fillRect(b - (W.metro ? 3 : 2), 0, W.metro ? 2 : 1, 320);   // liseré à la couleur de la ligne
  g.fillStyle = K.floor; g.fillRect(a + 5, 0, b - a - 10, 320);
  for (let i = 0; i < 260; i++) { g.fillStyle = K.dots[i % 2]; g.fillRect(a + 5 + Math.floor(hash(i, 1) * (b - a - 10)), Math.floor(hash(i, 2) * 320), 1, 1); }
  if (W.metro) {
    // reflets des néons et barres de maintien
    g.fillStyle = K.light; g.globalAlpha = .13; for (let y = 58; y < 310; y += 42) g.fillRect(78, y, 24, 14); g.globalAlpha = 1;
    // bout de la voiture : on voit la voiture suivante (intercirculation), ou une porte fermée avec sa vitre
    if (W.inter) {
      g.fillStyle = '#22242C'; g.fillRect(a + 5, top, b - a - 10, 9);
      for (let x = a + 6; x < b - 6; x += 3) { g.fillStyle = '#4A4E5C'; g.fillRect(x, top, 1, 9); }
      g.fillStyle = K.floor; g.fillRect(70, top, 40, 9); g.fillStyle = K.dots[1]; g.fillRect(70, top + 7, 40, 1); g.fillRect(70, top + 3, 40, 1);
      g.fillStyle = K.bar; g.fillRect(68, top, 2, 9); g.fillRect(110, top, 2, 9);
      [0, 3, 6].forEach((v, i) => { const im = body('deb' + v, undefined, 0); g.drawImage(im, 0, 8, 12, 9, 72 + i * 12, top - 1 + (i % 2), 12, 9); });
    } else {
      g.fillStyle = '#000'; g.fillRect(a + 5, top, b - a - 10, 9); g.fillStyle = K.wall; g.fillRect(a + 5, top, b - a - 10, 7);
      g.fillStyle = '#000'; g.fillRect(77, top, 26, 9); g.fillStyle = K.door; g.fillRect(78, top, 24, 8); g.fillStyle = '#2A3A4A'; g.fillRect(81, top + 1, 18, 5); g.fillStyle = '#6A8AA8'; g.fillRect(82, top + 2, 5, 1);
      g.fillStyle = K.bar; g.fillRect(100, top + 4, 1, 2);
    }
  }
  cache = { key: k, c }; return c;
}
// Une façade d'immeuble haussmannien (vue de dessus : toits en zinc et bord de façade)
function buildings(x, w, off, side) {
  for (let k = -1; k < 8; k++) {
    const y = Math.floor((k * 52 + off) % 416) - 52, n = Math.floor(hash(k, side + 3) * 3);
    ctx.fillStyle = ['#8C98A8', '#A0A8B4', '#7C8898'][n]; ctx.fillRect(x, y, w, 46);
    ctx.fillStyle = '#E8DCC0'; ctx.fillRect(side ? x : x + w - 3, y, 3, 46);
    ctx.fillStyle = '#5A6878'; for (let j = 5; j < 44; j += 9) ctx.fillRect(x + (side ? 5 : 2), y + j, w - 8, 1);
    ctx.fillStyle = '#C8683A'; ctx.fillRect(x + (side ? w - 6 : 3), y + 8 + n * 9, 3, 5);
    ctx.fillStyle = '#4A8A48'; ctx.fillRect(x, y + 46, w, 6); ctx.fillStyle = '#6AB05A'; ctx.fillRect(x + 2, y + 47, 4, 3); ctx.fillRect(x + w - 7, y + 48, 4, 3);
  }
}
function outside(P) {
  const W = P.wg, a = W.px0, b = W.px1, off = P.dist || 0;
  if (P.doorsOpen > 0) {   // le quai
    faience(ctx, 0, 0, a, 320); faience(ctx, b, 0, 180 - b, 320);
    ctx.fillStyle = '#8C8E88'; ctx.fillRect(12, 0, a - 12, 320); ctx.fillRect(b, 0, 168 - b, 320);
    for (const side of [0, 1]) for (let i = 0; i < 9; i++) {
      const y = 40 + i * 31 + Math.floor(hash(i, side) * 10); if (y > 300) break;
      ctx.drawImage(body('deb' + Math.floor(hash(i, side + 7) * 8), undefined, Math.floor(P.t * 4 + i) % 2), (side ? b + 4 : 1) + Math.floor(hash(i, 9) * 8), y);
    }
    ctx.fillStyle = '#F2C230'; ctx.fillRect(a - 3, 0, 2, 320); ctx.fillRect(b + 1, 0, 2, 320);
    return;
  }
  if (P.dehors === 'seine') {
    ctx.fillStyle = '#3A7A8C'; ctx.fillRect(0, 0, 180, 320);
    for (let i = 0; i < 90; i++) { const y = Math.floor((hash(i, 4) * 340 + off) % 340) - 10, x = hash(i, 6) < .5 ? hash(i, 8) * a : b + hash(i, 8) * (180 - b); ctx.fillStyle = i % 3 ? '#5A9CAC' : '#A8D8DC'; ctx.fillRect(Math.floor(x), y, 4, 1); }
    const by = Math.floor(off * .55 % 460) - 60; ctx.fillStyle = '#2A2A2A'; ctx.fillRect(5, by, 11, 40); ctx.fillStyle = '#F4F4EC'; ctx.fillRect(6, by + 2, 9, 34); ctx.fillStyle = '#7FC8E8'; ctx.fillRect(7, by + 8, 7, 22);   // un bateau de promenade
    ctx.fillStyle = '#8A9098'; ctx.fillRect(a - 5, 0, 5, 320); ctx.fillRect(b, 0, 5, 320);
    ctx.fillStyle = '#5A6068'; for (let k = 0; k < 18; k++) { const y = Math.floor((k * 20 + off) % 360) - 20; ctx.fillRect(a - 5, y, 5, 2); ctx.fillRect(b, y, 5, 2); }
    return;
  }
  if (P.dehors === 'air') {
    ctx.fillStyle = '#9CD0F0'; ctx.fillRect(0, 0, 180, 320);
    buildings(0, a - 9, off, 0); buildings(b + 9, 180 - b - 9, off + 23, 1);
    ctx.fillStyle = '#C4C8CC'; ctx.fillRect(a - 9, 0, 9, 320); ctx.fillRect(b, 0, 9, 320);   // le viaduc
    ctx.fillStyle = '#7A8088'; ctx.fillRect(a - 9, 0, 1, 320); ctx.fillRect(b + 8, 0, 1, 320);
    for (let k = 0; k < 14; k++) { const y = Math.floor((k * 26 + off) % 364) - 26; ctx.fillRect(a - 9, y, 9, 1); ctx.fillRect(b, y, 9, 1); }
    return;
  }
  ctx.fillStyle = '#14161A'; ctx.fillRect(0, 0, 180, 320);
  ctx.fillStyle = '#2A2C30'; ctx.fillRect(10, 0, 1, 320); ctx.fillRect(14, 0, 1, 320); ctx.fillRect(b + 10, 0, 1, 320); ctx.fillRect(b + 14, 0, 1, 320);
  ctx.fillStyle = '#F2E6A0';
  for (let k = 0; k < 4; k++) { const yy = Math.floor((off + k * 90) % 380) - 30; ctx.fillRect(4, yy, 3, 12); ctx.fillRect(b + 18 > 175 ? 173 : b + 18, Math.floor((off + k * 90 + 45) % 380) - 30, 3, 12); }
}
// Plan de ligne vertical, à droite : les prochaines stations
function linePlan(P, L) {
  const next = P.plays.filter(s => s.i > P.at).slice(0, 3), k = L + '|' + next.map(s => s.name).join('|');
  if (planC.key !== k) {
    const c = document.createElement('canvas'); c.width = 12; c.height = 250; const g = c.getContext('2d'), sp = 250 / Math.max(1, next.length);
    g.fillStyle = '#000'; g.fillRect(0, 0, 12, 250); g.fillStyle = '#F8F8F8'; g.fillRect(1, 1, 11, 248); g.fillStyle = LINES[L].c; g.fillRect(2, 1, 2, 248);
    next.forEach((s, i) => {
      const y = Math.round(250 - sp * i - 8);
      g.fillStyle = '#000'; g.fillRect(1, y - 2, 4, 4); g.fillStyle = '#F8F8F8'; g.fillRect(2, y - 1, 2, 2);
      let n = s.name.toUpperCase().replace(/–/g, '-'); while (tinyW(n) > sp - 8) n = n.slice(0, -2).trim() + '.';
      g.save(); g.translate(6, y + 2); g.rotate(-Math.PI / 2); g.imageSmoothingEnabled = false; drawTiny(g, n, 0, 0, '#1D2A5C', 'left', null); g.restore();
    });
    planC = { key: k, c };
  }
  ctx.drawImage(planC.c, 168, 50);
}
// Le wagon complet, sans les voyageurs
export function drawRame() {
  const P = game.phase, L = game.run.legs[game.run.leg].line, W = P.wg, K = LOOKS[lookOf(L)], open = P.doorsOpen > 0, t = P.t, a = W.px0, b = W.px1;
  outside(P);
  ctx.drawImage(shell(P, L), 0, 0);
  for (const dy0 of DOORS) {
    const dy = B(dy0), o = open ? Math.min(9, Math.round((CFG.wagon.doorTime - P.doorsOpen) * 30), Math.round(P.doorsOpen * 30)) : 0;
    ctx.fillStyle = K.doorFloor; ctx.fillRect(a + 5, dy - 14, b - a - 10, 28);
    ctx.fillStyle = '#F2C230'; ctx.fillRect(a + 5, dy - 14, b - a - 10, 1); ctx.fillRect(a + 5, dy + 13, b - a - 10, 1);
    if (o) { ctx.fillStyle = '#8C8E88'; ctx.fillRect(a, dy - o, 5, 2 * o); ctx.fillRect(b - 5, dy - o, 5, 2 * o); }
    ctx.fillStyle = K.door; for (const x of [a, b - 5]) { ctx.fillRect(x, dy - 14, 5, 14 - o); ctx.fillRect(x, dy + o, 5, 14 - o); }
    const warn = P.bip > 0 && Math.floor(t * 8) % 2;
    ctx.fillStyle = warn ? '#F8B800' : open && Math.floor(t * 4) % 2 ? '#3AD86A' : '#E83A2A'; ctx.fillRect(a + 3, dy - 1, 1, 2); ctx.fillRect(b - 4, dy - 1, 1, 2);
  }
  if (K.warm) { ctx.fillStyle = K.warm; ctx.fillRect(a + 5, B(HUD), b - a - 10, 320); }
  if (!open) linePlan(P, L);
}
export const seatLook = () => LOOKS[lookOf(game.run.legs[game.run.leg].line)];
// Barres de maintien, au-dessus des voyageurs (métro)
export function drawBars() {
  const P = game.phase, W = P.wg; if (!W.metro) return;
  const K = seatLook(); ctx.save(); ctx.globalAlpha = .75; ctx.fillStyle = K.bar;
  for (const [y0, y1] of [[62, 134], [166, 244]]) for (const x of [B(W.aisle[0]) - 6, B(W.aisle[1]) + 5]) { ctx.fillRect(x, y0, 1, y1 - y0); ctx.fillRect(x - 1, y0, 3, 1); ctx.fillRect(x - 1, y1, 3, 1); }
  ctx.restore();
}
