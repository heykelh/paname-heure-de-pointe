// ============================================================
//  HUD (barre du haut, 180×36 pixels)
//  À gauche : le grand « S » de la sérénité + sa jauge (ou le « M » de la
//             malveillance en DarkSide), pièces, héroïsme, ligne, chrono,
//             et les effets actifs (Pardon, bulle, feuille, arme, ticket).
//  À droite : la carte de notification : le personnage en portrait
//             (de la tête aux épaules), son nom et sa réplique.
//             Quand il ne se passe rien : l'objectif en cours.
// ============================================================
import { CFG } from '../config.js';
import { ctx } from '../core/canvas.js';
import { game } from '../core/state.js';
import { ST, dirShort, lineName } from '../data/network.js';
import { modeName, tr } from '../i18n/i18n.js';
import { drawSmall, drawTiny, smallWrap, tinyW } from './font.js';
import { body, drawEnt, ENAMEL, lineBadge, playerKey, SP } from './sprites.js';
import { crisp, txt } from './text.js';

export const HUD_PX = 36;
const hud = { ghost: 100, ghostWait: 0, last: 100, heal: 0, run: null };
const DARK_BG = '#2A0A18';

/* ---------- Le grand « S » (ou « M » en DarkSide), 11×11 ---------- */
const LETTERS = {
  S: ['.#####.', '##...##', '##.....', '.#####.', '.....##', '##...##', '.#####.'],
  M: ['##...##', '###.###', '##.#.##', '##.#.##', '##...##', '##...##', '##...##']
};
function bigLetter(x, y, letter, val, t, dark) {
  const col = dark ? (val > 66 ? '#F83878' : val > 33 ? '#C84898' : '#8C5AA8') : val > 50 ? '#2FD0A8' : val > 25 ? '#F2C230' : '#E83A2A';
  const blink = !dark && val <= 25 && Math.floor(t * 6) % 2;
  ctx.fillStyle = '#000'; ctx.fillRect(x, y, 11, 11);
  ctx.fillStyle = blink ? '#F8F8F8' : col; ctx.fillRect(x + 1, y + 1, 9, 9);
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 1, y + 1, 9, 1);
  ctx.fillStyle = '#000';
  LETTERS[letter].forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') ctx.fillRect(x + 2 + i, y + 2 + j, 1, 1); });
}

/* ---------- Jauge lisse et arrondie (sérénité ou malveillance) ---------- */
function gauge(x, y, w, h, val, dt, t, dark) {
  if (val < hud.last - .01) hud.ghostWait = .35;
  if (val > hud.last + .3) hud.heal = .4;
  hud.last = val;
  if (val >= hud.ghost) hud.ghost = val; else if ((hud.ghostWait -= dt) <= 0) hud.ghost = Math.max(val, hud.ghost - 30 * dt);
  hud.heal = Math.max(0, hud.heal - dt);
  const pal = dark ? ['#C83878', '#F878B8', '#801848'] : val > 50 ? ['#2FD0A8', '#8AF8D8', '#17907A'] : val > 25 ? ['#F2C230', '#F8E890', '#B08410'] : ['#E83A2A', '#F89880', '#981808'];
  const low = !dark && val <= 25 && Math.floor(t * 6) % 2;
  ctx.fillStyle = '#000'; ctx.fillRect(x + 1, y, w - 2, h); ctx.fillRect(x, y + 1, w, h - 2);
  ctx.fillStyle = '#0B1026'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  const iw = w - 2, ih = h - 2, fill = Math.round(iw * val / 100), ghost = Math.round(iw * hud.ghost / 100);
  if (ghost > fill) { ctx.fillStyle = '#F8F8F8'; ctx.fillRect(x + 1 + fill, y + 1, ghost - fill, ih); }
  if (fill > 0) {
    ctx.fillStyle = low ? pal[1] : pal[0]; ctx.fillRect(x + 1, y + 1, fill, ih);
    ctx.fillStyle = pal[1]; ctx.fillRect(x + 1, y + 1, fill, 1); ctx.fillRect(x + 2, y + 2, Math.max(0, fill - 2), 1);
    ctx.fillStyle = pal[2]; ctx.fillRect(x + 1, y + ih, fill, 1);
    const sh = Math.floor((t * 40) % (iw + 20)) - 10;
    if (sh > 0 && sh < fill - 2) { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + 1 + sh, y + 2, 2, 1); }
    if (hud.heal > 0) { ctx.fillStyle = '#F8F8F8'; ctx.fillRect(x + fill - 1, y + 1, 2, ih); }
    if (dark && val >= 100 && Math.floor(t * 10) % 2) { ctx.fillStyle = '#F8F8F8'; ctx.fillRect(x + 1, y + 1, fill, 1); }
  }
  ctx.fillStyle = 'rgba(0,0,0,.35)'; for (const k of [.25, .5, .75]) ctx.fillRect(x + 1 + Math.round(iw * k), y + ih, 1, 1);
}

/* ---------- Effets actifs ---------- */
function effects(x, y, pl, run, t) {
  const list = [];
  if (pl.pardon > 0) list.push([SP.handsMini, pl.pardon / CFG.pardon.duration, '#F8D878', pl.pardon]);
  if (pl.aura > 0) list.push([SP.bubbleMini, pl.aura / CFG.aura.duration, '#7FE0F8', pl.aura]);
  if (pl.boost > 0) list.push([SP.leaf, pl.boost / CFG.leaf.duration, '#58D854', pl.boost]);
  if (pl.karcher > 0) list.push([SP.karcher, pl.karcher / CFG.caca.karcher, '#7FE0F8', pl.karcher]);
  if (pl.pince > 0) list.push([SP.pince, pl.pince / CFG.caca.pince, '#D8A060', pl.pince]);
  if (pl.weapon) list.push([pl.weapon.type === 'baguette' ? SP.baguette : SP.parapluie, pl.weapon.t / CFG.weapon.duration, '#F8A050', pl.weapon.t]);
  if (pl.frenzy > 0) list.push([null, pl.frenzy / CFG.dark.frenzy, '#F83878', pl.frenzy]);
  if (run.ticket && list.length < 2) list.push([SP.ticket, 1, '#8C4FBF', 99]);
  list.slice(0, 2).forEach(([img, k, col, left], i) => {
    const px = x + i * 22;
    if (left < 2 && Math.floor(t * 8) % 2) return;
    if (img) ctx.drawImage(img, px, y + Math.max(0, Math.floor((8 - img.height) / 2)), Math.min(img.width, 8), Math.min(img.height, 8));
    else drawTiny(ctx, '!!', px + 1, y + 1, '#F83878');
    ctx.fillStyle = '#000'; ctx.fillRect(px + 9, y + 2, 12, 4);
    ctx.fillStyle = col; ctx.fillRect(px + 10, y + 3, Math.max(1, Math.round(10 * Math.min(1, k))), 2);
  });
  return list.length;
}

/* ---------- Carte de notification ---------- */
function objective() {
  const P = game.phase, run = game.run, leg = run.legs[run.leg];
  const lineTxt = lineName(leg.line) + ' > ' + dirShort(leg);
  if (run.darkOn) return [tr('hud.darkGoal'), P.kind === 2 ? tr('hud.next', { s: P.nextStop || '' }) : ST[run.to].n];   // le lieu en titre, la ligne dessous : tout tient dans la carte
  if (P.kind === 1) return P.gatePassed === false ? [tr('hud.gates'), lineTxt] : [tr('plaque.quai') + ' ' + dirShort(leg), lineTxt];
  if (P.kind === 2) return [P.station || P.nextStop || '', (P.station ? '' : tr('hud.nextT') + ' ') + lineTxt];
  return [tr('hud.goExit', { s: '' }).trim(), ST[run.to].n];
}
// Portrait « de la tête aux épaules » : le haut du sprite, agrandi ×2
const bustCv = document.createElement('canvas'); bustCv.width = 13; bustCv.height = 14;
const bustG = bustCv.getContext('2d');
function bust(e, t, x, y) {
  bustG.clearRect(0, 0, 13, 14);
  if (e === 'player') bustG.drawImage(body(playerKey(t), undefined, 0), 0, 1);
  else if (['enfant', 'rat', 'pigeon', 'epi', 'chien', 'bombardier', 'caca', 'crotte', 'fiente'].includes(e.type)) drawEnt(bustG, e, t, 6, e.type === 'enfant' ? 9 : 8);
  else drawEnt(bustG, e, t, 6, 13);
  ctx.drawImage(bustCv, x, y, 26, 28);
}
function card(x, y, w, h, t, dark) {
  const N = game.notes, n = N.cur;
  const fresh = n && n.t < .18;
  ctx.fillStyle = fresh ? n.col : '#F8F8F8'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = dark ? '#1A0610' : '#0B1026'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  // portrait
  const ax = x + 2, ay = y + 2, aw = 26, ah = h - 4;
  ctx.fillStyle = n ? (dark ? '#5A1A38' : '#3A4A80') : dark ? '#3A0A20' : '#1D2A5C'; ctx.fillRect(ax, ay, aw, ah);
  ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.fillRect(ax, ay + ah - 8, aw, 8);
  ctx.save(); ctx.beginPath(); ctx.rect(ax, ay, aw, ah); ctx.clip();
  if (n && n.ent) bust(n.ent, t, ax, ay + 1);
  else if (n && n.icon) icon(n.icon, ax + aw / 2, ay + ah / 2, t);
  else bust('player', t, ax, ay + 1);
  ctx.restore();
  // textes (police 5×7 : 4 lignes)
  const tx = ax + aw + 3, tw = x + w - tx - 2;
  let title, sub, col;
  if (n) { title = n.title; sub = n.sub; col = n.col; } else { [title, sub] = objective(); col = dark ? '#F878B8' : '#F8D878'; }
  const tl = smallWrap(title, tw).slice(0, 2), sl = smallWrap(sub, tw).slice(0, 4 - tl.length);
  if (sl.length && smallWrap(sub, tw).length > sl.length) sl[sl.length - 1] = sl[sl.length - 1].replace(/.{0,2}$/, '..');
  tl.forEach((l, i) => drawSmall(ctx, l, tx, y + 1 + i * 8, col, 'left', null));
  sl.forEach((l, i) => drawSmall(ctx, l, tx, y + 1 + (tl.length + i) * 8, n ? '#F8F8F8' : '#9CA8D0', 'left', null));
  if (n) {
    const lim = N.queue.length ? CFG.notify.min : CFG.notify.time;
    ctx.fillStyle = n.col; ctx.fillRect(x + 1, y + h - 1, Math.round((w - 2) * Math.max(0, 1 - n.t / lim)), 1);
    for (let i = 0; i < N.queue.length; i++) { ctx.fillStyle = '#F8F8F8'; ctx.fillRect(x + w - 3 - i * 3, y + 1, 2, 1); }
  }
}
// Icônes d'objets et de situations (agrandies ×2 quand elles sont petites)
function icon(name, x, y, t) {
  const draw = (img, k = 2) => ctx.drawImage(img, Math.round(x - img.width * k / 2), Math.round(y - img.height * k / 2), img.width * k, img.height * k);
  switch (name) {
    case 'leaf': return draw(SP.leaf);
    case 'hands': return draw(SP.hands[Math.floor(t * 8) % 2]);
    case 'bubble': return draw(SP.bubble);
    case 'gel': return draw(SP.gel);
    case 'pq': return draw(SP.pq);
    case 'coin': return draw(SP.coin[Math.floor(t * 5) % 2]);
    case 'hero': return draw(SP.hstar);
    case 'parapluie': return draw(SP.parapluie);
    case 'baguette': return draw(SP.baguette);
    case 'ticketItem': return draw(SP.ticket);
    case 'caca': return draw(SP.poop);
    case 'colombin': return ctx.drawImage(SP.poopFace, Math.round(x - 11), Math.round(y - 12), 22, 22);
    case 'karcher': return draw(SP.karcher);
    case 'pince': return draw(SP.pince);
    case 'incident': { const c = Math.floor(t * 4) % 2 ? '#F83800' : '#F8D878'; ctx.fillStyle = '#000'; ctx.fillRect(x - 9, y - 9, 18, 18); ctx.fillStyle = c; ctx.fillRect(x - 8, y - 8, 16, 16); drawSmall(ctx, '!', x, y - 3, '#000000', 'center', null); return; }
    case 'sax': ctx.fillStyle = '#F8B800'; ctx.fillRect(x - 2, y - 10, 3, 14); ctx.fillRect(x - 6, y + 2, 7, 3); ctx.fillRect(x - 8, y - 1, 3, 5); ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 7, 1, 1); ctx.fillRect(x - 1, y - 4, 1, 1); ctx.fillRect(x - 1, y - 1, 1, 1);
      ctx.fillStyle = '#F8D878'; ctx.fillRect(x + 5, y - 11 + Math.floor(t * 4) % 2, 1, 4); return;
    case 'rage': { const c = Math.floor(t * 8) % 2 ? '#F83878' : '#F8F8F8'; ctx.fillStyle = c; ctx.fillRect(x - 6, y - 6, 3, 8); ctx.fillRect(x + 3, y - 6, 3, 8); ctx.fillRect(x - 1, y - 9, 2, 6); ctx.fillRect(x - 6, y + 5, 12, 2); return; }
    case 'seat': ctx.fillStyle = '#000'; ctx.fillRect(x - 8, y - 7, 16, 15); ctx.fillStyle = '#2B3E8C'; ctx.fillRect(x - 7, y - 6, 14, 13); ctx.fillStyle = '#4A5EB0'; ctx.fillRect(x - 7, y - 6, 14, 3); ctx.fillStyle = '#E2007A'; ctx.fillRect(x - 3, y, 2, 2); ctx.fillStyle = '#00A88F'; ctx.fillRect(x + 3, y + 3, 2, 2); return;
    case 'ticket': ctx.fillStyle = '#000'; ctx.fillRect(x - 9, y - 6, 18, 12); ctx.fillStyle = '#F8E8B0'; ctx.fillRect(x - 8, y - 5, 16, 10); ctx.fillStyle = '#8C4FBF'; ctx.fillRect(x - 8, y - 5, 16, 3); ctx.fillStyle = '#000'; ctx.fillRect(x - 5, y + 1, 10, 1); return;
    case 'brake': drawSmall(ctx, '!', x, y - 4, Math.floor(t * 8) % 2 ? '#F87858' : '#F8D878', 'center'); ctx.fillStyle = '#F8D878'; ctx.fillRect(x - 8, y + 6, 16, 1); return;
    case 'station': ctx.fillStyle = '#000'; ctx.fillRect(x - 9, y - 7, 18, 14); ctx.fillStyle = ENAMEL; ctx.fillRect(x - 8, y - 6, 16, 12); ctx.fillStyle = '#F8F8F8'; ctx.fillRect(x - 6, y - 2, 12, 1); ctx.fillRect(x - 6, y + 1, 8, 1); return;
  }
}

/* ---------- Le HUD complet ---------- */
export function drawHUD(dt, t) {
  const run = game.run, P = game.phase, pl = P.pl, dark = run.darkOn;
  if (hud.run !== run) Object.assign(hud, { ghost: run.ser, last: run.ser, heal: 0, run });   // nouvelle course
  ctx.fillStyle = dark ? DARK_BG : ENAMEL; ctx.fillRect(0, 0, 180, HUD_PX - 1);
  ctx.fillStyle = dark ? '#F83878' : '#F8F8F8'; ctx.fillRect(0, HUD_PX - 1, 180, 1);
  ctx.fillStyle = '#000'; ctx.fillRect(0, HUD_PX, 180, 1);
  // ligne 1 : le grand S (ou M) + la jauge + le pourcentage
  const val = dark ? run.mal : run.ser;
  bigLetter(2, 1, dark ? 'M' : 'S', val, t, dark);
  gauge(15, 2, 46, 9, val, dt, t, dark);
  drawTiny(ctx, Math.ceil(val) + '%', 77, 4, dark ? '#F878B8' : val > 25 ? '#F8F8F8' : '#F87858', 'right');
  // ligne 2 : pièces, héroïsme, ligne
  ctx.drawImage(SP.coin[0], 2, 15); txt(String(Math.min(999, run.coins)).padStart(3, '0'), 10, 14);
  ctx.drawImage(SP.hstar, 36, 14); txt(String(Math.min(99, run.hero)).padStart(2, '0'), 45, 14);
  const L = run.legs[run.leg].line;
  lineBadge(ctx, L, 70, 18);   // ronde pour le métro, carrée pour le RER
  // ligne 3 : chrono du wagon (ou phase) + effets actifs, sinon le mode
  if (P.kind === 2) txt(String(Math.max(0, Math.ceil(P.timer))).padStart(2, '0'), 2, 26, P.timer < 6 ? '#F2C230' : '#F8F8F8');
  else ctx.drawImage(crisp('P' + P.kind, '#8C9AC8'), 2, 26);
  if (!effects(22, 26, pl, run, t)) {
    const label = dark ? 'DARKSIDE' : modeName(run.mode);
    drawTiny(ctx, tinyW(label) > 54 ? label.slice(0, 12) : label, 22, 28, dark ? '#F83878' : '#8C9AC8', 'left', null);
  }
  // carte de droite
  card(79, 1, 100, 33, t, dark);
}
