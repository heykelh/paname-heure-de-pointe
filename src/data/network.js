// ============================================================
//  RÉSEAU — construit à partir du thème (theme/paname.js) :
//  RER + métro, sous forme de graphe ORIENTÉ (un parcours par sens
//  et par branche), et calcul d'itinéraire avec correspondances.
//  Les noms de stations restent dans la langue du thème.
// ============================================================
import { CFG } from '../config.js';
import THEME from '../theme/index.js';
import { tr } from '../i18n/i18n.js';
import { trajet } from './trajets.js';

const NET = THEME.network, METRO = NET.metro || { lignes: {}, stations: {}, liaisonsRER: {} };
export const LINES = {};      // LINES[L] = { c, ink, metro, courses: [[stations dans l'ordre du sens]…], rame }
export const LINE_ST = {};    // toutes les stations d'une ligne, sans doublon (listes, plan)
export const ST = {};         // ST[id] = { n: nom, lines: [lignes], x, y }
export const LIENS = METRO.liaisonsRER;

Object.entries(NET.lines).forEach(([L, d]) => { LINES[L] = { c: d.c, ink: d.ink, metro: false, courses: [d.stations, d.stations.slice().reverse()] }; });
Object.entries(METRO.lignes).forEach(([L, d]) => { LINES[L] = { c: d.couleur, ink: d.encre, metro: true, courses: d.parcours, rame: d.rame }; });
Object.entries(METRO.stations).forEach(([id, s]) => { ST[id] = { n: s.nom, lines: [], x: s.x, y: s.y }; });
Object.keys(NET.names).forEach(id => {
  const m = LIENS[id] && ST[LIENS[id][0]], p = m ? [m.x, m.y] : THEME.map.pos[id];
  ST[id] = { n: NET.names[id], lines: [], x: p[0], y: p[1] };
});
Object.keys(LINES).forEach(L => {
  LINE_ST[L] = [...new Set(LINES[L].courses.flat())];
  LINE_ST[L].forEach(id => ST[id].lines.push(L));
});

// Ordre d'affichage : 1, 2, 3, 3bis, 4… 14, puis A à E
export const LINE_ORDER = Object.keys(LINES).sort((a, b) => LINES[b].metro - LINES[a].metro || (parseInt(a) || 0) - (parseInt(b) || 0) || a.length - b.length || (a < b ? -1 : 1));
export const isMetro = L => !!(LINES[L] && LINES[L].metro);
export const linesOf = id => ST[id].lines;
// « Ligne 4 » pour le métro, « RER B » pour le RER
export const lineName = L => tr(isMetro(L) ? 'line.metro' : 'line.rer', { l: L });
// Direction d'une étape : nom complet et nom court (panneaux pixel)
export const dirName = leg => ST[leg.terminus].n;
export const dirShort = leg => NET.term[leg.terminus] || ST[leg.terminus].n.toUpperCase().slice(0, 12);
// Terminus d'une ligne (listes)
export const termini = L => [...new Set(LINES[L].courses.map(c => c[c.length - 1]))].map(id => ST[id].n);

// Stations reliées à pied (gare RER ↔ station de métro)
const NEAR = {};
const link = (a, b) => { (NEAR[a] = NEAR[a] || new Set()).add(b); (NEAR[b] = NEAR[b] || new Set()).add(a); };
Object.entries(LIENS).forEach(([r, ms]) => ms.forEach(m => link(r, m)));
if (LIENS.gdn) link('m_la_chapelle', 'm_gare_du_nord');
export const nearOf = id => [...(NEAR[id] || [])];

// Clé de la spécialité d'une station (theme.stations) : la sienne, sinon celle de la gare RER reliée (et inversement)
export function specialite(id) {
  const S = THEME.stations || {};
  if (!id) return null;
  if (S[id]) return id;
  const isM = id.startsWith('m_');
  return nearOf(id).find(o => S[o] && o.startsWith('m_') !== isM) || null;
}

// Correspondances possibles depuis (station, ligne) : [station2, ligne2, coût]
const TR = {};
function transfers(s, L) {
  const k = s + '/' + L;
  if (TR[k]) return TR[k];
  const out = [];
  [s, ...nearOf(s)].forEach(s2 => linesOf(s2).forEach(L2 => {
    if (s2 === s && L2 === L) return;
    if (L2 === L) return;                       // même ligne ailleurs : on ne descend pas pour ça
    const t = trajet(s, L, s2, L2);
    if (t) out.push([s2, L2, CFG.transfer.base + t.m / CFG.transfer.perMetres]);
  }));
  if (LINES[L].courses.length > 1) out.push([s, L, CFG.transfer.branch]);   // changer de branche ou de sens : même quai
  return TR[k] = out;
}
// Position d'une station dans un parcours
const POS = {};
Object.keys(LINES).forEach(L => { POS[L] = LINES[L].courses.map(c => new Map(c.map((id, i) => [id, i]))); });

// Itinéraire (Dijkstra) : renvoie les étapes { line, from, to, stops, path, terminus, corr }
//  path : stations traversées, sans celle de départ · corr : le trajet à pied qui précède l'étape (null pour la première)
export function computeLegs(a, b) {
  if (a === b) return [];
  const near = nearOf(a).includes(b);    // stations voisines : on prend quand même le train (sinon, il n'y a pas de jeu)
  const goal = new Map([[b, 0]]);
  if (!near) nearOf(b).forEach(s => { if (s !== a) goal.set(s, CFG.transfer.linked); });
  // nœud : station | ligne | parcours | 1 si on est arrivé en train (on ne peut changer ou sortir que dans ce cas)
  const dist = new Map(), prev = new Map(), heap = [];
  const push = n => { let i = heap.push(n) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i; const l = 2 * i + 1, r = l + 1; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } }
    return top;
  };
  const relax = (d, s, L, c, on, from) => {
    const k = s + '|' + L + '|' + c + '|' + on;
    if (dist.has(k) && dist.get(k) <= d + 1e-9) return;
    dist.set(k, d); prev.set(k, from); push([d, s, L, c, on, k]);
  };
  const board = (d, s, L, from) => LINES[L].courses.forEach((co, c) => { const i = POS[L][c].get(s); if (i !== undefined && i < co.length - 1) relax(d, s, L, c, 0, from); });
  linesOf(a).forEach(L => board(0, a, L, null));
  if (!near) nearOf(a).forEach(s => linesOf(s).forEach(L => board(CFG.transfer.linked, s, L, null)));
  while (heap.length) {
    const n = pop(), [d, s, L, c, on, k] = n;
    if (s === '*') return build(prev, prev.get(k));
    if (d > dist.get(k)) continue;
    if (on) {
      if (goal.has(s)) relax(d + goal.get(s), '*', '', 0, 0, n);
      transfers(s, L).forEach(([s2, L2, cost]) => board(d + cost, s2, L2, n));
    }
    const i = POS[L][c].get(s), nx = LINES[L].courses[c][i + 1];
    if (nx) relax(d + 1, nx, L, c, 1, n);
  }
  return [];
}
function build(prev, end) {
  const nodes = []; for (let n = end; n; n = prev.get(n[5])) nodes.unshift(n);
  const legs = [];
  nodes.forEach(([, s, L, c, on]) => {
    if (!on) { const co = LINES[L].courses[c]; legs.push({ line: L, from: s, to: s, stops: 0, path: [], terminus: co[co.length - 1], corr: null }); return; }
    const leg = legs[legs.length - 1]; leg.path.push(s); leg.to = s; leg.stops++;
  });
  legs.forEach((l, i) => { if (i) { const p = legs[i - 1]; l.corr = trajet(p.to, p.line, l.from, l.line); } });
  return legs;
}
// Noms des stations traversées par une étape (sans celle de départ)
export const stationsBetween = leg => leg.path.map(id => ST[id].n);
