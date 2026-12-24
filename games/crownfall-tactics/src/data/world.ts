import type { FoeSpec } from './people';
import type { Clause } from '../sim/types';

export type NodeKind = 'town' | 'castle' | 'wild' | 'place';
export interface Node { id: string; name: string; x: number; y: number; kind: NodeKind; art: string; line: string }
const N = (id: string, name: string, x: number, y: number, kind: NodeKind, art: string, line: string): Node => ({ id, name, x, y, kind, art, line });

/** The drawn map, in a 1000 by 620 box. */
export const NODES: readonly Node[] = [
  N('harrowgate', 'Harrowgate', 480, 322, 'town', 'town', 'The market town where all the roads meet.'),
  N('ford', 'Sallow Ford', 352, 392, 'place', 'ford', 'A toll, a bridge, and forty feet of cold water.'),
  N('mill', 'Fennick’s Mill', 232, 330, 'place', 'mill', 'Goody Fennick’s bread is good. Her stairs are not.'),
  N('marsh', 'The Drowned Road', 232, 470, 'wild', 'marsh', 'Old stones through deep reeds.'),
  N('brackwater', 'Brackwater', 118, 400, 'castle', 'castle', 'A castle with a moat, and a chapel with a very bright lamp.'),
  N('pass', 'Kestrel Pass', 556, 128, 'wild', 'peak', 'Snow in every month with an R in it, and some without.'),
  N('orla', 'Saint Orla’s', 694, 232, 'place', 'abbey', 'A priory with a cloister, a fountain and a good cook.'),
  N('merrow', 'Merrow', 776, 420, 'town', 'port', 'Capital of the Vessaly shore. Smells of money and herring.'),
  N('aqueduct', 'The Old Aqueduct', 688, 338, 'place', 'arch', 'Built by a king who was afraid of rivers.'),
  N('corrin', 'Corrin Field', 588, 402, 'place', 'field', 'Good barley land, once.'),
  N('windbreak', 'Windbreak', 424, 214, 'place', 'barn', 'A barn with most of a roof.'),
  N('blackspire', 'Blackspire', 300, 112, 'castle', 'tower', 'Seat of House Morcant. Every window has a candle in it.'),
  N('candlewick', 'Candlewick', 604, 532, 'place', 'forge', 'The old bell foundry.'),
  N('causeway', 'The Causeway', 846, 250, 'place', 'road', 'A sea road. Under water for half the day.'),
  N('hallowmere', 'Hallowmere', 926, 176, 'place', 'lamp', 'The mother house of the Vigil, on a rock in the sea.'),
  N('tarnwood', 'Tarn Wood', 318, 238, 'wild', 'wood', 'Oak, birch, and things that live under them.'),
  N('moor', 'Gallows Moor', 462, 474, 'wild', 'gallows', 'They stopped hanging people here. It didn’t help.'),
  N('quarry', 'The Old Quarry', 176, 196, 'wild', 'quarry', 'Half of Harrowgate came out of this hole.'),
];
export const node = (id: string): Node => { const n = NODES.find((q) => q.id === id); if (!n) throw new Error(`No place called ${id}`); return n; };
export const ROADS: readonly [string, string][] = [
  ['harrowgate', 'ford'], ['ford', 'mill'], ['ford', 'marsh'], ['marsh', 'brackwater'], ['mill', 'brackwater'], ['harrowgate', 'moor'], ['moor', 'candlewick'], ['harrowgate', 'corrin'], ['corrin', 'aqueduct'],
  ['aqueduct', 'merrow'], ['harrowgate', 'windbreak'], ['windbreak', 'tarnwood'], ['tarnwood', 'mill'], ['windbreak', 'pass'], ['windbreak', 'blackspire'], ['blackspire', 'quarry'], ['quarry', 'tarnwood'], ['pass', 'orla'],
  ['orla', 'aqueduct'], ['orla', 'causeway'], ['orla', 'merrow'], ['merrow', 'candlewick'], ['causeway', 'hallowmere'], ['corrin', 'moor'],
];
/** How many story battles must be won before a place is on the map. */
export const OPENS: Record<string, number> = {
  ford: 0, harrowgate: 1, mill: 2, tarnwood: 3, marsh: 3, brackwater: 4, moor: 5, windbreak: 5, pass: 5, orla: 6, merrow: 7, aqueduct: 8, corrin: 9, quarry: 7, blackspire: 11, candlewick: 12, causeway: 15, hallowmere: 16,
};

/** Wild ground: what lives there, by how far the story has gone. */
export const SITES: Record<string, { map: string; pools: { from: number; foes: string[][] }[]; tiles: [number, number][]; foeAt: [number, number][]; dir: 0 | 1 | 2 | 3; music: string }> = {
  tarnwood: { map: 'tarnwood', dir: 2, music: 'battle', tiles: [[4, 10], [5, 10], [3, 10], [6, 10], [4, 11], [5, 12], [6, 11], [3, 12]], foeAt: [[5, 3], [7, 2], [3, 2], [9, 2], [5, 5], [2, 4]], pools: [{ from: 0, foes: [['wolf', 'wolf', 'boar', 'wolf'], ['boar', 'boar', 'wolf'], ['recruit', 'ranger', 'recruit', 'cutpurse']] }, { from: 7, foes: [['wolf', 'direwolf', 'wolf', 'boar', 'boar'], ['ranger', 'vanguard', 'cutpurse', 'apothecary', 'recruit']] }, { from: 13, foes: [['direwolf', 'direwolf', 'wolf', 'bear', 'boar'], ['duelist', 'ranger', 'ranger', 'hexer', 'cutpurse']] }] },
  marsh: { map: 'marsh', dir: 3, music: 'tense', tiles: [[2, 5], [2, 6], [3, 5], [3, 6], [1, 5], [1, 6], [4, 6], [4, 5]], foeAt: [[9, 5], [8, 6], [12, 6], [11, 4], [7, 9], [12, 4]], pools: [{ from: 0, foes: [['bogmaw', 'bogmaw', 'wisp'], ['bogmaw', 'wisp', 'wisp', 'bogmaw']] }, { from: 8, foes: [['bogmaw', 'bogmaw', 'bogmaw', 'wisp', 'wisp'], ['hollow', 'hollow', 'wisp', 'bogmaw', 'hollowbow']] }, { from: 13, foes: [['hollow', 'bogmaw', 'bogmaw', 'hexer', 'wisp', 'wisp']] }] },
  moor: { map: 'moor', dir: 2, music: 'tense', tiles: [[6, 11], [5, 11], [7, 11], [4, 11], [5, 12], [6, 12], [9, 11], [4, 10]], foeAt: [[7, 4], [9, 4], [5, 4], [8, 2], [10, 5], [4, 5]], pools: [{ from: 0, foes: [['direwolf', 'wolf', 'wolf', 'hollow'], ['recruit', 'recruit', 'vanguard', 'kindler'], ['hollow', 'hollow', 'wisp']] }, { from: 8, foes: [['hollow', 'hollow', 'hollowbow', 'direwolf', 'wisp'], ['vanguard', 'lancer', 'hexer', 'ranger', 'lampwright']] }, { from: 13, foes: [['hollow', 'hollow', 'hollowbow', 'hollowbow', 'direwolf', 'direwolf'], ['pugilist', 'duelist', 'invoker', 'lampwright', 'lancer']] }] },
  pass: { map: 'pass', dir: 2, music: 'battle', tiles: [[5, 12], [6, 12], [7, 12], [4, 12], [8, 12], [6, 11], [5, 11], [7, 11]], foeAt: [[6, 7], [4, 5], [8, 5], [9, 7], [3, 7], [7, 3]], pools: [{ from: 0, foes: [['harpy', 'harpy', 'bear'], ['harpy', 'harpy', 'harpy', 'wolf'], ['lancer', 'ranger', 'vanguard', 'recruit']] }, { from: 12, foes: [['bear', 'bear', 'harpy', 'harpy', 'harpy'], ['lancer', 'lancer', 'ranger', 'hourkeeper', 'vanguard']] }] },
  quarry: { map: 'quarry', dir: 2, music: 'battle', tiles: [[5, 12], [6, 11], [4, 11], [7, 11], [5, 11], [6, 12], [8, 11], [4, 12]], foeAt: [[6, 6], [8, 6], [5, 7], [9, 7], [7, 3], [10, 5]], pools: [{ from: 0, foes: [['vanguard', 'pugilist', 'recruit', 'ranger'], ['boar', 'boar', 'bear', 'boar']] }, { from: 11, foes: [['waywarden', 'pugilist', 'vanguard', 'kindler', 'ranger'], ['hollow', 'hollow', 'bear', 'waywarden', 'hollowbow']] }] },
};

export interface Hunt { id: string; title: string; at: string; from: number; map: string; level: number; tier: number; marks: number; reward: string; tiles: [number, number][]; dir: 0 | 1 | 2 | 3; foes: FoeSpec[]; lead: string; clause?: Clause; text: string; music: string }
export const HUNTS: readonly Hunt[] = [
  {
    id: 'sow', title: 'The Sow of Tarn Wood', at: 'tarnwood', from: 3, map: 'tarnwood', level: 5, tier: 1, marks: 500, reward: 'tusk', dir: 2, music: 'battle', lead: 'sow',
    text: 'She has had two dogs, a cart and the verger. Anybody who can stop her can keep the tusk.', tiles: SITES.tarnwood.tiles,
    foes: [{ id: 'sow', beast: 'boar', name: 'The Sow', x: 5, y: 3, boss: true, hp: 2.4, lv: 1, look: { scale: 1.6 } }, { id: 's1', beast: 'boar', name: 'Her Eldest', x: 7, y: 2, hp: 0.8 }, { id: 's2', beast: 'boar', name: 'Her Second', x: 3, y: 2, hp: 0.8 }, { id: 's3', beast: 'boar', name: 'The Runt', x: 5, y: 5, hp: 0.5, lv: -2 }],
  },
  {
    id: 'choir', title: 'The Gallows Choir', at: 'moor', from: 7, map: 'moor', level: 9, tier: 2, marks: 1000, reward: 'noose', dir: 2, music: 'tense', lead: 'cantor',
    text: 'There is singing on the moor of a night. It isn’t in tune, and there’s nobody there. Wanted: quiet.', tiles: SITES.moor.tiles,
    foes: [{ id: 'cantor', beast: 'hollow', name: 'The Cantor', x: 8, y: 2, boss: true, hp: 2.6, lv: 2, skills: ['grasp', 'murk', 'leech', 'dirge'], look: { scale: 1.15 } }, { id: 'c1', beast: 'hollow', name: 'Treble', x: 6, y: 4 }, { id: 'c2', beast: 'hollow', name: 'Alto', x: 9, y: 4 }, { id: 'c3', beast: 'hollowbow', name: 'Tenor', x: 5, y: 2 }, { id: 'c4', beast: 'wisp', name: 'Descant', x: 10, y: 3 }, { id: 'c5', beast: 'wisp', name: 'Descant', x: 4, y: 5 }],
  },
  {
    id: 'widow', title: 'The Widow of the Pass', at: 'pass', from: 9, map: 'pass', level: 11, tier: 2, marks: 1400, reward: 'widow', dir: 2, music: 'battle2', lead: 'widow',
    text: 'A bear. Previous applicants said the same: only a bear. Their next of kin are asked to collect their boots.', tiles: SITES.pass.tiles,
    foes: [{ id: 'widow', beast: 'bear', name: 'The Widow', x: 6, y: 7, boss: true, hp: 2.6, lv: 2, look: { scale: 1.5 }, passives: ['counter', 'surefoot'] }, { id: 'h1', beast: 'harpy', x: 3, y: 5 }, { id: 'h2', beast: 'harpy', x: 9, y: 5 }, { id: 'h3', beast: 'harpy', x: 7, y: 3 }, { id: 'h4', beast: 'harpy', x: 11, y: 7 }],
  },
  {
    id: 'quarryman', title: 'What Hums in the Quarry', at: 'quarry', from: 12, map: 'quarry', level: 15, tier: 3, marks: 2200, reward: 'clapper', dir: 2, music: 'battle2', lead: 'hum',
    text: 'The great bell of Blackspire was cast here and it cracked and they buried it. It’s ringing. Please advise.', tiles: SITES.quarry.tiles,
    foes: [{ id: 'hum', beast: 'saint', name: 'The Cracked Bell', x: 7, y: 5, boss: true, hp: 1.5, lv: 2 }, { id: 'q1', job: 'waywarden', x: 4, y: 7, f: 'folk', name: 'Foreman Slate', undead: true }, { id: 'q2', beast: 'hollow', x: 9, y: 7 }, { id: 'q3', beast: 'hollow', x: 6, y: 7 }, { id: 'q4', beast: 'hollowbow', x: 5, y: 3 }, { id: 'q5', beast: 'hollowbow', x: 11, y: 4 }],
  },
  {
    id: 'reedking', title: 'The King of the Reeds', at: 'marsh', from: 14, map: 'marsh', level: 18, tier: 3, marks: 2800, reward: 'reedcrown', dir: 3, music: 'boss', lead: 'king',
    text: 'Calls itself a king. Has a crown and everything. Under the circumstances, somebody had better look into it.', tiles: SITES.marsh.tiles,
    foes: [{ id: 'king', beast: 'bogmaw', name: 'King of the Reeds', x: 11, y: 5, boss: true, hp: 3.2, lv: 2, look: { scale: 1.8 }, skills: ['lash', 'belch', 'howl'] }, { id: 'k1', beast: 'bogmaw', name: 'Courtier', x: 9, y: 4 }, { id: 'k2', beast: 'bogmaw', name: 'Courtier', x: 9, y: 7 }, { id: 'k3', beast: 'bogmaw', name: 'Chancellor', x: 13, y: 6 }, { id: 'k4', beast: 'wisp', name: 'Candle-bearer', x: 12, y: 3 }, { id: 'k5', beast: 'wisp', name: 'Candle-bearer', x: 12, y: 8 }],
  },
  {
    id: 'colours', title: 'The First Company', at: 'harrowgate', from: 16, map: 'market', level: 22, tier: 4, marks: 5000, reward: 'colours', dir: 2, music: 'boss', lead: 'annot',
    text: 'To the present Captain of the Bent Penny. Six of us rode with Marrick before you were born. We would like to see what he left it to. Swords, please, not letters.', tiles: [[6, 11], [5, 11], [7, 11], [8, 11], [5, 12], [6, 12], [7, 12], [8, 12]],
    foes: [
      { id: 'annot', name: 'Annot Greave', job: 'duelist', x: 6, y: 4, f: 'penny', boss: true, lv: 2, hp: 1.7, look: { fem: true, hair: '#d8d2c4', style: 'braid', age: 'old', beard: undefined }, passives: ['catch', 'move2'] }, { id: 'o1', name: 'Tolly Marsh', job: 'vanguard', x: 5, y: 4, f: 'penny', hp: 1.2, passives: ['parry'] },
      { id: 'o2', name: 'Blind Corrie', job: 'invoker', x: 7, y: 2, f: 'penny', hp: 1.2 }, { id: 'o3', name: 'Sister Hew', job: 'lampwright', x: 8, y: 2, f: 'penny', hp: 1.2, second: 'hourkeeper' }, { id: 'o4', name: 'Long Matty', job: 'lancer', x: 9, y: 4, f: 'penny', hp: 1.2 }, { id: 'o5', name: 'Quill Underhill', job: 'ranger', x: 3, y: 3, f: 'penny', hp: 1.2, passives: ['hawkeye'] },
    ],
  },
];
