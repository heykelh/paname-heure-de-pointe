// ============================================================
//  DÉROULEMENT D'UNE COURSE : phases, transitions, fin de partie.
//  Phase 1 : couloir → quai · Phase 2 : wagon · Phase 3 : sortie
//  (avec correspondance : phase 1 et 2 se répètent pour chaque ligne)
//  Chaque course tire un « événement du jour » (data/events.js).
// ============================================================
import { Snd } from '../audio/audio.js';
import { CFG } from '../config.js';
import { game } from '../core/state.js';
import { $, clamp, H, pick, rnd } from '../core/utils.js';
import { WAVE } from '../data/characters.js';
import { EVENTS } from '../data/events.js';
import { MODES } from '../data/modes.js';
import { ST, computeLegs, dirName, lineName, specialite } from '../data/network.js';
import { isReal } from '../data/trajets.js';
import { fmt, tr, trPair } from '../i18n/i18n.js';
import { input } from '../input.js';
import { haptic } from '../platform/native.js';
import { show, showWin } from '../ui/screens.js';
import { addEnt, buildWave, phaseWave } from './entities.js';
import { buildGates } from './gates.js';
import { clearNotes, notify } from './notify.js';
import { bestOf, checkUnlocks, computeDarkScore, computeScore, darkTitlesFor, gradeOf, newStats, saveBest, titlesFor } from './stats.js';
import { buildWagon } from './wagon.js';
import { corridorIncident } from './incidents.js';
import { U0, buildGeo, installGeo } from './couloir.js';
import { tutoPhase } from './tuto.js';
import THEME from '../theme/index.js';

// Événement du jour : tiré au hasard (pondéré), jamais deux fois de suite le même
export function rollEvent(prev) {
  const list = Object.entries(EVENTS).filter(([k]) => k !== prev || k === 'calme').map(([k, e]) => [k, e.w]);
  return pick(list);
}

export function newRun() {
  const s = game.sel, mode = game.mode;
  const event = game.nextEvent || rollEvent(game.run && game.run.event);
  game.nextEvent = null;
  game.run = { from: s.from, to: s.to, mode, event, wave: buildWave(mode, event), legs: computeLegs(s.from, s.to), leg: 0, phase: 1,
               ser: 100, coins: 0, hero: 0, time: 0, fines: 0, streak: 0, streakLv: 0, st: newStats(),
               darkOn: false, darkUsed: false, dark: null, mal: 0, ticket: false };
  clearNotes();
  // Synopsis : une petite histoire (trop sérieuse) avant la phase 1, + l'événement du jour
  const h = 7 + Math.floor(Math.random() * 2), m = String(Math.floor(Math.random() * 60)).padStart(2, '0');
  const stories = tr('story'), story = stories[Math.floor(Math.random() * stories.length)];
  const [en, el] = trPair('event.' + event);
  let text = fmt(story, { t: tr('story.time', { h, m }), from: ST[s.from].n, to: ST[s.to].n }) + '\n\n' + tr('gen.event', { e: en }) + ' — ' + el;
  if (mode === 'tuto') text = tr('tuto.story');
  Snd.play('chime');
  banner(mode === 'tuto' ? tr('tuto.title') : tr('story.title'), text, () => startPhase(1));
}
export function mkPlayer(x, y) { return { x, y, vx: 0, vy: 0, r: CFG.player.radius, inv: 0, boost: 0, pardon: 0, aura: 0, frenzy: 0, weapon: null, seat: null, face: 1 }; }

export function startPhase(n) {
  const run = game.run, M = MODES[run.mode];
  run.phase = n;
  const leg = run.legs[run.leg], corr = run.leg > 0;
  game.phase = { kind: n, t: 0, prog: 0, S: n === 2 ? 0 : CFG.scrollSpeed, len: (n === 1 ? CFG.phase1Length : CFG.phase3Length) * M.lenMul,
    ents: [], solids: [], decos: [], pops: [], puffs: [], spawnT: 1.2, coinT: 1, itemT: 6, pigT: 3, cortT: 4, pqT: 3,
    finish: null, scroll: 0, shake: 0, beggar: false, esc: false, pl: mkPlayer(180, n === 2 ? 600 : 590), noted: {} };
  const P = game.phase;
  // La station du couloir (départ, correspondance ou sortie) change la foule : voir theme/paname.js → stations
  // (une station de métro reliée à une gare RER reprend la spécialité de la gare : voir specialite)
  P.station = n === 1 ? specialite(leg.from) : n === 3 ? specialite(run.to) : null;
  P.wave = phaseWave();
  if (M.tuto) {   // tutoriel : pas de tourniquets, on part du quai d'un train
    if (n === 1) { P.decos.push({ kind: 'train', y: 580, line: leg.line }); P.pl.y = 545; }
    if (n === 2) buildWagon(leg);
    tutoPhase(P);
    Snd.music(n === 2 ? 'wagon' : 'corridor'); Snd.ambience(n === 2 ? 'wagon' : 'corridor');
    banner(tr('tuto.title'), n === 1 ? tr('tuto.s0') : tr('tuto.s6'));
    return;
  }
  // Trains supprimés (agression conducteur au trajet précédent) : le couloir suivant est bondé
  if (n !== 2 && run.cancelled) { run.cancelled = false; P.len *= 1.2; P.crowdMul = CFG.incident.crowd; }
  if (n === 1) corridorIncident(P);
  // Correspondance : le vrai couloir, de quai à quai (la longueur garde les allongements ci-dessus)
  if (n === 1 && corr) {
    const quai = leg.corr.f === 'meme_quai';
    installGeo(P, buildGeo(leg.corr, quai ? 1 : P.len / CFG.phase1Length, run.mode === 'greve'));
    if (P.incidentLater) { if (quai) P.incidentLater = null; else P.incidentLater.at = P.len * rnd(.1, .3); }
    P.pl = mkPlayer(180, U0); P.coinT = .3; P.itemT = 4;
  }
  if (n === 1 && !corr) { // on entre dans la gare : les tourniquets
    buildGates(520, M.jump);
    P.decos.push({ kind: 'acces', y: 560 });
  }
  if (n === 1 && corr) { P.decos.push({ kind: 'train', y: 580, line: run.legs[run.leg - 1].line }); P.pl.y = 545; } // correspondance : on descend du train précédent
  if (n === 3) { P.decos.push({ kind: 'train', y: 580 }); P.pl.y = 545; } // on descend du train
  if (n === 2) buildWagon(leg);

  const dir = dirName(leg), line = lineName(leg.line);
  let title, text;
  if (n === 1) {
    title = corr ? tr('ph1.corrTitle', { s: ST[leg.from].n }) : tr('ph1.title');
    const t = leg.corr;
    text = (corr ? tr('ph1.corrText', { l: line, d: dir }) + (t.f === 'meme_quai' ? tr('ph1.quai') : tr('ph1.metres', { m: t.m }) + tr(isReal(t) ? 'geo.real' : 'geo.approx') + '. ' + tr(specialite(leg.from) === THEME.network.megaHub ? 'ph1.chatelet' : 'ph1.signs'))
                 : tr('ph1.textL', { l: line, d: dir }))
         + tr('ph1.core') + (M.jump ? tr('ph1.sans') : '') + (run.mode === 'greve' ? tr('ph1.greve') : '') + (run.mode === 'pandemie' ? tr('ph1.pandemie') : '') + (run.mode === 'caca' ? tr('ph1.caca') : '');
  } else if (n === 2) {
    title = tr('ph2.title'); text = tr('ph2.text', { n: leg.stops });
  } else {
    title = tr('ph3.title'); text = tr('ph3.text', { s: ST[run.to].n }) + (M.inspectors ? tr('ph3.sans') : '');
  }
  if (run.darkOn) text = tr('dark.text');
  Snd.music(run.darkOn ? 'darkside' : n === 1 ? M.music || 'corridor' : n === 2 ? 'wagon' : 'exit');
  Snd.ambience(n === 2 ? 'wagon' : 'corridor');
  Snd.play('phase');
  banner(title, text);
}
// next : ce qui se passe quand on appuie sur le bouton (par défaut, la phase commence)
export function banner(title, text, next = null) {
  game.bannerNext = next;
  game.state = 'banner'; $('#bnT').textContent = title; $('#bnP').textContent = text; show('banner');
  setTimeout(() => $('#bnGo').focus(), 50);
}
export function startPlaying() {
  game.state = 'play'; show(null);
  const run = game.run, P = game.phase;
  if (P.kind === 2) Snd.play('doorsClose');
  // Rappel de l'événement du jour au tout début de la course
  if (P.kind === 1 && run.leg === 0 && !run.eventShown && run.event !== 'calme') {
    run.eventShown = true;
    const [t, sub] = trPair('event.' + run.event);
    notify(t, sub, { icon: 'ticket', col: 'gold' });
  }
  // Spécialité de la station (Châtelet, Gare du Nord…)
  if (P.station && !P.stationShown && run.mode !== 'tuto' && THEME.stations && THEME.stations[P.station]) {
    P.stationShown = true;
    const [t, sub] = trPair('station.' + P.station);
    notify(t, sub, { icon: 'station', col: 'gold' });
  }
}
export function phaseDone() {
  game.state = 'trans'; input.tgt = null; input.drag = false;
  const run = game.run, n = game.phase.kind;
  if (n === 1) { Snd.play('quai'); return startPhase(2); }   // le train entre en gare
  if (n === 2) {
    if (run.leg < run.legs.length - 1) { run.leg++; return startPhase(1); }
    return startPhase(3);
  }
  Snd.play('sortie');   // l'air libre !
  win();
}

export function gameOver(why) {
  const run = game.run;
  game.state = 'over'; Snd.play('over'); Snd.ambience('none'); haptic('error');
  if (why === 'fine') { $('#ovT').textContent = tr('over.fine'); $('#ovP').textContent = tr('over.fineP', { fine: CFG.fine }); }
  else if (why === 'colombin') { $('#ovT').textContent = trPair('n.colombin')[0]; $('#ovP').textContent = trPair('n.colombin')[1]; }
  else { $('#ovT').textContent = tr('over.ser'); $('#ovP').textContent = tr('over.serP', { a: ST[run.from].n, b: ST[run.to].n }); }
  $('#ovS').textContent = tr('over.stats', { h: run.st.hits, c: run.coins, r: run.hero });
  // Sérénité à zéro : on propose de péter un câble (mode DarkSide), une fois par course
  // Le titre de la honte
  const s = run.st, id = why === 'colombin' ? 'colombin' : why === 'fine' ? 'fine' : s.cacas >= 5 ? 'caca' : (s.hitBy.jeanceles || 0) >= 2 ? 'jc' : 'd' + (1 + Math.floor(Math.random() * 4));
  const [ot, ow] = trPair('ottl.' + id, { n: s.cacas });
  $('#ovTitle').textContent = ot; $('#ovWhy').textContent = ow;
  const offer = why !== 'fine' && !run.darkUsed && run.mode !== 'tuto';
  $('#darkBox').hidden = !offer;
  show('over');
}
export function win() {
  const run = game.run, M = MODES[run.mode];
  if (run.darkOn) return darkEnd('exit');
  game.state = 'win'; Snd.play('win'); Snd.ambience('none'); haptic('success');
  run.heroBonus = M.heroBonus; run.hero += M.heroBonus;
  run.score = computeScore(run); run.grade = gradeOf(run.score);
  run.prevBest = bestOf(run.mode); run.record = saveBest(run.mode, run.score);
  run.titles = titlesFor(run);
  run.unlocked = checkUnlocks(run);
  setTimeout(() => { if (game.state === 'win') Snd.play(run.record ? 'record' : 'grade'); }, 1300);
  if (run.unlocked.length) setTimeout(() => { if (game.state === 'win') Snd.play('unlock'); }, 2600);
  showWin(run);
}
// Fin d'une course DarkSide : sortie atteinte (exit) ou arrestation (arrest)
export function darkEnd(reason) {
  const run = game.run;
  game.state = 'win'; Snd.music('none'); Snd.ambience('none'); haptic(reason === 'arrest' ? 'error' : 'success');
  if (reason === 'arrest') Snd.play('over'); else Snd.play('win');
  run.darkWin = reason === 'exit';
  run.score = computeDarkScore(run); run.grade = gradeOf(run.score);
  run.prevBest = bestOf('darkside'); run.record = saveBest('darkside', run.score);
  run.titles = darkTitlesFor(run);
  run.unlocked = checkUnlocks(run);
  if (run.unlocked.length) setTimeout(() => { if (game.state === 'win') Snd.play('unlock'); }, 2200);
  showWin(run);
}
export function pause() {
  if (game.state !== 'play') return;
  game.state = 'pause'; input.tgt = null; input.drag = false; Snd.setPaused(true); Snd.play('pause');
  show('pause'); setTimeout(() => $('#resumeBtn').focus(), 30);
}
export function resume() { game.state = 'play'; Snd.init(); Snd.setPaused(false); Snd.play('unpause'); show(null); }
export function toTitle() { game.run = null; game.state = 'menu'; clearNotes(); Snd.setPaused(false); Snd.music('menu'); Snd.ambience('menu'); makeAmbient(); show('title'); }

/* ---------- Écran titre : la foule qui déambule en fond ---------- */
export function makeAmbient() {
  game.phase = { kind: 0, t: 0, S: 40, ents: [], solids: [], decos: [], pops: [], puffs: [], scroll: 0, pl: null };
  for (let i = 0; i < 16; i++) addEnt(pick(WAVE.filter(w => w[0] !== 'runner' && w[0] !== 'rat')), rnd(30, 330), rnd(260, 640));
}
export function updateAmbient(dt) {
  const P = game.phase;
  P.t += dt; P.scroll = (P.scroll + 30 * dt) % 768;
  for (const e of P.ents) {
    e.t += dt;
    if ((e.k -= dt) <= 0) { e.k = rnd(1, 2.5); const a = rnd(0, 6.28); e.vx = Math.cos(a) * 22; e.vy = Math.sin(a) * 18 + 8; }
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (e.x < 36 || e.x > 324) { e.vx *= -1; e.x = clamp(e.x, 36, 324); }
    if (e.y > H + 30) { e.y = 250; e.x = rnd(30, 330); }
    if (e.y < 250) e.vy = Math.abs(e.vy);
  }
}
