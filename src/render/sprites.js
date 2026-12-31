import { ctx } from '../core/canvas.js';
import { hash } from '../core/utils.js';
import { PLAYER_TONES, skinById } from '../data/skins.js';
import THEME from '../theme/index.js';
import { LINES } from '../data/network.js';
import { drawTiny } from './font.js';

// ============================================================
//  PIXEL ART — sprites originaux dessinés en code (style NES).
//  Un personnage = une TÊTE (8 lignes) + un CORPS (10 lignes), 12×18 pixels,
//  avec 4 images de marche (bras et jambes qui alternent).
//  Chaque lettre = une couleur de la palette :
//    K contour · H cheveux · S peau · E yeux · C haut · P pantalon · F chaussures
//    A accessoire (casquette, bonnet…) · T cravate · W blanc / rayures
//  Les minuscules (h, s, c, p, a, m) sont des ombres calculées automatiquement,
//  j un reflet dans les cheveux, r les joues roses.
//  Détails du visage (face) : 'beard' barbe, 'mustache' moustache, 'glasses' lunettes,
//  'shades' lunettes noires, 'blush' joues roses.
//  Pour changer une tenue : PAL. Pour une coiffure : HEADS. Pour un skin du joueur : data/skins.js.
// ============================================================
export const B = v => Math.round(v / 2);
export const F8 = '8px "Press Start 2P", monospace';
export const ENAMEL = THEME.colors.enamel;

export function spr(rows, map) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length)), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const col = map[r[x]]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } } });
  return c;
}
// Assombrit (k < 1) ou éclaircit (k > 1) une couleur #RRGGBB
export function darken(hex, k = .72) {
  const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k)));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
}

// Mélange deux couleurs (k = part de b)
export function mix(a, b, k) {
  const A = parseInt(a.slice(1), 16), Bc = parseInt(b.slice(1), 16), f = s => Math.round(((A >> s) & 255) * (1 - k) + ((Bc >> s) & 255) * k);
  return '#' + [f(16), f(8), f(0)].map(v => v.toString(16).padStart(2, '0')).join('');
}

/* ---------- Coiffures (8 lignes × 12) ---------- */
const FACE = ['.KSSESSESsK.', '.KSSSSSSSsK.', '..KSSmmSsK..', '...KKssKK...'];
const HEADS = {
  short:    ['...KKKKKK...', '..KHjjHHHK..', '.KHHHHHHHhK.', '.KHSSSSSShK.'].concat(FACE),
  long:     ['...KKKKKK...', '..KHjjHHHK..', '.KHHHHHHHhK.', 'KHHSSSSSShhK', 'KHSSESSESshK', 'KHSSSSSSSshK', 'KHHKSmmSKhhK', '.KKKKssKKKK.'],
  cap:      ['...KKKKKK...', '..KAAbAAAK..', '.KAAAAAAAaK.', 'KaaaaaaaaaaK'].concat(FACE),
  bald:     ['...KKKKKK...', '..KSjSSSSK..', '.KSSSSSSSsK.', '.KHSSSSSShK.'].concat(FACE),
  bun:      ['....KKKK....', '...KHjHhK...', '..KHHHHHHK..', '.KHSSSSSShK.'].concat(FACE),
  hood:     ['...KKKKKK...', '..KCCCCCCK..', '.KCCCCCCCcK.', '.KCKSSSSKcK.', '.KCSESSEScK.', '.KCSSSSSScK.', '.KCKSmmSKcK.', '..KKKssKKK..'],
  puff:     ['..KKKKKKKK..', '.KHjjHHHHhK.', 'KHHHHHHHHHhK', 'KHHSSSSSShhK'].concat(FACE),
  beanie:   ['...KKKKKK...', '..KAAbAAAK..', '.KAAAAAAAaK.', '.KaaaaaaaaK.'].concat(FACE),
  beret:    ['....KKKKK...', '..KKAAbAAK..', '.KAAAAAAAaK.', '.KHSSSSSShK.'].concat(FACE),
  headband: ['...KKKKKK...', '..KHjjHHHK..', '.KHHHHHHHhK.', '.KAAAAAAAaK.'].concat(FACE),
  mohawk:   ['.....KK.....', '....KHjK....', '..KKKHHKKK..', '.KSSSHHSSsK.'].concat(FACE),
  backcap:  ['...KKKKKK...', '..KAAAAAAK..', '.KAAAAAAAaK.', '.KHSSSSSShK.'].concat(FACE)
};
// Détails du visage : remplacent certaines lignes de la tête
function applyFace(rows, face, head) {
  const r = rows.slice(), set = (i, s) => { if (head !== 'hood' || i < 3) r[i] = s; };
  for (const f of face || []) {
    if (f === 'beard') { set(5, '.KHSSSSSShK.'); set(6, '..KHHmmHhK..'); set(7, '...KKhhKK...'); }
    if (f === 'mustache') set(6, '..KSHHHhsK..');
    if (f === 'glasses') r[4] = r[4].slice(0, 3) + 'KWKKWK' + r[4].slice(9);
    if (f === 'shades') r[4] = r[4].slice(0, 3) + 'KKKKKK' + r[4].slice(9);
    if (f === 'blush') r[5] = r[5].slice(0, 2) + 'r' + r[5].slice(3, 8) + 'r' + r[5].slice(9);
  }
  return r;
}
/* ---------- Corps (10 lignes × 12) : 4 images [debout, pas A, debout, pas B] ---------- */
const LEGS0 = ['...KPPKPpK..', '...KPPKPpK..', '...KPPKPpK..', '...KFFKFFK..'];
const LEGS1 = ['..KPPKKPpK..', '..KPPK.KpPK.', '.KPPK..KpPK.', '.KFFK...KFFK'];
const BELT = '.KKKPPPPpKK.';
const arms = (rows, step) => {   // balancement des bras
  if (!step) return rows;
  const r = rows.slice();
  if (step === 1) { r[3] = 'KSSK' + r[3].slice(4); r[4] = '.KKK' + r[4].slice(4); }
  else { r[3] = r[3].slice(0, 9) + 'KsK'; r[4] = r[4].slice(0, 9) + 'KK.'; }
  return r;
};
const TORSO = ['..KKCCCCKK..', '.KCCCCCCCcK.', 'KCCKCCCCcKcK', 'KCCKCCCCcKcK', 'KSSKCCCCcKsK'];
const TIE = ['..KKCWWCKK..', '.KCCCTTCCcK.', 'KCCKCTTCcKcK', 'KCCKCTTCcKcK', 'KSSKCTTCcKsK'];
const STRIPES = ['..KKCCCCKK..', '.KWWWWWWWWK.', 'KCCKCCCCcKcK', 'KWWKWWWWWKWK', 'KSSKCCCCcKsK'];
const bodyFrames = (top, low0, low1) => [0, 1, 2, 3].map(i => arms(top, i === 1 ? 1 : i === 3 ? 2 : 0).concat(i % 2 ? low1 : low0));
const COAT0 = ['.KCCCCCCCcK.', '..KCCCCCcK..'].concat(LEGS0.slice(1)), COAT1 = ['.KCCCCCCCcK.', '..KCCCCCcK..'].concat(LEGS1.slice(1));
const ROBE = ['.KCCCCCCCcK.', '.KCCCCCCCcK.', 'KCCCCCCCCccK', 'KKKKKKKKKKKK'];
// Short + tongs (Jean-Célestin) : les mollets sont à l'air
const SHORTS0 = [BELT, '...KPPKPpK..', '...KSSKSsK..', '...KSSKSsK..', '...KFFKFFK..'];
const SHORTS1 = [BELT, '..KPPKKPpK..', '..KSSK.KsSK.', '.KSSK..KsSK.', '.KFFK...KFFK'];
const BODIES = {
  std:     bodyFrames(TORSO, [BELT].concat(LEGS0), [BELT].concat(LEGS1)),
  coat:    bodyFrames(TORSO, COAT0, COAT1),
  tie:     bodyFrames(TIE, [BELT].concat(LEGS0), [BELT].concat(LEGS1)),
  stripes: bodyFrames(STRIPES, [BELT].concat(LEGS0), [BELT].concat(LEGS1)),
  robe:    bodyFrames(TORSO, ROBE.concat(['...KFK.KFK..']), ROBE.concat(['..KFK..KFK..'])),
  shorts:  bodyFrames(TORSO, SHORTS0, SHORTS1)
};
const TOPS = { std: TORSO, coat: TORSO, tie: TIE, stripes: STRIPES, robe: TORSO, shorts: TORSO };
const SIT_LEGS = ['.KKPPPPPpKK.', '..KFFKKFFK..'];
/* ---------- Enfant (9×13) ---------- */
const KTOP = ['..KKKKK..', '.KHjHHHK.', 'KHHHHHHhK', 'KHSSSSShK', 'KSESSSEsK', '.KrSmSrK.', '..KKsKK..', '.KCCCCcK.', 'KCKCCCKcK', 'KSKCCCKsK', '.KPPPPpK.'];
const KID = [KTOP.concat(['.KPK.KpK.', '.KFK.KFK.']), KTOP.concat(['KPK...KpK', 'KFK...KFK'])];

/* ---------- Palettes : tenues parisiennes ---------- */
export const PAL = {
  player:       { H: '#5A3A20', S: '#F0D0B0', C: '#F8B800', P: '#0000BC', F: '#F8F8F8', A: '#0058F8', head: 'cap' },
  shlagg:       { H: '#8A6A3A', S: '#E8C090', C: '#6B6B3A', P: '#4A3A2A', F: '#2A2018', head: 'long', body: 'coat', face: ['beard'] },
  shlagg_rolex: { H: '#8A6A3A', S: '#E8C090', C: '#5A2A5A', P: '#4A3A2A', F: '#C8A030', head: 'long', body: 'coat', face: ['beard'] },
  shiny0:       { H: '#F8D878', S: '#FCE8C0', C: '#F8B800', P: '#E8A030', F: '#F8F8F8', E: '#A83800', head: 'long', body: 'coat', face: ['beard'] },
  shiny1:       { H: '#F878F8', S: '#FCE0F0', C: '#E040C0', P: '#A040A0', F: '#F8F8F8', E: '#5A0050', head: 'long', body: 'coat', face: ['beard'] },
  shiny2:       { H: '#78F8F8', S: '#E0FCFC', C: '#3CBCFC', P: '#0078C8', F: '#F8F8F8', E: '#003860', head: 'long', body: 'coat', face: ['beard'] },
  shiny3:       { H: '#B8F818', S: '#F0FCD0', C: '#58D854', P: '#00A844', F: '#F8F8F8', E: '#005000', head: 'long', body: 'coat', face: ['beard'] },
  tchipeur:     { H: '#2A1A10', S: '#F0C8A0', C: '#D8432F', P: '#202020', F: '#F8F8F8', A: '#202020', head: 'beanie' },
  frotteur:     { H: '#9A9A9A', S: '#F0C8A0', C: '#B8A070', P: '#5A4A3A', F: '#101010', head: 'bald', body: 'coat', face: ['mustache'] },
  susu:         { H: '#101010', S: '#F0C8A0', C: '#A8C8E8', P: '#2A3A5A', F: '#F8F8F8', head: 'short' },
  theologiste:  { H: '#C8C8C8', S: '#F0C8A0', C: '#F0F0E8', P: '#F0F0E8', F: '#5A3A20', head: 'bald', body: 'robe', face: ['beard'] },
  voleur:       { H: '#202020', S: '#F0C8A0', C: '#303038', P: '#202020', F: '#101010', head: 'hood' },
  artiste:      { H: '#E8B830', S: '#F0C8A0', C: '#9B2D8A', P: '#202020', F: '#F8F8F8', head: 'puff', face: ['mustache'] },
  enfant:       { H: '#C8501E', S: '#F0C8A0', C: '#F2C230', P: '#2E5FA8', F: '#F8F8F8' },
  poussette:    { H: '#5A3A20', S: '#F0C8A0', C: '#C86A8A', P: '#2A2A3A', F: '#101010', head: 'long', face: ['blush'] },
  encombrant:   { H: '#E8D8B0', S: '#F0A890', C: '#4AA8D8', P: '#C8B080', F: '#F8F8F8', A: '#F8F8F8', head: 'cap', face: ['shades'] },
  runner:       { H: '#101010', S: '#F0C8A0', C: '#3AB86A', P: '#101010', F: '#F8F8F8', A: '#F8F8F8', head: 'headband' },
  controleur:   { H: '#1D2A5C', S: '#F0C8A0', C: '#1D2A5C', P: '#101828', F: '#101010', A: '#1D2A5C', T: '#2FD0A8', W: '#F8F8F8', head: 'cap', body: 'tie', face: ['mustache'] },
  manifestant:  { H: '#3A2A1A', S: '#F0C8A0', C: '#F07D19', P: '#2A3A5A', F: '#101010', A: '#E83A2A', head: 'beanie' },
  trottinette:  { H: '#2A1A10', S: '#F0C8A0', C: '#3A3A48', P: '#202020', F: '#F8F8F8', A: '#101010', head: 'cap', face: ['shades'] },
  tousseur:     { H: '#7A6A5A', S: '#F0C8A0', C: '#7A8A5A', P: '#3A3A3A', F: '#2A2A2A', head: 'short', body: 'coat', face: ['glasses'] },
  zombie:       { H: '#3A4A2A', S: '#8CB070', C: '#5A5A6A', P: '#3A3A4A', F: '#2A2A2A', E: '#F83800', head: 'short' },
  sixseven:     { H: '#B8B8B8', S: '#F0C8A0', C: '#B8F818', P: '#3A5AA8', F: '#F8F8F8', A: '#E83A2A', head: 'backcap', face: ['beard'] },
  mais:         { H: '#2A1A10', S: '#F0C8A0', C: '#8A5A2A', P: '#3A3A3A', F: '#2A2A2A', A: '#3A6A3A', head: 'beanie', face: ['mustache'] },
  shlagg_casquette: { H: '#8A6A3A', S: '#E8C090', C: '#6B5A3A', P: '#4A3A2A', F: '#2A2018', A: '#E83A2A', head: 'cap', body: 'coat', face: ['beard'] },
  wesh:         { H: '#2A1A10', S: '#F0C8A0', C: '#2A4AC8', P: '#2A4AC8', F: '#F8F8F8', A: '#202020', head: 'cap' },
  jeanceles:    { H: '#4A3A2A', S: '#F8E0C8', C: '#202020', P: '#3A4A6A', F: '#D8B090', head: 'long', body: 'shorts', face: ['glasses'] },
  guitariste:   { H: '#5A3A20', S: '#F0C8A0', C: '#8A6A4A', P: '#3A3A3A', F: '#2A2A2A', A: '#C83A3A', head: 'beanie', body: 'coat', face: ['beard'] },
  enceinte:     { H: '#5A3020', S: '#F0C8A0', C: '#E87AA0', P: '#3A3A5A', F: '#101010', head: 'long', body: 'robe', face: ['blush'] },
  lanceur:      { H: '#3A2A1A', S: '#F0C8A0', C: '#6A5A3A', P: '#3A3A3A', F: '#2A2A2A', A: '#5A3A1A', head: 'beanie', face: ['beard'] },
  shlagg_ultime:{ H: '#6A4A2A', S: '#E8C090', C: '#5A3A1A', P: '#3A2A1A', F: '#2A1A10', head: 'long', body: 'coat', face: ['beard', 'shades'] },
  policier:     { H: '#2A1A10', S: '#F0C8A0', C: '#1A2A5A', P: '#101828', F: '#101010', A: '#1A2A5A', T: '#101828', W: '#A8C8F0', head: 'cap', body: 'tie' },
  mendiant:     { H: '#6A6A6A', S: '#B87A4A', C: '#6A3A2A', P: '#3A3A3A', F: '#2A2A2A', A: '#3A5A3A', head: 'beanie', body: 'coat', face: ['beard'] },
  dame:         { H: '#F0F0F0', S: '#F0C8A0', C: '#B07AA0', P: '#5A4A7A', F: '#101010', head: 'bun', body: 'robe', face: ['glasses', 'blush'] },
  // La foule (wagon, groupes) : deb0…deb7
  deb0: { H: '#2A1A10', S: '#F0C8A0', C: '#1C2440', P: '#3A3A3A', F: '#101010', head: 'short', face: ['glasses'] },
  deb1: { H: '#101010', S: '#7A4A2A', C: '#5A5A5A', P: '#2A3A5A', F: '#F8F8F8', head: 'short', face: ['beard'] },
  deb2: { H: '#C8A060', S: '#F0C8A0', C: '#B8A070', P: '#2A2A2A', F: '#5A3A20', head: 'long', body: 'coat', face: ['blush'] },
  deb3: { H: '#5A3020', S: '#C88050', C: '#7A1A2A', P: '#202020', F: '#101010', A: '#202020', head: 'cap' },
  deb4: { H: '#101010', S: '#5A3018', C: '#E8E0D0', P: '#3A4A6A', F: '#F8F8F8', head: 'puff' },
  deb5: { H: '#8A8A8A', S: '#F0C8A0', C: '#2A5A3A', P: '#3A3A3A', F: '#3A2A1A', head: 'bald', body: 'coat', face: ['beard'] },
  deb6: { H: '#D8A040', S: '#F8D8B8', C: '#202020', P: '#101010', F: '#F8F8F8', head: 'long', face: ['blush'] },
  deb7: { H: '#3A2A1A', S: '#B87A4A', C: '#4A7AB8', P: '#2A2A2A', F: '#101010', A: '#C83A3A', head: 'beanie', face: ['glasses'] }
};
export const SKINS = ['#F0C8A0', '#E0A878', '#B87A4A', '#7A4A2A'];
// Personnages négatifs (ceux qui font perdre de la sérénité) : uniquement les teintes claires
export const NEG_SKINS = [0, 1];
// Personnages bienveillants : toutes les teintes
export const KIND = ['mendiant', 'dame', 'enceinte'];
// Tenues de foule (deb0…deb7) utilisées par les gêneurs : seulement celles à peau claire
export const LIGHT_DEB = [0, 2, 5, 6];
export const SKINNED = ['tchipeur', 'voleur', 'shlagg', 'shlagg_rolex', 'susu', 'frotteur', 'runner', 'artiste', 'mendiant', 'theologiste', 'encombrant',
                        'poussette', 'controleur', 'dame', 'manifestant', 'trottinette', 'tousseur', 'sixseven', 'mais', 'policier',
                        'shlagg_casquette', 'wesh', 'jeanceles', 'guitariste', 'enceinte', 'lanceur', 'shlagg_ultime'];

/* ---------- Fabrication des sprites (mis en cache) ---------- */
const CACHE = new Map();
function colorMap(pal) {
  const m = { K: '#000000', W: pal.W || '#F8F8F8', E: pal.E || '#000000', T: pal.T || '#C8102E', r: '#F09090' };
  for (const k of ['H', 'S', 'C', 'P', 'F', 'A']) if (pal[k]) { m[k] = pal[k]; m[k.toLowerCase()] = darken(pal[k], k === 'S' ? .82 : .72); }
  if (pal.H) m.j = darken(pal.H, 1.45); else m.j = m.H;
  if (pal.A) m.b = darken(pal.A, 1.4);
  if (!pal.H) m.H = m.h = m.j = '#202020';
  m.m = darken(pal.S, .62); m.r = mix(pal.S, '#E83A2A', .35);
  return m;
}
function palOf(key, skin) { const p = PAL[key] || PAL.deb0; return skin === undefined ? p : Object.assign({}, p, { S: SKINS[skin] }); }
const headRows = p => applyFace(HEADS[p.head || 'short'], p.face, p.head);
// Personnage debout. key : clé de PAL · skin : index de SKINS (ou undefined) · frame : 0 à 3
export function body(key, skin, frame = 0) {
  const id = 'b|' + key + '|' + skin + '|' + frame;
  let c = CACHE.get(id); if (c) return c;
  const p = palOf(key, skin);
  c = spr(headRows(p).concat(BODIES[p.body || 'std'][frame & 3]), colorMap(p)); CACHE.set(id, c); return c;
}
// Personnage assis (12×15)
export function seated(key, skin) {
  const id = 's|' + key + '|' + skin;
  let c = CACHE.get(id); if (c) return c;
  const p = palOf(key, skin);
  c = spr(headRows(p).concat(TOPS[p.body || 'std'], SIT_LEGS), colorMap(p)); CACHE.set(id, c); return c;
}
// Enfant (9×13) ; sit = assis
export function kid(key, frame = 0, sit = false) {
  const id = 'k|' + key + '|' + frame + '|' + sit;
  let c = CACHE.get(id); if (c) return c;
  c = spr(sit ? KTOP.slice(0, 10) : KID[frame & 1], colorMap(PAL[key])); CACHE.set(id, c); return c;
}
// Contour coloré autour d'un sprite (pour repérer le joueur au premier coup d'œil)
export function outlined(img, col) {
  const id = 'o|' + col + '|' + (img.__id || (img.__id = Math.random().toString(36).slice(2)));
  let c = CACHE.get(id); if (c) return c;
  c = document.createElement('canvas'); c.width = img.width + 2; c.height = img.height + 2;
  const g = c.getContext('2d');
  const m = document.createElement('canvas'); m.width = img.width; m.height = img.height;
  const mg = m.getContext('2d'); mg.drawImage(img, 0, 0); mg.globalCompositeOperation = 'source-in'; mg.fillStyle = col; mg.fillRect(0, 0, m.width, m.height);
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(m, dx, dy);
  g.drawImage(img, 1, 1);
  CACHE.set(id, c); return c;
}

/* ---------- Le joueur : skin choisi + teinte de peau ---------- */
export const PLAYER_LOOK = { skin: 'classique', tone: 0 };
export function setPlayerLook(skinId, tone) {
  const s = skinById(skinId);
  PLAYER_LOOK.skin = s.id; PLAYER_LOOK.tone = tone;
  const base = Object.assign({}, s.pal, { S: PLAYER_TONES[tone] || PLAYER_TONES[0], head: s.head || 'cap', body: s.body || 'std', face: s.face || [] });
  PAL.player = base;
  // Pardon : la tenue change de couleur · DarkSide : yeux rouges
  ['#F83800', '#58D854', '#F8F8F8', '#3CBCFC'].forEach((c, i) => { PAL['pstar' + i] = Object.assign({}, base, { C: c, A: c }); });
  PAL.rage = Object.assign({}, base, { E: '#F83800', C: darken(base.C, .6), A: base.A ? darken(base.A, .6) : undefined });
  if (s.rainbow) ['#F878F8', '#78F8F8', '#B8F818', '#F8D878'].forEach((c, i) => { PAL['prain' + i] = Object.assign({}, base, { C: c, H: ['#78F8F8', '#B8F818', '#F8D878', '#F878F8'][i] }); });
  for (const k of [...CACHE.keys()]) if (/^(b|s|k)\|(player|pstar|rage|prain)/.test(k) || k.startsWith('o|')) CACHE.delete(k);
}
// Clé de palette du joueur à l'instant t (skin arc-en-ciel)
export function playerKey(t) { return skinById(PLAYER_LOOK.skin).rainbow ? 'prain' + Math.floor(t * 6) % 4 : 'player'; }
export const playerMask = () => skinById(PLAYER_LOOK.skin).mask || null;
setPlayerLook('classique', 0);

export const SP = {};
export function buildSprites() {
  const cm = { K: '#000000', Y: '#F8B800', W: '#F8F8F8', O: '#AC7C00' };
  SP.coin = [spr(['.KKKK.', 'KYWYYK', 'KWYYOK', 'KYYYOK', 'KYYOOK', '.KKKK.'], cm), spr(['..KK..', '.KYWK.', '.KYYK.', '.KYOK.', '.KYOK.', '..KK..'], cm)];
  SP.leaf = spr(['....KK.', '..KKGK.', '.KGGGK.', 'KGLGGK.', 'KGGLK..', '.KKK...', 'K......'], { K: '#000000', G: '#00A800', L: '#58D854' });
  // Pardon : deux mains jointes (11×12) et sa version mini pour le HUD (7×7)
  const HANDS = ['.....K.....', '....KYK....', '...KYKOK...', '...KYKOK...', '..KYYKOOK..', '..KYYKOOK..', '.KYYYKOOOK.', '.KYYYKOOOK.',
                 'KYYYYKOOOOK', 'KYYYKKKOOOK', 'KWWWK.KWWWK', 'KKKKK.KKKKK'];
  SP.hands = [spr(HANDS, { K: '#000000', Y: '#F8D878', O: '#E0A040', W: '#F8F8F8' }), spr(HANDS, { K: '#000000', Y: '#FCE8A8', O: '#F8B800', W: '#F8F8F8' })];
  SP.handsMini = spr(['...K...', '..KYK..', '.KYKOK.', '.KYKOK.', 'KYYKOOK', 'KWWKWWK', 'KKK.KKK'], { K: '#000000', Y: '#F8D878', O: '#E0A040', W: '#F8F8F8' });
  // Aura de sécurité : la bulle (9×9) et sa version mini (7×7)
  const bm = { K: '#000000', C: '#7FE0F8', c: '#3CA8D8', W: '#F8F8F8' };
  SP.bubble = spr(['..KKKKK..', '.KCCCCCK.', 'KCWWCCCCK', 'KCWCCCCCK', 'KCCCCCCCK', 'KCCCCCCcK', 'KCCCCCccK', '.KCCcccK.', '..KKKKK..'], bm);
  SP.bubbleMini = spr(['.KKKKK.', 'KCWCCCK', 'KWCCCCK', 'KCCCCCK', 'KCCCCcK', 'KCCCccK', '.KKKKK.'], bm);
  SP.gel = spr(['..KKK..', '..KRK..', '.KKKKK.', '.KWWWK.', 'KCCCCCK', 'KCWCCCK', 'KCWGGCK', 'KCCGGCK', 'KCCCCCK', '.KKKKK.'],
               { K: '#000000', R: '#E83A2A', W: '#F8F8F8', C: '#A8E0F0', G: '#2E8BD8' });
  SP.pq = spr(['.KKKKKKK.', 'KWWWWWWKK', 'KWWWWWKWK', 'KWWWWWKGK', 'KWWWWWKWK', 'KLLLLLLKK', '.KKKKKKK.'], { K: '#000000', W: '#F8F8F8', L: '#C8C8C8', G: '#8A8A8A' });
  SP.hstar = spr(['...K...', '..KGK..', 'KKKGKKK', 'KGGWGGK', '.KGGGK.', '.KGKGK.', '.KK.KK.'], { K: '#000000', G: '#2FD0A8', W: '#F8F8F8' });
  SP.pole = spr(['.KKKK.', 'KWWLLK', 'KWLLLK', 'KLLLGK', 'KLLGGK', '.KKKK.'], { K: '#000000', W: '#F8F8F8', L: '#BCBCBC', G: '#7C7C7C' });
  SP.stroller = spr(['..KKKKK..', '.KHHHHHK.', 'KHHKKKHHK', 'KBBBBBBBK', 'KBBBBBBBK', '.KKKKKKK.', '..K...K..', '.KWK.KWK.', '..K...K..'], { K: '#000000', H: '#6A6A80', B: '#3A3A48', W: '#BCBCBC' });
  SP.suit = spr(['..KKK..', '..K.K..', 'KKKKKKK', 'KRRRRRK', 'KRWRRRK', 'KRRRRRK', 'KRRRRWK', 'KKKKKKK'], { K: '#000000', R: '#2E7BC8', W: '#F2C230' });
  const pg = { K: '#000000', G: '#8A8C98', D: '#5A5C68', V: '#4AA87A', Y: '#E8A030' };
  SP.pigeon = [spr(['.KK.....', 'KGVK....', 'YKGGKKK.', '.KGGDDGK', '..KKGGK.', '...K..K.'], pg),
               spr(['K......K', 'DK.KK.KD', '.DKGVKD.', '..YGGGK.', '..KGDDK.', '...KKK..'], pg)];
  const rm = { K: '#000000', G: '#6A5A4A', g: '#4A3E32', P: '#E8A0A0', E: '#F83800' };
  SP.rat = [spr(['.KK........', 'KPGKKKK....', 'KGEGGGGKKK.', '.KgGGGGgK.K', '..K.K.K.K..'], rm),
            spr(['.KK........', 'KPGKKKK....', 'KGEGGGGKK..', '.KgGGGGgKKK', '.K.K..K.K..'], rm)];
  SP.puff = [spr(['..KKK..', '.KWWWK.', 'KWWLWWK', 'KWLLLWK', 'KWWLWWK', '.KWWWK.', '..KKK..'], { K: '#000000', W: '#F8F8F8', L: '#BCBCBC' }),
             spr(['.K...K.', 'KWK.KWK', '.K.K.K.', '..KWK..', '.K.K.K.', 'KWK.KWK', '.K...K.'], { K: '#000000', W: '#F8F8F8' })];
  // Vendeur de maïs : son caddie-barbecue et l'épi lancé
  SP.cart = spr(['KKKKKKKKK.', 'KRORORORK.', 'KYGYGYGYK.', 'KWWWWWWWKK', 'K.K.K.K.K.', 'KKKKKKKKK.', '.K.....K..', 'KWK...KWK.'],
                { K: '#000000', R: '#E83A2A', O: '#F8A030', Y: '#F8D030', G: '#58A030', W: '#9A9A9A' });
  const cornm = { K: '#000000', Y: '#F8D030', y: '#C8A010', G: '#58A030' };
  SP.corn = [spr(['.K.', 'KGK', 'KYK', 'KyK', 'KYK', 'KyK', '.K.'], cornm), spr(['.KKKKK.', 'KGYyYyK', '.KKKKK.'], cornm)];
  // Armes débloquées avec les pièces (pour neutraliser les voleurs) et ticket valide
  SP.parapluie = spr(['...KKK...', '.KKRRRKK.', 'KRRWRRRRK', 'KKKKKKKKK', '....K....', '....K....', '....K....', '..K.K....', '...K.....'], { K: '#000000', R: '#D82800', W: '#F87858' });
  SP.baguette = spr(['......KK', '.....KYK', '....KYOK', '...KYOK.', '..KYOK..', '.KYOK...', 'KYOK....', 'KKK.....'], { K: '#000000', Y: '#E8B060', O: '#B87830' });
  // Caca Wars : projectiles, mines, colombin, chien, et les objets de défense
  const pm = { K: '#000000', B: '#8A5A2A', b: '#B07A3A', D: '#5A3818', W: '#F8F8F8' };
  SP.poop = spr(['...K...', '..KBK..', '.KBbBK.', '.KDDDK.', 'KBBbBBK', 'KDDDDDK', '.KKKKK.'], pm);
  SP.poopFace = spr(['....K....', '...KBK...', '..KBbBK..', '..KDDDK..', '.KWKBKWK.', '.KBBbBBK.', 'KDDKKKDDK', 'KBBBBBBBK', '.KKKKKKK.'], pm);
  SP.crotte = spr(['..KK..', '.KBbK.', 'KBBDDK', '.KKKK.'], pm);
  SP.fiente = spr(['.K.', 'KWK', '.K.'], { K: '#9A9A9A', W: '#F8F8F8' });
  const dm = { K: '#000000', B: '#A86A30', b: '#7A4A20', W: '#F8F8F8', P: '#E87AA0' };
  SP.dog = [spr(['.......KK.', 'K.....KBBK', 'KK....KBWK', '.KBBBBBBBP', '.KBBBBBbK.', '.KBK..KBK.', '.K.K..K.K.'], dm),
            spr(['.......KK.', '......KBBK', 'K.....KBWK', 'KKBBBBBBBP', '.KBBBBBbK.', '..KBKKBK..', '..K.KK.K..'], dm)];
  SP.karcher = spr(['......KKKKK', 'KKKKKKKYYYK', 'KWWYYYYYYYK', 'KKKKKKKYYYK', '....KKKKKKK', '....KBBK...', '....KKKK...'], { K: '#000000', Y: '#F8D030', W: '#BCBCBC', B: '#3A3A3A' });
  SP.pince = spr(['.KK..', 'KWWK.', 'KWWK.', '.KWWK', '.KWWK', 'KWKWK', 'KK.KK'], { K: '#000000', W: '#D8A060' });
  SP.ticket = spr(['KKKKKKKKKK', 'KVVVVVVVVK', 'KWWWWWWWWK', 'KWKKWKWWWK', 'KWWWWWKKWK', 'KKKKKKKKKK'], { K: '#000000', V: '#8C4FBF', W: '#F8F0D8' });
}

// Pastille de ligne en pixels, centrée en (x, y) : ronde pour le métro, carrée pour le RER (11 px)
export function lineBadge(g, L, x, y) {
  const l = LINES[L], short = L.replace('bis', 'B');
  const disc = (r, col) => { g.fillStyle = col; for (let j = -r; j <= r; j++) { const w = Math.floor(Math.sqrt((r + .4) * (r + .4) - j * j)); g.fillRect(x - w, y + j, 2 * w + 1, 1); } };
  if (l.metro) { disc(6, '#F8F8F8'); disc(5, l.c); } else { g.fillStyle = '#F8F8F8'; g.fillRect(x - 6, y - 6, 13, 13); g.fillStyle = l.c; g.fillRect(x - 5, y - 5, 11, 11); }
  drawTiny(g, short, x + .6, y - 2, l.ink, 'center', null);
}

/* ---------- Décor : carreaux, sol, affiches ---------- */
const COL = THEME.colors;
export function faience(g, x0, y0, w, h) {
  g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
  g.fillStyle = COL.grout; g.fillRect(x0, y0, w, h);
  for (let row = 0; row * 4 < h; row++) {
    const off = row % 2 ? -3 : 0;
    for (let col = 0; col * 6 + off < w; col++) {
      const x = x0 + col * 6 + off, y = y0 + row * 4;
      g.fillStyle = COL.tile; g.fillRect(x, y, 5, 3);
      g.fillStyle = COL.tileHi; g.fillRect(x, y, 5, 1);
      g.fillStyle = COL.tileLo; g.fillRect(x, y + 2, 5, 1);
    }
  }
  g.restore();
}
export function floorTiles(g, x0, y0, w, h) {
  for (let y = y0; y < y0 + h; y += 8) for (let x = x0; x < x0 + w; x += 8) {
    const r = hash(x, y);
    g.fillStyle = ((x + y) / 8) % 2 ? COL.floorA : COL.floorB; g.fillRect(x, y, 8, 8);
    g.fillStyle = COL.floorLine; g.fillRect(x, y, 8, 1); g.fillRect(x, y, 1, 8);
    if (r < .09) { g.fillStyle = '#55574F'; g.fillRect(x + 2 + Math.floor(r * 50) % 4, y + 3, 2, 2); }   // chewing-gums
    if (r > .985) { g.fillStyle = '#F2F2F2'; g.fillRect(x + 3, y + 2, 3, 2); g.fillStyle = '#C8C8C8'; g.fillRect(x + 3, y + 4, 3, 1); }   // ticket par terre
  }
}
export function poster(g, x, y, i) {
  const P = COL.posters;
  g.fillStyle = '#000'; g.fillRect(x, y, 10, 22);
  g.fillStyle = P[i % P.length]; g.fillRect(x + 1, y + 1, 8, 20);
  g.fillStyle = '#F8F8F8'; g.fillRect(x + 2, y + 3, 6, 6);
  g.fillStyle = '#000'; g.fillRect(x + 3 + (i % 3), y + 5, 2, 2);
  g.fillStyle = '#F8F8F8'; g.fillRect(x + 2, y + 12, 6, 1); g.fillRect(x + 2, y + 15, 4, 1); g.fillRect(x + 2, y + 18, 5, 1);
}
export function wall(g, x, y, h, left) {
  faience(g, x, y, 12, h);
  g.fillStyle = COL.frieze; g.fillRect(left ? x + 10 : x, y, 2, h);
  g.fillStyle = '#3A3A3A'; g.fillRect(left ? x + 12 : x - 1, y, 1, h);
}
export function makeBG() {
  const c = document.createElement('canvas'); c.width = 180; c.height = 384; const g = c.getContext('2d');
  floorTiles(g, 12, 0, 156, 384);
  wall(g, 0, 0, 384, true); wall(g, 168, 0, 384, false);
  for (let k = 0; k < 4; k++) { poster(g, 0, 20 + k * 96, k); poster(g, 170, 68 + k * 96, k + 3); }
  return c;
}
export function dither(col) { const c = document.createElement('canvas'); c.width = 2; c.height = 2; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 1, 1); g.fillRect(1, 1, 1, 1); return ctx.createPattern(c, 'repeat'); }
export function cssTiles() {
  const a = document.createElement('canvas'); a.width = 24; a.height = 8; faience(a.getContext('2d'), 0, 0, 24, 8);
  const b = document.createElement('canvas'); b.width = 6; b.height = 6; const g = b.getContext('2d');
  g.fillStyle = darken(COL.frieze, .7); g.fillRect(0, 0, 6, 6); g.fillStyle = COL.frieze; g.fillRect(0, 0, 5, 5); g.fillStyle = '#F8A050'; g.fillRect(0, 0, 5, 1);
  document.documentElement.style.setProperty('--bricks', `url(${a.toDataURL()})`);
  document.documentElement.style.setProperty('--blocks', `url(${b.toDataURL()})`);
}
export function sparkle(c, x, y, t, col = '#F8D878', r = 9) {
  c.fillStyle = col;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * 2, s = (i + Math.floor(t * 6)) % 2 ? 1 : 2; c.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), s, s); }
}
// Petite étoile scintillante en croix
export function twinkle(c, x, y, col) { c.fillStyle = col; c.fillRect(x, y - 1, 1, 3); c.fillRect(x - 1, y, 3, 1); }

/* ---------- Accessoires dessinés par-dessus ---------- */
// Masque (mode Pandémie) : 'on' = bien porté, 'nose' = sous le nez (classique)
export function drawMask(c, x, y, m) {
  if (!m) return;
  c.fillStyle = '#000'; c.fillRect(x - 5, y - 8, 1, 1); c.fillRect(x + 4, y - 8, 1, 1);
  c.fillStyle = '#BFE6F5';
  if (m === 'on') { c.fillRect(x - 4, y - 7, 8, 2); c.fillStyle = '#8CC8E0'; c.fillRect(x - 4, y - 6, 8, 1); }
  else { c.fillRect(x - 3, y - 6, 6, 2); c.fillStyle = '#8CC8E0'; c.fillRect(x - 3, y - 5, 6, 1); }
}
function crowdBits(c, x, y, v) {
  if (v % 3 === 0) { c.fillStyle = '#202020'; c.fillRect(x - 5, y - 12, 10, 1); c.fillStyle = '#E83A2A'; c.fillRect(x - 6, y - 10, 1, 3); c.fillRect(x + 5, y - 10, 1, 3); }   // casque audio
  else if (v % 3 === 1) { c.fillStyle = '#000'; c.fillRect(x + 4, y - 2, 3, 4); c.fillStyle = '#8CE0FF'; c.fillRect(x + 5, y - 1, 1, 2); }                            // téléphone
}
// Petite bulle de texte au-dessus d'un personnage (TCHIP, 67…)
function speech(c, x, y, text) {
  const w = text.length * 4 + 3;
  c.fillStyle = '#000'; c.fillRect(x, y, w + 2, 9); c.fillStyle = '#F8F8F8'; c.fillRect(x + 1, y + 1, w, 7); c.fillRect(x + 1, y + 8, 2, 2);
  drawTiny(c, text, x + 3, y + 2, '#000000', 'left', null);
}
const walk = (t, n) => Math.floor(t * n) % 4;

// Dessine un personnage ou un objet. (px, py) : position en pixels (par défaut celle de l'entité)
export function drawEnt(c, e, t, px, py) {
  const K = e.type, x = px ?? B(e.x), y = py ?? B(e.y), f2 = n => Math.floor(t * n) % 2;
  switch (K) {
    case 'piece': c.drawImage(SP.coin[Math.floor(t * 5 + (e.x || 0)) % 2], x - 3, y - 3); return;
    case 'feuille': c.drawImage(SP.leaf, x - 3, y - 3 + f2(3)); return;
    case 'pardon': c.drawImage(SP.hands[f2(8)], x - 5, y - 6); if (f2(4)) { twinkle(c, x - 7, y - 6, '#F8F8F8'); twinkle(c, x + 7, y - 3, '#F8D878'); } return;
    case 'aura': c.drawImage(SP.bubble, x - 4, y - 4 + f2(3)); if (f2(5)) twinkle(c, x + 5, y - 5, '#F8F8F8'); return;
    case 'gel': c.drawImage(SP.gel, x - 3, y - 5); if (f2(4)) twinkle(c, x + 4, y - 5, '#A8E0F0'); return;
    case 'pq': c.drawImage(SP.pq, x - 4, y - 3); if (f2(3)) twinkle(c, x + 5, y - 4, '#F8D878'); return;
    case 'ticket': c.drawImage(SP.ticket, x - 5, y - 3 + f2(3)); if (f2(4)) twinkle(c, x + 6, y - 4, '#F8F8F8'); return;
    case 'parapluie': c.drawImage(SP.parapluie, x - 4, y - 5 + f2(3)); sparkle(c, x, y, t, '#F8D878', 8); return;
    case 'baguette': c.drawImage(SP.baguette, x - 4, y - 4 + f2(3)); sparkle(c, x, y, t, '#F8D878', 8); return;
    case 'epi': c.drawImage(SP.corn[f2(10)], x - (f2(10) ? 3 : 1), y - (f2(10) ? 1 : 3)); return;
    case 'caca': c.drawImage(SP.poop, x - 3, y - 3 + f2(12)); c.fillStyle = '#5A3818'; c.fillRect(x - 5 + f2(8) * 9, y - 5, 1, 1); return;
    case 'fiente': c.drawImage(SP.fiente, x - 1, y - 1); return;
    case 'crotte': c.drawImage(SP.crotte, x - 3, y - 2); c.fillStyle = '#202020'; c.fillRect(x - 2 + Math.round(Math.cos(t * 9) * 4), y - 5 + Math.round(Math.sin(t * 7) * 2), 1, 1); return;
    case 'colombin': { // le caca ultime : énorme, avec ses mouches
      c.drawImage(SP.poopFace, x - 13, y - 22, 27, 27);
      c.fillStyle = '#202020'; for (let i = 0; i < 4; i++) { const a = t * 5 + i * 1.6; c.fillRect(Math.round(x + Math.cos(a) * 14), Math.round(y - 12 + Math.sin(a * 1.3) * 9), 1, 1); }
      return; }
    case 'karcher': c.drawImage(SP.karcher, x - 5, y - 3 + f2(3)); sparkle(c, x, y, t, '#7FE0F8', 9); return;
    case 'pince': c.drawImage(SP.pince, x - 2, y - 3 + f2(3)); if (f2(4)) twinkle(c, x + 4, y - 4, '#F8F8F8'); return;
    case 'chien': { const img = SP.dog[f2(10)]; if (e.vx < 0) { c.save(); c.translate(x, 0); c.scale(-1, 1); c.drawImage(img, -5, y - 4); c.restore(); } else c.drawImage(img, x - 5, y - 4); return; }
    case 'bombardier': { c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x - 3, y + 10, 6, 2); c.drawImage(SP.pigeon[1], x - 4, y - 3 + f2(8)); return; }
    case 'pigeon': { const f = e.fly ? f2(10) : 0; c.drawImage(SP.pigeon[e.fly ? f : 0], x - 4, y - 3 - (!e.fly && Math.floor(t * 2) % 3 === 0 ? 1 : 0)); return; }
    case 'rat': { const img = SP.rat[f2(12)]; if (e.vx > 0) { c.save(); c.translate(x, 0); c.scale(-1, 1); c.drawImage(img, -5, y - 2); c.restore(); } else c.drawImage(img, x - 5, y - 2); return; }
    case 'rambarde': c.drawImage(SP.pole, x - 3, y - 3); c.fillStyle = '#58D854'; for (let i = 0; i < 4; i++) { const a = i * 1.57 + t * 2; c.fillRect(Math.round(x + Math.cos(a) * 5), Math.round(y + Math.sin(a) * 5), 1, 1); } return;
    case 'enfant': c.drawImage(kid('enfant', f2(12)), x - 4, y - 7); c.fillStyle = '#E83A2A'; c.fillRect(x - 1, y - 9, 3, 1); c.fillStyle = f2(10) ? '#F8F8F8' : '#3CBCFC'; c.fillRect(x - 3 + f2(10) * 2, y - 10, 3, 1); drawMask(c, x, y + 2, e.mask && 'nose'); return;
  }
  if (K === 'debout' || K === 'basique') {
    const v = e.v || 0, sx = K === 'debout' && !e.go ? Math.round(Math.sin(t * 2 + (e.ph || 0)) * .8) : 0;
    const f = K === 'debout' && !e.go ? 0 : walk(t, 8);
    c.drawImage(body('deb' + v, undefined, f), x - 6 + sx, y - 12);
    crowdBits(c, x + sx, y, v); drawMask(c, x + sx, y, e.mask);
    return;
  }
  const still = ['theologiste', 'artiste', 'mendiant', 'controleur', 'trottinette', 'mais', 'guitariste', 'lanceur'].includes(K) || e.lying;
  const f = still ? 0 : walk(t, K === 'runner' ? 16 : K === 'zombie' ? 4 : K === 'policier' ? 10 : 8);
  let key = K;
  if (K === 'shlagg_shiny') key = 'shiny' + Math.floor(t * 6) % 4;
  const img = body(key, e.skin, f);
  if (K === 'poussette') { c.drawImage(img, x - 9, y - 12); c.drawImage(SP.stroller, x + 1, y - 4); drawMask(c, x - 3, y, e.mask); return; }
  if (K === 'encombrant') { c.drawImage(img, x - 8, y - 12); c.drawImage(SP.suit, x + 3, y - 3); c.fillStyle = '#000'; c.fillRect(x - 11, y - 6, 4, 8); c.fillStyle = '#E83A2A'; c.fillRect(x - 10, y - 5, 2, 6); drawMask(c, x - 2, y, e.mask); return; }
  if (K === 'mais') { // le vendeur et son caddie-barbecue (fumée)
    const side = e.x < 180 ? 1 : -1;
    c.drawImage(img, x - 6, y - 12);
    c.drawImage(SP.cart, side > 0 ? x + 5 : x - 15, y - 2);
    c.fillStyle = '#9A9A9A'; for (let i = 0; i < 3; i++) c.fillRect((side > 0 ? x + 8 : x - 12) + i * 2 + f2(3), y - 5 - ((Math.floor(t * 6) + i * 2) % 6), 1, 1);
    if (((e.t || 0) % 2) < .6) speech(c, x - 8, y - 22, 'MAIS !');
    drawMask(c, x, y, e.mask); return;
  }
  if (K === 'trottinette') {
    const sx = e.vx < 0 ? -1 : 1;
    c.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 3; i++) c.fillRect(x - sx * (9 + i * 2), y - 6 + i * 4, 4, 1);   // traînée de vitesse
    c.drawImage(img, x - 6, y - 14);
    c.fillStyle = '#000'; c.fillRect(x + sx * 5, y - 6, 1, 12); c.fillRect(x + sx * 5 - 2, y - 6, 5, 1);   // guidon
    c.fillStyle = '#7C8088'; c.fillRect(x - 6, y + 4, 12, 2);                                                 // planche
    c.fillStyle = '#000'; c.fillRect(x - 7, y + 5, 3, 3); c.fillRect(x + 4, y + 5, 3, 3);                       // roues
    drawMask(c, x, y - 2, e.mask); return;
  }
  c.drawImage(img, x - 6, y - 12);
  switch (K) {
    case 'voleur': c.fillStyle = '#000'; c.fillRect(x - 4, y - 9, 8, 2); c.fillStyle = '#F8F8F8'; c.fillRect(x - 2, y - 8, 1, 1); c.fillRect(x + 1, y - 8, 1, 1); break;
    case 'controleur': c.fillStyle = '#2FD0A8'; c.fillRect(x - 1, y - 11, 2, 1); c.fillStyle = '#F8F8F8'; c.fillRect(x + 3, y - 3, 2, 1); break;
    case 'policier': // gyrophare sur la casquette, insigne, matraque
      c.fillStyle = '#F8F8F8'; c.fillRect(x - 4, y - 9, 8, 1);
      c.fillStyle = f2(6) ? '#3C78F8' : '#F83800'; c.fillRect(x - 1, y - 13, 2, 2);
      c.fillStyle = '#F8D878'; c.fillRect(x - 4, y - 3, 2, 2);
      c.fillStyle = '#000'; c.fillRect(x + 6, y - 2, 1, 6); break;
    case 'theologiste': c.fillStyle = '#000'; c.fillRect(x + 4, y - 3, 5, 6); c.fillStyle = '#A81000'; c.fillRect(x + 5, y - 2, 3, 4); c.fillStyle = '#F2C230'; c.fillRect(x + 6, y - 1, 1, 2); break;
    case 'artiste': c.fillStyle = '#000'; c.fillRect(x - 7, y - 4, 14, 7); c.fillStyle = '#D82800'; c.fillRect(x - 6, y - 3, 3, 5); c.fillRect(x + 3, y - 3, 3, 5);
      c.fillStyle = '#F8F8F8'; for (let k = -2; k < 3; k++) c.fillRect(x + k, y - 3 + f2(8), 1, 4);
      c.fillStyle = '#F878F8'; for (let i = 0; i < 2; i++) { const a = t * 3 + i * 3, nx = Math.round(x + Math.cos(a) * 10), ny = Math.round(y - 16 + Math.sin(a * 1.3) * 3); c.fillRect(nx, ny, 1, 4); c.fillRect(nx - 2, ny + 3, 2, 2); c.fillRect(nx + 1, ny, 2, 1); } break;
    case 'shlagg': c.fillStyle = '#B8F818'; for (let i = -1; i <= 1; i++) for (let k = 0; k < 4; k++) c.fillRect(x + i * 3 + ((Math.floor(t * 6) + k + i + 2) % 2), y - 15 - k * 2, 1, 1);
      if (e.relou && ((e.t || 0) % 2.2) < .6) speech(c, x + 2, y - 24, 'HE !'); break;
    case 'shlagg_rolex': // lunettes de soleil, chaîne en or et Rolex qui brille
      c.fillStyle = '#000'; c.fillRect(x - 4, y - 8, 8, 1); c.fillRect(x - 4, y - 8, 3, 2); c.fillRect(x + 1, y - 8, 3, 2);
      c.fillStyle = '#F8D878'; c.fillRect(x - 3, y - 4, 6, 1); c.fillRect(x - 1, y - 3, 2, 1);
      c.fillStyle = '#F8B800'; c.fillRect(x - 6, y - 1, 3, 1); c.fillRect(x + 3, y - 1, 3, 1);
      if (f2(3)) { twinkle(c, x - 7, y - 2, '#F8F8F8'); } else twinkle(c, x + 7, y - 2, '#F8F8F8');
      c.fillStyle = '#B8F818'; for (let k = 0; k < 3; k++) c.fillRect(x + ((Math.floor(t * 6) + k) % 2) * 2 - 1, y - 15 - k * 2, 1, 1); break;
    case 'shlagg_shiny': { // aura scintillante arc-en-ciel
      const cols = ['#F8F8F8', '#F8D878', '#F878F8', '#78F8F8'];
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + t * 3, r = 10 + f2(4); twinkle(c, Math.round(x + Math.cos(a) * r), Math.round(y - 3 + Math.sin(a) * r), cols[(i + Math.floor(t * 8)) % 4]); }
      break; }
    case 'susu': c.fillStyle = '#A4E4FC'; for (let i = 0; i < 3; i++) c.fillRect(x - 6 + i * 6, y - 12 + Math.floor((t * 12 + i * 4) % 14), 1, 2); break;
    case 'tchipeur': if (((e.t || 0) % 2.4) < .55) speech(c, x + 3, y - 22, 'TCHIP'); break;
    case 'shlagg_casquette': // casquette rouge et blanche (pas de bulle : il parle, c'est tout)
      c.fillStyle = '#F8F8F8'; c.fillRect(x - 2, y - 11, 4, 2); c.fillRect(x - 5, y - 9, 10, 1);
      c.fillStyle = '#B8F818'; for (let k = 0; k < 3; k++) c.fillRect(x + ((Math.floor(t * 6) + k) % 2) * 2 - 1, y - 15 - k * 2, 1, 1); break;
    case 'wesh': // bandes du survêt', sacoche en bandoulière, baskets fluo
      c.fillStyle = '#F8F8F8'; c.fillRect(x - 6, y - 3, 1, 3); c.fillRect(x + 5, y - 3, 1, 3); c.fillRect(x - 3, y + 1, 1, 4); c.fillRect(x + 2, y + 1, 1, 4);
      c.fillStyle = '#000'; c.fillRect(x - 4, y - 4, 1, 1); c.fillRect(x - 3, y - 3, 1, 1); c.fillRect(x - 2, y - 2, 1, 1); c.fillRect(x - 1, y - 1, 1, 1); c.fillRect(x, y - 1, 4, 3);
      c.fillStyle = '#58D854'; c.fillRect(x - 3, y + 5, 2, 1); c.fillRect(x + 1, y + 5, 2, 1); break;
    case 'jeanceles': // t-shirt imprimé, tongs, et une petite nuée de mouches
      c.fillStyle = '#58D854'; c.fillRect(x - 1, y - 3, 2, 2); c.fillStyle = '#F8F8F8'; c.fillRect(x - 1, y - 3, 1, 1);
      c.fillStyle = '#000'; c.fillRect(x - 2, y + 5, 1, 1); c.fillRect(x + 1, y + 5, 1, 1);
      c.fillStyle = '#202020'; for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; c.fillRect(Math.round(x + Math.cos(a) * 8), Math.round(y - 8 + Math.sin(a * 1.4) * 5), 1, 1); } break;
    case 'guitariste': // il ressemble à un mendiant… avec une guitare
      c.fillStyle = '#000'; c.fillRect(x - 3, y - 2, 7, 6); c.fillStyle = '#C8823A'; c.fillRect(x - 2, y - 1, 5, 4); c.fillStyle = '#000'; c.fillRect(x, y, 1, 1);
      c.fillStyle = '#5A3A1A'; for (let k = 0; k < 6; k++) c.fillRect(x + 3 + k, y - 2 - k, 1, 1);
      c.fillStyle = '#000'; c.fillRect(x - 11, y - 1, 5, 5); c.fillStyle = '#F8F8F8'; c.fillRect(x - 10, y, 3, 3);
      if (!e.done) sparkle(c, x, y - 3, t);
      else { c.fillStyle = '#F878F8'; for (let i = 0; i < 2; i++) { const a = t * 4 + i * 3, nx = Math.round(x + Math.cos(a) * 10), ny = Math.round(y - 16 + Math.sin(a * 1.3) * 3); c.fillRect(nx, ny, 1, 4); c.fillRect(nx - 2, ny + 3, 2, 2); } }
      break;
    case 'enceinte': // le ventre arrondi
      c.fillStyle = '#000'; c.fillRect(x - 4, y - 3, 8, 6); c.fillStyle = darken(PAL.enceinte.C, 1.15); c.fillRect(x - 3, y - 2, 6, 4); c.fillStyle = '#F8F8F8'; c.fillRect(x - 2, y - 2, 1, 1);
      if (!e.done) sparkle(c, x, y - 3, t, '#F8A0C8'); break;
    case 'lanceur': // il brandit son projectile
      c.drawImage(SP.poop, x + 4, y - 14 + Math.floor((e.t || 0) * 4) % 2); c.fillStyle = '#5A3818'; c.fillRect(x - 6, y - 1, 2, 2); break;
    case 'shlagg_ultime': { // le niveau jamais vu : nuage brun, mouches, et un caca en guise de couronne
      c.drawImage(SP.poop, x - 3, y - 19);
      c.fillStyle = 'rgba(138,90,42,.45)'; for (let i = 0; i < 6; i++) { const a = t * 2 + i; c.fillRect(Math.round(x + Math.cos(a) * 11), Math.round(y - 4 + Math.sin(a) * 8), 2, 2); }
      c.fillStyle = '#202020'; for (let i = 0; i < 4; i++) { const a = t * 7 + i * 1.6; c.fillRect(Math.round(x + Math.cos(a) * 9), Math.round(y - 10 + Math.sin(a * 1.2) * 6), 1, 1); }
      break; }
    case 'sixseven': { // il « pèse » avec ses mains : six… seven…
      const up = Math.floor((e.t || 0) * 3) % 2;
      c.fillStyle = '#000'; c.fillRect(x - 9, y - 4 + up * 2, 3, 3); c.fillRect(x + 6, y - 2 - up * 2, 3, 3);
      c.fillStyle = PAL.sixseven.S; c.fillRect(x - 8, y - 3 + up * 2, 1, 1); c.fillRect(x + 7, y - 1 - up * 2, 1, 1);
      if (((e.t || 0) % 2.6) < .7) speech(c, x + 2, y - 23, '6 7'); break; }
    case 'runner': c.fillStyle = '#3AB86A'; c.fillRect(x - 3, y - 18, 1, 3); c.fillRect(x, y - 19, 1, 3); c.fillRect(x + 3, y - 18, 1, 3); break;
    case 'mendiant': c.fillStyle = '#000'; c.fillRect(x - 10, y - 1, 5, 5); c.fillStyle = '#F8F8F8'; c.fillRect(x - 9, y, 3, 3); if (!e.done) sparkle(c, x, y - 3, t); break;
    case 'dame': c.fillStyle = '#503000'; c.fillRect(x + 6, y - 2, 1, 8); c.fillRect(x + 5, y - 2, 1, 1); if (!e.done) sparkle(c, x, y - 3, t); break;
    case 'manifestant':
      c.fillStyle = '#F8F8F8'; c.fillRect(x - 5, y - 2, 10, 1);   // bande réfléchissante
      if (e.flag) { c.fillStyle = '#000'; c.fillRect(x + 5, y - 20, 1, 20); c.fillStyle = '#E83A2A'; c.fillRect(x + 6, y - 20, 6 + f2(4), 4); }
      break;
    case 'tousseur': if (((e.t || 0) % 1.8) < .6) { c.fillStyle = '#B8C8A0'; const k = Math.floor(((e.t || 0) % 1.8) * 10); c.fillRect(x + 4 + k, y - 8 - k, 3, 2); c.fillRect(x + 6 + k, y - 5 - k / 2, 2, 2); c.fillRect(x + 2 + k, y - 11 - k, 2, 2); } break;
    case 'zombie': { // bras tendus, bave, lambeaux
      const b = f2(3);
      c.fillStyle = '#000'; c.fillRect(x - 9, y - 6 + b, 4, 3); c.fillRect(x + 5, y - 6 + (1 - b), 4, 3);
      c.fillStyle = '#8CB070'; c.fillRect(x - 8, y - 5 + b, 2, 1); c.fillRect(x + 6, y - 5 + (1 - b), 2, 1);
      c.fillStyle = '#5A5A6A'; c.fillRect(x - 7, y - 4 + b, 2, 2); c.fillRect(x + 5, y - 4 + (1 - b), 2, 2);
      c.fillStyle = '#A8E0A0'; if (f2(2)) c.fillRect(x, y - 5, 1, 2);
      c.fillStyle = '#000'; c.fillRect(x - 3, y + 1, 1, 1); c.fillRect(x + 2, y - 2, 1, 1);
      break; }
  }
  if (K !== 'zombie') drawMask(c, x, y, e.mask);
}
