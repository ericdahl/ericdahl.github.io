import type { Person } from './people';

/** Everybody with a name, and the crowds. */
export const CAST = {
  teal: { skin: '#e2a87c', hair: '#3d2c2e', style: 'bob', wear: 'coat', top: '#2b7f86', low: '#4d4258', trim: '#efe3c8', scarf: '#e07a3c', tool: 'pole', eye: '#3f9a8c' },
  hild: { skin: '#d99a72', hair: '#a8452c', style: 'braid', wear: 'apron', top: '#6d3f3c', low: '#54453f', trim: '#9c6b3f', hat: 'bandana', hatc: '#d9a441', build: 1.24, tool: 'hammer', eye: '#7a5a2e' },
  oru: { skin: '#8d5a3c', hair: '#221a24', style: 'tuft', wear: 'wrap', top: '#d8c79a', low: '#6f5a44', trim: '#b5543a', hat: 'band', hatc: '#4a8fb0', tall: 0.9, tool: 'sling', eye: '#5a3a22' },
  ambrose: { skin: '#c98d6b', hair: '#d9d6da', style: 'short', wear: 'coat', top: '#34466f', low: '#2d3149', trim: '#c7cbd8', hat: 'postie', hatc: '#34466f', beard: 'tache', old: true, tool: 'satchel', eye: '#55708f' },
  marl: { skin: '#d6a180', hair: '#cfc9c4', style: 'bun', wear: 'coat', top: '#7a4f3a', low: '#4d4258', trim: '#b9c4a4', scarf: '#5c7f6b', old: true, eye: '#6d8a7a', build: 1.05 },
  esk: { skin: '#b67a52', hair: '#4a3328', style: 'long', wear: 'wrap', top: '#7e9a6a', low: '#5f4a3c', trim: '#d8c79a', beard: 'short', build: 1.12, tall: 1.05, eye: '#3f9a8c', tool: 'none' },
  weirkeeper: { skin: '#aab4c2', hair: '#c9d2dc', style: 'long', wear: 'robe', top: '#4c5a74', low: '#3a4258', trim: '#8fa8bd', beard: 'full', build: 1.12, tall: 1.08, eye: '#8fe0dc', hat: 'hood', hatc: '#46536e', tool: 'staff' },
  ibb: { skin: '#c98a60', hair: '#3d2c2e', style: 'bob', wear: 'dress', top: '#d8c79a', low: '#8a6a4e', trim: '#e07a3c', tall: 0.72, eye: '#3f9a8c' },
  oda: { skin: '#7d4e35', hair: '#e3ded6', style: 'braid', wear: 'robe', top: '#a5583e', low: '#5f4a3c', trim: '#e0c98c', old: true, tool: 'staff', eye: '#4a3322' },
  bram: { skin: '#a56c48', hair: '#2c2224', style: 'curly', wear: 'wrap', top: '#5d8296', low: '#5f4a3c', trim: '#d8c79a', beard: 'short', build: 1.1 },
  severin: { skin: '#d8b49a', hair: '#8b8590', style: 'tonsure', wear: 'robe', top: '#e4dcc8', low: '#5c4a44', trim: '#6b2f3f', old: true, eye: '#5d6880', tall: 1.04 },
  wat: { skin: '#c98d6b', hair: '#8a6a44', style: 'short', wear: 'tunic', top: '#7b8494', low: '#5c4a3c', trim: '#c9b28a', beard: 'full', build: 1.2, hat: 'cap', hatc: '#6b5a48' },
  scribe: { skin: '#b9805c', hair: '#2f2630', style: 'tonsure', wear: 'robe', top: '#6a5038', low: '#4a3a30', trim: '#2f6a78', specs: true, tall: 0.96 },
  tibb: { skin: '#dba685', hair: '#b98a4a', style: 'bun', wear: 'dress', top: '#8a4a5c', low: '#5c4a44', trim: '#e6d7b8', hat: 'bonnet', hatc: '#e6e0d2', build: 1.12 },
  crake: { skin: '#dcb49c', hair: '#5a4a50', style: 'short', wear: 'coat', top: '#3a2f45', low: '#2c2838', trim: '#a33a42', hat: 'topper', hatc: '#2c2536', beard: 'tache', build: 1.15, eye: '#8a7a3a' },
  nan: { skin: '#9a6242', hair: '#1f1820', style: 'bun', wear: 'dress', top: '#a83c3c', low: '#3a3340', trim: '#3a3340', hat: 'bandana', hatc: '#d9d2c0', eye: '#4a3322' },
  juno: { skin: '#e0b090', hair: '#c4692c', style: 'curly', wear: 'coat', top: '#5b7a4a', low: '#4a4038', trim: '#e6d7b8', specs: true, eye: '#3f7a5c' },
  pym: { skin: '#cf9c80', hair: '#77707c', style: 'bun', wear: 'apron', top: '#50617f', low: '#3a3a4c', trim: '#e6e0d2', specs: true, old: true },
  clerk: { skin: '#dcb49c', hair: '#3a2c2c', style: 'short', wear: 'coat', top: '#57506a', low: '#33304a', trim: '#e6e0d2', specs: true },
  kit: { skin: '#cf9c80', hair: '#c79a4a', style: 'tuft', wear: 'tunic', top: '#7a6a8f', low: '#4d4258', tall: 0.76, hat: 'cap', hatc: '#5a5048' },
  hand: { skin: '#cf9c80', hair: '#4a3a34', style: 'short', wear: 'tunic', top: '#6d6a72', low: '#3f3c4c', hat: 'cap', hatc: '#4d4a55', beard: 'short' },
  handw: { skin: '#a87453', hair: '#33262a', style: 'bun', wear: 'dress', top: '#6c7688', low: '#3f3c4c', trim: '#d9d2c0', hat: 'bandana', hatc: '#8a8f9c' },
  monk: { skin: '#cf9c80', hair: '#6a4a34', style: 'tonsure', wear: 'robe', top: '#7a5a40', low: '#4a3a30', trim: '#4a3a30' },
  farmer: { skin: '#c08a64', hair: '#6a4a34', style: 'short', wear: 'tunic', top: '#8c9a5a', low: '#6a5440', hat: 'reed', hatc: '#d9bb6a' },
  farmw: { skin: '#dba685', hair: '#8a5a34', style: 'braid', wear: 'dress', top: '#5a7a8c', low: '#5c4a44', trim: '#e6d7b8' },
  reedman: { skin: '#935e40', hair: '#2a2024', style: 'long', wear: 'wrap', top: '#c2a870', low: '#6f5a44', trim: '#4a8fb0' },
  reedwoman: { skin: '#a06a48', hair: '#2a2024', style: 'braid', wear: 'dress', top: '#c58a4e', low: '#6f5a44', trim: '#e0d2a8' },
  child: { skin: '#a06a48', hair: '#2a2024', style: 'wild', wear: 'tunic', top: '#7ea3a8', low: '#6f5a44', tall: 0.72 },
  settler: { skin: '#b9805c', hair: '#7a4a2c', style: 'long', wear: 'coat', top: '#6d8a5a', low: '#4a4650', trim: '#e6d7b8', bag: true },
  settlerw: { skin: '#e0b090', hair: '#d9c08a', style: 'short', wear: 'tunic', top: '#b0683c', low: '#4a4650', bag: true },
} satisfies Record<string, Person>;
export type Who = keyof typeof CAST;
export const NAMES: Record<Who, string> = {
  teal: 'Teal', hild: 'Hild', oru: 'Oru', ambrose: 'Ambrose', marl: 'Marl', esk: 'Esk', weirkeeper: 'The Weirkeeper', ibb: 'Ibb', oda: 'Old Oda', bram: 'Bram', severin: 'Prior Severin', wat: 'Wat Mason', scribe: 'Brother Lammas', tibb: 'Goodwife Tibb', crake: 'Silas Crake', nan: 'Nan Tully', juno: 'Juno Finch', pym: 'Mrs Pym', clerk: 'Bank clerk', kit: 'Kit', hand: 'Mill hand', handw: 'Mill hand', monk: 'Brother', farmer: 'Farmer', farmw: 'Farmer', reedman: 'Fisher', reedwoman: 'Weaver', child: 'Child', settler: 'Traveller', settlerw: 'Traveller',
};
