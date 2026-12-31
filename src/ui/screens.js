// ============================================================
//  ÉCRANS (HTML) : menus, options, bestiaire, choix du trajet,
//  choix du mode, itinéraire + événement du jour, bannières,
//  pause, game over, fin de course (titre drôle, note, partage).
// ============================================================
import { Snd } from '../audio/audio.js';
import { CFG } from '../config.js';
import { game } from '../core/state.js';
import { $ } from '../core/utils.js';
import { BESTIARY, T } from '../data/characters.js';
import { MODE_ORDER } from '../data/modes.js';
import { PLAYER_SKINS, PLAYER_TONES, skinById } from '../data/skins.js';
import { store } from '../core/storage.js';
import { startDark } from '../game/dark.js';
import { resolveChoice } from '../game/choice.js';
import { startTuto } from '../game/tuto.js';
import { LINES, LINE_ORDER, LINE_ST, ST, computeLegs, dirName, isMetro, lineName, linesOf, nearOf, termini } from '../data/network.js';
import { isReal } from '../data/trajets.js';
import { centerOn, fit, fitAll, initMap, setMap, zoom } from './map.js';
import { newRun, pause, resume, rollEvent, startPlaying, toTitle } from '../game/run.js';
import { bestOf, isUnlocked } from '../game/stats.js';
import { LANGS, applyDom, charFx, charName, getLang, modeName, setLang, tr, trPair } from '../i18n/i18n.js';
import { hapticsEnabled, haptic, isNative, platform, quitApp, setHaptics, shareImage } from '../platform/native.js';
import { KIND, NEG_SKINS, PLAYER_LOOK, SKINNED, SKINS, body, drawEnt, setPlayerLook } from '../render/sprites.js';
import THEME from '../theme/index.js';
import { shareCardBlob } from './share.js';

const SCREENS = ['title', 'options', 'people', 'skins', 'select', 'diff', 'gen', 'banner', 'choice', 'pause', 'over', 'win'];
let current = 'title';
export function show(name) {
  current = name;
  SCREENS.forEach(s => $('#s-' + s).classList.toggle('on', s === name));
  $('#pauseBtn').classList.toggle('on', name === null && game.state === 'play');
}
export function currentScreen() { return current; }

let toastT = 0;
export function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2600); }

/* ---------- Options ---------- */
function syncOpts() {
  const sw = (id, v) => $(id).setAttribute('aria-checked', v);
  sw('#optMusic', Snd.on.music); sw('#optSfx', Snd.on.sfx); sw('#optAmb', Snd.on.amb); sw('#optHaptics', hapticsEnabled());
  document.querySelectorAll('#optLang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === getLang()));
  $('#soundWarn').textContent = (!Snd.on.music || !Snd.on.sfx || !Snd.on.amb) ? tr('opt.warn') : '';
}

/* ---------- Bestiaire « Les gens du métro » ---------- */
let peopleBuilt = false;
function buildPeople() {
  if (peopleBuilt) return; peopleBuilt = true;
  const list = $('#peopleList'); list.innerHTML = '';
  const params = k => ({ dmg: T[k].dmg, fine: CFG.fine, leaf: CFG.leaf.duration, pardon: CFG.pardon.duration, aura: CFG.aura.duration, gel: CFG.gel.heal, pq: CFG.bonus.pq,
                         trap: CFG.trap.dmg, karcher: CFG.caca.karcher, pince: CFG.caca.pince });
  BESTIARY.forEach(([title, keys]) => {
    const h = document.createElement('h3'); h.textContent = tr(title); list.appendChild(h);
    keys.forEach((k, i) => {
      const row = document.createElement('div'); row.className = 'prow';
      const c = document.createElement('canvas'); c.width = 28; c.height = 28;
      const skin = !SKINNED.includes(k) ? undefined : KIND.includes(k) ? (i * 3) % SKINS.length : NEG_SKINS[i % NEG_SKINS.length];
      drawEnt(c.getContext('2d'), { type: k, x: k === 'mais' ? 100 : 0, y: 0, t: 0, v: 0, skin, flag: k === 'manifestant' }, 0.3, k === 'poussette' ? 12 : k === 'mais' ? 10 : 14, T[k].kind === 'item' || k === 'epi' || k === 'rat' ? 14 : 18);
      const txt = document.createElement('div'); txt.innerHTML = '<b></b><span></span>';
      txt.querySelector('b').textContent = charName(k); txt.querySelector('span').textContent = charFx(k, params(k));
      row.append(c, txt); list.appendChild(row);
    });
  });
}

/* ---------- Personnage : skins et teinte de peau ---------- */
function drawPreview(c, skinId, tone, scale) {
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, c.width, c.height);
  const keep = { skin: PLAYER_LOOK.skin, tone: PLAYER_LOOK.tone };
  setPlayerLook(skinId, tone);
  const img = body(skinById(skinId).rainbow ? 'prain1' : 'player', undefined, 0);
  g.drawImage(img, Math.round((c.width - 12 * scale) / 2), Math.round((c.height - 18 * scale) / 2), 12 * scale, 18 * scale);
  setPlayerLook(keep.skin, keep.tone);
}
function buildSkins() {
  const cur = store.get('skin', 'classique'), tone = store.get('tone', 0);
  drawPreview($('#skinPreview'), cur, tone, 4);
  $('#skinName').textContent = trPair('skin.' + cur)[0];
  const grid = $('#skinGrid'); grid.innerHTML = '';
  PLAYER_SKINS.forEach(sk => {
    const ok = isUnlocked(sk), b = document.createElement('button');
    b.className = 'skin' + (sk.id === cur ? ' sel' : '') + (ok ? '' : ' locked');
    b.setAttribute('aria-pressed', sk.id === cur);
    const c = document.createElement('canvas'); c.width = 24; c.height = 36; drawPreview(c, sk.id, tone, 2);
    const [name, cond] = trPair('skin.' + sk.id);
    const lab = document.createElement('span'); lab.textContent = ok ? name : tr('skins.locked', { c: cond });
    b.append(c, lab); b.setAttribute('aria-label', name);
    b.addEventListener('click', () => {
      if (!ok) { Snd.play('glare'); toast(tr('skins.locked', { c: cond })); return; }
      Snd.play('select'); store.set('skin', sk.id); setPlayerLook(sk.id, store.get('tone', 0)); buildSkins();
    });
    grid.appendChild(b);
  });
  const tones = $('#toneRow'); tones.innerHTML = '';
  PLAYER_TONES.forEach((col, i) => {
    const b = document.createElement('button'); b.className = 'tone'; b.style.background = col; b.setAttribute('aria-pressed', i === tone); b.setAttribute('aria-label', tr('skins.tone') + ' ' + (i + 1));
    b.addEventListener('click', () => { Snd.play('select'); store.set('tone', i); setPlayerLook(store.get('skin', 'classique'), i); buildSkins(); });
    tones.appendChild(b);
  });
}

/* ---------- Plan & choix des stations ---------- */
function pickStation(id) {
  const sel = game.sel;
  if (sel.step === 'to' && id === sel.from) return;
  Snd.init(); Snd.play('tap'); sel.pending = id;
  hideResults(); centerOn(id); setMap(sel.step === 'from' ? { from: id } : { to: id });
  $('#confirmQ').textContent = tr(sel.step === 'from' ? 'sel.askFrom' : 'sel.askTo', { s: ST[id].n });
  $('#confirm').classList.add('on'); $('#yesBtn').focus();
}
// Pastille de ligne : ronde pour le métro, carrée pour le RER
const badgeCls = L => 'badge ' + (isMetro(L) ? 'metro' : 'rer') + (L.length > 2 ? ' bis' : '');
const badge = (L, cls = '') => { const i = document.createElement('i'); i.className = badgeCls(L) + ' ' + cls; i.textContent = L; i.title = lineName(L); i.setAttribute('role', 'img'); i.setAttribute('aria-label', lineName(L)); i.style.background = LINES[L].c; i.style.color = LINES[L].ink; return i; };
export function buildMap() {
  initMap($('#map'), pickStation);
  const tabs = $('#lineTabs'); tabs.innerHTML = '';
  const all = document.createElement('button'); all.className = 'tab all'; all.dataset.line = ''; all.dataset.i18n = 'sel.all'; all.textContent = tr('sel.all');
  tabs.appendChild(all);
  LINE_ORDER.forEach(L => {
    const b = document.createElement('button'); b.className = 'tab ' + badgeCls(L); b.dataset.line = L; b.textContent = L; b.setAttribute('aria-label', lineName(L));
    b.style.background = LINES[L].c; b.style.color = LINES[L].ink; tabs.appendChild(b);
  });
  tabs.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { Snd.play('tap'); chooseLine(b.dataset.line || null); }));
}
// Filtre par ligne : null = toutes les lignes
function chooseLine(L) { game.selLine = L; buildList(); setMap({ line: L }); if (L) fit(LINE_ST[L]); else fitAll(); }
// Bouton d'une station (liste de la ligne, résultats de recherche)
function stButton(id, L) {
  const sel = game.sel, b = document.createElement('button'); b.className = 'stbtn'; b.style.setProperty('--lc', LINES[L || linesOf(id)[0]].c);
  if (id === sel.from || id === sel.to) b.classList.add('sel');
  if (sel.step === 'to' && id === sel.from) b.disabled = true;
  const name = document.createElement('span'); name.textContent = ST[id].n; b.appendChild(name);
  const cx = document.createElement('span'); cx.className = 'cx';
  linesOf(id).filter(o => o !== L).forEach(o => cx.appendChild(badge(o, 'mini')));
  if (L) nearOf(id).flatMap(linesOf).filter((o, i, all) => o !== L && !linesOf(id).includes(o) && all.indexOf(o) === i).forEach(o => cx.appendChild(badge(o, 'mini')));   // reliées à pied
  b.appendChild(cx);
  b.addEventListener('click', () => pickStation(id));
  return b;
}
function buildList() {
  const L = game.selLine, ul = $('#stList'); ul.innerHTML = '';
  document.querySelectorAll('#lineTabs .tab').forEach(t => t.setAttribute('aria-pressed', (t.dataset.line || null) === L));
  $('#lineName').textContent = L ? tr('sel.lineIs', { l: lineName(L), t: termini(L).join(' <> ') }) : tr('sel.allHint', { n: Object.keys(LINES).length });
  if (!L) return;
  // le parcours principal, puis les stations propres aux autres branches ou à l'autre sens
  const done = new Set();
  LINES[L].courses.forEach((co, i) => {
    const fresh = co.filter(id => !done.has(id)); if (!fresh.length) return;
    if (i) { const h = document.createElement('p'); h.className = 'branch'; h.textContent = tr('sel.branch', { s: ST[fresh.length === 1 ? co[co.length - 1] : [co[0], co[co.length - 1]].find(e => fresh.includes(e)) || co[co.length - 1]].n }); ul.appendChild(h); }
    fresh.forEach(id => { done.add(id); ul.appendChild(stButton(id, L)); });
  });
}
/* Recherche par nom, sans tenir compte des accents ni des tirets */
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
let INDEX = null;
export function searchStations(q) {
  INDEX = INDEX || Object.keys(ST).map(id => [id, plain(ST[id].n)]);
  const k = plain(q); if (!k) return [];
  return INDEX.map(([id, n]) => [id, n.startsWith(k) ? 0 : n.includes(' ' + k) ? 1 : n.includes(k) ? 2 : 9, n.length]).filter(r => r[1] < 9).sort((a, b) => a[1] - b[1] || a[2] - b[2]).slice(0, 12).map(r => r[0]);
}
function hideResults() { $('#stResults').hidden = true; }
function showResults() {
  const q = $('#stSearch').value, box = $('#stResults'); box.innerHTML = '';
  if (!plain(q)) return hideResults();
  const r = searchStations(q); box.hidden = false;
  if (!r.length) { const p = document.createElement('p'); p.textContent = tr('sel.none', { q }); box.appendChild(p); }
  r.forEach(id => box.appendChild(stButton(id)));
}
// Trajet au hasard : ni trop court, ni interminable
export function randomTrip() {
  const ids = Object.keys(ST), any = () => ids[Math.floor(Math.random() * ids.length)];
  for (let i = 0; i < 60; i++) {
    const a = any(), b = any(); if (a === b || nearOf(a).includes(b)) continue;
    const legs = computeLegs(a, b), n = legs.reduce((s, l) => s + l.stops, 0);
    if (legs.length && legs.length <= 3 && n >= 3 && n <= 22) return [a, b];
  }
  return ['nation', 'chatelet'];
}
function refreshMap() {
  const sel = game.sel;
  $('#selTitle').textContent = tr(sel.step === 'from' ? 'sel.from' : 'sel.to');
  $('#selSub').textContent = sel.from ? tr('sel.fromIs', { s: ST[sel.from].n }) : tr('sel.hint');
  buildList(); setMap({ from: sel.from, to: sel.to, line: game.selLine });
}
function openSelect() {
  game.sel = { step: 'from', from: null, to: null, pending: null }; $('#confirm').classList.remove('on'); $('#stSearch').value = ''; hideResults();
  refreshMap(); show('select'); $('#s-select').scrollTop = 0; if (game.selLine) fit(LINE_ST[game.selLine]); else fitAll();
}

/* ---------- Choix du mode (4 galères) ---------- */
function buildModes() {
  const box = $('#modeList'); box.innerHTML = '';
  MODE_ORDER.forEach(id => {
    const [name, desc] = trPair('mode.' + id, { fine: CFG.fine });
    const b = document.createElement('button'); b.className = 'choice m-' + id; b.dataset.mode = id;
    b.innerHTML = '<b></b><span></span><small></small>';
    b.querySelector('b').textContent = name; b.querySelector('span').textContent = desc;
    const best = bestOf(id); b.querySelector('small').textContent = best ? tr('diff.best', { s: best }) : '';
    b.addEventListener('click', () => {
      Snd.play('select'); game.mode = id;
      game.nextEvent = rollEvent(game.run && game.run.event);
      buildItin(); show('gen');
    });
    box.appendChild(b);
  });
}
function openModes() { buildModes(); show('diff'); }

function buildItin() {
  const legs = computeLegs(game.sel.from, game.sel.to), ul = $('#itin'); ul.innerHTML = '';
  const li = (L, main, sub) => {
    const l = document.createElement('li');
    l.appendChild(L ? badge(L) : Object.assign(document.createElement('i'), { className: 'badge X', textContent: '>' }));
    const d = document.createElement('div'); d.innerHTML = '<span></span><small></small>';
    d.querySelector('span').textContent = main; d.querySelector('small').textContent = sub; l.appendChild(d); ul.appendChild(l);
  };
  legs.forEach((L, i) => {
    if (i > 0) {
      const t = L.corr, a = lineName(legs[i - 1].line), b = lineName(L.line), quai = t.f === 'meme_quai';
      const txt = quai ? tr('itin.quai') : tr(t.m >= 350 ? 'itin.m3' : t.m >= 120 ? 'itin.m2' : 'itin.m1', { m: t.m }) + ' ' + tr(isReal(t) ? 'geo.real' : 'geo.approx') + '.';
      li(null, tr('itin.corr', { s: ST[L.from].n }), (a === b ? tr('itin.branch', { l: a, d: dirName(L) }) : a + ' > ' + b + '. ') + txt);
    }
    li(L.line, ST[L.from].n + ' > ' + ST[L.to].n, lineName(L.line) + '. ' + tr('itin.dir', { d: dirName(L), n: L.stops }));
  });
  li(null, tr('itin.exit', { s: ST[game.sel.to].n }), tr(game.mode === 'sans' ? 'itin.exitSans' : 'itin.exitNavigo'));
  const [en, el] = trPair('event.' + game.nextEvent);
  $('#genMode').textContent = modeName(game.mode);
  $('#genEvent').textContent = tr('gen.event', { e: en }); $('#genEventP').textContent = el;
}

/* ---------- Fin de course ---------- */
export function showWin(run) {
  const dark = !!run.dark && !!(run.darkOn || run.dark.arrested);
  $('#s-win').classList.toggle('dark', dark);
  $('#wKicker').textContent = tr(dark ? 'win.darkKicker' : 'win.kicker');
  $('#wT').textContent = ST[run.from].n + ' > ' + ST[run.to].n;
  $('#wStamp').textContent = dark ? tr(run.dark.arrested ? 'win.arrested' : 'win.darkStamp') : modeName(run.mode);
  const [title, why] = trPair('ttl.' + run.titles.main.id, { n: run.titles.main.n });
  $('#wTitle').textContent = title; $('#wWhy').textContent = why;
  const g = $('#wGrade'); g.textContent = run.grade; g.dataset.g = run.grade;
  $('#wScore').textContent = run.score;
  $('#wRecord').textContent = run.record ? tr('win.record') : run.prevBest ? tr('win.best', { s: run.prevBest }) : '';
  $('#wRecord').classList.toggle('new', !!run.record);
  const time = [tr('win.time'), tr('win.timeV', { m: Math.floor(run.time / 60), s: String(Math.floor(run.time % 60)).padStart(2, '0') })];
  let rows;
  if (dark) {
    const d = run.dark;
    rows = [[tr('dk.victims'), d.victims], [tr('dk.stolen'), d.stolen], [tr('dk.pigeons'), d.pigeons], [tr('dk.rats'), d.rats],
            [tr('dk.beggars'), d.beggars], [tr('dk.mamies'), d.mamies], [tr('dk.ctrls'), d.ctrls], [tr('dk.escaped'), d.escaped],
            [tr('dk.maxMal'), d.maxMal + ' %'], time];
  } else {
    rows = [[tr('win.ser'), Math.round(run.ser) + ' %'], [tr('win.coins'), run.coins],
            [tr('win.hero'), run.heroBonus ? tr('win.heroBonus', { n: run.hero, b: run.heroBonus }) : run.hero],
            [tr('win.hits'), run.st.hits], [tr('win.event'), trPair('event.' + run.event)[0]], [tr('win.corr'), run.legs.length - 1], time];
    if (run.st.fines) rows.push([tr('win.fines'), run.st.fines]);
    if (run.st.thieves) rows.push([tr('win.thieves'), run.st.thieves]);
    if (run.st.heroLost) rows.push([tr('win.heroLost'), '-' + run.st.heroLost]);
    if (run.st.ticketFound) rows.push([tr('win.ticket'), tr('win.ticketV')]);
    if (run.st.incidents) rows.push([tr('win.incidents'), run.st.incidents]);
    if (run.st.refused) rows.push([tr('win.refused'), run.st.refused]);
    if (run.mode === 'caca') rows.push([tr('win.cacas'), run.st.cacas]);
  }
  const dl = $('#wStats'); dl.innerHTML = '';
  rows.forEach(([a, b]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b; dl.append(dt, dd); });
  const bx = $('#wBadges'); bx.innerHTML = '';
  (run.unlocked || []).forEach(id => { const d = document.createElement('div'); d.className = 'unlock'; d.textContent = tr('win.unlocked', { s: trPair('skin.' + id)[0] }); bx.appendChild(d); });
  if (run.titles.badges.length) {
    const h = document.createElement('div'); h.className = 'bh'; h.textContent = tr('win.badges'); bx.appendChild(h);
    run.titles.badges.forEach(b => { const [t, w] = trPair('ttl.' + b.id, { n: b.n }); const d = document.createElement('div'); d.className = 'bdg'; d.innerHTML = '<b></b><small></small>'; d.querySelector('b').textContent = t; d.querySelector('small').textContent = w; bx.appendChild(d); });
  }
  run.shareText = tr(dark ? 'share.dark' : 'share.text', { title, a: ST[run.from].n, b: ST[run.to].n, mode: modeName(run.mode), grade: run.grade, score: run.score, tag: THEME.hashtag[getLang()] || THEME.hashtag.fr });
  show('win');
}
async function shareRun() {
  const run = game.run; if (!run || !run.shareText) return;
  const blob = await shareCardBlob(run);
  shareImage(blob, 'paname-' + run.grade + '-' + run.score + '.png', run.shareText, r => toast(r === 'saved' ? tr('share.saved') : r.startsWith('text:') ? r.slice(5) : tr('share.copied')));
}

// Bouton retour Android : remonte d'un écran
export function goBack() {
  if (game.state === 'choice') return;   // il faut répondre à la dame !
  if (game.state === 'play') return pause();
  if (game.state === 'pause') return resume();
  const back = { options: 'title', people: 'title', skins: 'title', select: 'title', diff: 'select', gen: 'diff', over: 'title', win: 'title' }[current];
  if (current === 'select' && $('#confirm').classList.contains('on')) { $('#confirm').classList.remove('on'); return; }
  if (back === 'title') toTitle(); else if (back === 'select') openSelect(); else if (back === 'diff') openModes(); else if (back) show(back);
  else if (current === 'title') quitApp();
}

function relabel() { applyDom(); peopleBuilt = false; if (current === 'people') buildPeople(); if (current === 'skins') buildSkins(); if (current === 'diff') buildModes(); document.querySelectorAll('#lineTabs .tab[data-line]').forEach(b => { if (b.dataset.line) b.setAttribute('aria-label', lineName(b.dataset.line)); }); refreshMap(); syncOpts(); }

/* ---------- Branchement des boutons ---------- */
export function initScreens() {
  $('#logoL1').textContent = THEME.logo;
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    Snd.init(); Snd.play('tap');
    const g = b.dataset.go;
    if (g === 'title') toTitle();
    else if (g === 'select') openSelect();
    else { if (g === 'people') buildPeople(); if (g === 'skins') buildSkins(); show(g); }
  }));
  $('#quitBtn').addEventListener('click', () => { if (isNative && platform === 'android') quitApp(); else toast(tr('quit.toast')); });
  if (platform === 'ios') $('#quitBtn').hidden = true; // Apple déconseille les boutons « Quitter »

  const toggle = (id, fn) => $(id).addEventListener('click', () => { Snd.init(); fn(); syncOpts(); Snd.play('select'); });
  toggle('#optMusic', () => Snd.setOn('music', !Snd.on.music));
  toggle('#optSfx', () => Snd.setOn('sfx', !Snd.on.sfx));
  toggle('#optAmb', () => Snd.setOn('amb', !Snd.on.amb));
  toggle('#optHaptics', () => { setHaptics(!hapticsEnabled()); haptic('medium'); });
  const langBox = $('#optLang');
  LANGS.forEach(l => { const b = document.createElement('button'); b.className = 'langbtn'; b.dataset.lang = l; b.textContent = l.toUpperCase(); b.addEventListener('click', () => { Snd.play('select'); setLang(l); relabel(); }); langBox.appendChild(b); });
  syncOpts();

  $('#yesBtn').addEventListener('click', () => {
    Snd.play('select'); $('#confirm').classList.remove('on');
    const sel = game.sel;
    $('#stSearch').value = '';
    if (sel.step === 'from') { sel.from = sel.pending; sel.step = 'to'; refreshMap(); $('#s-select').scrollTop = 0; if (!game.selLine) fitAll(); }
    else { sel.to = sel.pending; refreshMap(); openModes(); }
  });
  $('#noBtn').addEventListener('click', () => { Snd.play('tap'); $('#confirm').classList.remove('on'); game.sel.pending = null; setMap({ from: game.sel.from, to: null }); });
  $('#stSearch').addEventListener('input', showResults); $('#stSearch').addEventListener('focus', showResults);
  $('#stSearch').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { const r = searchStations(e.target.value)[0]; if (r) { e.target.blur(); pickStation(r); } } if (e.key === 'Escape') hideResults(); });
  $('#zIn').addEventListener('click', () => zoom(1.5)); $('#zOut').addEventListener('click', () => zoom(1 / 1.5));
  $('#randBtn').addEventListener('click', () => { Snd.init(); Snd.play('select'); const [a, b] = randomTrip(); Object.assign(game.sel, { step: 'to', from: a, to: b, pending: null }); $('#confirm').classList.remove('on'); hideResults(); openModes(); });
  $('#startRun').addEventListener('click', () => { Snd.init(); newRun(); });
  $('#genBack').addEventListener('click', () => { Snd.play('tap'); openModes(); });
  $('#bnGo').addEventListener('click', () => {
    Snd.init();
    const next = game.bannerNext; game.bannerNext = null;
    if (next) next(); else startPlaying();   // le synopsis enchaîne sur la phase 1
  });
  $('#retryBtn').addEventListener('click', () => { Snd.play('tap'); newRun(); });
  $('#darkBtn').addEventListener('click', () => { Snd.init(); startDark(); });   // péter un câble : mode DarkSide
  // « Vous me laissez votre place ? » : les 3 réponses
  $('#chYes').addEventListener('click', () => resolveChoice('yes'));
  $('#chNo').addEventListener('click', () => resolveChoice('no'));
  $('#chThere').addEventListener('click', () => resolveChoice('there'));
  $('#tutoBtn').addEventListener('click', () => { Snd.init(); Snd.play('select'); startTuto(); });
  if (!store.get('tutoDone', false)) $('#tutoBtn').classList.add('go');   // nouveau joueur : le tutoriel est mis en avant
  $('#againBtn').addEventListener('click', () => { Snd.play('tap'); newRun(); });
  $('#shareBtn').addEventListener('click', shareRun);
  $('#pauseBtn').addEventListener('click', () => pause());
  $('#resumeBtn').addEventListener('click', resume);
  $('#pauseMenu').addEventListener('click', () => toTitle());
  applyDom();
}
