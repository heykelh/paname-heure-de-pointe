// ============================================================
//  THÈME « PANAME » — tout ce qui est propre à Paris et à son RER.
//  Pour un spin-off (ex. NYC Rush Hour), on copie ce fichier en
//  theme/nyc.js, on remplace les lignes, stations, couleurs et
//  on le sélectionne dans theme/index.js. Voir docs/SPINOFF_GUIDE.md.
//  Le métro (16 lignes, 321 stations) et les couloirs de correspondance
//  viennent de deux fichiers de données : data/reseau-metro.json et
//  data/correspondances.json. Un thème sans métro peut retirer metro et corr.
// ============================================================
import METRO from '../data/reseau-metro.json';
import CORR from '../data/correspondances.json';

export default {
  id: 'paname',
  logo: 'PANAME',                 // grand titre de l'écran d'accueil
  hashtag: { fr: '#PanameHeureDePointe', en: '#PanameRushHour' },

  // ---------- Réseau : lignes (couleurs officielles) et stations principales ----------
  network: {
    lines: {
      A: { c: '#E3051C', ink: '#FFFFFF', stations: ['saintgermain', 'ladefense', 'etoile', 'auber', 'chatelet', 'gdl', 'nation', 'vincennes', 'valdefontenay', 'marne'] },
      B: { c: '#5291CE', ink: '#FFFFFF', stations: ['cdg', 'gdn', 'chatelet', 'stmichel', 'luxembourg', 'denfert', 'massy', 'saintremy'] },
      C: { c: '#FFCE00', ink: '#1D2A5C', stations: ['versailles', 'champdemars', 'invalides', 'orsay', 'stmichel', 'austerlitz', 'bnf', 'juvisy'] },
      D: { c: '#00814F', ink: '#FFFFFF', stations: ['creil', 'stadefrance', 'gdn', 'chatelet', 'gdl', 'juvisy', 'corbeil'] },
      E: { c: '#C04191', ink: '#FFFFFF', stations: ['nanterre', 'ladefense', 'portemaillot', 'haussmann', 'gdn', 'pantin', 'rosny', 'valdefontenay', 'tournan'] }
    },
    names: {
      saintgermain: 'Saint-Germain-en-Laye', ladefense: 'La Défense', etoile: 'Charles de Gaulle–Étoile', auber: 'Auber', chatelet: 'Châtelet–Les Halles',
      gdl: 'Gare de Lyon', nation: 'Nation', vincennes: 'Vincennes', valdefontenay: 'Val de Fontenay', marne: 'Marne-la-Vallée–Chessy',
      cdg: 'Aéroport CDG', gdn: 'Gare du Nord', stmichel: 'Saint-Michel–Notre-Dame', luxembourg: 'Luxembourg', denfert: 'Denfert-Rochereau',
      massy: 'Massy-Palaiseau', saintremy: 'Saint-Rémy-lès-Chevreuse', versailles: 'Versailles-Château', champdemars: 'Champ de Mars–Tour Eiffel',
      invalides: 'Invalides', orsay: 'Musée d\'Orsay', austerlitz: 'Gare d\'Austerlitz', bnf: 'Bibliothèque F. Mitterrand', juvisy: 'Juvisy',
      creil: 'Creil', stadefrance: 'Stade de France–Saint-Denis', corbeil: 'Corbeil-Essonnes', nanterre: 'Nanterre–La Folie',
      portemaillot: 'Porte Maillot', haussmann: 'Haussmann–Saint-Lazare', pantin: 'Pantin', rosny: 'Rosny-Bois-Perrier', tournan: 'Tournan'
    },
    // nom court des terminus, pour les panneaux pixel (« QUAI CDG »)
    term: { saintgermain: 'ST-GERMAIN', marne: 'CHESSY', cdg: 'CDG', saintremy: 'ST-RÉMY', versailles: 'VERSAILLES', juvisy: 'JUVISY',
            creil: 'CREIL', corbeil: 'CORBEIL', nanterre: 'NANTERRE', tournan: 'TOURNAN',
            // métro
            m_la_defense: 'LA DÉFENSE', m_chateau_de_vincennes: 'VINCENNES', m_porte_dauphine: 'P. DAUPHINE', m_nation: 'NATION',
            m_pont_de_levallois_becon: 'LEVALLOIS', m_gallieni: 'GALLIENI', m_porte_des_lilas: 'P. DES LILAS', m_gambetta: 'GAMBETTA',
            m_porte_de_clignancourt: 'CLIGNANC.', m_bagneux_lucie_aubrac: 'BAGNEUX', m_bobigny_pablo_picasso: 'BOBIGNY', m_place_d_italie: 'PL. D\'ITALIE',
            m_charles_de_gaulle_etoile: 'ÉTOILE', m_la_courneuve_8_mai_1945: 'COURNEUVE', m_villejuif_louis_aragon: 'VILLEJUIF', m_mairie_d_ivry: 'IVRY',
            m_louis_blanc: 'LOUIS BLANC', m_pre_saint_gervais: 'PRÉ-ST-G.', m_balard: 'BALARD', m_creteil_pointe_du_lac: 'CRÉTEIL',
            m_pont_de_sevres: 'P. DE SÈVRES', m_mairie_de_montreuil: 'MONTREUIL', m_boulogne_pont_de_saint_cloud: 'BOULOGNE', m_gare_d_austerlitz: 'AUSTERLITZ',
            m_chatelet: 'CHÂTELET', m_rosny_bois_perrier: 'ROSNY', m_mairie_d_aubervilliers: 'AUBERVILL.', m_mairie_d_issy: 'ISSY',
            m_saint_denis_universite: 'ST-DENIS', m_les_courtilles: 'COURTILLES', m_chatillon_montrouge: 'CHÂTILLON', m_saint_denis_pleyel: 'PLEYEL', m_aeroport_d_orly: 'ORLY' },
    metro: METRO, corr: CORR,
    // parties aériennes : suites de stations entre lesquelles le métro roule dehors
    aerien: {
      2: [['m_barbes_rochechouart', 'm_la_chapelle', 'm_stalingrad', 'm_jaures']],
      5: [['m_quai_de_la_rapee', 'm_gare_d_austerlitz']],
      6: [['m_passy', 'm_bir_hakeim', 'm_dupleix', 'm_la_motte_picquet_grenelle', 'm_cambronne', 'm_sevres_lecourbe'], ['m_saint_jacques'],
          ['m_glaciere', 'm_corvisart'], ['m_nationale', 'm_chevaleret', 'm_quai_de_la_gare'], ['m_bel_air']]
    },
    fleuve: ['m_passy', 'm_bir_hakeim'],   // entre ces deux stations : la Seine
    // la grande gare de correspondance (blague des « 12 km de couloirs »)
    megaHub: 'chatelet'
  },

  // ---------- Plan (écran de choix du trajet) ----------
  // Positions en mètres (x vers l'est, y vers le sud, origine : Châtelet), comme dans reseau-metro.json.
  // Les gares RER reliées à un métro prennent la position de la station. Les gares de banlieue
  // sont dans la bonne direction, mais rapprochées pour tenir sur le plan.
  map: {
    pos: {
      saintgermain: [-10700, -3000], nanterre: [-9700, -5000], versailles: [-10400, 5200], orsay: [-1590, -230], luxembourg: [-520, 1330],
      massy: [-4600, 11200], saintremy: [-7400, 13400], juvisy: [4300, 12700], corbeil: [6200, 14400], creil: [2900, -10900], cdg: [7000, -10500],
      stadefrance: [800, -6400], pantin: [3900, -4420], vincennes: [6450, 850], valdefontenay: [10200, 500], marne: [11200, 1900], tournan: [11200, 4300]
    }
  },

  // ---------- Spécialités des stations ----------
  // Dans le couloir d'une station (départ, correspondance ou sortie), la foule change.
  // mul : multiplie la fréquence d'un personnage · extra : personnages en plus [id, poids]
  // relou : les Shlaggs vous suivent · vendors : nombre de vendeurs de maïs · cortege : cortèges [min, max] s
  // Textes : i18n 'station.<id>' = [titre, phrase]
  stations: {
    chatelet:     { mul: { shlagg: 2.5, controleur: 2.5 }, relou: true },
    gdn:          { vendors: 2, mul: { encombrant: 1.5 } },
    gdl:          { mul: { encombrant: 2.5 } },
    ladefense:    { mul: { runner: 2.8 } },
    stadefrance:  { mul: { runner: 1.6 }, groups: true },
    cdg:          { mul: { encombrant: 3 } },
    stmichel:     { mul: { theologiste: 3, artiste: 1.8 } },
    marne:        { mul: { enfant: 3, poussette: 2.5 } },
    nation:       { cortege: [9, 13] },
    champdemars:  { mul: { encombrant: 2.2, theologiste: 1.5 } },
    // Métro (les stations reliées à une gare RER reprennent la spécialité de la gare)
    m_saint_lazare: { mul: { runner: 2.6, basique: 1.4 } },
    m_montparnasse_bienvenue: { mul: { encombrant: 2.2, runner: 1.6 } },
    m_republique: { cortege: [10, 15] },
    m_barbes_rochechouart: { mul: { basique: 1.6, encombrant: 1.8 }, groups: true },
    m_trocadero:  { mul: { encombrant: 2.4, enfant: 1.5 } },
    m_pigalle:    { mul: { artiste: 2.4, sixseven: 2 } }
  },

  // ---------- Couleurs de l'ambiance ----------
  colors: {
    enamel: '#1D2A5C',          // plaques émaillées bleues (panneaux, HUD, menus)
    tile: '#F4F4EC', tileHi: '#FFFFFF', tileLo: '#D8DCD0', grout: '#A8ACA4',   // carreaux biseautés blancs
    frieze: '#F07D19',          // frise orange des couloirs
    floorA: '#8C8E88', floorB: '#979993', floorLine: '#7A7C76',
    seat: '#2B3E8C', seatHi: '#4A5EB0', strap: '#E4572E',
    posters: ['#E83A6A', '#2E8BD8', '#F2C230', '#3AB86A', '#F07D19', '#8C4FBF']
  }
};
