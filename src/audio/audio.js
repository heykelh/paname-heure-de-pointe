// ============================================================
//  SON — synthétisé en direct (WebAudio). Tes propres fichiers audio
//  peuvent remplacer n'importe quel son ou musique : voir loadSamples.
//  Trois bus indépendants : musique, bruitages, ambiance.
//  - play(nom)       : bruitage ponctuel (voir la liste plus bas)
//  - hit(type)       : collision avec un personnage (son « signature »)
//  - music(piste)    : change la musique ('menu', 'corridor', 'wagon', 'exit', 'greve', 'pandemie', 'none')
//  - override(piste, s) : musique temporaire (ex. 'star' pendant le Pardon, 'aura' pendant la bulle)
//  - ambience(mode)  : fond sonore ('menu', 'corridor', 'wagon', 'none')
//  - frame(dt, ctx)  : appelé à chaque image, adapte l'ambiance à la situation
// ============================================================
import { store } from '../core/storage.js';
import { TRACKS } from './tracks.js';

const rand = (a, b) => a + Math.random() * (b - a);
const KICK_SFX = s => s.tone(120, .14, { type: 'sine', vol: .3, slide: 45, at: .45 });
// Autres noms de fichiers acceptés pour un même son (ex. game-over.mp3 pour le game over)
const SAMPLE_ALIAS = { over: 'game-over', win: 'victoire' };
// Profils de voix (synthèse vocale) : hauteur, vitesse, voix féminine
const VOICES = {
  mamie: { pitch: 1.55, rate: .78, female: true }, enceinte: { pitch: 1.2, rate: 1.02, female: true },
  casquette: { pitch: .55, rate: .85 }, wesh: { pitch: .85, rate: 1.05 }, jc: { pitch: 1.35, rate: 1.25 }
};

export const Snd = {
  ac: null,
  on: { music: store.get('music', true), sfx: store.get('sfx', true), amb: store.get('amb', true) },
  trackName: 'menu', ovr: null, paused: false, mode: 'none', samples: {}, vols: {}, fileMusic: null,
  _step: 0, _next: 0, _timer: null, saxing: false, saxLvl: 1, saxT: 0, saxBase: null,
  st: { stepT: 0, beatT: 0, clackT: 0, trainT: 8, tenseT: 0, crowd: 0 },

  init() {
    if (this.ac) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = this.ac = new AC();
    // chaîne : bus → filtre maître (étouffé en pause) → compresseur → sortie
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ac.destination);
    this.master = ac.createGain(); this.master.gain.value = .8;
    this.mFilter = ac.createBiquadFilter(); this.mFilter.type = 'lowpass'; this.mFilter.frequency.value = 20000;
    this.master.connect(this.mFilter); this.mFilter.connect(comp);
    const bus = () => { const g = ac.createGain(); g.connect(this.master); return g; };
    this.sfxBus = bus(); this.ambBus = bus();
    // musique : gain de « ducking » + filtre de stress
    this.musicBus = bus(); this.duckG = ac.createGain(); this.stressF = ac.createBiquadFilter(); this.stressF.type = 'lowpass'; this.stressF.frequency.value = 20000;
    this.musicIn = ac.createGain(); this.musicIn.gain.value = .55; this.musicIn.connect(this.stressF); this.stressF.connect(this.duckG); this.duckG.connect(this.musicBus);
    this.applyOn();
    // bruits de base
    const mk = (sec, brown) => { const n = ac.sampleRate * sec, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let last = 0;
      for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; } return b; };
    this.white = mk(2, false); this.brown = mk(4, true);
    // couches d'ambiance permanentes (volume piloté dans frame)
    const loop = (buf, ftype, freq, q) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; const f = ac.createBiquadFilter(); f.type = ftype; f.frequency.value = freq; if (q) f.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.ambBus); s.start(); return { g, f }; };
    this.crowd = loop(this.white, 'bandpass', 650, .8);
    this.rumble = loop(this.brown, 'lowpass', 150);
    const hum = ac.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 98; const hf = ac.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 240; const hg = ac.createGain(); hg.gain.value = 0;
    hum.connect(hf); hf.connect(hg); hg.connect(this.ambBus); hum.start(); this.hum = { g: hg, o: hum };
    const wh = ac.createOscillator(); wh.type = 'triangle'; wh.frequency.value = 320; const wg = ac.createGain(); wg.gain.value = 0; wh.connect(wg); wg.connect(this.ambBus); wh.start(); this.whine = { g: wg, o: wh };
    // déblocage iOS : jouer un son vide pendant le geste de l'utilisateur
    const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(0);
    this._timer = setInterval(() => this._sched(), 25);
    this._next = ac.currentTime + .1;
    this.loadSamples();
  },

  /* ---------- tes propres fichiers audio (optionnels) ----------
     1. Mets le fichier dans public/sounds/ (mp3 conseillé : lu partout, iPhone compris).
     2. Déclare-le dans public/sounds/index.json, avec son volume (1 = normal, 0.5 = moitié, 2 = double) :
          { "hit-tchipeur": 1, "coo": 0.6, "music-menu": 0.8 }
        (l'ancienne forme en liste ["hit-tchipeur", "coo"] marche toujours, volume 1)
        Sans extension, le jeu cherche « nom.mp3 » ; tu peux aussi écrire « nom.ogg » ou « nom.wav ».
     Noms reconnus :
       hit-basique, hit-tchipeur, hit-shlagg, hit-frotteur, hit-susu, hit-theologiste, hit-voleur,
       hit-artiste, hit-enfant, hit-poussette, hit-encombrant, hit-runner, hit-rambarde, hit-debout,
       hit-manifestant, hit-trottinette, hit-tousseur, hit-zombie
         → collision avec ce personnage. Variantes possibles : hit-tchipeur-2, hit-tchipeur-3…
           (le jeu en tire une au hasard à chaque collision)
       music-menu, music-corridor, music-wagon, music-exit, music-star, music-aura, music-greve, music-pandemie
         → musique en boucle (écran titre, couloirs, wagon, sortie, Pardon, bulle, couloirs en Grève / Pandémie)
       quai, sortie → arrivée sur le quai / à la sortie
       et tous les bruitages de play() : coin, star, shrink, grow, hero, fine, seat, brake, chime,
         doorsOpen, doorsClose, navigo, turnstile, jump, crowdOh, win, over,
         auraOn, auraPop, yeet, shiny, rolex, gel, pq, cough, cortege, bell, notify, streak, grade, record, stolen…
       v1.1 : darkOn, siren, arrest, smack, squeak (rat), throw (maïs), weapon, smash, ticket, pardonPush, unlock, rage,
         sixseven, mamie (voix), hit-sixseven, hit-rat, hit-mais, hit-epi, music-darkside, music-sax
       Les voix (« SIX SEVEN », la mamie) utilisent la synthèse vocale du téléphone quand elle existe ;
       un fichier sixseven.mp3 ou mamie.mp3 la remplace.
       v1.2 : splat, plop, fart, colombinWarn, colombin, karcher, pince, badGuitar, trap, incident, choice, flies, woof,
         hit-shlagg_casquette, hit-wesh, hit-jeanceles, hit-lanceur, hit-shlagg_ultime, hit-chien, hit-caca, hit-crotte, music-caca
       Voix (fichiers optionnels) : voice-casquette, voice-wesh, voice-jc, voice-mamie-oui, voice-mamie-non, voice-mamie-labas,
         voice-enceinte-oui, voice-enceinte-non, voice-enceinte-labas (sinon synthèse vocale)
     Tout son absent garde sa version synthétisée. */
  async loadSamples() {
    try {
      const r = await fetch('./sounds/index.json', { cache: 'no-cache' });
      if (!r.ok) return;
      const data = await r.json();
      // liste ["coo", …] ou objet { "coo": 0.6, … } (nom → volume)
      const entries = Array.isArray(data) ? data.map(n => [n, 1]) : Object.entries(data);
      await Promise.all(entries.map(async ([entry, vol]) => {
        const file = /\.(mp3|ogg|wav|m4a)$/i.test(entry) ? entry : entry + '.mp3';
        const name = file.replace(/\.[^.]+$/, '');
        this.vols[name] = Number(vol) >= 0 ? Number(vol) : 1;
        try {
          const f = await fetch('./sounds/' + file);
          if (f.ok) this.samples[name] = await this.ac.decodeAudioData(await f.arrayBuffer());
        } catch (e) { console.warn('Son illisible, version synthétisée gardée :', file); }
      }));
      this._applyMusic();   // une musique en fichier est peut-être arrivée pour la piste en cours
    } catch (e) { /* pas de dossier sounds : tout est synthétisé */ }
  },
  // Joue un fichier (ou une de ses variantes nom-2, nom-3…). Renvoie false s'il n'existe pas.
  sample(name, vol = 1) {
    if (!this.ac) return false;
    const variants = [name];
    for (let i = 2; this.samples[name + '-' + i]; i++) variants.push(name + '-' + i);
    const pick = variants[Math.floor(Math.random() * variants.length)], b = this.samples[pick];
    if (!b) return false;
    const s = this.ac.createBufferSource(), g = this.ac.createGain();
    s.buffer = b; s.playbackRate.value = rand(.97, 1.03); g.gain.value = vol * (this.vols[pick] ?? 1);
    s.connect(g); g.connect(this.sfxBus); s.start(); return true;
  },
  resume() { if (this.ac && this.ac.state !== 'running') this.ac.resume(); },
  suspend() { if (this.ac && this.ac.state === 'running') this.ac.suspend(); },
  applyOn() {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    this.musicBus.gain.setTargetAtTime(this.on.music ? 1 : 0, t, .05);
    this.sfxBus.gain.setTargetAtTime(this.on.sfx ? 1 : 0, t, .05);
    this.ambBus.gain.setTargetAtTime(this.on.amb ? 1 : 0, t, .05);
  },
  setOn(kind, v) { this.on[kind] = v; store.set(kind, v); this.applyOn(); },

  /* ---------- briques de base ---------- */
  tone(f, d, o = {}) {
    if (!this.ac) return;
    const ac = this.ac, t = ac.currentTime + (o.at || 0), osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || 'square'; osc.frequency.setValueAtTime(f, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + d);
    if (o.detune) osc.detune.value = o.detune;
    if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + d + .05); }
    const v = o.vol ?? .12, a = o.attack ?? .005;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a);
    if (o.hold) g.gain.setValueAtTime(v, t + o.hold);
    g.gain.exponentialRampToValueAtTime(.0001, t + d);
    let out = g;
    if (o.lp) { const f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; g.connect(f2); out = f2; }
    osc.connect(g); out.connect(o.bus || this.sfxBus); osc.start(t); osc.stop(t + d + .05);
  },
  noise(d, o = {}) {
    if (!this.ac) return;
    const ac = this.ac, t = ac.currentTime + (o.at || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = o.brown ? this.brown : this.white; s.playbackRate.value = o.rate || 1;
    f.type = o.ftype || 'bandpass'; f.frequency.setValueAtTime(o.f || 1200, t); f.Q.value = o.q ?? 1;
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d);
    const v = o.vol ?? .2;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (o.attack ?? .004)); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    s.connect(f); f.connect(g); g.connect(o.bus || this.sfxBus); s.start(t, Math.random() * 1.5); s.stop(t + d + .05);
  },
  // son d'accordéon : deux dents de scie légèrement désaccordées
  acc(f, d, at, vol = .03, bus) { this.tone(f, d, { type: 'sawtooth', vol, at, detune: -7, lp: 2200, attack: .02, bus }); this.tone(f, d, { type: 'sawtooth', vol, at, detune: 7, lp: 2200, attack: .02, bus }); },
  duck(level = .35, sec = 2.5) {
    if (!this.ac) return; const t = this.ac.currentTime;
    this.duckG.gain.cancelScheduledValues(t); this.duckG.gain.setTargetAtTime(level, t, .08); this.duckG.gain.setTargetAtTime(1, t + sec, .4);
  },

  /* ---------- bruitages ---------- */
  play(name) {
    if (!this.ac) return;
    if (this.sample(name) || (SAMPLE_ALIAS[name] && this.sample(SAMPLE_ALIAS[name]))) {
      if (name === 'over' || name === 'win') this.music('none');   // un fichier remplace le jingle : on coupe la musique
      return;
    }
    const r = rand(.94, 1.06);
    switch (name) {
      case 'tap': this.tone(1046 * r, .05, { vol: .06 }); break;
      case 'sonnerie': for (let i = 0; i < 9; i++) this.tone(i % 2 ? 1480 : 1568, .075, { type: 'square', vol: .028, at: i * .11, lp: 3200 }); break;   // métro : fermeture des portes
      case 'select': this.tone(784, .06, { vol: .07 }); this.tone(1175, .09, { vol: .07, at: .05 }); break;
      case 'coin': { // « ding » à deux notes façon console 8 bits
        const ac = this.ac, t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'square';
        o.frequency.setValueAtTime(987.77, t); o.frequency.setValueAtTime(1318.51, t + .083);
        g.gain.setValueAtTime(.09, t); g.gain.setValueAtTime(.09, t + .083); g.gain.linearRampToValueAtTime(.075, t + .2); g.gain.exponentialRampToValueAtTime(.0001, t + .62);
        o.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + .65); break; }
      case 'shrink': [880, 740, 622, 523, 440].forEach((f, i) => this.tone(f, .07, { vol: .08, at: i * .055 })); break;
      case 'grow': [440, 523, 622, 740, 880].forEach((f, i) => this.tone(f, .07, { vol: .07, at: i * .055 })); break;
      case 'star': [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tone(f, .1, { vol: .06, at: i * .045 })); this.noise(.4, { f: 6000, q: 2, vol: .05, ftype: 'highpass' }); break;
      case 'hero': [523, 659, 784, 1047].forEach((f, i) => { this.tone(f, .18, { type: 'triangle', vol: .16, at: i * .08 }); this.tone(f * 1.5, .14, { vol: .03, at: i * .08 }); }); this.tone(1047, .5, { type: 'triangle', vol: .12, at: .32 }); break;
      case 'thanks': this.tone(659, .12, { type: 'sine', vol: .12 }); this.tone(880, .3, { type: 'sine', vol: .12, at: .1 }); break;
      case 'steal': this.noise(.25, { f: 800, to: 5000, q: 1.5, vol: .2 }); [988, 784, 523].forEach((f, i) => this.tone(f, .08, { vol: .06, at: .15 + i * .07 })); break;
      case 'fine': this.tone(2200, .18, { type: 'sine', vol: .18, vib: [28, 120] }); this.tone(2200, .45, { type: 'sine', vol: .18, vib: [28, 120], at: .24 }); this.duck(.3, 1.2); break;
      case 'seat': this.noise(.25, { ftype: 'lowpass', f: 500, vol: .2, brown: true }); this.tone(392, .25, { type: 'sine', vol: .12, at: .05 }); this.tone(523, .5, { type: 'sine', vol: .12, at: .16 }); break;
      case 'strap': this.tone(190, .25, { type: 'sawtooth', vol: .05, slide: 140, vib: [30, 15], lp: 900 }); this.noise(.08, { f: 300, vol: .15, at: .2 }); break;
      case 'glare': this.noise(.35, { f: 3500, q: 4, vol: .12, to: 2500 }); this.tone(196, .4, { type: 'triangle', vol: .1, slide: 160, at: .1 }); break;
      case 'brake': this.tone(rand(1700, 2100), .9, { type: 'sawtooth', vol: .035, slide: 1300, vib: [11, 40], lp: 4000 }); this.noise(.8, { f: 3200, q: 5, vol: .12, to: 2600 }); this.noise(.5, { ftype: 'lowpass', f: 200, vol: .25, brown: true, at: .1 }); break;
      case 'chime': this.duck(.3, 2.2); [784, 1047, 1319].forEach((f, i) => { this.tone(f, 1.2, { type: 'sine', vol: .1, at: i * .28 }); this.tone(f * 2.01, .6, { type: 'sine', vol: .02, at: i * .28 }); }); break;
      case 'doorsOpen': this.play('chime'); this.noise(.6, { ftype: 'highpass', f: 1800, vol: .18, at: .5, attack: .02 }); this.tone(90, .2, { type: 'triangle', vol: .12, at: .5 }); break;
      case 'doorsClose': for (let i = 0; i < 4; i++) this.tone(440, .12, { vol: .05, at: i * .16 }); this.noise(.3, { ftype: 'highpass', f: 1500, vol: .15, at: .7 }); this.tone(70, .25, { type: 'square', vol: .1, at: .95, lp: 300 }); break;
      case 'runnerWarn': this.tone(1320, .06, { vol: .07 }); this.tone(1320, .06, { vol: .07, at: .1 }); break;
      case 'coo': this.tone(430 * r, .12, { type: 'sine', vol: .12, slide: 360 }); this.tone(390 * r, .18, { type: 'sine', vol: .12, slide: 330, at: .14 }); break;
      case 'flap': for (let i = 0; i < 6; i++) this.noise(.05, { f: 1500, q: .7, vol: .12, at: i * .05 }); break;
      case 'phase': this.noise(.5, { f: 400, to: 3000, q: .8, vol: .1 }); [523, 659, 784].forEach((f, i) => this.tone(f, .3, { type: 'triangle', vol: .1, at: .2 + i * .06 })); break;
      // Arrivée sur le quai : le train entre en gare (grondement qui monte, crissement de freins, souffle des portes)
      case 'quai':
        this.duck(.35, 2.2);
        this.noise(1.6, { ftype: 'lowpass', f: 120, to: 420, vol: .45, brown: true, attack: .6 });
        this.noise(1.2, { f: 1800, to: 900, q: 2, vol: .06, attack: .5 });
        this.tone(2400, .7, { type: 'sawtooth', vol: .03, slide: 1900, vib: [12, 50], lp: 4000, at: 1.1 });
        this.noise(.5, { ftype: 'highpass', f: 2000, vol: .16, at: 1.75, attack: .03 });
        [659, 784, 1047].forEach((f, i) => this.tone(f, .3, { type: 'triangle', vol: .1, at: 1.9 + i * .08 }));
        break;
      // Arrivée à la sortie : la foule s'éloigne, l'air libre et les oiseaux (le jingle de victoire suit)
      case 'sortie':
        this.noise(1.2, { f: 700, to: 300, q: .8, vol: .1, attack: .05 });
        for (let i = 0; i < 5; i++) { const f = rand(2800, 3600), at = .3 + i * .22; this.tone(f, .08, { type: 'sine', vol: .07, slide: f * 1.25, at }); this.tone(f * 1.1, .06, { type: 'sine', vol: .05, slide: f * .9, at: at + .09 }); }
        break;
      case 'win': this.music('none'); [523, 659, 784, 659, 784, 1047, 1047].forEach((f, i) => { this.tone(f, .22, { type: 'square', vol: .07, at: i * .13 }); this.tone(f / 2, .22, { type: 'triangle', vol: .14, at: i * .13 }); }); break;
      case 'over': this.music('none'); [392, 370, 349, 330, 262].forEach((f, i) => this.tone(f, .38, { type: 'sawtooth', vol: .06, at: i * .25, lp: 1800 })); this.tone(120, .8, { type: 'sine', vol: .2, slide: 50, at: 1.2 }); break;
      case 'pause': this.tone(660, .08, { vol: .07 }); this.tone(440, .12, { vol: .07, at: .08 }); break;
      case 'unpause': this.tone(440, .08, { vol: .07 }); this.tone(660, .12, { vol: .07, at: .08 }); break;
      case 'aura': this.acc(rand(300, 420), .5, 0, .02); break;
      case 'navigo': this.tone(1760, .07, { type: 'sine', vol: .14 }); this.tone(2349, .14, { type: 'sine', vol: .14, at: .08 }); break;   // bip de validation
      case 'turnstile': this.noise(.05, { f: 2500, q: 3, vol: .25 }); this.tone(110, .12, { type: 'square', vol: .1, slide: 70, lp: 500, at: .03 }); this.noise(.08, { ftype: 'lowpass', f: 300, vol: .25, brown: true, at: .05 }); break; // clac du bras
      case 'jump': this.tone(260, .28, { vol: .07, slide: 900 }); this.tone(520, .2, { vol: .03, slide: 1400, at: .05 }); break;   // « boïng » du saut
      // ---- v1.0 ----
      case 'notify': this.tone(1568, .04, { vol: .035 }); this.tone(2093, .06, { vol: .03, at: .04 }); break;   // petit « blip » de notification
      case 'auraOn': // la bulle se gonfle
        this.tone(220, .5, { type: 'sine', vol: .14, slide: 880 }); this.tone(330, .5, { type: 'triangle', vol: .05, slide: 1320, at: .05 });
        this.noise(.5, { f: 900, to: 4000, q: 3, vol: .06 }); [1047, 1319, 1568].forEach((f, i) => this.tone(f, .12, { type: 'sine', vol: .06, at: .4 + i * .07 })); break;
      case 'auraPop': // « boïng » sur la bulle
        this.tone(180 * r, .3, { type: 'sine', vol: .2, slide: 520, vib: [18, 40] }); this.tone(900 * r, .12, { type: 'triangle', vol: .06, slide: 300, at: .02 }); break;
      case 'yeet': // le gêneur s'envole : sifflet à coulisse qui descend… puis « pof »
        this.tone(rand(1500, 1900), .5, { type: 'sine', vol: .09, slide: 260, at: .05 }); this.tone(rand(500, 700), .35, { type: 'square', vol: .03, slide: 1400, lp: 2500 });
        this.noise(.18, { f: 600, q: .8, vol: .18, at: .5 }); this.noise(.12, { ftype: 'lowpass', f: 300, vol: .2, brown: true, at: .5 }); break;
      case 'shiny': // jingle scintillant (rareté !)
        this.duck(.25, 1.6); [1319, 1568, 2093, 2637, 3136, 2637, 3136, 4186].forEach((f, i) => this.tone(f, .12, { type: i % 2 ? 'sine' : 'square', vol: .05, at: i * .06 }));
        this.noise(.8, { ftype: 'highpass', f: 7000, vol: .05, at: .1 }); this.play('hero'); break;
      case 'rolex': // « tic-tac » doré + caisse enregistreuse
        for (let i = 0; i < 4; i++) this.tone(i % 2 ? 2400 : 3200, .02, { vol: .08, at: i * .12 });
        this.noise(.06, { f: 4000, q: 2, vol: .2, at: .5 }); [1568, 2093].forEach((f, i) => this.tone(f, .3, { type: 'triangle', vol: .12, at: .55 + i * .09 })); break;
      case 'gel': // « pschhht » + frottement des mains
        this.noise(.35, { ftype: 'highpass', f: 3000, vol: .18 }); for (let i = 0; i < 4; i++) this.noise(.07, { f: 1200, q: 2, vol: .1, at: .4 + i * .09 });
        this.tone(784, .2, { type: 'sine', vol: .08, at: .8 }); this.tone(1047, .3, { type: 'sine', vol: .08, at: .9 }); break;
      case 'pq': // fanfare ridicule pour un rouleau de PQ
        [523, 523, 523, 698].forEach((f, i) => this.tone(f, i === 3 ? .4 : .1, { type: 'square', vol: .06, at: i * .11 })); this.tone(262, .5, { type: 'triangle', vol: .14, at: .33 }); break;
      case 'cough': // « keuf keuf »
        for (let i = 0; i < 2; i++) { this.noise(.16, { f: 700, q: .7, vol: .3, at: i * .22, attack: .01 }); this.tone(180, .1, { type: 'sawtooth', vol: .04, slide: 110, lp: 700, at: i * .22 }); } break;
      case 'cortege': // sifflet + tambour du cortège
        this.tone(2600, .35, { type: 'sine', vol: .08, vib: [35, 180] }); this.tone(2600, .2, { type: 'sine', vol: .08, vib: [35, 180], at: .45 });
        for (let i = 0; i < 6; i++) this.noise(.08, { ftype: 'lowpass', f: 260, vol: .3, brown: true, at: .2 + i * .18 }); break;
      case 'bell': this.tone(2637, .12, { type: 'sine', vol: .1 }); this.tone(2637, .25, { type: 'sine', vol: .1, at: .14 }); break;   // « dring dring »
      case 'streak': [784, 988, 1175].forEach((f, i) => this.tone(f, .1, { type: 'triangle', vol: .1, at: i * .07 })); break;
      case 'stolen': this.tone(392, .15, { type: 'sawtooth', vol: .05, lp: 1400 }); this.tone(330, .35, { type: 'sawtooth', vol: .05, lp: 1400, at: .16, vib: [6, 10] }); break;   // « oh nooon »
      case 'grade': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, .15, { type: 'square', vol: .06, at: i * .09 })); KICK_SFX(this); break;
      case 'record': this.duck(.2, 2); [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => { this.tone(f, .14, { type: 'square', vol: .06, at: i * .1 }); this.tone(f / 2, .14, { type: 'triangle', vol: .12, at: i * .1 }); }); break;
      // ---- v1.1 ----
      case 'darkOn': // on pète un câble : grondement, accord dissonant, battement
        this.duck(.15, 2.5); this.noise(1.6, { ftype: 'lowpass', f: 90, to: 400, vol: .5, brown: true, attack: .2 });
        [55, 58.3, 82.4].forEach(f => this.tone(f, 1.8, { type: 'sawtooth', vol: .07, lp: 700, attack: .1 }));
        this.tone(880, 1.2, { type: 'square', vol: .03, slide: 110, at: .2 }); break;
      case 'siren': // sirène de police (deux tons)
        for (let i = 0; i < 4; i++) this.tone(i % 2 ? 660 : 880, .32, { type: 'square', vol: .035, lp: 2500, at: i * .33 }); break;
      case 'arrest': this.play('siren'); this.noise(.12, { f: 2500, q: 2, vol: .3, at: .2 }); this.tone(1200, .25, { type: 'square', vol: .05, slide: 300, at: .3 }); break;
      case 'smack': this.noise(.08, { f: 1400, q: .8, vol: .35 }); this.tone(180 * r, .15, { type: 'square', vol: .08, slide: 60, lp: 1200 }); break;
      case 'squeak': for (let i = 0; i < 3; i++) this.tone(rand(2400, 3200), .05, { type: 'sine', vol: .08, slide: rand(3000, 4000), at: i * .07 }); break;
      case 'throw': this.noise(.25, { f: 500, to: 3000, q: 1.5, vol: .14 }); this.tone(500, .2, { type: 'triangle', vol: .05, slide: 900 }); break;
      case 'weapon': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, .1, { type: 'square', vol: .06, at: i * .05 })); this.noise(.3, { ftype: 'highpass', f: 5000, vol: .06, at: .25 }); break;
      case 'smash': this.noise(.15, { ftype: 'lowpass', f: 900, vol: .45, brown: true }); this.tone(140, .3, { type: 'square', vol: .1, slide: 50, lp: 900 });
        [784, 988, 1319].forEach((f, i) => this.tone(f, .12, { type: 'square', vol: .06, at: .25 + i * .08 })); break;
      case 'ticket': this.tone(1760, .07, { type: 'sine', vol: .14 }); this.tone(2349, .14, { type: 'sine', vol: .14, at: .08 }); this.tone(3136, .2, { type: 'sine', vol: .08, at: .2 }); break;
      case 'pardonPush': this.noise(.12, { f: 900, to: 2400, q: 1, vol: .16 }); this.tone(520 * r, .12, { type: 'triangle', vol: .08, slide: 780 }); break;
      case 'unlock': this.duck(.3, 1.4); [523, 784, 1047, 1568, 2093].forEach((f, i) => { this.tone(f, .16, { type: 'square', vol: .05, at: i * .08 }); this.tone(f * 1.5, .1, { type: 'sine', vol: .03, at: i * .08 + .04 }); }); break;
      case 'rage': this.tone(110, .6, { type: 'sawtooth', vol: .09, slide: 220, lp: 1500 }); this.noise(.5, { f: 300, to: 1500, q: 1, vol: .2 }); break;
      case 'sixseven': // « SIX… SEVEN ! »
        if (!this.say(['six', 'seven !'], { lang: 'en-US', pitch: 1.15, rate: 1.1, gap: .05 })) { this.tone(392, .2, { type: 'square', vol: .06, slide: 330, lp: 1600 }); this.tone(523, .3, { type: 'square', vol: .06, slide: 440, lp: 1600, at: .3 }); }
        break;
      // ---- v1.2 ----
      case 'splat': this.noise(.2, { ftype: 'lowpass', f: 700, vol: .4, brown: true }); this.noise(.12, { f: 400, q: 2, vol: .2, at: .02 }); this.tone(160 * r, .18, { type: 'sine', vol: .12, slide: 70 }); break;
      case 'plop': this.tone(500 * r, .12, { type: 'sine', vol: .14, slide: 140 }); this.noise(.08, { ftype: 'lowpass', f: 600, vol: .2, brown: true, at: .05 }); break;
      case 'fart': this.tone(rand(80, 110), .5, { type: 'sawtooth', vol: .08, slide: rand(55, 70), vib: [rand(18, 30), 22], lp: 500, attack: .02 }); this.noise(.4, { ftype: 'lowpass', f: 300, vol: .2, brown: true }); break;
      case 'colombinWarn': for (let i = 0; i < 3; i++) this.tone(1200 - i * 300, .14, { type: 'square', vol: .06, at: i * .16, slide: 900 - i * 300 }); break;
      case 'colombin': // l'impact du caca ultime
        this.duck(.15, 1.5); this.noise(.8, { ftype: 'lowpass', f: 160, to: 60, vol: .7, brown: true }); this.tone(70, .8, { type: 'sine', vol: .35, slide: 35 });
        this.play('fart'); this.noise(.4, { f: 500, q: 1, vol: .25, at: .1 }); break;
      case 'karcher': this.noise(.35, { ftype: 'highpass', f: 2500, vol: .14, attack: .02 }); this.noise(.3, { f: 1200, q: .7, vol: .06 }); break;
      case 'pince': this.tone(1800, .05, { type: 'square', vol: .06 }); this.tone(900, .1, { type: 'sine', vol: .08, at: .05, slide: 1400 }); break;
      case 'badGuitar': // guitare désaccordée : la pire chanson du monde
        [196, 247, 233, 185, 208, 175].forEach((f, i) => { this.tone(f * r, .35, { type: 'sawtooth', vol: .035, lp: 1600, at: i * .14, detune: rand(-40, 40) }); this.tone(f * 1.5, .3, { type: 'triangle', vol: .03, at: i * .14 + .01, detune: 60 }); }); break;
      case 'trap': this.play('steal'); this.tone(330, .4, { type: 'square', vol: .05, slide: 165, at: .2 }); break;
      case 'incident': // annonce d'incident : trois notes qui descendent… comme le moral
        this.duck(.25, 3); [784, 659, 523].forEach((f, i) => { this.tone(f, .7, { type: 'sine', vol: .1, at: i * .32 }); this.tone(f / 2, .5, { type: 'triangle', vol: .05, at: i * .32 }); }); this.tone(392, 1, { type: 'sine', vol: .08, at: 1, vib: [5, 8] }); break;
      case 'choice': this.tone(988, .08, { type: 'square', vol: .06 }); this.tone(1319, .12, { type: 'square', vol: .06, at: .09 }); break;
      case 'flies': for (let i = 0; i < 2; i++) this.tone(rand(180, 240), .5, { type: 'sawtooth', vol: .012, vib: [rand(40, 70), 30], lp: 1200, at: i * .1 }); break;
      case 'woof': this.tone(260 * r, .1, { type: 'square', vol: .07, slide: 180, lp: 1400 }); this.tone(240 * r, .14, { type: 'square', vol: .07, slide: 170, lp: 1400, at: .16 }); break;
      case 'crowdOh': for (let i = 0; i < 4; i++) this.tone(rand(230, 330), .7, { type: 'sawtooth', vol: .025, slide: rand(160, 200), lp: 900, attack: .08, at: .15 + i * .03 }); this.noise(.6, { f: 700, q: .8, vol: .08, at: .15, attack: .1 }); break; // « ohhh ! » de la foule
    }
  },
  // « tchiiip » : petit claquement de langue, puis l'air aspiré entre les dents
  tchip(r = 1) {
    const ac = this.ac;
    this.noise(.012, { ftype: 'highpass', f: 3000, vol: .4 });          // claquement
    this.noise(.05, { f: 2300 * r, q: 2, vol: .35, at: .01 });          // « tch »
    const t = ac.currentTime + .05, s = ac.createBufferSource(), f = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = this.white; f.type = 'bandpass'; f.Q.value = 12;
    f.frequency.setValueAtTime(2800 * r, t); f.frequency.linearRampToValueAtTime(3900 * r, t + .34);   // « iiip » qui monte
    f2.type = 'highpass'; f2.frequency.value = 1500;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(1.6, t + .07); g.gain.setValueAtTime(1.6, t + .28); g.gain.exponentialRampToValueAtTime(.0001, t + .38);
    s.connect(f); f.connect(f2); f2.connect(g); g.connect(this.sfxBus); s.start(t, Math.random()); s.stop(t + .42);
    this.tone(3000 * r, .3, { type: 'sine', vol: .03, slide: 3700 * r, at: .08, attack: .06 });   // léger sifflement
  },
  // collision : un petit choc + le bruitage « signature » (et drôle) du personnage
  hit(type) {
    if (!this.ac) return;
    if (this.sample('hit-' + type)) return;   // ton fichier hit-<personnage>.mp3 s'il existe
    const r = rand(.92, 1.08);
    this.tone(150 * r, .1, { vol: .08, slide: 80 }); this.noise(.06, { f: 500, vol: .14 });
    switch (type) {
      case 'basique': // « oh, pardon ! »
        this.tone(620 * r, .12, { type: 'triangle', vol: .14, slide: 520, at: .03 }); this.tone(470 * r, .22, { type: 'triangle', vol: .14, slide: 400, at: .16 }); break;
      case 'tchipeur': this.tchip(r); break;
      case 'shlagg': // un rot bien gras
        this.tone(170 * r, .55, { type: 'sawtooth', vol: .1, slide: 75, vib: [22, 30], lp: 600, at: .03 }); this.noise(.5, { ftype: 'lowpass', f: 380, vol: .22, brown: true, at: .03 }); break;
      case 'frotteur': // rire de vilain « hé hé hé » + sifflet qui monte
        for (let i = 0; i < 3; i++) this.tone(270 * r, .09, { type: 'square', vol: .05, slide: 220, lp: 1200, at: .04 + i * .13 });
        this.tone(500, .4, { type: 'sine', vol: .08, slide: 1500, at: .45 }); break;
      case 'susu': // « splotch » + gouttes
        this.noise(.18, { ftype: 'lowpass', f: 700, vol: .32, brown: true }); [900, 1300, 1700].forEach((f, i) => this.tone(f * r, .06, { type: 'sine', vol: .11, slide: f * 1.6, at: .14 + i * .09 })); break;
      case 'theologiste': // sermon « bla bla bla » + cloche
        for (let i = 0; i < 5; i++) this.tone(rand(150, 240), .09, { type: 'triangle', vol: .11, at: .03 + i * .1, lp: 900, slide: rand(120, 200) });
        this.tone(880, .9, { type: 'sine', vol: .07, at: .58 }); this.tone(1777, .5, { type: 'sine', vol: .02, at: .58 }); break;
      case 'voleur': // « zwip ! » + la pièce qui file
        this.noise(.2, { f: 600, to: 6000, q: 2, vol: .28 }); this.tone(400, .18, { vol: .05, slide: 1600 });
        [1319, 988, 784, 523].forEach((f, i) => this.tone(f, .06, { vol: .05, at: .22 + i * .06 })); break;
      case 'artiste': // fausse note d'accordéon
        [262, 277, 311, 233].forEach((f, i) => this.acc(f * r, .22, .03 + i * .08, .03)); this.acc(185, .6, .36, .03); break;
      case 'enfant': // « hihihi »
        for (let i = 0; i < 5; i++) this.tone((1400 - i * 90) * r, .07, { vol: .05, at: .03 + i * .08, vib: [30, 60] }); break;
      case 'poussette': // roue qui grince + « ouinnn »
        this.tone(1600 * r, .25, { type: 'sine', vol: .06, vib: [22, 150] }); this.tone(480, .6, { type: 'sawtooth', vol: .05, at: .22, slide: 380, vib: [7, 40], lp: 1600 }); break;
      case 'encombrant': // valise qui roule + « ouf »
        for (let i = 0; i < 6; i++) this.noise(.03, { f: 1000, vol: .1, at: i * .045 });
        this.noise(.3, { ftype: 'lowpass', f: 220, vol: .35, brown: true, at: .27 }); this.tone(200, .2, { type: 'triangle', vol: .1, slide: 120, at: .29 }); break;
      case 'runner': // « vroum » de dessin animé
        this.noise(.3, { f: 300, to: 3000, q: 1.2, vol: .25 }); for (let i = 0; i < 4; i++) this.noise(.03, { ftype: 'highpass', f: 2500, vol: .08, at: .05 + i * .05 });
        this.tone(300, .3, { vol: .04, slide: 900, at: .05 }); break;
      case 'rambarde': // « boïng » métallique + microbes
        this.tone(220, .5, { type: 'triangle', vol: .14, slide: 440, vib: [14, 25] }); this.tone(1840, .4, { type: 'sine', vol: .05 }); this.noise(.12, { f: 900, q: 3, vol: .1, at: .22 }); break;
      case 'manifestant': // coup de sifflet + « ho ! »
        this.tone(2500 * r, .25, { type: 'sine', vol: .09, vib: [40, 200], at: .02 }); this.tone(300 * r, .25, { type: 'sawtooth', vol: .06, slide: 240, lp: 1200, at: .25 }); break;
      case 'trottinette': // « dring » + crash
        this.play('bell'); this.noise(.25, { f: 2500, q: .7, vol: .25, at: .3 }); this.tone(900, .3, { type: 'square', vol: .04, slide: 120, at: .3 }); break;
      case 'tousseur': this.play('cough'); break;
      case 'zombie': // grognement de zombie
        this.tone(95 * r, .7, { type: 'sawtooth', vol: .12, slide: 70, vib: [9, 18], lp: 700, at: .03, attack: .08 }); this.noise(.6, { ftype: 'lowpass', f: 500, vol: .2, brown: true, at: .05 }); break;
      case 'sixseven': this.play('sixseven'); break;
      case 'rat': this.play('squeak'); break;
      case 'epi': this.noise(.06, { ftype: 'lowpass', f: 800, vol: .3, brown: true }); this.tone(300, .1, { type: 'triangle', vol: .08, slide: 200, at: .03 }); break;   // « tchok » de l'épi
      case 'mais': this.tone(600, .12, { type: 'triangle', vol: .1, slide: 500, at: .03 }); this.tone(500, .18, { type: 'triangle', vol: .1, slide: 380, at: .17 }); break;
      case 'caca': case 'fiente': this.play('splat'); break;
      case 'crotte': this.play('splat'); this.play('fart'); break;
      case 'chien': this.play('woof'); break;
      case 'lanceur': case 'shlagg_ultime': this.play('fart'); break;
      case 'colombin': this.play('colombin'); break;
      case 'debout': // « hmpf »
        this.tone(200 * r, .14, { type: 'triangle', vol: .09, slide: 160 }); this.noise(.08, { ftype: 'lowpass', f: 500, vol: .1 }); break;
      default: this.tone(260 * r, .1, { type: 'triangle', vol: .08, slide: 200, at: .03 });
    }
  },

  /* ---------- voix ----------
     say(texte, options) : synthèse vocale du téléphone / navigateur (si elle existe).
     Renvoie false si elle n'est pas disponible (le jeu joue alors un son de remplacement). */
  say(text, o = {}) {
    const S = window.speechSynthesis;
    if (!this.on.sfx || !S || typeof SpeechSynthesisUtterance === 'undefined') return false;
    try {
      const parts = Array.isArray(text) ? text : [text];
      const voices = S.getVoices ? S.getVoices() : [];
      const lang = o.lang || 'fr-FR', base = lang.slice(0, 2);
      const pool = voices.filter(v => v.lang && v.lang.toLowerCase().startsWith(base));
      const voice = (o.female && pool.find(v => /female|femme|amelie|amélie|audrey|marie|julie|samantha|zira|google fran/i.test(v.name))) || pool[0] || null;
      S.cancel();
      parts.forEach(p => { const u = new SpeechSynthesisUtterance(p); u.lang = lang; if (voice) u.voice = voice; u.pitch = o.pitch ?? 1; u.rate = o.rate ?? 1; u.volume = 1; S.speak(u); });
      return true;
    } catch (e) { return false; }
  },
  // La mamie à qui l'on cède sa place : voix chevrotante de grand-mère
  mamie(text, lang) {
    if (this.sample('mamie')) return;
    if (this.say(text, { lang: lang === 'en' ? 'en-GB' : 'fr-FR', pitch: 1.55, rate: .78, female: true })) return;
    // pas de synthèse vocale : petite mélodie chevrotante
    [660, 620, 700, 560].forEach((f, i) => this.tone(f, .22, { type: 'triangle', vol: .09, vib: [7, 22], at: i * .2, slide: f * .93 }));
  },

  // Voix d'un personnage : fichier « voice-<nom> » s'il existe, sinon synthèse vocale, sinon petits « bla-bla »
  voice(profile, text, lang, file) {
    if (file && this.sample(file)) return;
    const P = VOICES[profile] || {}, l = lang === 'en' ? (P.en || 'en-GB') : 'fr-FR';
    if (this.say(text, { lang: l, pitch: P.pitch ?? 1, rate: P.rate ?? 1, female: P.female })) return;
    const base = 300 * (P.pitch ?? 1);
    for (let i = 0; i < 4; i++) this.tone(base * rand(.85, 1.2), .12, { type: 'triangle', vol: .08, vib: P.female ? [7, 18] : null, at: i * .13 });
  },

  /* ---------- musique ----------
     Si un fichier music-<piste> existe, il est joué en boucle ; sinon la piste chiptune de tracks.js. */
  music(name) { if (name === this.trackName) return; this.trackName = name; this._step = 0; if (this.ac) this._next = this.ac.currentTime + .08; this._applyMusic(); },
  override(name, sec) { if (!this.ac) return; this.ovr = { name, until: this.ac.currentTime + sec }; this._step = 0; this._applyMusic(); },
  _current() { return this.ovr ? this.ovr.name : this.trackName; },
  // lance / arrête le fichier musical qui correspond à la piste en cours
  _applyMusic() {
    if (!this.ac) return;
    const name = this._current(), buf = this.samples['music-' + name], fm = this.fileMusic, t = this.ac.currentTime;
    if (fm && fm.name === name && buf) return;          // déjà en train de jouer
    if (fm) { fm.g.gain.setTargetAtTime(.0001, t, .15); fm.src.stop(t + .8); this.fileMusic = null; }
    if (!buf) return;
    const src = this.ac.createBufferSource(), g = this.ac.createGain();
    src.buffer = buf; src.loop = true;
    const v = 1.6 * (this.vols['music-' + name] ?? 1);   // 1.6 : compense le volume plus bas du bus musique
    g.gain.setValueAtTime(.0001, t); g.gain.setTargetAtTime(Math.max(.0001, v), t, .2);
    src.connect(g); g.connect(this.musicIn); src.start(t);
    this.fileMusic = { name, src, g };
  },
  _sched() {
    if (!this.ac || this.paused || this.ac.state !== 'running') return;
    const now = this.ac.currentTime;
    if (this.ovr && now > this.ovr.until) { this.ovr = null; this._step = 0; this._applyMusic(); }
    if (this.fileMusic) return;                          // un fichier joue : pas de chiptune par-dessus
    const tr = TRACKS[this._current()];
    if (this._next < now) this._next = now + .02;
    if (!tr) return;
    const stepDur = 60 / tr.bpm / 2; // croches
    while (this._next < now + .15) { tr.play(this, this._step, this._next - now, stepDur); this._next += stepDur; this._step++; }
  },

  /* ---------- pause : tout s'étouffe ---------- */
  setPaused(p) {
    this.paused = p; if (!this.ac) return;
    const t = this.ac.currentTime;
    this.mFilter.frequency.setTargetAtTime(p ? 450 : 20000, t, .1);
    this.master.gain.setTargetAtTime(p ? .5 : .8, t, .1);
    if (!p) this._next = t + .05;
  },

  /* ---------- ambiance selon la situation ---------- */
  ambience(mode) { this.mode = mode; },
  // ctx : { moving, boost, crowd (0..1), ser, doorsOpen, escalator, nearCtrl (0..1), wagonSpeed (0..1) }
  frame(dt, c = {}) {
    if (!this.ac || this.paused) return;
    const t = this.ac.currentTime, st = this.st, set = (node, v) => node.g.gain.setTargetAtTime(v, t, .3);
    st.crowd += ((c.crowd ?? .3) - st.crowd) * Math.min(1, dt * 2);
    const m = this.mode;
    if (m === 'corridor') {
      set(this.crowd, .05 + .14 * st.crowd); set(this.rumble, .06); set(this.hum, c.escalator ? .05 : 0); set(this.whine, 0);
      // un train passe au loin de temps en temps
      if ((st.trainT -= dt) <= 0) { st.trainT = rand(9, 16); this.rumble.g.gain.setTargetAtTime(.35, t, 1.2); this.rumble.g.gain.setTargetAtTime(.06, t + 3, 1.5); this.noise(2.5, { ftype: 'bandpass', f: 2800, q: 6, vol: .015, at: 1, attack: .8 }); }
    } else if (m === 'wagon') {
      const sp = c.doorsOpen ? 0 : (c.wagonSpeed ?? 1);
      set(this.crowd, .04 + .06 * st.crowd); set(this.rumble, .1 + .3 * sp); set(this.hum, .02 * sp); set(this.whine, .012 * sp);
      this.whine.o.frequency.setTargetAtTime(240 + 260 * sp, t, .5);
      if (c.metro) {   // métro : roulement feutré sur pneus, claquements secs sur fer (le RER garde ses sons)
        set(this.rumble, c.pneus ? .05 + .16 * sp : .08 + .26 * sp); set(this.hum, (c.pneus ? .045 : .02) * sp); set(this.whine, (c.pneus ? .02 : .008) * sp);
        this.whine.o.frequency.setTargetAtTime(c.pneus ? 300 + 420 * sp : 200 + 240 * sp, t, .4);
        if (c.pneus) { if (sp > .3 && (st.clackT -= dt) <= 0) { st.clackT = 1.6 / sp; this.noise(.5, { ftype: 'lowpass', f: 260, vol: .12, brown: true, attack: .2, bus: this.ambBus }); } }
        else if (sp > .2 && (st.clackT -= dt) <= 0) { st.clackT = .62 / sp; for (const d of [0, .08, .2, .28]) this.noise(.035, { ftype: 'bandpass', f: 1500, q: 2, vol: .07, at: d, bus: this.ambBus }); }
      }
      // « ta-dam ta-dam » des rails
      else if (sp > .2 && (st.clackT -= dt) <= 0) { st.clackT = .95 / sp; for (const d of [0, .11]) this.noise(.07, { ftype: 'lowpass', f: 380, vol: .35, brown: true, at: d, bus: this.ambBus }); }
    } else if (m === 'menu') {
      set(this.crowd, .05); set(this.rumble, .04); set(this.hum, 0); set(this.whine, 0);
    } else { set(this.crowd, 0); set(this.rumble, 0); set(this.hum, 0); set(this.whine, 0); }

    // pas du joueur
    if (c.moving && (st.stepT -= dt) <= 0) {
      st.stepT = c.boost ? .17 : .28; st.foot = !st.foot;
      this.noise(.045, { ftype: 'highpass', f: st.foot ? 2600 : 2200, vol: m === 'wagon' ? .04 : .07 });
    }
    // sérénité très basse : le saxophone arrive… et joue de plus en plus fort (désactivé en DarkSide)
    const ser = c.ser ?? 100;
    if (!c.dark && c.sax && ser < c.sax) {
      if (!this.saxing || this.trackName !== 'sax') { if (this.trackName !== 'sax') this.saxBase = this.trackName; this.saxing = true; this.saxT = 0; this.music('sax'); }
      this.saxT += dt; this.saxLvl = Math.min(3.2, .35 + this.saxT * .22);
      if (this.fileMusic && this.fileMusic.name === 'sax') this.fileMusic.g.gain.setTargetAtTime(1.6 * this.saxLvl * (this.vols['music-sax'] ?? 1) / 2, t, .3);
    } else if (this.saxing && (c.dark || !c.sax || ser >= (c.sax || 20) + 5)) { this.saxing = false; if (this.trackName === 'sax') this.music(this.saxBase || 'corridor'); }
    // sérénité basse : battements de cœur + musique étouffée (sauf pendant le saxophone, qui doit s'entendre !)
    this.stressF.frequency.setTargetAtTime(ser < 30 && !this.saxing && !c.dark ? 700 + ser * 40 : 20000, t, .3);
    if (ser < 30 && (st.beatT -= dt) <= 0) {
      st.beatT = .55 + ser / 60;
      const v = .25 + (30 - ser) / 60;
      this.tone(62, .12, { type: 'sine', vol: v }); this.tone(55, .14, { type: 'sine', vol: v * .8, at: .16 });
    }
    // contrôleur tout proche : tension (grésillement de radio + pulsation)
    if (c.nearCtrl > 0 && (st.tenseT -= dt) <= 0) {
      st.tenseT = .7 - c.nearCtrl * .35;
      this.tone(110, .1, { type: 'square', vol: .03 + .05 * c.nearCtrl, lp: 400 });
      if (Math.random() < .3) this.noise(.25, { f: 1800, q: 1, vol: .04 });
    }
  }
};
