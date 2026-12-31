// ============================================================
//  TITRES DE FIN DE COURSE — le joueur reçoit le titre le plus
//  prioritaire dont la condition est remplie, + 2 mentions.
//  Textes : i18n 'ttl.<id>' = [titre, explication] ({n} = un chiffre de la course).
//  s = statistiques de la course (game/stats.js), r = la course.
//  n : la valeur affichée à la place de {n} dans le texte.
// ============================================================
const mmss = t => Math.floor(t / 60) + ' min ' + String(Math.floor(t % 60)).padStart(2, '0');
const passed = (r, id) => r.legs.some(l => l.from === id || l.to === id);

export const TITLES = [
  { id: 'phoenix',     p: 101, ok: s => s.calmed },
  { id: 'colombinEvite', p: 99, ok: s => s.colombinDodged + s.colombinSaved >= 1 },
  { id: 'karcherHumain', p: 98, ok: s => s.cacaDestroyed >= 15, n: s => s.cacaDestroyed },
  { id: 'zeroTrace',   p: 96,  ok: (s, r) => r.mode === 'caca' && s.cacas === 0 },
  { id: 'potChambre',  p: 94,  ok: s => s.cacas >= 8, n: s => s.cacas },
  { id: 'boomer',      p: 93,  ok: s => s.refused >= 1, n: s => s.refused },
  { id: 'cigogne',     p: 87,  ok: s => s.seatsGivenE >= 1 },
  { id: 'guitare',     p: 81,  ok: s => s.trapped >= 1 },
  { id: 'otage',       p: 79,  ok: s => s.incidents >= 2, n: s => s.incidents },
  { id: 'orientation', p: 73,  ok: s => s.redirected >= 1 },
  { id: 'malfinir',    p: 72,  ok: s => (s.hitBy.shlagg_casquette || 0) >= 2 },
  { id: 'jc',          p: 71,  ok: s => (s.hitBy.jeanceles || 0) >= 2 },
  { id: 'wesh',        p: 70,  ok: s => (s.hitBy.wesh || 0) >= 2, n: s => s.hitBy.wesh },
  { id: 'cacaSurvivor', p: 66, ok: (s, r) => r.mode === 'caca' },
  { id: 'shiny',       p: 100, ok: s => s.shiny > 0 },
  { id: 'ticketSol',   p: 97,  ok: s => s.ticketFound },
  { id: 'fraude',      p: 95,  ok: s => s.frauds >= 1 && s.fines === 0 },
  { id: 'zombie',      p: 92,  ok: s => (s.hitBy.zombie || 0) >= 3, n: s => s.hitBy.zombie },
  { id: 'justicier',   p: 91,  ok: s => s.thieves >= 2, n: s => s.thieves },
  { id: 'pq',          p: 90,  ok: s => s.pq >= 3, n: s => s.pq },
  { id: 'bulleHaine',  p: 89,  ok: s => s.heroLost >= 2, n: s => s.heroLost },
  { id: 'bulle',       p: 88,  ok: s => s.yeet >= 6, n: s => s.yeet },
  { id: 'place',       p: 86,  ok: s => s.seatsGiven >= 1 },
  { id: 'saint',       p: 85,  ok: (s, r) => r.hero >= 8, n: (s, r) => r.hero },
  { id: 'donateur',    p: 84,  ok: s => s.donated >= 2, n: s => s.donated },
  { id: 'frappe',      p: 83,  ok: s => s.stolen >= 3, n: s => s.stolen },
  { id: 'amende',      p: 82,  ok: s => s.fines >= 1, n: s => s.fines },
  { id: 'rolex',       p: 80,  ok: s => s.rolex > 0 },
  { id: 'menace',      p: 79,  ok: s => s.thieves === 1 },
  { id: 'ninja',       p: 78,  ok: s => s.hits === 0 },
  { id: 'mais',        p: 77,  ok: s => (s.hitBy.epi || 0) >= 3, n: s => s.hitBy.epi },
  { id: 'zen',         p: 76,  ok: (s, r) => r.ser >= 92 },
  { id: 'sixseven',    p: 75,  ok: s => (s.hitBy.sixseven || 0) >= 2, n: s => s.hitBy.sixseven },
  { id: 'tamponneuse', p: 74,  ok: s => s.hits >= 15, n: s => s.hits },
  { id: 'limite',      p: 72,  ok: (s, r) => r.ser < 15, n: (s, r) => Math.round(r.ser) },
  { id: 'sax',         p: 71,  ok: s => s.saxTime >= 8, n: s => Math.round(s.saxTime) },
  { id: 'picsou',      p: 70,  ok: (s, r) => r.coins >= 40, n: (s, r) => r.coins },
  { id: 'radin',       p: 69,  ok: (s, r) => r.coins >= 25 && s.donated === 0 && s.beggarsSeen > 0, n: (s, r) => r.coins },
  { id: 'strapontin',  p: 68,  ok: s => s.straps >= 1 && s.seats === s.straps },
  { id: 'gel',         p: 67,  ok: s => s.gel >= 3, n: s => s.gel },
  { id: 'pigeons',     p: 66,  ok: s => s.pigeons >= 4, n: s => s.pigeons },
  { id: 'rat',         p: 65,  ok: s => (s.hitBy.rat || 0) >= 1 },
  { id: 'shlagg',      p: 64,  ok: s => (s.hitBy.shlagg || 0) >= 3 },
  { id: 'tchip',       p: 63,  ok: s => (s.hitBy.tchipeur || 0) >= 3, n: s => s.hitBy.tchipeur },
  { id: 'lent2',       p: 62,  ok: s => s.seatsStolen >= 2, n: s => s.seatsStolen },
  { id: 'greve',       p: 61,  ok: (s, r) => r.mode === 'greve' },
  { id: 'pandemie',    p: 60,  ok: (s, r) => r.mode === 'pandemie' },
  { id: 'debout',      p: 59,  ok: s => s.seats === 0 },
  { id: 'collector',   p: 58,  ok: s => s.items >= 6, n: s => s.items },
  { id: 'fusee',       p: 57,  ok: (s, r) => r.time < 150, n: (s, r) => mmss(r.time) },
  { id: 'tortue',      p: 56,  ok: (s, r) => r.time > 330, n: (s, r) => mmss(r.time) },
  { id: 'fauche',      p: 55,  ok: (s, r) => r.coins === 0 },
  { id: 'chatelet',    p: 54,  ok: (s, r) => ['chatelet', 'm_chatelet', 'm_les_halles'].some(id => passed(r, id)) },
  { id: 'correspondances', p: 53, ok: (s, r) => r.legs.length >= 3, n: (s, r) => r.legs.length - 1 },
  // Titres par défaut : un au hasard, pour ne jamais voir deux fois le même
  { id: 'banal1',      p: 10,  ok: () => true, pool: true },
  { id: 'banal2',      p: 10,  ok: () => true, pool: true },
  { id: 'banal3',      p: 10,  ok: () => true, pool: true },
  { id: 'banal4',      p: 10,  ok: () => true, pool: true },
  { id: 'piece',       p: 10,  ok: () => true, pool: true }
];

// Mode DarkSide : titres sombres (d = statistiques DarkSide, r = la course)
export const DARK_TITLES = [
  { id: 'dArrest',   p: 100, ok: d => d.arrested, n: d => d.victims },
  { id: 'dBeggar',   p: 96,  ok: d => d.beggars >= 1 },
  { id: 'dMamie',    p: 95,  ok: d => d.mamies >= 1 },
  { id: 'dRat',      p: 92,  ok: d => d.rats >= 2, n: d => d.rats },
  { id: 'dBowling',  p: 90,  ok: d => d.victims >= 30, n: d => d.victims },
  { id: 'dThief',    p: 88,  ok: d => d.stolen >= 10, n: d => d.stolen },
  { id: 'dPigeon',   p: 86,  ok: d => d.pigeons >= 4, n: d => d.pigeons },
  { id: 'dCtrl',     p: 84,  ok: d => d.ctrls >= 2, n: d => d.ctrls },
  { id: 'dRage',     p: 82,  ok: d => d.maxMal >= 100 },
  { id: 'dEscape',   p: 80,  ok: d => d.escaped >= 3, n: d => d.escaped },
  { id: 'dSoft',     p: 78,  ok: d => d.victims < 6, n: d => d.victims },
  { id: 'dExit',     p: 50,  ok: () => true }
];

// Note finale selon le score
export const GRADES = [['S', 4500], ['A', 3200], ['B', 2200], ['C', 1300], ['D', 0]];
