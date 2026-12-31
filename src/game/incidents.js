// ============================================================
//  INCIDENTS : malaise voyageur, agression voyageur, agression conducteur.
//  Dans le wagon : le train s'arrête entre deux stations (le trajet dure plus
//  longtemps, la sérénité s'use si on est debout).
//  Dans un couloir : le trafic est perturbé, le couloir est plus long et plus bondé.
//  Annonces aigries garanties.
// ============================================================
import { Snd } from '../audio/audio.js';
import { CFG } from '../config.js';
import { game } from '../core/state.js';
import { any, chance, rnd, shuffle } from '../core/utils.js';
import { trAny, trPair } from '../i18n/i18n.js';
import { haptic } from '../platform/native.js';
import { notify } from './notify.js';

const TYPES = ['malaise', 'malaise', 'agressionV', 'agressionC'];   // le malaise voyageur, grand classique

// Au début d'un trajet en wagon : y aura-t-il un incident, et quand ?
export function planWagonIncident(P) {
  const run = game.run;
  if (run.darkOn || run.mode === 'tuto' || !chance(CFG.incident.wagonChance)) return;
  P.incidentAt = P.timerMax * rnd(.3, .65); P.incidentType = any(TYPES);
}
// Dans un couloir (phase 1) : trafic perturbé
export function corridorIncident(P) {
  const run = game.run;
  if (run.darkOn || run.mode === 'tuto' || P.kind !== 1 || !chance(CFG.incident.corridorChance)) return;
  const type = any(TYPES);
  P.len *= CFG.incident.corridorLen; P.crowdMul = CFG.incident.crowd; P.incidentLater = { type, at: P.len * rnd(.15, .3) };
}
function announceIncident(type, corridor) {
  const P = game.phase, run = game.run;
  run.st.incidents++; run.st.incidentTypes[type] = (run.st.incidentTypes[type] || 0) + 1;
  Snd.play('incident'); haptic('medium');
  P.tickQ = []; P.tick = { msg: trAny('tick.incident.' + type), x: 182, w: 999 };
  const [t, sub] = trPair((corridor ? 'n.incidentC.' : 'n.incident.') + type);
  notify(t, sub, { icon: 'incident', col: 'red', key: 'incident' });
}
// Appelé à chaque image dans le wagon : renvoie true si le train est à l'arrêt (le chrono est figé)
export function updateWagonIncident(dt) {
  const P = game.phase, pl = P.pl;
  if (P.incidentAt !== undefined && !P.doorsOpen && P.timer <= P.incidentAt) {
    const type = P.incidentType; P.incidentAt = undefined;
    P.halt = CFG.incident.halt[type]; P.haltType = type; P.shake = .3; Snd.play('brake');
    announceIncident(type, false);
    if (type === 'malaise') {   // un voyageur s'effondre, d'autres s'approchent
      const vic = P.ents.find(e => e.type === 'debout' && !e.go && Math.abs(e.x - 180) < 50);
      if (vic) { vic.lying = true; vic.calm = true; }
    }
    if (type === 'agressionV') shuffle(P.ents.filter(e => e.type === 'debout' && !e.go)).slice(0, 8).forEach(e => { e.x = Math.max(P.wg.npc0, Math.min(P.wg.npc1, e.x + rnd(-30, 30))); e.y += rnd(-20, 20); });
    if (type === 'agressionC') game.run.cancelled = true;   // les trains suivants sont supprimés : le prochain couloir sera bondé
  }
  if (P.halt > 0) {
    P.halt -= dt;
    if (!pl.seat) game.run.ser = Math.max(1, game.run.ser - .5 * dt);   // debout, à l'arrêt, dans la chaleur…
    if (P.halt <= 0) { P.halt = 0; P.haltType = null; P.ents.forEach(e => { if (e.lying) { e.lying = false; e.dead = true; } }); Snd.play('doorsClose'); }
    return true;
  }
  return false;
}
// Appelé à chaque image dans un couloir
export function updateCorridorIncident() {
  const P = game.phase;
  if (P.incidentLater && P.prog >= P.incidentLater.at) { const type = P.incidentLater.type; P.incidentLater = null; announceIncident(type, true); }
}
