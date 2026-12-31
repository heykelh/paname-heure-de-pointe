// ============================================================
//  « VOUS ME LAISSEZ VOTRE PLACE ? » — quand la dame à la canne ou la
//  femme enceinte arrive à côté de votre siège, le jeu se met en pause
//  et propose 3 réponses :
//   1. Oui, avec plaisir  → elle s'assoit, vous remercie (voix), héroïsme +1 (+2 enceinte)
//   2. Non, dégage        → elle vous insulte (voix), sérénité −8, héroïsme −1
//   3. Va là-bas !        → s'il y a une place libre ailleurs, elle y va (neutre) ;
//                           sinon elle vous engueule (sérénité −5)
// ============================================================
import { Snd } from '../audio/audio.js';
import { CFG } from '../config.js';
import { game } from '../core/state.js';
import { $ } from '../core/utils.js';
import { charName, getLang, tr, trAny, trPair } from '../i18n/i18n.js';
import { input } from '../input.js';
import { haptic } from '../platform/native.js';
import { drawEnt } from '../render/sprites.js';
import { show } from '../ui/screens.js';
import { hurt } from './entities.js';
import { notify } from './notify.js';
import { pathTo, seatPath } from './wagon.js';

let pending = null;   // { e, kind }

export function openChoice(e) {
  const kind = e.type;   // 'dame' | 'enceinte'
  pending = { e, kind };
  e.asked = true;
  game.state = 'choice'; input.tgt = null; input.drag = false;
  Snd.play('choice'); haptic('light');
  // portrait
  const c = $('#chPortrait'), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, c.width, c.height);
  const tmp = document.createElement('canvas'); tmp.width = 16; tmp.height = 20; drawEnt(tmp.getContext('2d'), e, .3, 8, 14);
  g.drawImage(tmp, 0, 0, 16, 20, 0, 0, c.width, c.height);
  $('#chName').textContent = charName(kind);
  $('#chQ').textContent = tr('choice.' + kind);
  $('#chYes').textContent = tr('choice.yes.' + kind);
  $('#chNo').textContent = tr('choice.no.' + kind);
  $('#chThere').textContent = tr('choice.labas');
  show('choice');
  setTimeout(() => $('#chYes').focus(), 50);
}

export function resolveChoice(answer) {
  if (!pending) return;
  const { e, kind } = pending; pending = null;
  const P = game.phase, pl = P.pl, run = game.run, lang = getLang(), A = CFG.asker;
  game.state = 'play'; show(null);
  e.done = true;
  if (answer === 'yes') {
    const s = pl.seat;
    if (s) { s.occ = true; s.pal = kind; s.skin = e.skin; s.dame = true; s.mask = e.mask; pl.seat = null; pl.x = s.x < 180 ? s.x + 52 : s.x - 30; }
    e.dead = true;
    const bonus = kind === 'enceinte' ? 2 : 1;
    run.hero += bonus; run.st.seatsGiven++; if (kind === 'enceinte') run.st.seatsGivenE++;
    Snd.play('hero'); haptic('success');
    const words = trAny(kind === 'enceinte' ? 'voice.enceinte' : 'voice.mamie');
    setTimeout(() => Snd.voice(kind === 'enceinte' ? 'enceinte' : 'mamie', words, lang, 'voice-' + (kind === 'enceinte' ? 'enceinte' : 'mamie') + '-oui'), 350);
    notify(charName(kind), '« ' + words + ' »', { ent: e, col: 'green', pop: { x: pl.x, y: pl.y - 26, text: '+' + bonus, col: 'green' } });
    const [t2, sub2] = trPair(kind === 'enceinte' ? 'n.gaveSeatE' : 'n.gaveSeat'); notify(t2, sub2, { icon: 'hero', col: 'green', quiet: true });
    return;
  }
  const prof = kind === 'enceinte' ? 'enceinte' : 'mamie';
  if (answer === 'no') {
    run.st.refused++;
    if (run.hero > 0) run.hero--;
    const words = trAny('voice.' + prof + '.no');
    setTimeout(() => Snd.voice(prof, words, lang, 'voice-' + prof + '-non'), 250);
    Snd.play('glare'); haptic('heavy'); P.shake = .25;
    notify(charName(kind), '« ' + words + ' »', { ent: e, col: 'red', pop: { x: e.x, y: e.y - 26, text: '-' + A.refuseDmg, col: 'red' } });
    hurt(A.refuseDmg, true);
    e.path = pathTo(e, 'door'); e.sp = 30; e.leave = true;   // elle s'en va en ronchonnant
    return;
  }
  // « Va là-bas ! »
  const free = P.seats.filter(s => !s.occ && !s.claim && s !== pl.seat);
  if (free.length) {
    run.st.redirected++;
    const s = free.reduce((a, b) => Math.hypot(b.x - e.x, b.y - e.y) < Math.hypot(a.x - e.x, a.y - e.y) ? b : a);
    s.claim = e; e.seatT = s; e.path = seatPath(e, s); e.sp = 30;
    const words = trAny('voice.' + prof + '.labas');
    setTimeout(() => Snd.voice(prof, words, lang, 'voice-' + prof + '-labas'), 250);
    notify(charName(kind), '« ' + words + ' »', { ent: e, col: 'gold' });
  } else {
    run.st.refused++;
    const words = trAny('voice.' + prof + '.labasNo');
    setTimeout(() => Snd.voice(prof, words, lang, 'voice-' + prof + '-non'), 250);
    Snd.play('glare'); haptic('medium');
    notify(charName(kind), '« ' + words + ' »', { ent: e, col: 'red', pop: { x: e.x, y: e.y - 26, text: '-' + A.wrongWayDmg, col: 'red' } });
    hurt(A.wrongWayDmg, true);
    e.path = pathTo(e, 'door'); e.sp = 30; e.leave = true;
  }
}
export const choicePending = () => !!pending;
