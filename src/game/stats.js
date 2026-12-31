// ============================================================
//  STATISTIQUES, SCORE, NOTE, TITRES DRÔLES, RECORDS ET SKINS DÉBLOQUÉS
// ============================================================
import { store } from '../core/storage.js';
import { MODES } from '../data/modes.js';
import { PLAYER_SKINS } from '../data/skins.js';
import { DARK_TITLES, GRADES, TITLES } from '../data/titles.js';

export function newStats() {
  return { hits: 0, hitBy: {}, stolen: 0, donated: 0, seatsGiven: 0, frauds: 0, fines: 0, seats: 0, straps: 0,
           pigeons: 0, yeet: 0, shiny: 0, rolex: 0, zombies: 0, pq: 0, gel: 0, items: 0, minSer: 100, bestStreak: 0,
           heroLost: 0, thieves: 0, ticketFound: false, saxTime: 0, seatsStolen: 0, calmed: false, coinsGot: 0, beggarsSeen: 0,
           cacas: 0, cacaDestroyed: 0, colombinSeen: 0, colombinDodged: 0, colombinSaved: 0, colombinHit: false,
           incidents: 0, incidentTypes: {}, refused: 0, redirected: 0, trapped: 0, seatsGivenE: 0 };
}
export function newDarkStats() {
  return { victims: 0, stolen: 0, pigeons: 0, rats: 0, beggars: 0, mamies: 0, ctrls: 0, maxMal: 0, police: 0, escaped: 0, arrested: false };
}

// Score : sérénité, pièces, héroïsme, éjections et raretés rapportent ; les bousculades coûtent.
export function computeScore(run) {
  const s = run.st, M = MODES[run.mode] || MODES.navigo;
  const raw = Math.round(run.ser) * 10 + run.coins * 20 + run.hero * 150 - s.hits * 30 + s.yeet * 50 + s.shiny * 500 + s.rolex * 200
            + s.bestStreak * 4 + s.thieves * 150 + s.cacaDestroyed * 30 + s.colombinDodged * 150 - s.cacas * 20;
  return Math.max(0, Math.round(raw * M.scoreMul));
}
// Score DarkSide : la méchanceté rapporte (c'est un jeu, hein)
export function computeDarkScore(run) {
  const d = run.dark;
  return Math.max(0, d.victims * 40 + d.stolen * 30 + d.pigeons * 25 + d.rats * 70 + d.beggars * 60 + d.mamies * 60 + d.ctrls * 50
                    + d.maxMal * 6 + d.escaped * 80 + run.coins * 10 - (d.arrested ? 500 : 0));
}
export function gradeOf(score) { for (const [g, min] of GRADES) if (score >= min) return g; return 'D'; }

function pickTitles(list, a, b) {
  const ok = list.filter(t => t.ok(a, b)).sort((x, y) => y.p - x.p);
  const n = t => (t.n ? t.n(a, b) : 0);
  let main = ok[0];
  if (main.pool) { const pool = ok.filter(t => t.pool); main = pool[Math.floor(Math.random() * pool.length)]; }
  return { main: { id: main.id, n: n(main) }, badges: ok.filter(t => t !== main && !t.pool).slice(0, 2).map(t => ({ id: t.id, n: n(t) })) };
}
// Le titre principal (le plus prioritaire rempli) + jusqu'à 2 mentions
export const titlesFor = run => pickTitles(TITLES, run.st, run);
export const darkTitlesFor = run => pickTitles(DARK_TITLES, run.dark, run);

// Record par mode (sauvegardé sur l'appareil)
export const bestOf = mode => store.get('best:' + mode, 0);
export function saveBest(mode, score) { const old = bestOf(mode); if (score > old) { store.set('best:' + mode, score); return true; } return false; }

// Skins à débloquer : renvoie la liste des skins débloqués par cette course
export const unlocks = () => store.get('unlocks', {});
export const isUnlocked = skin => !skin.unlock || !!unlocks()[skin.id];
export function checkUnlocks(run) {
  const got = unlocks(), fresh = [];
  const cond = { S: run.grade === 'S', shiny: run.st.shiny > 0, dark: !!(run.dark && run.darkWin), greve: run.mode === 'greve' && !run.darkOn,
                 pandemie: run.mode === 'pandemie' && !run.darkOn, hero: run.hero >= 8 };
  for (const s of PLAYER_SKINS) if (s.unlock && !got[s.id] && cond[s.unlock]) { got[s.id] = true; fresh.push(s.id); }
  if (fresh.length) store.set('unlocks', got);
  return fresh;
}
