// ============================================================
//  MODE DARKSIDE — quand la sérénité tombe à zéro, le joueur peut
//  « péter un câble ». La jauge devient la MALVEILLANCE : elle monte
//  en bousculant, volant, effrayant pigeons et rats, et redescend
//  toute seule. À zéro : on se calme (retour en mode normal).
//  Police : désactivée par défaut depuis la v1.2 (CFG.dark.police) — le wagon est trop étroit pour l'esquiver.
//  Tout reste cartoon : les gens s'envolent et font « POF ».
// ============================================================
import { Snd } from '../audio/audio.js';
import { CFG } from '../config.js';
import { game } from '../core/state.js';
import { any, chance, rnd } from '../core/utils.js';
import { T } from '../data/characters.js';
import { charName, trAny, trPair } from '../i18n/i18n.js';
import { haptic } from '../platform/native.js';
import { addEnt, yeet } from './entities.js';
import { notify } from './notify.js';
import { banner, darkEnd } from './run.js';
import { newDarkStats } from './stats.js';
import { DOORS } from './wagon.js';

export function startDark() {
  const run = game.run, P = game.phase, pl = P.pl, G = CFG.dark;
  run.darkUsed = true; run.darkOn = true; run.mal = G.start; run.dark = newDarkStats(); run.dark.maxMal = G.start;
  pl.inv = 2; pl.boost = 0; pl.pardon = 0; pl.aura = 0; pl.weapon = null; pl.seat = null;
  P.policeT = 2.5; P.tickQ = [];
  Snd.music('darkside'); Snd.play('darkOn'); haptic('heavy');
  const [a, b] = trPair('n.darkOn'); notify(a, b, { icon: 'rage', col: 'red' });   // s'affichera dès la reprise
  banner(trPair('dark.title')[0], trPair('dark.text')[0]);
}

// Apparition des policiers (couloirs et wagon)
export function darkSpawn(dt) {
  const P = game.phase, G = CFG.dark;
  if (!G.police) return;   // désactivés depuis la v1.2 (voir config.js)
  if ((P.policeT = (P.policeT ?? 3) - dt) > 0) return;
  P.policeT = rnd(...G.policeEvery);
  const wagon = P.kind === 2;
  const n = chance(.3) ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const e = wagon ? addEnt('policier', chance(.5) ? 54 : 306, any(DOORS)) : addEnt('policier', rnd(60, 300), chance(.6) ? -20 : 660);
    e.cop = true; run().dark.police++;
  }
  Snd.play('siren');
  const [t, sub] = trPair('n.police'); notify(t, sub, { ent: { type: 'policier', skin: 0 }, col: 'blue', key: 'police' });
}
const run = () => game.run;

// La police : poursuit le joueur (un peu moins vite que lui)
export function policeMove(e, dt, S) {
  const pl = game.phase.pl, dx = pl.x - e.x, dy = pl.y - e.y, d = Math.hypot(dx, dy) || 1;
  const v = CFG.dark.policeSpeed * (pl.frenzy > 0 ? .8 : 1);
  e.vx = dx / d * v; e.vy = dy / d * v - (game.phase.kind === 2 ? 0 : S * .6);
  e.life = (e.life || 0) + dt;
  if (e.life > 14 && !e.gone) { e.gone = true; e.dead = true; run().dark.escaped++; }   // il abandonne : semé !
}

// Collision en DarkSide : tout le monde est une victime… sauf la police
export function darkHit(e) {
  const r = run(), d = r.dark, G = CFG.dark.gain, P = game.phase, pl = P.pl;
  if (e.type === 'policier') { if (pl.pardon > 0 || pl.inv > 0) return; return arrest(e); }
  if (e.dark || e.yeet !== undefined) return;
  e.dark = true;
  let gain = G.hit, key = null;
  switch (e.type) {
    case 'pigeon': gain = G.pigeon; d.pigeons++; key = 'n.darkPigeon'; Snd.play('coo'); Snd.play('flap'); break;
    case 'rat': gain = G.rat; d.rats++; key = 'n.darkRat'; Snd.play('squeak'); break;
    case 'mendiant': gain = G.beggar; d.beggars++; d.victims++; r.coins += 3; d.stolen += 3; key = 'n.darkBeggar'; break;
    case 'dame': gain = G.mamie; d.mamies++; d.victims++; key = 'n.darkMamie'; break;
    case 'controleur': gain = G.ctrl; d.ctrls++; d.victims++; key = 'n.darkCtrl'; break;
    default: d.victims++;
      if (chance(.45)) { r.coins++; d.stolen++; gain += G.steal; }   // on en profite pour faire les poches
  }
  addMal(gain);
  yeet(e, true);
  Snd.play('smack'); if (T[e.type] && !T[e.type].kind) Snd.hit(e.type);
  haptic('light'); P.shake = .12;
  const pop = { x: e.x, y: e.y - 24, text: '+' + gain, col: 'pink' };
  if (key) { const [t, sub] = trPair(key); notify(t, sub, { ent: e, col: 'pink', pop }); }
  else notify(trAny('dark.hit'), charName(e.type), { ent: e, col: 'pink', key: 'darkHit', quiet: true, pop });
}

export function addMal(n) {
  const r = run(), pl = game.phase.pl;
  r.mal = Math.min(100, r.mal + n);
  r.dark.maxMal = Math.max(r.dark.maxMal, Math.round(r.mal));
  if (r.mal >= 100 && !(pl.frenzy > 0)) {
    pl.frenzy = CFG.dark.frenzy; Snd.play('rage');
    const [t, sub] = trPair('n.frenzy'); notify(t, sub, { icon: 'rage', col: 'red', key: 'frenzy' });
  }
}

// Chaque image : la colère retombe doucement
export function updateDark(dt) {
  const r = run(), pl = game.phase.pl;
  pl.frenzy = Math.max(0, (pl.frenzy || 0) - dt);
  r.mal -= CFG.dark.decay * dt;
  if (r.mal <= 0) calmDown();
}

// La malveillance est retombée à zéro : on se calme, retour en mode normal
function calmDown() {
  const r = run(), P = game.phase;
  r.darkOn = false; r.mal = 0; r.ser = CFG.dark.calmSer; r.st.calmed = true;
  P.ents.forEach(e => { if (e.type === 'policier') e.dead = true; });
  P.pl.inv = 1.5; P.pl.frenzy = 0; P.tickQ = [];
  Snd.music(P.kind === 2 ? 'wagon' : P.kind === 3 ? 'exit' : 'corridor'); Snd.play('hero');
  const [t, sub] = trPair('n.calm', { n: CFG.dark.calmSer }); notify(t, sub, { icon: 'hero', col: 'green' });
}

function arrest(e) {
  const r = run();
  r.dark.arrested = true;
  Snd.play('arrest'); haptic('error'); game.phase.shake = .4;
  const [t, sub] = trPair('n.arrest'); notify(t, sub, { ent: e, col: 'blue' });
  game.state = 'trans';
  setTimeout(() => darkEnd('arrest'), 900);
}
