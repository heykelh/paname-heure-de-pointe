// ============================================================
//  RÉGLAGES DU JEU — modifiez ces valeurs pour équilibrer le jeu.
//  Les réglages propres à chaque mode sont dans data/modes.js,
//  ceux des événements du jour dans data/events.js.
// ============================================================
export const CFG = {
  player: { speed: 200, radius: 11, invulnerableAfterHit: 0.7 },

  // Phases 1 et 3 (couloirs qui défilent)
  scrollSpeed: 68,          // vitesse de défilement (unités logiques / s)
  phase1Length: 1900,       // distance à parcourir avant le quai
  phase3Length: 1700,       // distance à parcourir avant la sortie
  spawnEvery: [0.95, 0.6],  // délai entre deux apparitions : début → fin de phase
  groupChance: .35,         // probabilité qu'un « basique » arrive en groupe de 3

  // Objets
  leaf:   { duration: 8, radius: 6, speedMul: 1.3 },  // Feuille de légèreté : on rapetisse
  pardon: { duration: 8 },                            // Pardon (mains jointes) : invincible
  aura:   { duration: 7, radius: 34, heroCostEvery: 3 },  // Aura de sécurité : bulle qui éjecte les gêneurs (−1 héroïsme toutes les 3 éjections)
  gel:    { heal: 15 },                               // Gel hydroalcoolique (mode Pandémie)
  itemEvery: [8, 12],       // délai entre deux objets dans les couloirs (s)

  // Shlaggs rares : chance qu'un Shlagg soit spécial, et ce qu'il rapporte quand on le touche
  rare: { shiny: .04, rolex: .09 },
  bonus: { shiny: { coins: 15, hero: 3 }, rolex: { coins: 8, hero: 1 }, pq: 5 },

  // Mode sans Navigo
  fine: 10,                                    // amende en pièces
  jump: { taps: 6, time: 2.5, failDmg: 4 },    // sauter les tourniquets : appuis, temps imparti (s), dégâts si raté

  // Phase 2 (wagon) — valeurs de base, ajustées par le mode (data/modes.js)
  wagon: {
    baseTime: 8, timePerStop: 9, minTime: 15, maxTime: 50,   // durée du trajet : 1 station ≈ 17 s, 4 stations ≈ 44 s
    seatRegen: 9, strapRegen: 4, strapGlareEvery: 3.5, strapGlareDmg: 3,
    brakeEvery: [6, 10], brakePush: 24,
    standDmg: 2,
    doorTime: 4.2,          // durée d'ouverture des portes en station (s)
    seatLeaveChance: .18,   // chance qu'un voyageur assis descende à chaque station (libère une place)
    boardSeatChance: .4     // chance qu'un voyageur qui monte fonce sur une place libre
  },

  // Armes débloquées en ramassant des pièces (pour neutraliser les voleurs)
  weapon: { at: [15, 35], duration: 25, uses: 2, hero: 2 },
  ticketChance: .18,        // Sans Navigo : chance qu'un objet soit un « ticket valide » (une fois par course)
  sax: 20,                  // en dessous de ce % de sérénité, le saxophone monte

  // Mode DarkSide (après avoir pété un câble)
  dark: {
    start: 60, decay: 2.2,                         // malveillance de départ, perte par seconde (on se calme…)
    gain: { hit: 7, steal: 5, pigeon: 6, rat: 12, beggar: 18, mamie: 20, ctrl: 10 },
    police: false,                                 // policiers en DarkSide (désactivés depuis la v1.2 : trop durs à esquiver)
    policeEvery: [6, 10], policeSpeed: 64,         // apparition et vitesse des policiers (si police: true)
    frenzy: 4,                                     // secondes de rage (vitesse ×1,3) quand la jauge est pleine
    calmSer: 30                                    // sérénité retrouvée si la malveillance retombe à zéro
  },

  // Incidents (malaise voyageur, agressions) : arrêt du train, couloir rallongé
  incident: { wagonChance: .35, corridorChance: .22, halt: { malaise: 7, agressionV: 6, agressionC: 9 }, corridorLen: 1.35, crowd: 1.35 },

  // Personnages qui demandent votre place (dame à la canne, femme enceinte)
  asker: { dameAt: 6, enceinteChance: .55, enceinteAt: [13, 20], refuseDmg: 8, wrongWayDmg: 5 },
  trap: { dmg: 8 },          // guitariste relou : lui donner une pièce fait perdre de la sérénité

  // Mode Caca Wars
  caca: {
    throwEvery: [1.4, 2.2], speed: 150, ultimeEvery: [2, 2.8],
    colombin: [16, 26], colombinWarn: 1.4,         // le colombin : délai entre deux, temps d'alerte (ombre au sol)
    karcher: 8, karcherRange: 130, pince: 12, pq: 12   // durée du Maxi gun vapeur, portée, durée de la pince à linge, soin du PQ
  },

  // Notifications du HUD
  notify: { time: 1.9, min: .7 },

  // Itinéraire : une correspondance « coûte » base + mètres / parMetres stations (les longs couloirs sont évités)
  transfer: { base: 2, perMetres: 150, branch: 1, linked: 1 },   // branch : changer de branche ou de sens sur la même ligne
    // linked : partir de (ou finir à) la station voisine reliée à pied

  // Correspondances réelles (data/correspondances.json) : longueur jouée = clamp(base + parM × mètres, min, max) × mode
  couloir: {
    base: 900, perM: 2.2, min: 1000, max: 2400, stepMin: 130,
    quai: 835,                 // correspondance sur le même quai : 5 à 6 s de traversée
    passMin: 96, passGreve: 134,   // largeur minimale du passage (jamais sous 90, jamais sous 130 en Grève)
    upSpeed: .8,               // vitesse du joueur en montant un escalier
    downCrowd: 1.4,            // les gens pressés dévalent les escaliers
    escalator: 26              // l'escalator vous fait avancer (unités / s)
  },

  // Métro : foule réduite (wagon plus étroit), arrêts joués au maximum
  metro: { crowd: 16 / 22 }, maxStops: 5
};
