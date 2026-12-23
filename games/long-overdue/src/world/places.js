// Every room in the game. A map is rows of letters; the key says how high each is and what it is made of.
// The far corner is the top left. Marks are letters that name a spot; things are what live there.
import * as S from '../game/story.js';
import { NIGHT_ROOMS, addTo } from './more.js';

const SKY = { day: [0x8ec4dc, 0xd8ecdc], fen: [0xf0c890, 0xf8e4c0], night: [0x1a1c34, 0x0e0c1c], sea: [0x78b8d8, 0xf4e4c0], card: [0x9ad0e8, 0xf4f0dc], dusk: [0xf4a878, 0xf8e0b0], in: [0x2a2030, 0x181020], closed: [0x241c34, 0x120c1c], deep: [0x1a3a5a, 0x0e2038] };
const G = { '.': [0, 'grass'], ':': [0, 'path'], 1: [0.5, 'grass'], 2: [1, 'grass'], 3: [1.5, 'grass'], T: [1, 'grass', 'tree'], t: [0, 'grass', 'tree'], f: [0, 'grass', 'flowers'], b: [0, 'grass', 'bush'], l: [0, 'grass', 'lamp'], '~': [-0.3, 'water'], '=': [0.15, 'deckx'], r: [0, 'grass', 'rock'] };
const F = { '.': [0, 'rice'], ':': [0, 'toast'], '~': [-0.3, 'broth'], g: [-0.3, 'gravy'], 1: [0.5, 'moss'], 2: [1, 'moss'], 3: [1.5, 'moss'], 4: [2.2, 'moss'], 5: [3, 'moss'], c: [0.2, 'crust'], d: [0.8, 'crust'], h: [1.5, 'crust'], B: [1, 'moss', 'broccoli'], K: [1.5, 'moss', 'broccoli'], b: [0.5, 'moss', 'broccoli'], k: [0.5, 'moss', 'carrot'], e: [0, 'rice', 'egg', { cut: 1 }], p: [0, 'rice', 'crouton'], y: [1.2, 'cheese'], Y: [2, 'cheese'], u: [0.6, 'butter'], O: [0, 'rice', 'fork'] };
const H = { '#': [3.4, 'wallwine'], '.': [0, 'chess'], r: [0, 'redrug'], d: [0, 'dark'], 1: [0.5, 'redrug'], 2: [1, 'redrug'], 3: [1.5, 'redrug'], 4: [2, 'redrug'], '%': [3.4, 'oldshelf'], a: [1, 'oldshelf'], A: [1.8, 'oldshelf'] };
const D = { '.': [0, 'sand'], ':': [0, 'wet'], 1: [0.5, 'sand'], 2: [1, 'sand'], 3: [1.5, 'sand'], 4: [2.2, 'sand'], P: [1, 'sand', 'palm'], q: [0, 'sand', 'palm'], c: [0, 'wet', 'coral'], C: [0.5, 'sand', 'coral', { c: 0x6ab0c8 }], s: [0, 'sand', 'shell'], w: [0, 'wet', 'weed'], '~': [-0.3, 'water'], '=': [0.5, 'deckx'], '-': [1.2, 'deckx'], '+': [2, 'deckx'], o: [1, 'slate'], O: [1.8, 'slate'], x: [0.5, 'slate'] };
const K = { '.': [0, 'cardgreen'], ':': [0, 'card'], 1: [0.5, 'cardgreen'], 2: [1, 'cardgreen'], 3: [1.5, 'card'], 4: [2.2, 'cardred'], 5: [3, 'cardblue'], T: [1, 'cardgreen', 'ptree'], t: [0, 'cardgreen', 'ptree', { c: 0xe8a060 }], '~': [-0.3, 'cardblue'], w: [0, 'cardwhite'], W: [2.6, 'cardwhite'], a: [0.8, 'cardpink'], b: [1.6, 'cardpink'], c: [2.4, 'cardpink'], r: [0, 'cardred'], y: [0.8, 'cardblue'], Y: [1.6, 'cardblue'] };
const X = { '#': [3.4, 'oldshelf'], '.': [0, 'dark'], p: [0, 'page'], q: [0, 'pagered'], a: [0.7, 'cut'], b: [1.4, 'cut'], c: [2.1, 'cut'], d: [2.8, 'cut'], g: [0.7, 'grass'], s: [0.7, 'crust'], m: [0.7, 'chess'], n: [1.4, 'sand'], k: [1.4, 'cardgreen'], '~': [-0.3, 'ink'] };
const dim = [0.86, 0.8, 0.84], gold = 0xffc070;

export const ROOMS = {
  // =============================================================== Margin
  hall: {
    name: 'The Lending House', tune: 'library', sky: SKY.in, indoor: 1, amb: dim, arena: 'stacks', lamps: [[3, 7, 1.4, 5, gold, 0.5], [12, 3, 1.4, 5, gold, 0.5], [8, 6, 2.5, 7, gold, 0.25]],
    key: { '#': [3.4, 'shelf'], '.': [0, 'plank'], r: [0, 'greenrug'] }, marks: { A: '.', B: '.', S: 'r', C: '.', N: '.', V: '.', R: '.', G: '.', J: '.', P: '.' },
    map: ['##########AA######', '#................#'.slice(0, 17) + '.', '#.................', '#...J.............', '#.................', 'C......rrrrrr..N..', '#......rrrrrr.....', '#......rrSrrr.....', '#..R...rrrrrr..G..', '#......rrrrrr.....', '#.................', '#..P..............', '#........BB.......'].map((r, i) => i === 1 ? '#.................' : r),
    props: [['desk', 9.8, 3.6], ['shelf', 5, 1.4, { seed: 2 }], ['shelf', 15, 1.4, { seed: 5 }], ['shelf', 16.6, 1.4, { seed: 8 }], ['shelfy', 1.4, 2.4, { seed: 3 }], ['ladder', 7.4, 1.3], ['globe', 6.2, 2], ['readlamp', 2.4, 8], ['readlamp', 13.5, 1.6], ['stack', 1.8, 10.4, { n: 6 }], ['stack', 13.4, 4.2, { n: 4, seed: 3 }], ['cart', 14.6, 10.8], ['table', 16, 6.8, { on: 'books' }], ['doory', 1.04, 5.5, { c: 0x7a2f35, x: 1 }], ['papers', 11.5, 10.4]],
    things: [
      { t: 'npc', who: 'colophon', at: [9.8, 2.6], dir: 's', say: S.colophon, when: f => !f.cutdown || f.end, reach: 2.4, turn: 0 },
      { t: 'npc', who: 'colo', at: [9.8, 5], dir: 's', say: S.colo, when: f => f.cutdown && !f.end },
      { t: 'npc', who: 'netty', at: 'N', dir: 'w', say: S.netty, when: f => f.start }, { t: 'chair', at: 'R' }, { t: 'look', at: [1.4, 5.5], say: S.closedDoor }, { t: 'look', at: [4.9, 2.2], say: '| Self-help, H to J. [How to Be Taller], [How to Stay Out of the Rain], [How to Return a Book on Time]. The last one has never been borrowed.' }, { t: 'look', at: [6.2, 2.4], say: '| A globe. Somebody has written “here be overdue” on most of it.' },
      { t: 'loose', at: [16.5, 11.5], when: f => f.start }, { t: 'npc', who: 'vellum', at: [4, 10.6], dir: 'e', say: S.vellum, shop: 1, when: f => f.b4 && !f.end, turn: 0 },
    ],
    exits: [{ at: 'A', to: 'stacks', mark: 'S', face: -Math.PI / 2, ok: S.stacksOpen }, { at: 'B', to: 'margin', mark: 'H', face: Math.PI / 2, ok: S.leaveHall }], enter: S.hallEnter,
  },
  stacks: {
    name: 'The Stacks', tune: 'library', sky: SKY.in, indoor: 1, amb: [0.76, 0.7, 0.8], arena: 'stacks', lamps: [[2, 10, 1.4, 5, gold, 0.6], [14, 3, 3.2, 5, gold, 0.7], [6, 3, 1.4, 5, gold, 0.5]],
    key: { '#': [3.4, 'shelf'], '.': [0, 'dark'], 1: [1, 'shelf'], 2: [2, 'shelf'], r: [0, 'bluerug'] }, marks: { S: '.', E: '.', L: '2', N: '.', M: '.', T: '.', D: '.' },
    map: ['####################', '#........22222222222', '#........222222L2222', '#...N....22222222222', '#........1111.......', '#...................', '#....M..............', '#...................', '#1111111111111111111', '#...................', '#.........T.........', '#...rrrr............', '#...rrrr..S.........', '#.........EE........'],
    props: [['stack', 2, 4, { n: 7, seed: 4 }], ['stack', 7.4, 1.8, { n: 5 }], ['shelfy', 1.4, 6, { seed: 6 }], ['papers', 5, 3], ['papers', 14, 6.4, { seed: 5 }], ['readlamp', 2, 10], ['chair', 5.5, 11.2, { c: 0x4a6a9a }], ['cratebox', 17.5, 5.5], ['cratebox', 18.4, 5.5], ['stack', 18, 11, { n: 6, seed: 9 }], ['doory', 1.04, 3.5, { c: 0x3a3048 }]],
    things: [
      { t: 'sign', at: [8, 9.6], say: '| [NOTICE] Readers are reminded that the low shelves are not stairs. (Somebody has added, in pencil: they are if you hop.)' },
      { t: 'npc', who: 'nibs', at: 'N', dir: 's', when: f => !f.nibs, say: S.meetNibs }, { t: 'trig', at: 'M', run: S.meetNibs, when: f => !f.nibs }, { t: 'npc', name: 'ledger', bare: 1, who: 'ledger', thin: 1, at: 'L', say: S.ledger, when: f => !f.start },
      { t: 'foe', group: ['mite'], at: [15, 6], when: f => f.start }, { t: 'foe', group: ['mite', 'jacket'], at: [7, 6], when: f => f.start }, { t: 'box', at: [18, 2.5], give: 'ribbon' }, { t: 'loose', at: [2.5, 1.8], when: f => f.start }, { t: 'penny', at: [3, 9.5] }, { t: 'penny', at: [16, 9.5] }, { t: 'penny', at: [12, 8.5] },
      { t: 'look', at: [1.4, 3.5], say: S.termsDoor, when: f => f.b4 },
    ],
    exits: [{ at: 'E', to: 'hall', mark: 'A', face: Math.PI / 2 }], enter: S.stacksEnter,
  },
  margin: {
    name: 'Margin', tune: 'village', sky: SKY.day, sink: [150, 190, 190], arena: 'road', key: { ...G, C: [-0.3, 'water'] }, marks: { H: ':', X: ':', I: ':', S: ':', O: ':', M: '.', V: ':', W: '.' },
    map: ['T2T22T2T222T222~~~~T2T2T2', '2222222222222..~~~~...222', '2f...........f.~~~~.....2', '2..............~~~~...T.2', '2..............~~~~......', '2...:.....HH...~~~~..f...', '2...:.....::...~~~~......', '2...::::::::...~~~~......', 't.....f...::...~~~~.t....', '..l.......::...~~~~......', '........::::::O~~~=::::XX', '........:::S:::=~~=::::XX', 'b...::::::.....~~~~......', '...I:..........~~~~...b..', '....:....f.....~~~~......', '....:.....W....~~~~t.....', 't...:..........~~~~......', '..f.:....b.....~~~~..f...'].map((r, i) => i === 10 ? '........::::::O=~~=::::XX' : r),
    alt: null,
    props: [['house', 10.8, 3.1, { w: 2.2, d: 1.5, h: 2.1, rise: 1.4, roof: 0x3f7a78, door: 0x7a2f35, sign: 0xc8443a }], ['cottage', 4.5, 3.4, { roof: 0xc88a3e, wall: 0xf4e8d0, seed: 1 }], ['cottage', 3.0, 10.9, { roof: 0x8a5a8a, wall: 0xe8d8e8, sign: 0xe0b04a, door: 0x5a7a4a }], ['cottage', 7.2, 14.4, { roof: 0xb8503e, wall: 0xe8e4c8, door: 0x8a5a3a }], ['well', 12.4, 13.4], ['post', 21, 9.3], ['lamp', 13.4, 9.4], ['cart', 6.6, 6], ['barrel', 1.4, 13.6], ['fence', 9.5, 16.6], ['fence', 10.5, 16.6], ['fence', 11.5, 16.6]],
    things: [
      { t: 'npc', who: 'tobble', at: [13, 6.4], dir: 's', say: S.tobble }, { t: 'npc', who: 'mayor', at: [13.4, 10.6], dir: 'w', say: S.mayor, when: f => !f.jumped || f.end }, { t: 'npc', who: 'mayor', at: [9, 8.6], dir: 's', say: S.mayor, when: f => f.jumped && !f.end },
      { t: 'npc', who: 'oriel', at: [7.5, 8.5], roam: 1.6, say: S.oriel }, { t: 'npc', who: 'finch', at: [8.8, 12.6], roam: 1.4, say: S.finch }, { t: 'npc', who: 'poet', at: 'W', dir: 's', say: S.poet, turn: 0 }, { t: 'npc', who: 'vellum', at: [20.6, 12.6], dir: 'w', say: S.vellum, shop: 1, turn: 0 }, { t: 'npc', who: 'grocer', at: [5.6, 5.6], dir: 's', say: S.grocer },
      { t: 'trig', at: 'O', run: S.bridge, when: f => !f.jumped }, { t: 'box', at: [23.2, 3.6], give: 'cov2', dir: 's' }, { t: 'box', at: [1.6, 2.6], give: 'tea', n: 2, dir: 's' }, { t: 'loose', at: [12.4, 16.6] }, { t: 'loose', at: [23.6, 16.5] }, { t: 'crate', at: [5.4, 16.4], once: 1 }, { t: 'crate', at: [6.2, 16.6], once: 1 }, { t: 'crate', at: [22.4, 6.4], once: 1 },
      { t: 'penny', at: [16.5, 10.5], z: 1.2 }, { t: 'penny', at: [17, 11.5], z: 1.3 }, { t: 'penny', at: [2.4, 7.4] },
    ],
    exits: [{ at: 'H', to: 'hall', mark: 'B', face: -Math.PI / 2 }, { at: 'X', to: 'map', mark: 'margin' }, { at: 'I', to: 'inn', mark: 'S', face: -Math.PI / 2 }],
  },
  inn: {
    name: 'The Dog-Eared Dog', tune: 'village', sky: SKY.in, indoor: 1, amb: dim, lamps: [[1.5, 4, 1, 5, 0xff9040, 0.9], [8, 3, 1.5, 5, gold, 0.5]], arena: 'stacks', key: { '#': [3, 'wallcream'], '.': [0, 'plank'], r: [0, 'redrug'] }, marks: { S: '.', E: '.' },
    map: ['############', '#...........', '#...........', '#...........', '#..rrrr.....', '#..rrrr.....', '#...........', '#.....S.....', '#.....EE....'], props: [['fire', 1.2, 4.4], ['counter', 9.6, 2.6], ['bed', 3.2, 1.9], ['bed', 5, 1.9, { c: 0xc85a6a }], ['table', 8.6, 5.8, { on: 'tea', cloth: 0xd8e4e0 }], ['stool', 7.6, 5.8], ['stool', 9.7, 5.8], ['frame', 7, 1.04, { z: 1.9 }], ['chair', 2.6, 6, { c: 0x5a7a5a }]],
    things: [{ t: 'npc', who: 'innkeep', at: [8.6, 2.6], dir: 's', say: S.innkeep, reach: 2.2 }, { t: 'npc', who: 'deckhand', at: [9.7, 6.5], dir: 'n', say: S.innGuest, when: f => f.b2, turn: 0 }], exits: [{ at: 'E', to: 'margin', mark: 'I', face: Math.PI / 2 }],
  },

  // =============================================================== Simmer Fen
  fen1: {
    name: 'Simmer Fen', tune: 'fen', sky: SKY.fen, sink: [220, 170, 110], arena: 'fen', key: F, marks: { S: ':', X: ':', N: '2', R: '.', M: '.' },
    map: ['KK3K33K333K3333NN333K', 'K3B22222B22222.22222B', '3B221111b1111..12222B', '321~~~~~~~~~1..1~~~22', 'B1~~~~~~~~~~~..~~~~~1', '21~~cc~~~dd~~.~~~~~~1', '1~~~cc~~~dd~~~~~cc~~b', 'b~~~~~~~~~~~~~~~cc~~1', '1..~~~~cc~~~~~~~~~~~1', '...~~~~cc~~~~cc~~~~~.', '..R.~~~~~~~~~cc~~~...', '..........~~~~~......', '.p........M....p...e.', 'X::::::::............', 'XS:::::::::::........', '.........e...........', '.....p...............'].map(r => r.padEnd(21, '.')),
    props: [['mill', 18.5, 13.4], ['egg', 3.5, 11.5], ['noodle', 12, 12], ['fork', 19.6, 15]],
    things: [{ t: 'trig', at: 'M', run: S.fenArrive, when: f => !f.fenIn }, { t: 'chair', at: 'R' }, { t: 'foe', group: ['dogear'], at: [12, 14] }, { t: 'foe', group: ['dogear', 'footnote'], at: [17, 11.5] }, { t: 'penny', at: [7.5, 8.5], z: 0.6 }, { t: 'penny', at: [9.5, 5.5], z: 1.2 }, { t: 'penny', at: [13.5, 9.5], z: 0.6 }, { t: 'penny', at: [16.5, 6.5], z: 0.6 }, { t: 'slab', kind: 'toast', path: [[13.5, 7.6, 0.2], [13.5, 6.2, 0.2]], time: 3.6, w: 0.9, d: 0.7 }, { t: 'box', at: [4.5, 5.3], give: 'blotter', n: 2 }, { t: 'loose', at: [19.5, 1.5] }, { t: 'npc', who: 'potboy', at: [6.5, 12.4], dir: 's', say: S.sprig }],
    exits: [{ at: 'X', to: 'map', mark: 'fen' }, { at: 'N', to: 'fen2', mark: 'S', face: -Math.PI / 2 }],
  },
  fen2: {
    name: 'Broccoli Wood', tune: 'fen', sky: SKY.fen, sink: [220, 170, 110], arena: 'fen', key: F, marks: { S: '.', W: '.', E: '5', C: '.', D: '.', T: '.' }, spots: { S: [8, 12.6] },
    map: ['KKKKKKKK333KKKK5555555', 'KKK3333333333KK5555555', 'KK2222222222223455555E', 'KB2......22222.4444455E'.slice(0, 22), 'K2........2222..3334..', 'B2...C.....222...233..', 'K2..........1.....2...', 'B1................1...', 'K1.D..............~~~~', 'B1..............~~~~~~', 'KB....e........~~~~~~~', 'K2....T.......~~~~cc~~', 'B22..........~~~~~cc~~', 'KB2.........p~~~~~~~~~', 'KKB2...WW...~~~~~~~~~~'].map(r => r.slice(0, 22)),
    props: [['cratebox', 9.4, 4.4, { c: 0xd8a058 }], ['mill', 3.2, 4.4, { c: 0xf0e8dc }]],
    things: [{ t: 'npc', who: 'crumb', at: 'C', dir: 's', when: f => !f.crumb, pose: 'block', thin: 1, say: S.meetCrumb }, { t: 'trig', at: 'T', run: S.meetCrumb, when: f => !f.crumb }, { t: 'foe', group: ['pepper'], at: [10, 9], when: f => f.crumb }, { t: 'foe', group: ['pepper', 'dogear'], at: [14.6, 6.6], when: f => f.crumb }, { t: 'box', at: [18.6, 11.8], give: 'limerick', n: 2 }, { t: 'slab', kind: 'toast', path: [[15, 11.4, 0.1], [16.4, 11.4, 0.1]], time: 4, w: 0.7, d: 0.7 }, { t: 'penny', at: [17, 4.6] }, { t: 'penny', at: [18.5, 3.5] }, { t: 'penny', at: [17.5, 1.5] }, { t: 'loose', at: [15.6, 1.4] }, { t: 'loose', at: [2.6, 3.6] }],
    exits: [{ at: 'W', to: 'fen1', mark: 'N', face: Math.PI / 2 }, { at: 'E', to: 'fen3', mark: 'S', face: 0 }],
  },
  fen3: {
    name: 'Gravy Falls', tune: 'fen', sky: SKY.fen, sink: [180, 120, 80], arena: 'fen', key: F, marks: { S: '3', W: '3', K: ':', R: '2', V: '2' },
    map: ['55555555gggg555555Y55', '5555555ggggg55555YY55', '4444444ggggg44444YY44', '4433333ggggg33444yy44', '433333gggggg333444444', 'W333332ggggg2333.....', 'WS3332gggggg22.......', '3333R2ggggggg1.......', '333322gggggggg.......', '2222gggggggggggg.....', 'V22gggggggdddgggg....', '22ggggggggdddggggg...', '2ggggddggggdddddgggg.', 'ggggggggggggggggggggg', 'ggggggg...........ggg', 'gggggg....::::.....gg', '.ggggg....:KK:.....gg'].map(r => r.slice(0, 21)),
    props: [['oven', 12, 12.2, { turn: Math.PI / 2 }], ['mill', 8.6, 14.8], ['carrot', 16.6, 14.7], ['pot', 17.4, 15.8, { soup: 0x8ab048 }], ['post', 13.6, 15.6]],
    things: [{ t: 'chair', at: 'R' }, { t: 'npc', who: 'vellum', at: [1.6, 10.6], dir: 'n', say: S.vellum, shop: 1, turn: 0 }, { t: 'foe', group: ['dumpling'], at: [2.5, 7.8] }, { t: 'foe', group: ['pepper', 'dumpling'], at: [18, 7] }, { t: 'slab', kind: 'lid', path: [[4.6, 11.4, 0.7], [4.6, 13, 0.4], [6.2, 14, 0.4], [4.6, 13, 0.4]], time: 7, w: 0.9, d: 0.9 }, { t: 'slab', kind: 'lid', path: [[7.4, 6.4, 1.2], [10.6, 6.4, 1.2]], time: 5, w: 0.8, d: 0.8 }, { t: 'penny', at: [9, 6.4], z: 2.4 }, { t: 'box', at: [18.5, 0.6], give: 'pin2' }, { t: 'jelly', at: [17.6, 5.6], z: 0, power: 13.4 }, { t: 'box', at: [11.4, 11], give: 'fudge' }, { t: 'penny', at: [14.5, 12.5] }, { t: 'loose', at: [19.6, 9.4] }, { t: 'loose', at: [3.2, 0.8] }, { t: 'jelly', at: [2.2, 3.6], c: 0x8ac048, power: 12.4 }],
    exits: [{ at: 'W', to: 'fen2', mark: 'E', face: Math.PI }, { at: 'K', to: 'kitchen', mark: 'S', face: -Math.PI / 2, ok: S.kitchenDoor }],
  },
  kitchen: {
    name: 'The Great Kitchen', tune: 'fen', sky: [0x4a2a28, 0x2a1820], indoor: 1, amb: [0.9, 0.78, 0.74], lamps: [[1.5, 6, 1.2, 6, 0xff9040, 0.8]], arena: 'kitchen', key: { '#': [3.2, 'brick'], '.': [0, 'kitchen'], r: [0, 'redrug'] }, marks: { S: '.', E: '.', M: '.', O: '.' },
    map: ['################', '#...............', '#...............', '#...............', '#......O........', '#...............', '#...............', '#.....MMM.......', '#...............', '#...............', '#......S........', '#......EE.......'], props: [['oven', 1.5, 5.6], ['pot', 12, 2.2, { soup: 0x8ab048 }], ['pot', 14, 2.4], ['mill', 4.4, 1.6], ['mill', 5.2, 1.7, { c: 0xf0e8dc }], ['counter', 13.5, 7], ['table', 10, 9.4, { c: 0xe8dcc8 }], ['egg', 2.2, 9.4], ['crouton', 2.4, 10.6]],
    things: [{ t: 'npc', who: 'ladle', at: [9, 3.4], dir: 's', say: S.ladle, turn: 0 }, { t: 'npc', foe: 'souffle', who: 'souffle', at: 'O', dir: 's', x2: { rise: 0.25 }, r: 0.8, when: f => !f.b1, say: S.souffle, tall: 2.6 }, { t: 'trig', at: 'M', run: S.souffle, when: f => !f.b1 }], exits: [{ at: 'E', to: 'fen3', mark: 'K', face: Math.PI / 2 }],
  },

  // =============================================================== Gallowglass Hall
  gate: {
    name: 'Gallowglass Hall', tune: 'hall', sky: SKY.night, sink: [16, 18, 34], amb: [0.5, 0.56, 0.82], lamps: [[4.5, 13, 1.5, 5, gold, 1.1], [10, 3, 1.4, 6, gold, 1.1], [15, 3, 1.4, 6, gold, 1.1], [18.5, 12, 1.5, 4, gold, 0.9]], weather: 'rain', arena: 'hall', key: { '.': [0, 'moss'], ':': [0, 'cobble'], h: [0, 'moss', 'hedge'], '~': [-0.3, 'rain'], 1: [0.5, 'slate'], 2: [1, 'slate'], l: [0, 'moss', 'lamp'], p: [0, 'moss', 'pine'], '#': [3.4, 'brick'], f: [0, 'moss', 'statue'] }, marks: { S: ':', X: ':', D: '1', R: '.', M: ':' },
    map: ['####################.', '####################.', '.p..........DD.....p.', 'p..l......l1111l.....', '...........::::......', 'hhhhhhhhh..::::.hhhhh', 'h.......h...::..h...h', 'h..hhh..h...::..h.h..', 'h..h.h..hh..::.hh.hhh', 'h..h.h......::......h', 'h....h..hh..::.hhh..h', 'hhhhhh..h...::...h.lh', '........h.~::::~.h..h', '..Rl....h.~::::~.hhhh', 'X:::::::::::::::.....', 'XS::::::M:::::::..f..', '.........h.::.h......', 'p........hhhhhh....p.'],
    props: [['fountain', 13, 13], ['window', 5, 2.02, { z: 2 }], ['window', 8, 2.02, { z: 2 }], ['window', 17, 2.02, { z: 2, c: 0xffd890 }], ['door', 13, 2.02, { c: 0x5a2f35 }], ['gate', 1.6, 12.8], ['gate', 1.6, 16.6], ['statue', 17.4, 3.6]],
    things: [{ t: 'chair', at: 'R' }, { t: 'trig', at: 'M', run: S.hallArrive, when: f => !f.hallIn }, { t: 'foe', group: ['wick', 'herring'], at: [13, 9] }, { t: 'foe', group: ['shady'], at: [4.5, 6.8] }, { t: 'foe', group: ['herring', 'herring'], at: [17.6, 9.5] }, { t: 'box', at: [4.5, 8.5], give: 'marker' }, { t: 'box', at: [19.5, 6.5], give: 'pot', n: 1 }, { t: 'loose', at: [18.5, 7.5] }, { t: 'loose', at: [1.5, 9.5] }, { t: 'npc', who: 'vellum', at: [6, 16.6], dir: 'n', say: S.vellum, shop: 1, turn: 0 }],
    exits: [{ at: 'X', to: 'map', mark: 'hall' }, { at: 'D', to: 'foyer', mark: 'S', face: -Math.PI / 2 }],
  },
  foyer: {
    name: 'The Foyer', tune: 'hall', sky: SKY.night, indoor: 1, amb: [0.66, 0.62, 0.8], lamps: [[3, 3, 1.5, 6, gold, 0.8], [15, 3, 1.5, 6, gold, 0.8], [9, 8, 2, 7, gold, 0.4]], arena: 'hall', key: H, marks: { S: 'r', E: 'r', L: '.', Q: '.', U: '4', B: '.', M: 'r' }, spots: { V: [1.7, 8], W: [17.7, 8], C: [7, 2.4] },
    map: ['####################', '#44444UU44444444444#'.slice(0, 19) + '4', '#4444444444444444444', '#..........123......', '#..........123......', '#...................', '#.....rrrrrrr.......', 'L.....rrrMrrr......Q', 'L.....rrrrrrr......Q', '#.....rrrrrrr.......', '#.....rrrrrrr.......', '#.....rrrSrrr.......', '#.......EE..........'],
    props: [['armour', 5, 4], ['armour', 9.6, 4], ['clock', 2.4, 3.5], ['sofa', 2, 10.4], ['frame', 3, 3.02, { z: 1 }], ['window', 9, 1.04, { z: 3 }], ['window', 14, 1.04, { z: 3 }], ['table', 15.5, 4, { on: 'candle' }], ['piano', 17.6, 10.6], ['door', 6.98, 1.04, { z: 2, c: 0x5a2f35 }]],
    things: [{ t: 'npc', who: 'marrow', at: [9.5, 5.4], dir: 's', when: f => !f.marrow, say: S.meetMarrow, pose: 'think' }, { t: 'trig', at: 'M', run: S.meetMarrow, when: f => !f.marrow }, { t: 'npc', who: 'lady', at: [4, 9.4], dir: 'e', say: S.lady, when: f => f.marrow }, { t: 'npc', who: 'colonel', at: [14.6, 5.6], dir: 's', say: S.colonel, when: f => f.marrow }, { t: 'npc', who: 'cook', at: [16.6, 8.8], dir: 'w', say: S.cook, when: f => f.marrow }, { t: 'npc', who: 'butler', at: [6.5, 5.2], dir: 's', say: S.butler, when: f => f.marrow && !f.b2 }, { t: 'look', at: [7, 1.4], z: 2, say: S.studyDoor }, { t: 'look', at: [2.4, 3.9], say: S.clueClock }, { t: 'box', at: [18.4, 1.9], give: 'inkwell', n: 2 }],
    exits: [{ at: 'E', to: 'gate', mark: 'D', face: Math.PI / 2 }, { at: 'L', to: 'dining', mark: 'S', face: Math.PI, ok: S.needMarrow }, { at: 'Q', to: 'gallery', mark: 'S', face: 0, ok: S.needMarrow }],
  },
  dining: {
    name: 'The Dining Room', tune: 'hall', sky: SKY.night, indoor: 1, amb: [0.62, 0.58, 0.76], lamps: [[6, 6, 1.4, 6, gold, 0.8], [1.5, 6, 1, 5, 0xff9040, 0.8]], arena: 'hall', key: { ...H, '#': [3.4, 'wallgreen'] }, marks: { S: 'r', E: 'r', R: 'd' },
    map: ['##################', '#ddddddddddddddddd', '#ddddddddddddddddd', '#ddddddddddddddddd', '#dddrrrrrrrddddddd', '#dddrrrrrrrddddddd', '#dddrrrrrrrrrrrrSE', '#dddrrrrrrrrrrrrrE', '#dddrrrrrrrddddddd', '#dddrrrrrrrddddddd', '#ddddddddddddddddd', '#dRddddddddddddddd', '#ddddddddddddddddd'],
    props: [['long', 7.4, 6.6, { food: 1 }], ['fire', 1.2, 6.5], ['framey', 1.04, 3, { z: 2.2 }], ['frame', 5, 1.04, { z: 2.1, c: 0x4a3a4a, b: 0x3a5a4a }], ['window', 9, 1.04, { z: 2 }], ['window', 13, 1.04, { z: 2 }], ['stool', 6.2, 5.4], ['stool', 6.2, 7.6], ['stool', 8.7, 5.4], ['stool', 8.7, 7.6], ['cratebox', 15.5, 1.8], ['barrel', 16.6, 2], ['clock', 3, 1.4]],
    things: [{ t: 'look', at: [7.4, 4.6], say: S.clueSoup, reach: 1.6 }, { t: 'foe', group: ['wick', 'wick'], at: [13, 10] }, { t: 'foe', group: ['shady', 'herring'], at: [12, 3.4] }, { t: 'chair', at: 'R' }, { t: 'box', at: [16.4, 11.4], give: 'stamp2' }, { t: 'loose', at: [15.5, 1.8], z: 0.75 }],
    exits: [{ at: 'E', to: 'foyer', mark: 'V', face: 0 }],
  },
  gallery: {
    name: 'The Long Gallery', tune: 'hall', sky: SKY.night, indoor: 1, amb: [0.6, 0.58, 0.78], lamps: [[5, 3, 2.5, 6, gold, 0.7], [13, 8, 2.5, 6, gold, 0.6], [20, 3, 3, 5, gold, 0.8]], sink: [10, 8, 18], arena: 'hall', key: { ...H, ' ': [-99, 'dark'], A: [1.8, 'oldshelf'], a: [1, 'oldshelf'] }, marks: { S: 'r', E: 'r', Z: '4' },
    map: ['########################', '#......aAA   4444  44444', '#......aAA   4444  44Z44', '#......aAA   4444  44444', '#............... .. ....', '#..............   .  ...', '#......              ...', 'Errrr..       ....   ...', 'ErSrr..       ....   ...', '#......   ..  ....   ...', '#......   ..         ...', '#..................  ...', '#..................  ...'].map(r => r.padEnd(24, ' ')),
    props: [['frame', 3, 1.04, { z: 2 }], ['frame', 5.4, 1.04, { z: 2, c: 0x5a4a3a, b: 0x3a4a6a }], ['armour', 2, 2], ['window', 15, 1.04, { z: 3 }], ['shelf', 21.4, 1.4, { z: 2, seed: 4 }], ['statue', 2, 11.4]],
    things: [{ t: 'slab', kind: 'chandelier', path: [[11.5, 2.5, 1.9], [12.6, 2.5, 1.9]], time: 5, w: 0.6, d: 0.6 }, { t: 'slab', kind: 'book', c: 0x7a2f45, path: [[18, 2.5, 2], [17.8, 2.5, 2.4]], time: 4, w: 0.8, d: 0.8 }, { t: 'slab', kind: 'book', c: 0x2f6f78, path: [[8.4, 8, 0], [12.6, 8, 0]], time: 5.5, w: 0.8, d: 0.8 }, { t: 'slab', kind: 'book', c: 0xa86a2a, path: [[19.4, 8.6, 0], [19.4, 11.6, 0]], time: 5, w: 0.8, d: 0.8 }, { t: 'foe', group: ['shady'], at: [15.6, 8.4], range: 1.4 }, { t: 'foe', group: ['herring', 'wick'], at: [10, 11.8] }, { t: 'box', at: [15.6, 7.7], give: 'salts', n: 2 }, { t: 'box', at: [10.8, 9.6], pennies: 40 }, { t: 'look', at: 'Z', say: S.clueWill }, { t: 'loose', at: [22.5, 12] }, { t: 'loose', at: [16.4, 1.7] }, { t: 'penny', at: [8.5, 2.5], z: 1.9 }, { t: 'penny', at: [14.5, 2.5], z: 2 }],
    exits: [{ at: 'E', to: 'foyer', mark: 'W', face: Math.PI }],
  },
  study: {
    name: 'The Study', tune: 'hall', sky: SKY.night, indoor: 1, amb: [0.7, 0.64, 0.74], lamps: [[1.5, 5, 1, 6, 0xff9040, 0.9], [9, 3, 1.4, 6, gold, 0.6]], arena: 'hall', key: { ...H, '#': [3.4, 'shelf'] }, marks: { S: '.', E: '.', M: 'r', O: 'r' },
    map: ['###############', '#dddddddddddddd', '#dddddddddddddd', '#dddrrrrrrddddd', '#dddrrrOrrddddd', '#dddrrrrrrddddd', '#dddrrrrrrddddd', '#dddrMMMrrddddd', '#dddddddddddddd', '#dddddSdddddddd', '#dddddEEddddddd'], props: [['fire', 1.2, 5.2], ['desk', 10.6, 2.4], ['globe', 12.6, 2], ['chair', 3, 3, { c: 0x5a3a4a }], ['shelfy', 1.4, 2.2, { seed: 3 }], ['clock', 6, 1.4]],
    things: [], exits: [{ at: 'E', to: 'foyer', mark: 'C', face: Math.PI / 2 }], enter: S.studyEnter,
  },

  // =============================================================== The Dry Sea
  shore: {
    name: 'The Dry Sea', tune: 'sea', sky: SKY.sea, sink: [210, 180, 130], arena: 'sea', key: D, marks: { S: '.', X: '.', E: ':', M: '.', R: '.', N: '1' },
    map: ['P2P2222P222211111NN11.', '22222222222111....1...', 'P221111112211.........', '2211....1111......s...', 'P1.................::.', '21...........s....::::', '1.................::::', '1......q.........::::E', 'q...............::::::E'.slice(0, 22), '............1111.::::E', '...R........1221..::::', '............1221.....:', 'X...........1111......', 'XS....M...........q...', 'X.....................', '.....s.......C........', '..q............C......'],
    props: [['ship', 7.6, 5.6, { z: 0.1, turn: 0.25 }], ['anchor', 11, 13.6], ['buoy', 14, 10.9, { z: 1 }], ['barrel', 9.6, 8], ['cratebox', 10.4, 8.4], ['tent', 4.4, 14.8]],
    things: [{ t: 'trig', at: 'M', run: S.seaArrive, when: f => !f.seaIn }, { t: 'chair', at: 'R' }, { t: 'npc', who: 'skipper', at: [10, 9.8], dir: 's', say: S.skipper }, { t: 'npc', who: 'vellum', at: [4.4, 14.8], dir: 'e', say: S.vellum, shop: 1, turn: 0 }, { t: 'foe', group: ['critic'], at: [15, 5.6] }, { t: 'foe', group: ['critic', 'cliffhanger'], at: [18, 12.6] }, { t: 'foe', group: ['cliffhanger'], at: [13, 13.6] }, { t: 'box', at: [2.6, 2.4], give: 'cuff' }, { t: 'loose', at: [13.9, 10.9], z: 1.9 }, { t: 'loose', at: [1.4, 6.6] }, { t: 'penny', at: [12.6, 10] }, { t: 'penny', at: [15.4, 12] }, { t: 'crate', at: [19.6, 2], once: 1 }, { t: 'crate', at: [20.6, 2.4], once: 1 }],
    exits: [{ at: 'X', to: 'map', mark: 'sea' }, { at: 'E', to: 'pools', mark: 'S', face: 0 }, { at: 'N', to: 'wreck', mark: 'S', face: -Math.PI / 2 }],
  },
  wreck: {
    name: 'The Good Ship Appendix', tune: 'sea', sky: SKY.sea, sink: [210, 180, 130], arena: 'sea', key: { ...D, ' ': [-99, 'sand'], B: [2, 'deckx', 'barrel'] }, marks: { S: '.', E: '.', T: '+' },
    map: ['4433......33444', '43...======...4', '3...=------=..3', '...=-------=...', '...=--+++--=...', '...=--+++--=...', '...=-------=...', '...=-------=...', '..s.=-----=....', '.....=---=.....', '......===......', '...............', 'c............c.', '......SS.......', '......EE.......'],
    props: [['barrel', 4.6, 3.6, { z: 1.2 }], ['cratebox', 10.3, 6.6, { z: 1.2 }], ['anchor', 2, 9], ['palm', 13, 2.4, { z: 0 }], ['coral', 13.6, 7.4]],
    things: [{ t: 'slab', kind: 'plank', path: [[7.5, 2.6, 2.4], [7.5, 2.6, 4.2]], time: 5, w: 0.7, d: 0.6 }, { t: 'slab', kind: 'plank', path: [[5, 1.4, 4.2], [10, 1.4, 4.2]], time: 7, w: 0.8, d: 0.6 }, { t: 'box', at: [7.5, 5.2], give: 'cov3' }, { t: 'foe', group: ['cliffhanger', 'critic'], at: [7.5, 7.4], range: 2.6 }, { t: 'loose', at: [12.4, 0.8], z: 1.5 }, { t: 'penny', at: [7.5, 1.4], z: 4.6 }, { t: 'penny', at: [9, 1.4], z: 4.6 }, { t: 'box', at: [13.4, 0.9], give: 'bone2' }, { t: 'look', at: [6, 9.4], say: '| A brass plate. [S.S. APPENDIX. Nobody is certain what it was for.]' }],
    exits: [{ at: 'E', to: 'shore', mark: 'N', face: Math.PI / 2 }],
  },
  pools: {
    name: 'The Tidetables', tune: 'sea', sky: SKY.sea, sink: [60, 120, 150], arena: 'sea', tide: 14, key: D, marks: { S: 'x', W: 'x', N: 'x', R: 'o' },
    map: ['oO~~~~~oooo~~~~~NNOO', 'OO~~:::oooo:::~~xxoO', 'oo~:::::xx:::::~xx~o', '~~::::::xx::::::xx~~', '~::::c::::::::::::~~', 'xx:::::::::w::::::~~', 'xx::::xxx:::::::::~~', 'Wx::::xxx::::xx::::~', 'WSx:::xxx::::xx::::~', 'Wxx::::::::::xx:c::~', 'xxx:::::::::::::::~~', 'oxx::w::::xx::::::~~', 'oRx:::::::xx:::::~~~', 'ooo~:::::::::::~~~~~', 'oO~~~~~:::~~~~~~~~~~'],
    alt: ['oO~~~~~oooo~~~~~NNOO', 'OO~~~~~oooo~~~~~xxoO', 'oo~~~~~~xx~~~~~~xx~o', '~~~~~~~~xx~~~~~~xx~~', '~~~~~~~~~~~~~~~~~~~~', 'xx~~~~~~~~~~~~~~~~~~', 'xx~~~~xxx~~~~~~~~~~~', 'Wx~~~~xxx~~~~xx~~~~~', 'WSx~~~xxx~~~~xx~~~~~', 'Wxx~~~~~~~~~~xx~~~~~', 'xxx~~~~~~~~~~~~~~~~~', 'oxx~~~~~~~xx~~~~~~~~', 'oRx~~~~~~~xx~~~~~~~~', 'ooo~~~~~~~~~~~~~~~~~', 'oO~~~~~~~~~~~~~~~~~~'],
    props: [['buoy', 1.4, 0.6, { z: 1.8 }]],
    things: [{ t: 'trig', at: 'S', run: S.tideHint, when: f => !f.tideIn }, { t: 'chair', at: 'R', fixed: 1 }, { t: 'foe', group: ['hosre'], at: [9, 1.5], range: 1.6 }, { t: 'box', at: [7.6, 7.6], give: 'builders', n: 2, fixed: 1 }, { t: 'box', at: [11, 11.8], give: 'dust2', fixed: 1 }, { t: 'loose', at: [14, 8.5], fixed: 1 }, { t: 'penny', at: [5, 8], fixed: 1 }, { t: 'penny', at: [11, 6.5], fixed: 1 }, { t: 'penny', at: [16, 5.5], fixed: 1 }, { t: 'look', at: [8, 6.4], say: '| A sign, on a pole, on a rock. [TIDE TABLE. In: soon. Out: soon after. Mind your ankles.]' }],
    exits: [{ at: 'W', to: 'shore', mark: 'E', face: Math.PI }, { at: 'N', to: 'point', mark: 'S', face: -Math.PI / 2 }],
  },
  point: {
    name: 'The Point', tune: 'sea', sky: SKY.dusk, sink: [120, 110, 130], arena: 'sea', key: D, marks: { S: 'x', E: 'x', T: 'O', D: 'x', M: 'o', R: 'x', V: 'x' },
    map: ['~~~~ooooooo~~~~~~~', '~~oooOOOOOoo~~~~~~', '~~ooOOOTOOOoo~~~~~', '~ooooOOOOOooxxDD~~', '~oooooOMOoooxxDD~~', '~~oooooooooxxx~~~~', '~~~oooxxoooxx~~~~~', '~~~~xxxxxx~~~~~~~~', '~~~~~xxxx~~~xxx~~~', '~~~~~xxxx~~xxRx~~~', '~~V~xxxxxxxxxxx~~~', '~xxxxxxxxxxxx~~~~~', '~~xxxxSSxx~~~~~~~~', '~~~~~~EE~~~~~~~~~~'],
    props: [['anchor', 4.6, 8, { z: 0 }], ['coral', 10.6, 5.6, { z: 1 }], ['buoy', 3.4, 5.4, { z: 1 }]],
    things: [{ t: 'npc', who: 'tilda', at: 'T', dir: 's', when: f => !f.tilda, say: S.meetTilda, tall: 2.2 }, { t: 'trig', at: 'M', run: S.meetTilda, when: f => !f.tilda }, { t: 'chair', at: 'R' }, { t: 'foe', group: ['hosre', 'critic'], at: [6.6, 8], range: 3 }, { t: 'box', at: [3, 3.6], give: 'quiet' }, { t: 'loose', at: [2.6, 10.4] }],
    exits: [{ at: 'E', to: 'pools', mark: 'N', face: Math.PI / 2 }, { at: 'D', to: 'trench', mark: 'S', face: 0, ok: S.trenchDoor }],
  },
  trench: {
    name: 'The Trench', tune: 'closed', sky: SKY.deep, sink: [14, 32, 56], amb: [0.6, 0.76, 0.98], lamps: [[4, 4, 1, 5, 0x60c8e0, 0.7], [16, 4, 1, 5, 0xe080c0, 0.6], [10, 14, 1, 6, 0x60e0c0, 0.5]], arena: 'trench', key: { '.': [0, 'wet'], '~': [-0.3, 'deep'], 1: [0.6, 'slate'], 2: [1.4, 'slate'], 3: [2.2, 'slate'], c: [0.6, 'slate', 'coral'], d: [1.4, 'slate', 'coral', { c: 0x60c8e0 }], w: [0, 'wet', 'weed'], '=': [0.6, 'deckx'] }, marks: { S: '3', E: '3', M: '.', O: '.', R: '1' },
    map: ['333333333d322~~~~~~22', '3E33333332d~~~~~~~~~2', '3E3S3333221~~~~~~~~~~', '3E333332211..~~~~~~~.', '33322222111...~~~~...', '3222211111......O....', '2221~~~11............', '211~~~~~1....MMMM....', '11~~~~~~~............', '1c~~~==~~~....w......', '11~~~==~~~...........', '1R~~~~~~~~1..........', '11~~~~~~~11......w...', 'c11~~~~~111..........', '1111111111......c....'],
    props: [['anchor', 18.6, 11.6], ['shell', 12.4, 12], ['ship', 6.4, 10, { z: -0.9 }]],
    things: [{ t: 'npc', foe: 'kraken', who: 'kraken', at: 'O', dir: 's', r: 1, when: f => !f.b3, say: S.kraken, tall: 2.6 }, { t: 'npc', foe: 'kraken', who: 'kraken', at: 'O', dir: 's', r: 1, when: f => f.b3, say: S.krakenAfter, tall: 2.6 }, { t: 'trig', at: 'M', run: S.kraken, when: f => !f.b3 }, { t: 'chair', at: 'R' }, { t: 'foe', group: ['hosre', 'cliffhanger'], at: [6, 5], range: 2.4 }, { t: 'box', at: [1.4, 13.6], give: 'cov4' }, { t: 'loose', at: [5.8, 9.9], z: 0.7 }, { t: 'slab', kind: 'plank', path: [[2.8, 10, 0.4], [4.4, 10, 0.4]], time: 4, w: 0.6, d: 0.7 }],
    exits: [{ at: 'E', to: 'point', mark: 'D', face: Math.PI }],
  },

  // =============================================================== The Pop-Up Castle
  meadow: {
    name: 'The Pop-Up Meadow', tune: 'card', sky: SKY.card, sink: [190, 210, 210], arena: 'card', key: K, marks: { S: ':', X: ':', N: ':', R: '.', M: ':', P: '.', D: '.' },
    map: ['T2T2T22T2:N:2T22T2T', '22222222.:N:..22222', 'T2...t...:::....t2T', '2........:::......2', '2...~~~~~~~~~~~~..2', 'T...~~~~~~~~~~~~..2', '2...~~~~~~~~~~~~...', '2..P.....:::......t', 't........:::.......', '.........:::....222', '..t......:M:....2T2', '.........:::....222', '..R......:::.......', 'X::::::::::........', 'XS:::::::::...t....', '...................'],
    alt: ['T2T2T22T2:N:2T22T2T', '22222222.:N:..22222', 'T2...t...:::....t2T', '2........:::......2', '2...~~~~~:::~~~~..2', 'T...~a~b~:::~~~~..2', '2...~~~~~:::~~~~...', '2..P.....:::......t', 't........:::.......', '.........:::....222', '..t......:M:....2T2', '.........:::....222', '..R......:::.......', 'X::::::::::........', 'XS:::::::::...t....', '...................'],
    props: [['psun', 4.5, 1, { z: 4.4 }], ['cloud', 13, 0.8, { z: 3 }], ['cloud', 7, 0.6, { z: 3.6 }], ['tower', 16.5, 5.5, { c: 0xe8b0c0 }], ['post', 7.6, 12]],
    things: [{ t: 'trig', at: 'M', run: S.castleArrive, when: f => !f.castleIn }, { t: 'tab', at: 'P', dir: 's' }, { t: 'chair', at: 'R' }, { t: 'npc', who: 'page', at: [12.6, 8.4], dir: 'w', say: S.pim }, { t: 'npc', who: 'vellum', at: [15, 13.4], dir: 'w', say: S.vellum, shop: 1, turn: 0 }, { t: 'foe', group: ['knight'], at: [6, 9.6] }, { t: 'foe', group: ['crane', 'knight'], at: [14.6, 7.8] }, { t: 'box', at: [2.6, 3.6], give: 'pin3' }, { t: 'loose', at: [17.4, 9.6] }, { t: 'loose', at: [7.5, 5.5] }, { t: 'penny', at: [5.5, 5.5] }],
    exits: [{ at: 'X', to: 'map', mark: 'castle' }, { at: 'N', to: 'gatehouse', mark: 'S', face: -Math.PI / 2 }],
  },
  gatehouse: {
    name: 'The Gatehouse', tune: 'card', sky: SKY.card, sink: [190, 210, 210], arena: 'card', key: { ...K, ' ': [-99, 'card'] }, marks: { S: ':', E: ':', N: 'c', A: 'w', B: 'b', C: 'w' },
    map: ['WWWWWWWWcNcWWWWWWWW', 'Wwwwwww.ccc.wwwwwww', 'Wwwwwww     wwwwwww', 'Wwwwwww     wwwwwww', 'Wwwwwww     wwwwwww', 'Wwwwaaa     ybbwwww', 'WwwwaBa     ybbwwww', 'Wwwwaaa     ybbwwww', 'Wwwwwwwwwwwwwwwwwww', 'WwwwwwwwwwwwwwwwAww', 'Wwwwwwwwwwwwwwwwwww', 'Wwww   :::::   wwww', 'W      :::::      w', '       ::S::       ', '       :EEE:       '].map((r, i) => i === 1 ? 'Wwwwwwwwcccwwwwwwww' : r),
    alt: ['WWWWWWWWcNcWWWWWWWW', 'Wwwwwwwwcccwwwwwwww', 'Wwwwwww bbb wwwwwww', 'Wwwwwww     wwwwwww', 'Wwwwwww bbb wwwwwww', 'Wwwwaaaaaaa ybbwwww', 'WwwwaBaaaaa ybbwwww', 'Wwwwaaa     ybbwwww', 'Wwwwwwwwwwwwwwwwwww', 'WwwwwwwwwwwwwwwwAww', 'Wwwwwwwwwwwwwwwwwww', 'Wwww   :::::   wwww', 'W      :::::      w', '       ::S::       ', '       :EEE:       '],
    props: [['tower', 2.2, 2.2, { c: 0xf0c878 }], ['tower', 16.8, 2.2, { c: 0xf0c878 }], ['ptree', 5.4, 10.4], ['ptree', 13.4, 10.4, { c: 0xe8a060 }]],
    things: [{ t: 'tab', at: 'B', dir: 'e', c: 0x4a7ab0, fixed: 1 }, { t: 'foe', group: ['knight', 'knight'], at: [14, 9.4] }, { t: 'foe', group: ['crane'], at: [5, 9] }, { t: 'npc', who: 'guard', at: [11.6, 9.6], dir: 's', say: S.crease }, { t: 'box', at: [13.6, 6.4], give: 'slippers' }, { t: 'loose', at: [13.6, 2.4] }, { t: 'penny', at: [9.5, 4.5], z: 1.8 }, { t: 'penny', at: [9.5, 2.5], z: 1.8 }, { t: 'jelly', at: [15.4, 3.4], c: 0x8ac0e8 }],
    exits: [{ at: 'E', to: 'meadow', mark: 'N', face: Math.PI / 2 }, { at: 'N', to: 'throne', mark: 'S', face: -Math.PI / 2 }],
  },
  throne: {
    name: 'The Folding Throne', tune: 'card', sky: SKY.card, sink: [190, 210, 210], indoor: 1, arena: 'card', key: { ...K, '#': [3.4, 'cardblue'], w: [0, 'cardwhite'], r: [0, 'cardred'], ' ': [-99, 'card'], 1: [0.7, 'cardred'], 6: [1.4, 'cardblue'], 7: [2.2, 'cardblue'], 8: [3, 'cardblue'] }, marks: { S: 'r', E: 'r', K: '1', U: '8', R: 'w', T: 'w' },
    map: ['####################', '#wwww111111wwwwwUU8', '#wwww11K111wwwww888', '#wwww111111wwwwww', '#wwwwwrrrwwwwwwww', '#wwwwwrrrwwwwwwww', '#wwwwwrrrwwwwwwww', '#wwwwwrrrwwwwwwww', '#RwwwwrrrwwwwTwww', '#wwwwwrrrwwwwwwww', '#wwwwwrSrwwwwwwww', '#wwwwwEEEwwwwwwww'].map((r, i) => i === 0 ? '###################' : r.padEnd(19, i > 2 ? ' ' : '8')),
    alt: ['###################', '#wwww111111wwwwwUU8', '#wwww11K111wwwww888', '#wwww111111www66777', '#wwwwwrrrwwww66www', '#wwwwwrrrwwww6wwww', '#wwwwwrrrwwwyywwww', '#wwwwwrrrwwwyywwww', '#RwwwwrrrwwwwTwwww', '#wwwwwrrrwwwwwwwww', '#wwwwwrSrwwwwwwwww', '#wwwwwEEEwwwwwwwww'],
    props: [['throne', 7.5, 1.7, { turn: Math.PI / 2, z: 0.7 }], ['pillar', 2, 2, { c: 0xf0c878 }], ['pillar', 12.6, 2, { c: 0xf0c878 }], ['pillar', 2, 6, { c: 0xf0c878 }], ['frame', 4, 1.04, { z: 2.2 }]],
    things: [{ t: 'npc', who: 'king', at: [7.5, 2.7], dir: 's', say: S.king }, { t: 'tab', at: 'T', dir: 'w', c: 0xe0a13a, when: f => f.kingTold }, { t: 'chair', at: 'R' }, { t: 'foe', group: ['plothole'], at: [13, 10.4], range: 2.4 }, { t: 'foe', group: ['crane', 'crane', 'knight'], at: [3.4, 9.6], range: 2.4 }, { t: 'box', at: [17.4, 3.4], z: 2.2, give: 'dust3', fixed: 1, when: (f) => f.kingTold }],
    exits: [{ at: 'E', to: 'gatehouse', mark: 'N', face: Math.PI / 2 }, { at: 'U', to: 'roof', mark: 'S', face: 0 }],
  },
  roof: {
    name: 'The Top of the Castle', tune: 'card', sky: SKY.dusk, sink: [220, 160, 130], arena: 'roof', key: { ...K, ' ': [-99, 'card'], w: [0, 'cardwhite'], r: [0, 'cardred'], '+': [0.7, 'card'] }, marks: { S: 'w', E: 'w', M: 'r', O: 'r', T: 'w' },
    map: ['+w+w+w+w+w+w+w+', 'wwwwwwwwwwwwwww', '+wwwwwwwwwwwwww', 'Ewwwwrrrrrwwwww', 'EwSwwrrOrrwwwww', 'Ewwwwrrrrrwwwww', '+wwwwrMMMrwwwTw', 'wwwwwrrrrrwwwww', '+wwwwwwwwwwwwww', 'wwwwwwwwwwwwwww', '+wwwwwwwwwwwwww'], props: [['tower', 1, 1, {}], ['cloud', 8, 0.4, { z: 2.6 }], ['cloud', 13, 0.4, { z: 3.4 }], ['psun', 11, 0.6, { z: 4.6 }]],
    things: [{ t: 'npc', foe: 'dragon', who: 'dragon', at: 'O', dir: 's', r: 1, when: f => !f.b4, say: S.dragon, tall: 2.6 }, { t: 'npc', who: 'dreamer', at: 'T', dir: 'w', say: S.tuck }, { t: 'npc', foe: 'dragon', who: 'dragon', at: 'O', dir: 's', r: 1, when: f => f.b4, say: S.dragonAfter, tall: 2.6 }, { t: 'trig', at: 'M', run: S.dragon, when: f => !f.b4 }], exits: [{ at: 'E', to: 'throne', mark: 'U', face: Math.PI }],
  },

  // =============================================================== The Closed Stacks
  closed1: {
    name: 'The Closed Stacks', tune: 'closed', sky: SKY.closed, weather: 'pages', sink: [24, 16, 36], amb: [0.72, 0.66, 0.86], lamps: [[4, 14, 1.4, 6, 0xff7060, 0.6], [15, 3, 2, 6, 0x9080ff, 0.7], [18, 12, 1, 5, 0xff7060, 0.5]], arena: 'closed', key: { ...X, ' ': [-99, 'cut'] }, marks: { S: 'p', E: 'p', N: 'c', R: 'p', V: 'p' },
    map: ['######  ####NN######', '#aaaa   bb  cc   dd ', '#aaaa   bb       dd ', '#aa          bb     ', '     gg           ss', '     gg   mm      ss', '  aa      mm        ', '  aa            nn  ', '                nn  ', '#pp   aa   bb       ', '#pp   aa   bb   aaaa', '#pppp           aaaa', '#Rppppppppp   aaaaaa', '#pppppppppp   aa....', '#ppSppVpppp     ....', '#pEEppppppp     ....'],
    props: [['cutshelf', 8, 11.5], ['pillar', 9.6, 13, { cut: 1, h: 1.4 }], ['scissors', 18.4, 14.4], ['papers', 5.6, 13.4], ['letter', 2.2, 1.8, { z: 0.7, ch: 'E' }]],
    things: [{ t: 'chair', at: 'R' }, { t: 'npc', who: 'vellum', at: 'V', dir: 'w', say: S.vellum, shop: 1, turn: 0 }, { t: 'slab', kind: 'book', c: 0x7a2f45, path: [[4, 8, 0.4], [4, 5.2, 0.7]], time: 5, w: 0.7, d: 0.7 }, { t: 'slab', kind: 'book', c: 0x3a6ea5, path: [[12.4, 12, 0.2], [13, 11, 0.7]], time: 4, w: 0.7, d: 0.7 }, { t: 'slab', kind: 'book', c: 0x2f6f78, path: [[14, 8, 1], [14, 5, 1.4]], time: 5, w: 0.7, d: 0.7 }, { t: 'slab', kind: 'book', c: 0xa86a2a, path: [[14, 1.6, 1.8], [15.8, 1.6, 2.4]], time: 5, w: 0.7, d: 0.7 }, { t: 'foe', group: ['runon', 'snip'], at: [17.6, 11.6], range: 1.6, up: 0 }, { t: 'foe', group: ['spoiler', 'blot'], at: [18, 14], range: 1.6 }, { t: 'foe', group: ['blot'], at: [2.8, 2.4], range: 1.4 }, { t: 'box', at: [17.6, 1.9], give: 'cov5' }, { t: 'loose', at: [19, 4.8] }, { t: 'box', at: [3.6, 1.6], give: 'fudge' }],
    exits: [{ at: 'E', to: 'hall', mark: 'C2', face: 0 }, { at: 'N', to: 'closed2', mark: 'S', face: -Math.PI / 2 }],
  },
  closed2: {
    name: 'The Correcting Room', tune: 'closed', sky: SKY.closed, weather: 'pages', sink: [24, 16, 36], indoor: 1, amb: [0.74, 0.66, 0.84], lamps: [[8, 3, 2, 7, 0xff7060, 0.7]], arena: 'closed', key: X, marks: { S: 'p', E: 'p', O: 'q', M: 'p', N: 'q', R: '.', T: 'a' },
    map: ['#######NN#######', '#......qq.......', '#......qq.......', '#...qqqqqqqq....', '#...qqqqOqqq....', '#...qqqqqqqq....', '#...pMMMMMMp....', '#...pppppppp....', '#...pppppppp....', '#..aa......aa...', '#..aa......aa...', '#R.....pp.......', '#......pp.......', '#......SE.......'], props: [['cutshelf', 3, 1.6], ['cutshelf', 5, 1.6, { seed: 4 }], ['cutshelf', 11, 1.6, { seed: 2 }], ['stack', 14, 3, { n: 8 }], ['papers', 13, 7], ['papers', 2.4, 6.4, { seed: 8 }], ['letter', 4, 10, { ch: 'S', z: 0.7 }], ['letter', 12, 10, { ch: 'O', z: 0.7 }], ['desk', 12.6, 4]],
    things: [{ t: 'npc', foe: 'redpen', who: 'redpen', at: 'O', dir: 's', r: 0.6, when: f => !f.pen, say: S.redpen, tall: 2.6 }, { t: 'trig', at: 'M', run: S.redpen, when: f => !f.pen }, { t: 'chair', at: 'R' }, { t: 'foe', group: ['bookend', 'bookend'], at: [13, 9.6], range: 2 }], exits: [{ at: 'E', to: 'closed1', mark: 'N', face: Math.PI / 2 }, { at: 'N', to: 'top', mark: 'S', face: -Math.PI / 2 }],
  },
  top: {
    name: 'Page Twelve', tune: 'closed', sky: [0x3a2440, 0xc86a58], sink: [150, 80, 80], weather: 'pages', arena: 'closed', key: { ...X, ' ': [-99, 'page'] }, marks: { S: 'p', E: 'p', O: 'q', M: 'p', V: 'p' },
    map: ['     pppppp     ', '   pppppppppp   ', '  pppppVpppppp  ', '  pppppppppppp  ', ' pppqqqqqqqqppp ', ' pppqqqqOqqqppp ', ' pppqqqqqqqqppp ', '  ppppppppppppp ', '  ppMMMMMMMMpp  ', '   pppppppppp   ', '    pppppppp    ', '      pppp      ', '      ppSp      ', '      pEEp      '], props: [['stack', 3.4, 3.4, { n: 8 }], ['stack', 12.6, 3.6, { n: 6, seed: 5 }], ['papers', 4, 7.4], ['papers', 11, 9.4, { seed: 3 }], ['scissors', 13, 6]],
    things: [{ t: 'npc', who: 'abridger', at: 'O', dir: 'n', say: S.finale, when: f => !f.end }, { t: 'trig', at: 'M', run: S.finale, when: f => !f.end }], exits: [{ at: 'E', to: 'closed2', mark: 'N', face: Math.PI / 2 }],
  },
};
addTo(ROOMS); Object.assign(ROOMS, NIGHT_ROOMS);
ROOMS.hall.marks.K = '.'; ROOMS.hall.map[6] = '#K' + ROOMS.hall.map[6].slice(2); ROOMS.closed1.exits[0].mark = 'K';
for (const [id, r] of Object.entries(ROOMS)) { r.id = id; for (const [i, row] of r.map.entries()) if (row.length !== r.map[0].length) r.map[i] = row.padEnd(Math.max(...r.map.map(q => q.length)), ' ').replaceAll(' ', r.key[' '] ? ' ' : ' '); }
