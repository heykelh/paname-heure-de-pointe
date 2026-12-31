// ============================================================
//  TUTORIEL — une course guidée, pas à pas, pour comprendre le délire.
//  Nation → Châtelet (RER A). Chaque étape attend que le joueur ait
//  fait l'action demandée (texte affiché en bas de l'écran).
//  Étapes : bouger → pièces → éviter → objet → mendiant → couloir →
//           s'asseoir → la mamie (choix) → conclusion.
// ============================================================
import { CFG } from '../config.js';
import { game } from '../core/state.js';
import { store } from '../core/storage.js';
import { dirShort } from '../data/network.js';
import { tr } from '../i18n/i18n.js';
import { Snd } from '../audio/audio.js';
import { addEnt } from './entities.js';
import { banner, newRun, toTitle } from './run.js';

export function startTuto() {
  game.sel = { step: 'to', from: 'nation', to: 'chatelet', pending: null };
  game.mode = 'tuto'; game.nextEvent = 'calme';
  newRun();
}
const S = n => tr('tuto.s' + n);
function go(step) {
  const T = game.phase.tuto; T.step = step; T.t = 0; T.done = false; T.text = S(step); T.sub = null;
  Snd.play('select');
}
// Appelé au début de chaque phase du tutoriel
export function tutoPhase(P) {
  if (P.kind === 1) { P.S = 0; P.len = 700; P.tuto = { step: -1 }; go(0); P.tuto.target = { x: 180, y: 300 }; }
  if (P.kind === 2) { P.tuto = { step: -1 }; go(6); }
}
// Toucher l'écran fait avancer les étapes « à lire »
export function tutoTap() {
  const P = game.phase; if (!P || !P.tuto || game.state !== 'play') return;
  if (P.tuto.step === 8 && P.tuto.t > .6) endTuto();
}
function endTuto() {
  store.set('tutoDone', true);
  Snd.play('win');
  banner(tr('tuto.doneT'), tr('tuto.doneP'), () => toTitle());
}

export function updateTuto(dt) {
  const P = game.phase, T = P.tuto, pl = P.pl, run = game.run;
  if (!T) return;
  T.t += dt;
  run.ser = Math.max(run.ser, 20);   // dans le tutoriel, on ne perd pas
  switch (T.step) {
    case 0: if (Math.hypot(pl.x - T.target.x, pl.y - T.target.y) < 26) { T.target = null; T.coins0 = run.coins; go(1); for (let i = 0; i < 6; i++) addEnt('piece', 120 + i * 24, 220 + (i % 2) * 20); } break;
    case 1: if (run.coins - T.coins0 >= 5) { T.hits0 = run.st.hits; go(2); [-50, 0, 50].forEach((dx, i) => { const e = addEnt('basique', pl.x + dx, 90 + i * 30); e.forceV = 50; }); } break;
    case 2:
      if (run.st.hits > T.hits0 && !T.hitShown) { T.hitShown = true; T.text = S('2hit'); T.t = 3; }
      if (T.t > 7.5) { go(3); addEnt('pardon', 180, 230); P.ents.forEach(e => { if (e.type === 'basique') e.dead = true; }); }
      break;
    case 3: if (pl.pardon > 0) { go(4); addEnt('mendiant', 300, 260); run.coins = Math.max(run.coins, 2); } break;
    case 4: if (run.st.donated > 0) { go(5); P.S = CFG.scrollSpeed; P.prog = 0; } break;
    case 5:
      if ((T.spawn = (T.spawn ?? 1.5) - dt) <= 0 && P.prog < P.len - 150) { T.spawn = 1.8; addEnt('basique', 60 + Math.random() * 240, -20); }
      if ((T.coin = (T.coin ?? .8) - dt) <= 0) { T.coin = 2; addEnt('piece', 80 + Math.random() * 200, -20); }
      if (P.prog >= P.len && !P.finish) { const leg = run.legs[run.leg]; P.finish = { y: -40, label: tr('plaque.quai') + ' ' + dirShort(leg) }; }
      break;
    case 6: P.timer = Math.max(P.timer, 30); if (pl.seat) { go(7); const side = pl.x < 180 ? 128 : 232; const d = addEnt('dame', side, Math.min(600, pl.y + 90)); d.k = 0; } break;
    case 7: { P.timer = Math.max(P.timer, 30); const d = P.ents.find(e => e.type === 'dame'); if (!d || d.done) { go(8); } break; }
    case 8: P.timer = Math.max(P.timer, 30); if (T.t > 14) endTuto(); break;
  }
}
