// ============================================================
//  PHASE 2 — LE WAGON : places, strapontins, foule debout,
//  arrêts en station (les gens descendent et montent PAR LES PORTES,
//  et circulent par l'allée centrale), freinages, incidents,
//  dame à la canne et femme enceinte qui demandent votre place.
//
//  Plan du wagon (unités logiques), deux gabarits (WG) :
//    RER   : sièges x 62–114 et 246–298, allée au milieu, portes à x 44 et 316
//    métro : plus étroit, sièges x 76–124 et 236–284, portes à x 58 et 302
//    portes (vestibules sans sièges) à y = 92, 300, 520
// ============================================================
import { Snd } from '../audio/audio.js';
import { CFG } from '../config.js';
import { game } from '../core/state.js';
import { any, chance, clamp, HUD, rnd, rndi, shuffle } from '../core/utils.js';
import { isMetro, LINES, ST, stationsBetween } from '../data/network.js';
import THEME from '../theme/index.js';
import { charName, tr, trPair } from '../i18n/i18n.js';
import { input } from '../input.js';
import { haptic } from '../platform/native.js';
import { LIGHT_DEB } from '../render/sprites.js';
import { openChoice } from './choice.js';
import { darkSpawn } from './dark.js';
import { addEnt, eventOf, hurt, modeOf } from './entities.js';
import { planWagonIncident, updateWagonIncident } from './incidents.js';
import { notify } from './notify.js';
import { phaseDone } from './run.js';

export const DOORS = [92, 300, 520];   // position des portes (y logique)
// doorX : là où l'on monte et descend · aisle : bords de l'allée · inX : juste à l'intérieur des portes
// x0, x1 : bords pour le joueur · npc0, npc1 : bords pour la foule · px0, px1 : caisse, en pixels
const WG = {
  rer:   { metro: false, x0: 54, x1: 306, npc0: 124, npc1: 236, doorX: [44, 316], aisle: [128, 232], inX: [70, 290], seats: [62, 88, 246, 272], sw: 26, strap: [64, 276], px0: 25, px1: 155 },
  metro: { metro: true, x0: 66, x1: 294, npc0: 134, npc1: 226, doorX: [58, 302], aisle: [138, 222], inX: [84, 276], seats: [76, 100, 236, 260], sw: 24, strap: [78, 262], px0: 32, px1: 148 }
};
const G = () => (game.phase && game.phase.wg) || WG.rer;

/* ---------- Bandeau d'annonces défilant (toutes phases) ---------- */
export function nextTick() {
  const P = game.phase, run = game.run;
  if (!P.tickQ || !P.tickQ.length) {
    let list = run && run.darkOn ? tr('tick.dark') : tr('tick.' + P.kind);
    if (run && ['greve', 'pandemie', 'caca'].includes(run.mode)) list = list.concat(tr('tick.' + run.mode));
    if (run && run.event !== 'calme') list = list.concat([tr('tick.event.' + run.event)]);
    P.tickQ = shuffle(list);
  }
  P.tick = { msg: P.tickQ.shift(), x: 182, w: 999 };
}
export function announce(msg) { const P = game.phase; P.tickQ = P.tickQ || []; P.tick = { msg, x: 182, w: 999 }; Snd.play('chime'); }
export function updateTicker(dt) { const P = game.phase; if (!P.tick) nextTick(); P.tick.x -= 42 * dt; if (P.tick.x < -P.tick.w - 20) nextTick(); }

/* ---------- Chemins : on passe par l'allée et par les portes, jamais à travers les sièges ---------- */
const nearestDoorY = y => DOORS.reduce((a, b) => Math.abs(b - y) < Math.abs(a - y) ? b : a);
const inAisle = x => x > G().aisle[0] - 4 && x < G().aisle[1] + 4;
const inVestibule = y => DOORS.some(d => Math.abs(d - y) < 24);
// Rejoindre l'allée depuis n'importe où (un siège, un vestibule…)
function toAisle(e) { return inAisle(e.x) || inVestibule(e.y) ? [] : [{ x: e.x < 180 ? G().aisle[0] : G().aisle[1], y: e.y }]; }
// Chemin jusqu'à la sortie (porte la plus proche, côté le plus proche)
export function pathTo(e, where) {
  const dy = nearestDoorY(e.y), side = e.x < 180 ? 0 : 1, { aisle: AISLE, inX: IN_X, doorX: DOOR_X } = G();
  return toAisle(e).concat([{ x: clamp(e.x, AISLE[0], AISLE[1]), y: dy }, { x: IN_X[side], y: dy }, { x: DOOR_X[side] + (side ? 14 : -14), y: dy }]);
}
// Chemin jusqu'à un siège : allée → hauteur du siège → siège
export function seatPath(e, s) {
  const AISLE = G().aisle, cx = s.x + s.w / 2, cy = s.y + s.h / 2, ax = cx < 180 ? AISLE[0] : AISLE[1];
  const start = toAisle(e);
  if (s.strap) return start.concat([{ x: clamp(e.x, AISLE[0], AISLE[1]), y: cy }, { x: cx, y: cy }]);
  return start.concat([{ x: ax, y: e.y }, { x: ax, y: cy }, { x: cx, y: cy }]);
}

function freeSpot(minD) {
  const P = game.phase, { aisle: AISLE, inX } = G();
  for (let i = 0; i < 40; i++) {
    const dz = Math.random() < .45, dy = any(DOORS);
    const x = dz ? rnd(inX[0] + 10, inX[1] - 10) : rnd(AISLE[0] - 4, AISLE[1] + 4), y = dz ? dy + rnd(-22, 22) : rnd(HUD + 30, 600);
    if (Math.hypot(x - P.pl.x, y - P.pl.y) < 46) continue;
    if (P.ents.every(e => Math.hypot(e.x - x, e.y - y) > minD)) return [x, y];
  }
  return null;
}
function addStander(x, y, v) {
  const e = addEnt('debout', x, y);
  e.v = v ?? any(LIGHT_DEB); e.ph = rnd(0, 6);
  return e;
}
const debPal = () => 'deb' + Math.floor(Math.random() * 8);
function seatMask() { const M = modeOf(); return M.mask && chance(M.mask) ? (chance(.3) ? 'nose' : 'on') : null; }

export function buildWagon(leg) {
  const P = game.phase, C = CFG.wagon, M = modeOf(), metro = isMetro(leg.line), rame = LINES[leg.line].rame || {};
  P.wg = { ...(metro ? WG.metro : WG.rer), pneus: !!rame.pneus, inter: !!rame.intercirculation };
  P.standers = Math.round(M.standers * (metro ? CFG.metro.crowd : 1));   // métro plus étroit : moins de monde debout
  // Trajets longs : 5 arrêts joués au maximum, répartis sur le parcours, terminus de l'étape toujours inclus
  const names = stationsBetween(leg), n = names.length, played = Math.min(n, CFG.maxStops);
  P.plays = Array.from({ length: played }, (_, k) => { const i = Math.round((k + 1) * n / played); return { i, name: names[i - 1] }; });
  // Durée du trajet : proportionnelle au nombre de stations (moins de stations = moins d'attente)
  P.timer = P.timerMax = clamp(C.baseTime + played * C.timePerStop, C.minTime, C.maxTime) * M.wagonMul;
  P.seats = []; P.pl.x = 128; P.pl.y = 520;
  // carrés de 4 sièges de chaque côté
  [132, 196, 340, 404, 560].forEach(y0 => [y0, y0 + 24].forEach(y => P.wg.seats.forEach((x, k) => P.seats.push({ x, y, w: P.wg.sw, h: 24, occ: true, pal: debPal(), mask: seatMask(), aisle: k === 1 || k === 2 }))));
  // strapontins près des portes
  const [sl, sr] = P.wg.strap;
  DOORS.forEach(dy => [[sl, dy - 30], [sl, dy + 16], [sr, dy - 30], [sr, dy + 16]].forEach(([x, y]) => { if (y > HUD + 20 && y < 600) P.seats.push({ x, y, w: 20, h: 14, occ: Math.random() < .6, pal: debPal(), mask: seatMask(), strap: true }); }));
  shuffle(P.seats.filter(s => s.aisle)).slice(0, M.freeSeats).forEach(s => s.occ = false);
  [[180, 92], [180, 300], [180, 520], [180, 196], [180, 404]].forEach(([x, y]) => addEnt('rambarde', x, y));
  for (let i = 0; i < P.standers; i++) { const p = freeSpot(26); if (p) addStander(p[0], p[1]); }
  let extra = ['tchipeur', 'enfant', 'voleur'];
  if (game.run.mode === 'greve') extra.push('manifestant', 'encombrant');
  if (game.run.mode === 'pandemie') extra.push('tousseur', 'tousseur');
  if (game.run.mode === 'caca') extra = ['lanceur', 'lanceur', 'shlagg_ultime'].slice(0, M.wagonThrowers || 3);
  if (game.run.mode === 'tuto') extra = [];
  if (chance(.35) && !M.tuto) extra.push(any(['wesh', 'jeanceles', 'shlagg_casquette', 'sixseven']));
  extra.forEach(k => { const p = freeSpot(24); if (p) addEnt(k, p[0], p[1]); });
  for (let i = 0; i < (M.wagonZombies || 0); i++) { const p = freeSpot(30); if (p) addEnt('zombie', p[0], p[1]); }
  if (!M.tuto) addEnt('artiste', P.wg.aisle[1] - 2, 318);
  for (let i = 0; i < 5; i++) { const p = freeSpot(14); if (p) addEnt('piece', p[0], p[1]); }
  if (M.items.length) { const p = freeSpot(14); if (p) addEnt(any(M.items), p[0], p[1]); }
  P.stopNames = P.plays.map(s => s.name);
  P.stopAt = P.plays.slice(0, -1).map((s, k) => ({ t: P.timerMax * (1 - (k + 1) / played), name: s.name }));
  P.nextStop = P.stopNames[0] || ST[leg.to].n;
  P.skips = P.plays.map((s, k) => names.slice(k ? P.plays[k - 1].i : 0, s.i - 1));   // stations passées sans arrêt joué
  // Où en est le train ? repères [chrono, position dans le parcours] ; il ne bouge pas pendant les arrêts
  P.marks = [[P.timerMax, 0]]; P.stopAt.forEach((s, k) => P.marks.push([s.t, P.plays[k].i], [s.t - C.doorTime, P.plays[k].i])); P.marks.push([0, n]);
  P.path = [leg.from, ...leg.path]; P.at = 0; P.v = 0; P.goT = 0; P.dist = 0; P.lean = 0; P.dehors = outsideAt(leg.line, P.path, 0);
  // Ceux qui viendront demander votre place
  const A = CFG.asker;
  P.askers = M.tuto ? [] : [{ type: 'dame', at: A.dameAt }];
  if (!M.tuto && chance(A.enceinteChance) && P.timerMax > 22) P.askers.push({ type: 'enceinte', at: rnd(...A.enceinteAt) });
  P.brakeT = rnd(5, 8); P.strapT = 3; P.doorsOpen = 0; P.boardQ = []; P.station = null; P.halt = 0;
  P.tickQ = []; P.tick = { msg: tr('tick.next', { s: P.nextStop }) + skipMsg(0) + tr('tick.2')[0], x: 182, w: 999 };
  planWagonIncident(P);
  if (M.wagonZombies) setTimeout(() => { if (game.phase === P) { const z = P.ents.find(e => e.type === 'zombie'); const [t, s] = trPair('n.zombieWagon'); notify(t, s, { ent: z, col: 'green' }); } }, 1500);
}

const skipMsg = k => { const P = game.phase, s = P.skips && P.skips[k]; return s && s.length ? tr('tick.skip', { s: s.join(', ') }) : ''; };

/* ---------- Le train roule : accélération, croisière, freinage ; et ce qu'on voit dehors ---------- */
// 'tunnel', 'air' (métro aérien) ou 'seine' selon la position p dans le parcours
function outsideAt(line, path, p) {
  const runs = (THEME.network.aerien || {})[line]; if (!runs) return 'tunnel';
  const i = Math.min(path.length - 1, Math.floor(p)), a = path[i], b = path[Math.min(path.length - 1, i + 1)], q = p - i, F = THEME.network.fleuve || [];
  if (F.includes(a) && F.includes(b) && a !== b) return q > .12 && q < .88 ? 'seine' : 'air';
  if (runs.some(r => r.includes(a) && r.includes(b))) return 'air';
  const near = q < .3 ? a : q > .7 ? b : null;   // juste avant et juste après une station aérienne
  return near && runs.some(r => r.includes(near)) ? 'air' : 'tunnel';
}
function drive(dt, halted) {
  const P = game.phase, next = P.stopAt.length ? P.stopAt[0].t : 0, left = P.timer - next, was = P.v;
  P.goT = P.doorsOpen > 0 || halted ? 0 : P.goT + dt;
  const want = P.doorsOpen > 0 || halted ? 0 : Math.max(.06, Math.min(1, P.goT / 2.6, left / 2.2));
  P.v += clamp(want - P.v, -dt * (halted ? 1.6 : .8), dt * .6);
  if (P.doorsOpen > 0) P.v = 0;
  P.dist += P.v * 260 * dt;
  const acc = (P.v - was) / Math.max(dt, .001);
  P.lean += ((acc < -.12 ? -2 : acc > .12 ? 1 : 0) - P.lean) * Math.min(1, dt * 6);   // la foule penche au freinage
  let k = 0; while (k < P.marks.length - 2 && P.timer <= P.marks[k + 1][0]) k++;
  const [t0, i0] = P.marks[k], [t1, i1] = P.marks[k + 1];
  P.at = t0 > t1 ? i0 + (i1 - i0) * clamp((t0 - P.timer) / (t0 - t1), 0, 1) : i0;
  P.dehors = outsideAt(game.run.legs[game.run.leg].line, P.path, P.at);
}

/* ---------- Arrêt en station : ça descend, ça monte, ça pousse ---------- */
function doStop(name) {
  const P = game.phase, C = CFG.wagon, M = modeOf(), pl = P.pl;
  P.doorsOpen = C.doorTime; P.station = name; Snd.play('doorsOpen'); haptic('light');
  P.tick = { msg: tr('tick.station', { s: name }) + tr('tick.2')[0], x: 182, w: 999 };
  const [t, sub] = trPair('n.station', { s: name });
  notify(t, sub, { icon: 'station', col: 'gold', key: 'station' });
  // 1) des voyageurs debout descendent : par l'allée, puis la porte la plus proche
  shuffle(P.ents.filter(e => e.type === 'debout' && !e.path && !e.lying)).slice(0, rndi(2, 4)).forEach(e => { e.path = pathTo(e, 'door'); e.leave = true; e.calm = true; e.sp = rnd(60, 75); });
  // 2) des voyageurs assis se lèvent : ils sortent par l'allée, leur place se libère (elle clignote)
  shuffle(P.seats.filter(s => s.occ && !s.dame && s !== pl.seat)).filter(() => chance(C.seatLeaveChance)).slice(0, 3).forEach(s => {
    s.occ = false; s.freed = 1.5;
    const e = addStander(s.x + s.w / 2, s.y + s.h / 2, +s.pal.slice(3)); e.mask = s.mask;
    e.path = pathTo(e, 'door'); e.leave = true; e.calm = true; e.sp = rnd(55, 70);   // voyageur neutre : il ne gêne pas
  });
  // 3) d'autres montent par les portes, un peu plus tard (certains foncent sur les places libres)
  const n = Math.round(rndi(3, 6) * P.standers / 22);
  for (let i = 0; i < n; i++) P.boardQ.push(rnd(.5, C.doorTime - 1.2));
  P.boardQ.sort((a, b) => a - b);
}
function board() {
  const P = game.phase, C = CFG.wagon, side = chance(.5) ? 0 : 1, dy = any(DOORS), { aisle: AISLE, inX: IN_X, doorX: DOOR_X } = G();
  const e = addStander(DOOR_X[side] + (side ? 14 : -14), dy + rnd(-10, 10));
  e.mask = seatMask() || undefined; e.sp = rnd(62, 80); e.board = true; e.calm = true;
  const entry = [{ x: IN_X[side], y: e.y }, { x: 180 + rnd(-14, 14), y: dy }];
  const free = P.seats.filter(s => !s.occ && !s.claim && s !== P.pl.seat);
  if (free.length && chance(C.boardSeatChance)) {   // il a vu une place : il fonce (par l'allée)
    const s = free.reduce((a, b) => Math.abs(b.y - e.y) < Math.abs(a.y - e.y) ? b : a);
    s.claim = e; e.seatT = s; e.sp = 95;
    e.path = entry.concat(seatPath({ x: 180, y: dy }, s));
  } else {
    const p = freeSpot(22) || [180, dy];
    e.path = entry.concat(inVestibule(p[1]) ? [{ x: p[0], y: p[1] }] : [{ x: 180, y: p[1] }, { x: clamp(p[0], AISLE[0], AISLE[1]), y: p[1] }]);
  }
}
// Déplacement des voyageurs qui suivent un chemin (montée, descente, dame qui va s'asseoir…)
export function moveWalker(e, dt) {
  const P = game.phase, wp = e.path[0];
  if (wp) {
    const dx = wp.x - e.x, dy = wp.y - e.y, d = Math.hypot(dx, dy);
    if (d > 2) { const st = Math.min(d, e.sp * dt); e.x += dx / d * st; e.y += dy / d * st; e.vx = dx; return; }
    e.path.shift();
    if (e.path.length) return;
  }
  e.path = null;
  if (e.leave) { e.dead = true; return; }
  if (e.seatT) {
    const s = e.seatT; s.claim = null; e.seatT = null;
    if (!s.occ && P.pl.seat !== s) {
      s.occ = true; e.dead = true; s.mask = e.mask;
      if (e.type === 'debout') s.pal = 'deb' + e.v; else { s.pal = e.type; s.skin = e.skin; s.dame = true; }
      if (e.type === 'debout' && Math.hypot(P.pl.x - e.x, P.pl.y - e.y) < 110) { game.run.st.seatsStolen++; Snd.play('stolen'); const [t, sub] = trPair('n.stolenSeat'); notify(t, sub, { ent: e, col: 'red', key: 'stolen' }); }
      return;
    }
    if (e.type !== 'debout') { e.path = pathTo(e, 'door'); e.leave = true; return; }   // place prise entre-temps : elle s'en va
  }
  e.board = false;
}

/* ---------- Dame à la canne et femme enceinte : elles viennent vers votre siège ---------- */
function updateAskers(dt) {
  const P = game.phase, pl = P.pl, t = P.timerMax - P.timer, { aisle: AISLE, inX: IN_X } = G();
  for (const a of P.askers) if (!a.spawned && t >= a.at && !P.ents.some(e => (e.type === 'dame' || e.type === 'enceinte') && !e.done)) {
    a.spawned = true;
    const dy = nearestDoorY(pl.y), side = chance(.5) ? 0 : 1, e = addEnt(a.type, IN_X[side], dy);   // elle monte par la porte la plus proche de vous
    e.k = 0; e.wx = 180; e.wy = dy;
  }
  for (const e of P.ents) {
    if ((e.type !== 'dame' && e.type !== 'enceinte') || e.done || e.path) continue;
    let tx, ty;
    if (pl.seat) { tx = pl.seat.x < 180 ? AISLE[0] + 2 : AISLE[1] - 2; ty = pl.seat.y + pl.seat.h / 2; }
    else { if ((e.k -= dt) <= 0) { e.k = 2.5; e.wx = rnd(AISLE[0] + 6, AISLE[1] - 6); e.wy = rnd(HUD + 50, 560); } tx = e.wx; ty = e.wy; }
    // dans l'allée : on rejoint d'abord la bonne hauteur, puis le bord de l'allée
    const goY = Math.abs(ty - e.y) > 3, mx = goY ? clamp(e.x, AISLE[0], AISLE[1]) : tx;
    const dx = mx - e.x, dy = (goY ? ty : e.y) - e.y, d = Math.hypot(dx, dy);
    if (d > 1.5) { e.x += dx / d * 34 * dt; e.y += dy / d * 34 * dt; }
    e.vx = 0; e.vy = 0;
  }
}

export function updateWagon(dt) {
  const P = game.phase, run = game.run, pl = P.pl, C = CFG.wagon, M = modeOf(), AISLE = G().aisle;
  // Incident en cours ? Le train est à l'arrêt : le chrono ne bouge plus
  const halted = updateWagonIncident(dt);
  if (!halted) P.timer -= dt;
  drive(dt, halted);
  P.bip = Math.max(0, (P.bip || 0) - dt);
  if (P.doorsOpen > 0) {
    P.doorsOpen -= dt;
    if (P.wg.metro && P.doorsOpen <= 1.1 && !(P.bip > 0)) { P.bip = 1.2; Snd.play('sonnerie'); }   // sonnerie de fermeture
    while (P.boardQ.length && C.doorTime - P.doorsOpen >= P.boardQ[0]) { P.boardQ.shift(); board(); }
    if (P.doorsOpen <= 0) {
      P.doorsOpen = 0; P.boardQ = []; Snd.play('doorsClose');
      const k = P.stopNames.indexOf(P.station); P.nextStop = P.stopNames[k + 1] || P.nextStop; P.station = null;
      announce(tr('tick.next', { s: P.nextStop }) + skipMsg(k + 1) + tr('tick.2')[Math.floor(Math.random() * 4)]);
    }
  }
  P.seats.forEach(s => { if (s.freed > 0) s.freed -= dt; });
  if (P.stopAt.length && P.timer <= P.stopAt[0].t) doStop(P.stopAt.shift().name);
  if (run.darkOn) {   // DarkSide : pas de place assise
    pl.seat = null; darkSpawn(dt);
    if (P.timer <= 0) { Snd.play('doorsOpen'); phaseDone(); }
    return;
  }

  // S'asseoir sur une place libre
  if (!pl.seat) {
    for (const s of P.seats) {
      const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
      if (!s.occ && Math.abs(pl.x - cx) < 12 && Math.abs(pl.y - cy) < 12) {
        pl.seat = s; pl.x = cx; pl.y = cy; input.tgt = input.drag ? { x: pl.x, y: pl.y } : null;
        run.st.seats++; if (s.strap) run.st.straps++;
        if (s.claim) { const w = s.claim; w.seatT = null; s.claim = null; if (w.type === 'debout') w.path = [{ x: clamp(w.x, AISLE[0], AISLE[1]), y: w.y }]; else { w.path = pathTo(w, 'door'); w.leave = true; } }   // grillé !
        Snd.play(s.strap ? 'strap' : 'seat'); haptic('light');
        const [t, sub] = trPair(M.noSeatRegen ? 'n.seatCaca' : s.strap ? 'n.strap' : 'n.seat');
        notify(t, sub, { icon: 'seat', col: s.strap ? 'gold' : 'green', key: 'seat' });
        break;
      }
    }
  } else {
    const s = pl.seat;
    if (Math.hypot(pl.x - (s.x + s.w / 2), pl.y - (s.y + s.h / 2)) > 14) pl.seat = null;
    else {
      if (!M.noSeatRegen) run.ser = Math.min(100, run.ser + (s.strap ? C.strapRegen : C.seatRegen) * dt);   // Caca Wars : pas de repos
      if (s.strap && (P.strapT -= dt) <= 0) {
        P.strapT = C.strapGlareEvery; hurt(C.strapGlareDmg, true); Snd.play('glare');
        const [t, sub] = trPair('n.glare');
        notify(t, sub, { ent: { type: 'debout', v: any(LIGHT_DEB) }, col: 'red', key: 'glare', pop: { x: pl.x, y: pl.y - 26, text: '-' + C.strapGlareDmg, col: 'red' } });
        if (game.state !== 'play') return;
      }
    }
  }
  // Freinage brutal (pas en station, pas à l'arrêt)
  if (!P.doorsOpen && !halted && (P.brakeT -= dt) <= 0) {
    P.brakeT = rnd(...C.brakeEvery); P.shake = .35; Snd.play('brake'); haptic('medium');
    const dir = Math.random() < .5 ? -1 : 1;
    P.ents.forEach(e => { if (e.type === 'debout' && !e.path) e.y += dir * 6; });
    if (!pl.seat) { pl.y += dir * C.brakePush; const [t, sub] = trPair('n.brake'); notify(t, sub, { icon: 'brake', col: 'gold', key: 'brake' }); }
  }
  updateAskers(dt);
  // Canicule : on transpire aussi dans le wagon (sauf assis)
  if (eventOf().drain && !pl.seat) hurt(eventOf().drain * dt, true);
  if (P.timer <= 0) { Snd.play('doorsOpen'); phaseDone(); }
}

// La dame (ou la femme enceinte) arrive à côté de vous : si vous êtes assis, elle vous demande votre place
export function askerTouch(e, d) {
  const pl = game.phase.pl;
  if (e.done || e.path) return;
  const near = pl.seat ? Math.abs(e.y - pl.y) < 16 && Math.abs(e.x - pl.x) < 64 : d < pl.r + e.r + 14;
  if (!near) return;
  if (pl.seat && !e.asked) { openChoice(e); return; }
  if (!pl.seat && (e.cd || 0) <= 0) { e.cd = 3; notify(charName(e.type), e.type === 'dame' ? trPair('n.dameNo')[1] : trPair('char.' + e.type)[1], { ent: e, col: 'grey', key: 'dame', quiet: true }); }
  e.cd = Math.max(0, (e.cd || 0) - 1 / 60);
}
export const dameTouch = askerTouch;
