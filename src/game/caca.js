// ============================================================
//  CACA WARS — la guerre du caca.
//  Lanceurs, Shlagg ultime, chiens (mines), pigeons bombardiers,
//  et le COLOMBIN : une ombre au sol, puis BOUM → sérénité à zéro
//  (sauf si l'on est protégé : Pardon, bulle, ou Maxi gun vapeur).
//  Objets : Maxi gun vapeur (pulvérise tout devant soi), pince à linge
//  (dégâts divisés par deux), PQ (soigne).
// ============================================================
import { Snd } from '../audio/audio.js';
import { CFG } from '../config.js';
import { game } from '../core/state.js';
import { chance, clamp, HUD, rnd } from '../core/utils.js';
import { T } from '../data/characters.js';
import { trPair } from '../i18n/i18n.js';
import { haptic } from '../platform/native.js';
import { borneX } from './couloir.js';
import { addEnt, modeOf } from './entities.js';
import { notify, popup } from './notify.js';
import { gameOver } from './run.js';

// Lancer un projectile vers le joueur (spread : nombre de projectiles en éventail)
export function throwAt(e, ammo = 'caca', spread = 1) {
  const pl = game.phase.pl, base = Math.atan2(pl.y - e.y, pl.x - e.x), sp = ammo === 'epi' ? 150 : CFG.caca.speed;
  for (let i = 0; i < spread; i++) {
    const a = base + (i - (spread - 1) / 2) * .28;
    const p = addEnt(ammo, e.x + Math.cos(a) * 12, e.y - 6); p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.life = 3;
  }
  Snd.play('throw');
}

// Un projectile ou une mine marron touche le joueur
export function cacaHit(e) {
  const run = game.run, P = game.phase, pl = P.pl;
  if (pl.pardon > 0 || pl.aura > 0) { e.dead = true; Snd.play('plop'); popup(e.x, e.y - 10, 'PLOP', 'gold'); return; }
  if (pl.inv > 0) return;
  const D = T[e.type], dmg = Math.round(D.dmg * (pl.pince > 0 ? .5 : 1));
  run.ser = Math.max(0, run.ser - dmg); run.st.minSer = Math.min(run.st.minSer, run.ser); run.streak = 0; run.streakLv = 0;
  run.st.cacas++; run.st.hits++; run.st.hitBy[e.type] = (run.st.hitBy[e.type] || 0) + 1;
  pl.inv = .5; P.shake = .2; P.splat = 1.4;
  Snd.hit(e.type); haptic('medium');
  if (e.type !== 'crotte') e.dead = true;
  const [t, sub] = trPair('n.splat');
  notify(t, sub, { icon: 'caca', col: 'gold', key: 'splat', quiet: true, pop: { x: pl.x, y: pl.y - 26, text: '-' + dmg, col: 'red' } });
  if (run.ser <= 0) gameOver('caca');
}

// Chaque image en mode Caca Wars (couloirs et wagon)
export function updateCaca(dt) {
  const P = game.phase, pl = P.pl, run = game.run, M = modeOf(), G = CFG.caca;
  P.splat = Math.max(0, (P.splat || 0) - dt);
  pl.pince = Math.max(0, (pl.pince || 0) - dt);
  if (pl.karcher > 0) karcher(dt);
  // les tireurs
  for (const e of P.ents) {
    if (e.yeet !== undefined || run.darkOn) continue;
    const D = T[e.type];
    if (D.ammo && e.type !== 'lanceur' && Math.hypot(pl.x - e.x, pl.y - e.y) < 300 && (e.throwT = (e.throwT ?? rnd(1, 2)) - dt) <= 0) { e.throwT = rnd(...G.ultimeEvery); throwAt(e, D.ammo, D.spread || 1); }
    if (D.mines && (e.mineT = (e.mineT ?? .6) - dt) <= 0) { e.mineT = rnd(.8, 1.3); addEnt('crotte', e.x, e.y + 4); if (chance(.3)) Snd.play('woof'); }
    if (e.type === 'bombardier' && (e.dropT = (e.dropT ?? .8) - dt) <= 0) { e.dropT = rnd(.9, 1.5); const f = addEnt('fiente', e.x, e.y + 6); f.vx = 0; f.vy = 170; f.life = 2.5; }
  }
  // le colombin
  if (!M.colombin || run.mode === 'tuto') return;
  if (P.colombin) {
    const c = P.colombin; c.t -= dt;
    if (c.t <= 0) landColombin(c);
    return;
  }
  if ((P.colT = (P.colT ?? rnd(8, 12)) - dt) <= 0) {
    P.colT = rnd(...G.colombin);
    P.colombin = { x: clamp(pl.x + rnd(-50, 50), 60, 300), y: clamp(pl.y + rnd(-90, -10), HUD + 50, 560), t: G.colombinWarn };
    if (P.kind !== 2) P.colombin.x = borneX(P.colombin.x, P.colombin.y, 20);   // jamais dans un mur
    run.st.colombinSeen++;
    Snd.play('colombinWarn');
    const [t, sub] = trPair('n.colombinWarn'); notify(t, sub, { icon: 'colombin', col: 'red', key: 'colombin' });
  }
}
function landColombin(c) {
  const P = game.phase, pl = P.pl, run = game.run;
  P.colombin = null; P.shake = .5;
  Snd.play('colombin'); haptic('heavy');
  const hit = Math.hypot(pl.x - c.x, pl.y - c.y) < 30;
  const safe = pl.pardon > 0 || pl.aura > 0 || pl.karcher > 0;
  if (hit && safe) {
    run.st.colombinSaved++; (P.puffs = P.puffs || []).push({ x: c.x, y: c.y, t: 0, star: true });
    const [t, sub] = trPair('n.colombinSaved'); notify(t, sub, { icon: 'colombin', col: 'green' });
    return;
  }
  addEnt('colombin', c.x, c.y);   // il reste par terre (et il sent)
  if (hit) {
    run.st.colombinHit = true; run.ser = 0; P.splat = 3;
    const [t, sub] = trPair('n.colombin'); notify(t, sub, { icon: 'colombin', col: 'red' });
    gameOver('colombin');
    return;
  }
  run.st.colombinDodged++;
  const [t, sub] = trPair('n.colombinDodged'); notify(t, sub, { icon: 'colombin', col: 'gold', quiet: true });
}

// Maxi gun vapeur : pulvérise tout ce qui arrive devant (vers le haut) et repousse les lanceurs
function karcher(dt) {
  const P = game.phase, pl = P.pl, run = game.run, R = CFG.caca.karcherRange;
  pl.karcher -= dt;
  if ((P.kSnd = (P.kSnd || 0) - dt) <= 0) { P.kSnd = .35; Snd.play('karcher'); }
  for (const e of P.ents) {
    if (e.dead || e.yeet !== undefined) continue;
    const dx = e.x - pl.x, dy = e.y - pl.y;
    if (dy > 10 || dy < -R || Math.abs(dx) > 26 + (-dy) * .35) continue;   // cône vers le haut
    const D = T[e.type];
    if (D.caca) { e.dead = true; run.st.cacaDestroyed++; (P.puffs = P.puffs || []).push({ x: e.x, y: e.y, t: 0 }); }
    else if (D.dmg > 0 && !D.kind) { e.y -= 160 * dt; e.x += Math.sign(dx || 1) * 60 * dt; }
  }
  if (P.colombin && Math.abs(P.colombin.x - pl.x) < 40 && P.colombin.y < pl.y && pl.y - P.colombin.y < R) {   // même le colombin y passe
    P.colombin = null; run.st.cacaDestroyed += 5; run.st.colombinSaved++;
    (P.puffs = P.puffs || []).push({ x: pl.x, y: pl.y - 60, t: 0, star: true });
    const [t, sub] = trPair('n.colombinSaved'); notify(t, sub, { icon: 'colombin', col: 'green' });
  }
}

// Objets propres à Caca Wars
export function pickCacaItem(e) {
  const pl = game.phase.pl, run = game.run, G = CFG.caca;
  if (e.type === 'karcher') { pl.karcher = G.karcher; Snd.play('weapon'); const [t, s] = trPair('n.karcher', { s: G.karcher }); notify(t, s, { icon: 'karcher', col: 'blue', key: 'karcher' }); return true; }
  if (e.type === 'pince') { pl.pince = G.pince; Snd.play('pince'); const [t, s] = trPair('n.pince', { s: G.pince }); notify(t, s, { icon: 'pince', col: 'gold', key: 'pince' }); return true; }
  if (e.type === 'pq' && run.mode === 'caca') { run.ser = Math.min(100, run.ser + G.pq); run.st.pq++; Snd.play('pq'); const [t, s] = trPair('n.pqCaca', { n: G.pq }); notify(t, s, { icon: 'pq', col: 'green', pop: { x: e.x, y: e.y - 20, text: '+' + G.pq, col: 'green' } }); return true; }
  return false;
}
