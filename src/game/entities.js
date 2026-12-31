// ============================================================
//  ENTITÉS : apparitions, collisions, dégâts, objets, bulle,
//  Shlaggs rares, contrôleurs, cortèges (Grève), PQ (Pandémie),
//  spécialités des stations, armes, ticket valide.
// ============================================================
import { Snd } from '../audio/audio.js';
import { CFG } from '../config.js';
import { game } from '../core/state.js';
import { any, chance, clamp, HUD, pick, rnd, rndi } from '../core/utils.js';
import { T, WAVE } from '../data/characters.js';
import { EVENTS } from '../data/events.js';
import { MODES } from '../data/modes.js';
import { dirShort } from '../data/network.js';
import { charName, charNote, getLang, tr, trAny, trPair } from '../i18n/i18n.js';
import { haptic } from '../platform/native.js';
import { KIND, LIGHT_DEB, NEG_SKINS, SKINNED, SKINS } from '../render/sprites.js';
import THEME from '../theme/index.js';
import { cacaHit, pickCacaItem, throwAt } from './caca.js';
import { bornes, borneX, degage, segAt, xLibre } from './couloir.js';
import { darkHit, darkSpawn } from './dark.js';
import { notify } from './notify.js';
import { gameOver } from './run.js';

export const modeOf = () => MODES[(game.run && game.run.mode) || 'navigo'];
export const eventOf = () => EVENTS[(game.run && game.run.event) || 'calme'];
export const stationOf = () => (game.phase && game.phase.station && THEME.stations && THEME.stations[game.phase.station]) || null;
const HUMAN = t => !T[t].kind || T[t].kind === 'friend' || T[t].kind === 'bonus';
const BEASTS = ['rat', 'pigeon', 'epi', 'rambarde'];

export function addEnt(type, x, y) {
  const D = T[type], e = { type, x, y, vx: 0, vy: 0, r: D.r, t: Math.random() * 3, k: 0, cd: 0 };
  if (D.beh === 'walk') { e.vy = Math.random() < .62 ? rnd(22, 46) : -rnd(14, 30); e.vx = rnd(-8, 8); }
  if (D.beh === 'runner') { e.armed = false; e.y = HUD + 22; e.t = 0; Snd.play('runnerWarn'); }
  if (D.beh === 'scurry') { e.vx = (x < 180 ? 1 : -1) * rnd(120, 150); e.vy = rnd(-10, 25); }
  if (type === 'basique') e.v = any(LIGHT_DEB);                     // tenue au hasard (gêneur : peau claire)
  if (SKINNED.includes(type)) e.skin = KIND.includes(type)
    ? Math.floor(Math.random() * SKINS.length)                       // personnages bienveillants : toutes les teintes
    : any(NEG_SKINS);                                                 // personnages négatifs : teintes claires uniquement
  if (D.beh === 'ctrl') { e.ang = Math.PI / 2; e.sw = rnd(.7, 1.2); e.ph = rnd(0, 6); }
  // Pandémie : la plupart des gens portent un masque (souvent sous le nez…)
  const M = modeOf();
  if (game.run && M.mask && HUMAN(type) && type !== 'zombie' && !BEASTS.includes(type) && chance(M.mask)) e.mask = chance(.3) ? 'nose' : 'on';
  if (type === 'tousseur') e.mask = game.run && M.mask ? 'nose' : undefined;
  game.phase.ents.push(e); return e;
}

// Liste pondérée des apparitions pour la course (mode + événement du jour)
export function buildWave(mode, event) {
  const M = MODES[mode], E = EVENTS[event];
  const list = WAVE.map(([k, w]) => [k, w * (M.mul[k] ?? 1) * (E.mul[k] ?? 1)]).concat(M.extra.map(([k, w]) => [k, w * (E.mul[k] ?? 1)]));
  return list.filter(([, w]) => w > 0);
}
// Liste de la phase : celle de la course + la spécialité de la station
export function phaseWave() {
  const run = game.run, St = stationOf(), M = modeOf();
  if (!St) return run.wave;
  let list = run.wave.map(([k, w]) => [k, w * ((St.mul && St.mul[k]) ?? 1)]);
  if (St.mul && St.mul.controleur && M.inspectors && !list.some(([k]) => k === 'controleur')) list.push(['controleur', .8 * St.mul.controleur]);
  if (!M.inspectors) list = list.filter(([k]) => k !== 'controleur');
  return list.concat(St.extra || []);
}
// Un Shlagg peut être rare (Shiny ou à la Rolex)
function rollShlagg() {
  const m = eventOf().rareMul || 1, r = Math.random();
  if (r < CFG.rare.shiny * m) return 'shlagg_shiny';
  if (r < (CFG.rare.shiny + CFG.rare.rolex) * m) return 'shlagg_rolex';
  return 'shlagg';
}
// Ceux qui ne tiennent pas dans une chicane ou un escalier (immobiles, larges ou à roulettes)
const LARGES = ['theologiste', 'artiste', 'poussette', 'encombrant', 'trottinette', 'controleur'];
export function spawnKind(k, x, y) {
  if (k === 'shlagg') k = rollShlagg();
  const e = addEnt(k, x, y);
  if (k === 'shlagg_shiny') { Snd.play('streak'); notify(tr('n.shinySpawn')[0], tr('n.shinySpawn')[1], { ent: e, col: 'pink' }); }
  if (k === 'shlagg_rolex') notify(tr('n.rolexSpawn')[0], tr('n.rolexSpawn')[1], { ent: e, col: 'gold' });
  if (k === 'shlagg' && stationOf() && stationOf().relou) e.relou = true;   // Châtelet : il vous colle
  if (k === 'trottinette') { e.vx = (x < 180 ? 1 : -1) * rnd(80, 100); e.vy = rnd(100, 130); Snd.play('bell'); }
  const bord = e => { const [l, r] = bornes(e.y), g = chance(.5); e.x = g ? l + 8 : r - 8; e.vx *= Math.sign(e.vx) * (g ? 1 : -1); };   // sort du pied d'un mur
  if (k === 'rat') { e.y = rnd(HUD + 40, 300); e.vx = rnd(120, 150); bord(e); }
  if (k === 'chien') { e.y = rnd(HUD + 40, 260); e.vx = rnd(70, 90); e.vy = rnd(-5, 15); bord(e); }
  if (k === 'bombardier') { e.x = xLibre(-10, 30); e.y = -10; e.vx = rnd(-30, 30); e.vy = rnd(40, 70); }
  if (k === 'lanceur') { e.throwT = rnd(.6, 1.4); }
  return e;
}

// Dans un vrai couloir : le cortège passe seulement là où le passage est large et plat
const CORT_Y = [HUD + 40, HUD + 80, HUD + 120, HUD + 160];
const cortegePlace = y => { const [l, r] = bornes(y); return degage(y, 56) && r - l > 200; };
const cortegeOK = () => CORT_Y.some(cortegePlace);
// Grève : un cortège de manifestants traverse le couloir en rang serré
export function spawnCortege() {
  let y0 = rnd(HUD + 30, 230);
  if (game.phase.geo) y0 = CORT_Y.find(y => cortegePlace(y)) ?? y0;
  const dir = chance(.5) ? 1 : -1, n = rndi(4, 6), sp = rnd(46, 56);
  let lead = null;
  for (let i = 0; i < n; i++) {
    const e = addEnt('manifestant', dir > 0 ? -24 - i * 24 : 384 + i * 24, y0 + (i % 2) * 18);
    e.vx = dir * sp; e.vy = 0;
    if (i === 0) { e.flag = true; lead = e; }
  }
  Snd.play('cortege');
  notify(tr('n.cortege')[0], tr('n.cortege')[1], { ent: lead, col: 'red', key: 'cortege' });
}
// Gare du Nord : un vendeur de maïs s'installe contre le mur
function spawnVendor() {
  const left = chance(.5), [l, r] = bornes(-20), e = addEnt('mais', left ? l + 22 : r - 22, -20);
  e.throwT = rnd(1.2, 2); e.side = left ? 1 : -1;
}

// Apparitions dans les couloirs qui défilent (phases 1 et 3)
export function spawnScroll(dt) {
  const P = game.phase, run = game.run, M = modeOf(), E = eventOf(), St = stationOf(), prog = P.prog / P.len;
  if (P.finish) return;
  const escOn = P.esc && P.escY < 20;
  const [bl, br] = bornes(-24), large = degage(-24);
  P.spawnT -= dt;
  if (P.spawnT <= 0 && !escOn) {
    const [a, b] = CFG.spawnEvery; P.spawnT = (a + (b - a) * prog + rnd(-.15, .15)) / (M.spawnMul * (P.crowdMul || 1));
    P.spawnT *= Math.min(1.8, Math.pow(312 / (br - bl), .8));   // passage étroit : la foule s'étale dans le temps
    let k = pick(P.wave || run.wave);
    if (!large && LARGES.includes(k)) k = 'basique';
    const big = E.groups || (St && St.groups);
    const group = (M.groupChance ?? CFG.groupChance) * (big ? 1.4 : 1), size = big ? 4 : 3;
    if (k === 'basique' && large && Math.random() < group) { const x = xLibre(-24, 40); for (let i = 0; i < size; i++) addEnt('basique', borneX(x + (i - (size - 1) / 2) * 22, -20, 14), -20 - Math.abs(i - 1) * 14); }
    else spawnKind(k, xLibre(-24, 12), -24);
  }
  if ((P.coinT -= dt) <= 0) {
    P.coinT = rnd(1.6, 2.6);
    const x = escOn ? 180 : xLibre(-20, 16), dx = escOn ? 0 : rnd(-14, 14);
    for (let i = 0; i < 4; i++) addEnt('piece', borneX(x + dx * i, -20 - i * 26, 12), -20 - i * 26);
  }
  if ((P.pigT -= dt) <= 0 && !escOn) { P.pigT = rnd(6, 10); addEnt('pigeon', xLibre(-12, 20), -12); }
  if ((P.itemT -= dt) <= 0 && !escOn) {
    P.itemT = rnd(...CFG.itemEvery);
    // Sans Navigo : un ticket valide traîne parfois par terre (une fois par course)
    const k = M.inspectors && !run.ticket && !run.ticketSpawned && chance(CFG.ticketChance) ? 'ticket' : any(M.items);
    if (k === 'ticket') run.ticketSpawned = true;
    addEnt(k, xLibre(-20, 20), -20);
  }
  const cort = M.cortege || (St && St.cortege);
  if (cort && (P.cortT -= dt) <= 0 && !escOn && prog < .92 && (!P.geo || cortegeOK())) { P.cortT = rnd(...cort); spawnCortege(); }
  if (M.pq && (P.pqT -= dt) <= 0 && !escOn) { P.pqT = rnd(...M.pq); addEnt('pq', xLibre(-20, 20), -20); }
  if (St && St.vendors && (P.vendors || 0) < St.vendors && prog > .1 + (P.vendors || 0) * .4 && !escOn && large) { P.vendors = (P.vendors || 0) + 1; spawnVendor(); }
  if (!P.beggar && prog > .3 && large) {   // un mendiant… ou un guitariste qui se fait passer pour un mendiant
    P.beggar = true; addEnt(chance(.35) ? 'guitariste' : 'mendiant', Math.random() < .5 ? bl + 22 : br - 22, -20); run.st.beggarsSeen++;
  }
  if (run.darkOn) darkSpawn(dt);
  if (P.kind === 3 && !P.esc && prog > .42) {
    P.esc = true; P.escY = -300;
    P.solids.push({ x: 24, y: -300, w: 104, h: 300, kind: 'wall' }, { x: 232, y: -300, w: 104, h: 300, kind: 'wall' });
  }
  if (P.prog >= P.len) {
    if (P.kind === 1) { const leg = run.legs[run.leg]; P.finish = { y: -40, label: tr('plaque.quai') + ' ' + dirShort(leg) }; }
    else {
      P.finish = { y: -170, label: tr('plaque.exit') };
      [[24, 64], [104, 158], [202, 256], [296, 336]].forEach(([a, b]) => P.solids.push({ x: a, y: -40, w: b - a, h: 18, kind: 'porte' }));
      if (M.inspectors && !run.darkOn) [[82, -96], [180, -112], [278, -96]].forEach(([x, y]) => { addEnt('controleur', x, y).team = true; });
    }
  }
}

// Le vendeur de maïs lance un épi vers le joueur
export function throwCorn(e) { throwAt(e, T[e.type].ammo || 'epi', 1); }

// Perte de sérénité. soft = true : ne casse pas la série zen (aura d'accordéon, canicule…)
export function hurt(n, soft = false) {
  const run = game.run;
  if (run.darkOn) return;
  run.ser = Math.max(0, run.ser - n);
  run.st.minSer = Math.min(run.st.minSer, run.ser);
  if (!soft) { run.streak = 0; run.streakLv = 0; }
  if (run.ser <= 0) gameOver('ser');
}

// Collision avec un gêneur
export function collide(e) {
  const P = game.phase, pl = P.pl, D = T[e.type], run = game.run;
  if (run.darkOn) return darkHit(e);
  if (D.caca) return cacaHit(e);
  if (pl.aura > 0) return yeet(e);
  if (pl.weapon && e.type === 'voleur') return neutralize(e);
  if (pl.pardon > 0) {   // Pardon : on écarte les gens avec un mot bien choisi
    if (e.cd <= 0) {
      const w = trAny('pardon.words');
      notify(w, charName(e.type), { ent: e, col: 'gold', key: 'pardonHit', quiet: true, pop: { x: e.x, y: e.y - 26, text: w, col: 'gold' } });
      Snd.play('pardonPush');
      const dx = e.x - pl.x, dy = e.y - pl.y, d = Math.hypot(dx, dy) || 1; e.x += dx / d * 26; e.y += dy / d * 18;
    }
    return;
  }
  if (pl.inv > 0) return;
  hurt(D.dmg); pl.inv = CFG.player.invulnerableAfterHit; P.shake = .22;
  Snd.hit(e.type); haptic(D.dmg >= 12 ? 'heavy' : 'medium');
  run.st.hits++; run.st.hitBy[e.type] = (run.st.hitBy[e.type] || 0) + 1;
  if (e.type === 'zombie') run.st.zombies++;
  let pop = '-' + D.dmg;
  if (D.steal && run.coins > 0) { run.coins--; run.st.stolen++; pop += ' -1$'; }
  let [title, sub] = [charName(e.type), charNote(e.type)];
  if (e.type === 'sixseven') { [title, sub] = trPair('n.sixseven'); pop = '6 7'; }
  if (e.type === 'rat') [title, sub] = trPair('n.rat');
  if (D.voice) {   // ils parlent (audio) : « Ça va mal finir ! », « Wesh ! »…
    const line = trAny('voice.' + D.voice); sub = '« ' + line + ' »';
    setTimeout(() => Snd.voice(D.voice, line, getLang(), 'voice-' + D.voice), 120);
  }
  notify(title, sub, { ent: e, col: 'red', pop: { x: e.x, y: e.y - 26, text: pop, col: 'red' } });
  if (e.type === 'epi') e.dead = true;
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1; pl.x += dx / d * 12; pl.y += dy / d * 12;
}

// Aura de sécurité : le gêneur rebondit sur la bulle et s'envole (puis « POF »)
// … mais zigouiller les gens fait baisser l'héroïsme (un point toutes les N éjections)
export function yeet(e, silent = false) {
  if (e.yeet !== undefined) return;
  const P = game.phase, pl = P.pl, run = game.run;
  const dx = e.x - pl.x, dy = e.y - pl.y, d = Math.hypot(dx, dy) || 1;
  e.yeet = 0; e.vx = dx / d * 340; e.vy = dy / d * 340 - 60; e.spin = chance(.5) ? 1 : -1;
  if (silent) return;
  run.st.yeet++;
  Snd.play('auraPop'); Snd.hit(e.type); Snd.play('yeet'); haptic('light');
  run.yeetCount = (run.yeetCount || 0) + 1;
  if (run.yeetCount % CFG.aura.heroCostEvery === 0 && run.hero > 0) {
    run.hero--; run.st.heroLost++;
    const [t, sub] = trPair('n.heroLost');
    notify(t, sub, { icon: 'hero', col: 'red', key: 'heroLost', pop: { x: pl.x, y: pl.y - 34, text: '-1 HEROS', col: 'red' } });
    return;
  }
  notify(charName(e.type), tr('n.yeet')[0] + ' ' + tr('n.yeet')[1], { ent: e, col: 'blue', key: 'yeet', quiet: true, pop: { x: e.x, y: e.y - 24, text: 'POF !', col: 'blue' } });
}

// Arme débloquée : le voleur est neutralisé
export function neutralize(e) {
  const run = game.run, pl = game.phase.pl, w = pl.weapon;
  yeet(e, true); e.smash = true;
  run.hero += CFG.weapon.hero; run.st.thieves++;
  Snd.play('smash'); haptic('heavy'); game.phase.shake = .25;
  const [t, sub] = trPair('n.menace', { h: CFG.weapon.hero });
  notify(t, sub, { ent: e, col: 'green', pop: { x: e.x, y: e.y - 28, text: t, col: 'green' } });
  if (--w.uses <= 0) pl.weapon = null;
}

// Shlagg rare touché : jackpot
export function bonusTouch(e) {
  const run = game.run, P = game.phase, kind = T[e.type].bonus, b = CFG.bonus[kind];
  e.dead = true; run.coins += b.coins; run.hero += b.hero; run.st[kind]++;
  Snd.play(kind); haptic('success'); P.shake = .15;
  (P.puffs = P.puffs || []).push({ x: e.x, y: e.y, t: 0, star: true });
  const [t, sub] = trPair('n.' + kind, { c: b.coins, h: b.hero });
  notify(t, sub, { ent: e, col: kind === 'shiny' ? 'pink' : 'gold', pop: { x: e.x, y: e.y - 26, text: '+' + b.coins, col: 'gold' } });
}

// Pièces ramassées : à 15 puis 35, une arme apparaît sur le côté
function checkWeaponUnlock() {
  const run = game.run, P = game.phase, n = run.st.coinsGot;
  CFG.weapon.at.forEach((at, i) => {
    if (n < at || (run.weaponsUnlocked || 0) > i) return;
    run.weaponsUnlocked = i + 1;
    const type = i === 0 ? 'parapluie' : 'baguette', name = tr('weapon.' + type);
    const [bl, br] = bornes(HUD + 30), x = chance(.5) ? bl + 28 : br - 28, y = P.kind === 2 ? P.pl.y - 60 : -20;
    addEnt(type, P.kind === 2 ? 180 + (P.pl.x < 180 ? 40 : -40) : x, Math.max(HUD + 30, y));
    Snd.play('unlock');
    const [t, sub] = trPair('n.weaponUnlock', { w: name });
    notify(t, sub, { icon: type, col: 'gold', key: 'weaponUnlock' });
  });
}

// Ramassage d'un objet
export function pickItem(e) {
  const run = game.run, P = game.phase, pl = P.pl, n = s => tr('n.' + s);
  e.dead = true;
  if (e.type === 'piece') { run.coins++; run.st.coinsGot++; Snd.play('coin'); if (!run.darkOn && run.mode !== 'tuto') checkWeaponUnlock(); return; }
  run.st.items++; haptic('light');
  if (pickCacaItem(e)) return;
  if (T[e.type].weapon) {
    pl.weapon = { type: e.type, t: CFG.weapon.duration, uses: CFG.weapon.uses };
    Snd.play('weapon');
    const [t, sub] = trPair('n.weapon', { w: tr('weapon.' + e.type) });
    notify(t, sub, { icon: e.type, col: 'gold', key: 'weapon' });
    // un voleur arrive pour tester l'arme
    setTimeout(() => { if (game.phase === P && game.state === 'play' && pl.weapon) addEnt('voleur', P.kind === 2 ? (chance(.5) ? 70 : 290) : xLibre(-24, 14), P.kind === 2 ? 140 : -24); }, 1500);
    return;
  }
  switch (e.type) {
    case 'feuille': pl.boost = CFG.leaf.duration; Snd.play('shrink');
      notify(n('leaf')[0], n('leaf')[1].replace('{s}', CFG.leaf.duration), { icon: 'leaf', col: 'green', key: 'leaf' }); break;
    case 'pardon': pl.pardon = CFG.pardon.duration; Snd.play('star'); Snd.override('star', CFG.pardon.duration);
      notify(n('pardon')[0], n('pardon')[1].replace('{s}', CFG.pardon.duration), { icon: 'hands', col: 'gold', key: 'pardon' }); break;
    case 'aura': pl.aura = CFG.aura.duration; Snd.play('auraOn'); Snd.override('aura', CFG.aura.duration);
      notify(n('aura')[0], n('aura')[1].replace('{s}', CFG.aura.duration), { icon: 'bubble', col: 'blue', key: 'aura' }); break;
    case 'gel': run.ser = Math.min(100, run.ser + CFG.gel.heal); run.st.gel++; Snd.play('gel');
      notify(n('gel')[0], n('gel')[1].replace('{n}', CFG.gel.heal), { icon: 'gel', col: 'green', pop: { x: e.x, y: e.y - 20, text: '+' + CFG.gel.heal, col: 'green' } }); break;
    case 'pq': run.coins += CFG.bonus.pq; run.st.pq++; Snd.play('pq');
      notify(n('pq')[0], n('pq')[1].replace('{n}', CFG.bonus.pq), { icon: 'pq', col: 'gold', pop: { x: e.x, y: e.y - 20, text: '+' + CFG.bonus.pq, col: 'gold' } }); break;
    case 'ticket': run.ticket = true; run.st.ticketFound = true; Snd.play('ticket');
      notify(n('ticket')[0], n('ticket')[1], { icon: 'ticketItem', col: 'green', key: 'ticket' }); break;
  }
}

// Le guitariste relou : on croit donner à un mendiant… c'est un piège
export function trapTouch(e) {
  const run = game.run, pl = game.phase.pl;
  if (run.coins <= 0) { const [t, sub] = trPair('n.nocoin'); notify(t, sub, { ent: e, col: 'grey', key: 'nocoin', quiet: true }); e.cd = 2; return; }
  e.done = true; run.coins--; run.st.trapped++;
  hurt(CFG.trap.dmg, true);
  Snd.play('trap'); setTimeout(() => Snd.play('badGuitar'), 350); haptic('medium');
  const [t, sub] = trPair('n.trap');
  notify(t, sub, { ent: e, col: 'red', pop: { x: pl.x, y: pl.y - 26, text: '-' + CFG.trap.dmg, col: 'red' } });
}

// Le joueur est-il dans le champ de vision du contrôleur ?
export function inCone(e, pl) {
  const dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy);
  if (d > 104 || d < 1) return d < e.r + pl.r;
  let a = Math.atan2(dy, dx) - e.ang; a = Math.atan2(Math.sin(a), Math.cos(a));
  return Math.abs(a) < .46;
}
export function fine(e) {
  const run = game.run;
  e.spent = true;
  if (run.ticket) {   // ticket valide trouvé par terre : rien à dire
    Snd.play('ticket'); const [t, sub] = trPair('n.ticketCtrl'); notify(t, sub, { ent: e, col: 'green', key: 'ticketCtrl' }); return;
  }
  run.fines++; run.st.fines++;
  Snd.play('fine'); haptic('heavy');
  if (run.coins >= CFG.fine) {
    run.coins -= CFG.fine; game.phase.shake = .3;
    notify(tr('n.ctrl')[0], tr('n.ctrl')[1].replace('{fine}', CFG.fine), { ent: e, col: 'red', pop: { x: e.x, y: e.y - 26, text: '-' + CFG.fine + '$', col: 'red' } });
  } else gameOver('fine');
}

// Repousse le joueur hors d'un obstacle rectangulaire
export function pushOut(p, s) {
  const cx = clamp(p.x, s.x, s.x + s.w), cy = clamp(p.y, s.y, s.y + s.h);
  const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
  if (d >= p.r) return;
  if (d > .001) { p.x = cx + dx / d * p.r; p.y = cy + dy / d * p.r; }
  else { const l = p.x - s.x, r = s.x + s.w - p.x; p.x = l < r ? s.x - p.r : s.x + s.w + p.r; }
}
