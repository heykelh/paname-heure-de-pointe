// ============================================================
//  SKINS DU JOUEUR — choisis dans le menu « Personnage ».
//  pal : couleurs (H cheveux, C haut, P pantalon, F chaussures, A accessoire, T cravate)
//  head / body / face : coiffure, silhouette et détails (voir render/sprites.js)
//  unlock : null = disponible tout de suite, sinon la condition à remplir
//    'S' : note S · 'shiny' : toucher un Shlagg Shiny · 'dark' : finir une course en DarkSide
//    'greve' / 'pandemie' : finir une course dans ce mode · 'hero' : 8 d'héroïsme en une course
//  Textes : i18n 'skin.<id>' = [nom, condition de déblocage]
// ============================================================
export const PLAYER_SKINS = [
  { id: 'classique',  pal: { H: '#5A3A20', C: '#F8B800', P: '#0000BC', F: '#F8F8F8', A: '#0058F8' }, head: 'cap', unlock: null },
  { id: 'parisienne', pal: { H: '#3A2010', C: '#F8F8F8', P: '#1D2A5C', F: '#101010', A: '#D82800', W: '#1D2A5C' }, head: 'beret', body: 'stripes', face: ['blush'], unlock: null },
  { id: 'costard',    pal: { H: '#202020', C: '#2A2A3A', P: '#2A2A3A', F: '#101010', T: '#D82800', W: '#F8F8F8' }, head: 'short', body: 'tie', face: ['glasses'], unlock: null },
  { id: 'sportif',    pal: { H: '#101010', C: '#00A844', P: '#00A844', F: '#F8F8F8', A: '#F8F8F8' }, head: 'headband', unlock: null },
  { id: 'heros',      pal: { H: '#F8D878', C: '#3CBCFC', P: '#F8F8F8', F: '#F8B800', A: '#F8D878' }, head: 'puff', face: ['blush'], unlock: 'hero' },
  { id: 'gilet',      pal: { H: '#5A3A20', C: '#F07D19', P: '#2A3A5A', F: '#101010', A: '#E83A2A' }, head: 'beanie', unlock: 'greve' },
  { id: 'infirmier',  pal: { H: '#2A1A10', C: '#7FD8C8', P: '#7FD8C8', F: '#F8F8F8', A: '#7FD8C8' }, head: 'cap', mask: 'on', unlock: 'pandemie' },
  { id: 'dore',       pal: { H: '#F8D878', C: '#F8B800', P: '#C88A10', F: '#F8F8F8', A: '#F8D878', T: '#F8F8F8', W: '#F8F8F8' }, head: 'cap', body: 'tie', face: ['shades'], unlock: 'S' },
  { id: 'shiny',      pal: { H: '#F878F8', C: '#78F8F8', P: '#B8F818', F: '#F8F8F8', A: '#F8D878' }, head: 'puff', rainbow: true, unlock: 'shiny' },
  { id: 'punk',       pal: { H: '#F83878', C: '#202020', P: '#3A3A48', F: '#101010', A: '#F83878' }, head: 'mohawk', face: ['shades'], unlock: 'dark' }
];
// Teintes de peau proposées pour le joueur (toutes disponibles)
export const PLAYER_TONES = ['#F0D0B0', '#E0A878', '#B87A4A', '#7A4A2A'];
export const skinById = id => PLAYER_SKINS.find(s => s.id === id) || PLAYER_SKINS[0];
