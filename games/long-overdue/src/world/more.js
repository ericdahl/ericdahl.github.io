// Everything added after the first edition: the rooms of The Long Goodnight, and new things in old rooms.
// A thing's place in its room's list is its name in people's saved games, so new things only ever go on the end.
import * as N from '../game/night.js';
import * as Q from '../game/slips.js';
import { lectern } from '../game/reread.js';
import { opened, SLIPS } from '../game/slips.js';

const NIGHTSKY = [0x1c1a48, 0x5a5498], DAWN = [0x8ab0e0, 0xf8d0b8], sky = s => s.flags.b6 ? DAWN : NIGHTSKY, gold = 0xffc070, lampy = 0xffe0a0;
const B = { '.': [0, 'quilt'], 1: [0.5, 'quilt'], 2: [1, 'quilt'], 3: [1.5, 'quilt'], ':': [0.0, 'quiltred'], p: [0, 'quilt', 'pillow'], P: [1, 'quilt', 'pillow', { c: 0xf0d0dc }], '~': [-0.3, 'milk'], c: [0.25, 'crust'], l: [0, 'quilt', 'moonlamp'], L: [1, 'quilt', 'moonlamp'], f: [0, 'quilt', 'fence', { c: 0xf0e4c8 }], g: [0, 'quilt', 'fencey', { c: 0xf0e4c8 }] };
const night = s => s.flags.b6 ? [0.98, 0.95, 1] : [0.74, 0.74, 1];

export const NIGHT_ROOMS = {
  quilt: {
    name: 'The Patchwork Hills', tune: s => s.flags.b6 ? 'ending' : 'night', sky, sink: [70, 66, 130], amb: night, lamps: [[3.5, 10.5, 1.4, 5, lampy, 0.9], [16.5, 5.5, 1.4, 5, lampy, 0.9]], arena: 'quilts', air: 'crickets', key: B, marks: { S: ':', X: ':', N: '2', M: ':', R: '.', V: '.' },
    map: ['33333223333322NN2233', '33222222333222222223', '3221111222221111.122', '32211.111222111...12', '2211...1112211.....1', '211.....11111...l..1', '21..................', '1.......~~~.........', '.......~~c~~........', '.R.....~~c~~....pp..', '...l...~~~~~........', 'X::::...~~~.........', 'XS::::::M...........', '..:..:::::::....V...', '..........:::::.....', '..p..........p......'],
    props: [['bear', 18, 6.6], ['pillow', 6.4, 1.6, { z: 1, c: 0xd8e0f8 }], ['duvet', 12, 12], ['block', 1.4, 6.6, { c: 0xc8443a }], ['post', 5.6, 10.4]],
    things: [
      { t: 'trig', at: 'M', run: N.nightArrive, when: f => !f.nightIn }, { t: 'chair', at: 'R' }, { t: 'npc', who: 'vellum', at: 'V', dir: 'w', shop: 1, turn: 0 }, { t: 'look', at: [5.6, 10.8], say: N.nightSign }, { t: 'look', at: [9.5, 11.4], say: N.milkLook, reach: 1.7 },
      { t: 'foe', group: ['bunny'], at: [12.6, 10.4] }, { t: 'foe', group: ['bunny', 'sock'], at: [16.4, 7.6] }, { t: 'foe', group: ['wolf'], at: [6, 5.6] }, { t: 'jelly', at: [5, 4.4], c: 0xb8a8f0, power: 13 }, { t: 'box', at: [3.4, 1.5], give: 'builders', n: 2 }, { t: 'box', at: [9.5, 9.5], give: 'inkwell', n: 3 },
      { t: 'penny', at: [9.5, 8.4], z: 1 }, { t: 'penny', at: [13, 4.4] }, { t: 'penny', at: [14.6, 2.6] }, { t: 'penny', at: [2.4, 14.4] }, { t: 'crate', at: [18.4, 14.4], once: 1 }, { t: 'crate', at: [17.6, 14.8], once: 1 }, { t: 'look', at: [17.4, 1.6], say: N.moonLook, reach: 1.4 }, { t: 'npc', foe: 'sheep', who: 'sheep', at: [18.4, 12], dir: 'w', say: Q.lamb(5), when: Q.lambLeft(5), r: 0.3 },
    ],
    exits: [{ at: 'X', to: 'map', mark: 'night' }, { at: 'N', to: 'pens', mark: 'S', face: -Math.PI / 2 }],
  },
  pens: {
    name: 'The Counting Pens', tune: s => s.flags.b6 ? 'ending' : 'night', sky, sink: [70, 66, 130], amb: night, lamps: [[7.5, 10.5, 1.4, 5, lampy, 0.9], [12.5, 2.5, 1.4, 5, lampy, 0.8]], arena: 'quilts', air: 'crickets', key: B, marks: { S: ':', E: ':', D: '2', W: ':', R: '.' },
    map: ['22222222DDD222222222', '2222222111111222222L', '211111111::111111112', '1.......:::........1', '1.fffff.:::.fffff..1', '1g.....g:::g.....g.1', '1g.....g:::g.....g.1', '1g.....g:::g.....g.1', '1.fffff.:::.fffff..1', '........:::.........', '...R...l:W:.........', '........:::.........', '..p.....:::.....p...', '........:::.........', '........:S:.........', '........EEE.........'],
    props: [['pillow', 4.5, 1.5, { z: 1, c: 0xf0d0dc }], ['moonlamp', 12.6, 2.6, { z: 0.5 }], ['stool', 11.8, 10.4, { c: 0x7a6a9a }], ['duvet', 15.5, 11]],
    things: [
      { t: 'npc', who: 'wink', at: [10.8, 9.6], dir: 's', say: function* (w, s) { if (s.flags.counted && !s.flags.flockDone && (yield* Q.winkFlock(w, s))) return; yield* N.wink(w, s); }, want: f => !f.counted || (f.counted && !f.flockSaid) || (Q.flockOf(f) >= Q.SHEEP && !f.flockDone) }, { t: 'chair', at: 'R' },
      ...[[3, 6], [4.6, 7], [5.6, 5.8], [13, 6.8], [14.6, 5.8], [15.8, 7]].map((at, i) => ({ t: 'npc', foe: 'sheep', who: 'sheep', at, dir: i % 2 ? 'e' : 's', say: N.penSheep, r: 0.3 })),
      { t: 'foe', group: ['wolf', 'bunny'], at: [16.6, 13] }, { t: 'foe', group: ['mare'], at: [3.4, 13] }, { t: 'box', at: [18.4, 14.4], give: 'bang', n: 2 }, { t: 'box', at: [1.6, 1.6], give: 'fudge' }, { t: 'penny', at: [4, 5.4] }, { t: 'penny', at: [14.4, 7.4] }, { t: 'penny', at: [18.5, 3.5] },
    ],
    exits: [{ at: 'E', to: 'quilt', mark: 'N', face: Math.PI / 2 }, { at: 'D', to: 'stair', mark: 'S', face: -Math.PI / 2, ok: N.penGate }],
  },
  stair: {
    name: 'The Creaking Stair', tune: s => s.flags.b6 ? 'ending' : 'night', sky: [0x1a1834, 0x0c0a1c], indoor: 1, amb: s => s.flags.b6 ? [0.95, 0.9, 0.95] : [0.6, 0.58, 0.84], lamps: [[3, 10, 1.4, 5, gold, 0.8], [13.5, 2.5, 2.6, 5, 0xa0b0ff, 0.7], [5, 2.4, 4, 5, gold, 0.6]], head: 5.5, arena: 'landing',
    key: { '#': [5.6, 'wallnight'], o: [3, 'landing'], 6: [2.5, 'landing'], 5: [2, 'landing'], 4: [1.5, 'landing'], 3: [1, 'landing'], 2: [0.5, 'landing'], '.': [0, 'landing'], k: [3, 'creak'], j: [1.5, 'creak'], h: [1, 'creak'], q: [0, 'creak'], r: [0, 'bluerug'] }, marks: { S: '.', E: '.', U: 'o', K: 'k', J: 'j', H: 'h', Q: 'q' },
    map: ['#################', '#oooKooo665544444', '#UoooKoo66554J444', '#UooKooo665544J44', '#ooooKoo665544444', '#...........33333', '#...........33H33', '#...........22222', '#...........22222', '#......QQ........', '#...rrrr..Q......', '#...rrrr...Q.....', '#......S.........', '#.....EE.........'],
    props: [['clock', 9.6, 5.5, {}], ['frame', 6, 1.04, { z: 4.4, c: 0x3a4a6a, b: 0xf0e4c8 }], ['window', 13.6, 1.04, { z: 3.3, c: 0x8a9af0 }], ['wardrobe', 3, 5.5], ['stack', 1.7, 12.4, { n: 6, seed: 3 }], ['readlamp', 3, 9.4], ['doory', 1.04, 3, { z: 3, c: 0x7a6ac0 }]],
    things: [
      ...['K', 'J', 'H', 'Q'].map(at => ({ t: 'trig', at, once: 0, run: N.creak, when: f => !f.b6 })), { t: 'foe', group: ['alarm'], at: [13.6, 11.4] }, { t: 'foe', group: ['sock', 'alarm'], at: [13.8, 2.8], range: 2 }, { t: 'foe', group: ['mare', 'alarm'], at: [3.4, 1.8], range: 2.4 }, { t: 'box', at: [15.4, 12.4], give: 'salts', n: 3 }, { t: 'box', at: [7, 6], pennies: 150 },
      { t: 'look', at: [13.6, 1.5], say: N.stairWindow }, { t: 'npc', foe: 'sheep', who: 'sheep', at: [11, 6.4], dir: 's', say: Q.lamb(6), when: Q.lambLeft(6), r: 0.3 }, { t: 'trig', at: 'U', run: N.gapUnder, when: f => !f.gap },
    ],
    exits: [{ at: 'E', to: 'pens', mark: 'D', face: Math.PI / 2 }, { at: 'U', to: 'under', mark: 'S', face: 0 }], enter: s => s.flags.stairIn ? null : N.stairEnter,
  },
  under: {
    name: 'Under the Bed', tune: s => s.flags.b6 ? 'ending' : 'under', sky: [0x120e24, 0x080614], indoor: 1, amb: [0.72, 0.68, 0.9], dark: s => s.flags.b6 ? 0.35 : 0.88, lights: [[12.4, 8, 0.8, 1.6]], lamps: [[12.4, 8, 1, 4, 0xa0ffd0, 0.5]], arena: 'under',
    key: { '#': [3.2, 'bedwood'], '.': [0, 'dusty'], 1: [0.5, 'quiltred'], 2: [1, 'quiltred'], 3: [1.5, 'quiltred'], 4: [2, 'quiltred'], r: [0, 'bluerug'] }, marks: { S: '.', W: '.', N: '4', R: '.' },
    map: ['####################', '#...........112234NN', '#...........112234NN', '#...........11223444', '#............1122333', '#.............112222', '#...................', '#...................', 'WS..................', 'W...................', '#...................', '#...................', '#..R................', '#...................'],
    props: [['bedleg', 2, 2], ['bedleg', 17.4, 12.4], ['slipper', 6, 3.4, {}], ['slipper', 7.4, 4.8, { turn: 0.6 }], ['block', 9.4, 11.4, { c: 0x3a6ea5 }], ['block', 10.4, 11.7, { c: 0xe0a13a }], ['block', 9.9, 12.5, { c: 0x4a8a5a }], ['marble', 14, 10.8], ['marble', 4.6, 6.6, { c: 0xc85a7a }], ['bear', 16.4, 8.6], ['stack', 6, 10.6, { n: 7, seed: 6 }]],
    things: [
      { t: 'npc', foe: 'gribble', who: 'gribble', at: [12.4, 8], dir: 'w', say: N.gribble, r: 0.5, want: f => !f.gribble }, { t: 'chair', at: 'R' }, { t: 'foe', group: ['bunny', 'bunny'], at: [8, 7.4] }, { t: 'foe', group: ['bunny', 'sock', 'bunny'], at: [13.6, 4.6], range: 3 }, { t: 'foe', group: ['mare'], at: [13.4, 12.6] }, { t: 'box', at: [3.6, 1.6], pennies: 200 }, { t: 'box', at: [18.4, 10.4], give: 'sonnet', n: 2 },
      { t: 'look', at: [16.4, 9], say: N.bearLook }, { t: 'penny', at: [6.6, 2] }, { t: 'penny', at: [10, 12], z: 0.9 }, { t: 'npc', foe: 'sheep', who: 'sheep', at: [2.2, 5.4], dir: 'e', say: Q.lamb(7), when: Q.lambLeft(7), r: 0.3 },
    ],
    exits: [{ at: 'W', to: 'stair', mark: 'U', face: 0 }, { at: 'N', to: 'bedroom', mark: 'S', face: -Math.PI / 2 }], enter: s => s.flags.underIn ? null : N.underArrive,
  },
  bedroom: {
    name: 'On Top of the Bed', tune: s => s.flags.b6 ? 'ending' : 'under', sky: s => s.flags.b6 ? DAWN : [0x1a1834, 0x0c0a1c], indoor: 1, amb: s => s.flags.b6 ? [1.02, 0.98, 0.94] : [0.66, 0.62, 0.86], lamps: [[3, 3, 1.6, 6, lampy, 1], [12, 3, 1.6, 5, 0xa0b0ff, 0.5]], arena: 'night',
    key: { '#': [3.6, 'wallnight'], '.': [0, 'quiltred'], l: [0, 'linen'], w: [0.6, 'linen'] }, marks: { S: '.', E: '.', M: '.', O: '.' },
    map: ['################', '#wwwwwwwwwwwwwww', '#lllllllllllllll', '#...............', '#......O........', '#...............', '#...............', '#....MMMMMM.....', '#...............', '#...............', '#......S........', '#......EE.......'],
    props: [['pillow', 3.4, 1.7, { z: 0.6 }], ['pillow', 7.6, 1.6, { z: 0.6, c: 0xf0d0dc }], ['pillow', 11.8, 1.7, { z: 0.6 }], ['chair', 2.8, 4.4, { c: 0x4a5a9a }], ['bear', 5.6, 2.6], ['moonlamp', 1.7, 3], ['window', 10.4, 1.04, { z: 2.6, c: 0x8a9af0 }], ['block', 13.4, 9, { c: 0xc85a7a }], ['duvet', 11, 9.4]],
    things: [
      { t: 'npc', who: 'nod', at: [3.6, 5], dir: 'e', say: N.nod, thin: 1, turn: 0, pose: 'sit', keep: 1 }, { t: 'npc', who: 'dot', at: [7.4, 2.8], dir: 's', say: N.dot, when: f => !f.b6, turn: 0 }, { t: 'npc', who: 'dot', at: [7.4, 2.6], dir: 's', say: N.dot, when: f => f.b6, turn: 0, pose: 'ko', mood: 'shut', keep: 1 },
      { t: 'npc', foe: 'hours', who: 'hours', at: 'O', dir: 's', r: 0.8, when: f => !f.b6, say: N.hours, tall: 2.6 }, { t: 'trig', at: 'M', run: N.hours, when: f => !f.b6 }, { t: 'npc', foe: 'gribble', who: 'gribble', at: [10.4, 4.6], dir: 'w', say: N.gribble, r: 0.5, when: f => f.b6 },
    ],
    exits: [{ at: 'E', to: 'under', mark: 'N', face: Math.PI / 2 }],
  },
};

/** New things for old rooms. */
export function addTo(R) {
  const put = (room, ...l) => R[room].things.push(...l), prop = (room, ...l) => R[room].props.push(...l), say = (room, who, when, fn) => { for (const t of R[room].things) if (t.t === 'npc' && t.who === who && t.say) { const old = t.say, w0 = t.want; t.say = function* (w, s, q) { yield* when(s.flags, s) ? fn(w, s, q) : typeof old === 'string' ? w.talk(old) : old(w, s, q); }; t.want = (f, s) => when(f, s) || w0?.(f, s); } };
  // The Lending House and the stacks
  prop('hall', ['corkboard', 13.1, 1.04, { z: 1.35 }]); put('hall', { t: 'look', at: [13, 1.5], say: board, when: f => f.start });
  prop('stacks', ['lectern', 14.4, 12.4]); put('stacks', { t: 'look', at: [14.4, 12.4], say: lectern, want: f => f.b1 && !f.lectern });
  say('hall', 'colophon', f => f.clubOn && !f.clubBook, Q.clubColophon);
  // Margin
  say('margin', 'tobble', f => (f.cutdown || f.end) && !f.gooseDone && (!f.goose || f.goose >= 5), Q.tobbleGoose); say('margin', 'mayor', f => f.jumped && !f.speechDone && (!f.speechOn || Q.speechOf(f) >= Q.SPEECH), Q.mayorSpeech); say('margin', 'oriel', f => f.pen1 && !f.pen4, Q.penOriel); say('inn', 'innkeep', f => f.b3 && !f.nightTold && !f.b6, Q.bolsterNight);
  put('margin', { t: 'npc', foe: 'goose', who: 'goose', at: [21.4, 14.6], dir: 'w', say: Q.gooseMeet, when: f => f.goose === 1 }, { t: 'npc', foe: 'goose', who: 'goose', at: [11.6, 7.6], dir: 's', say: Q.gooseHome, when: f => f.goose >= 5 }, { t: 'npc', foe: 'sheep', who: 'sheep', at: [23, 8.2], dir: 'w', say: Q.lamb(0), when: Q.lambLeft(0), r: 0.3 }, { t: 'look', at: [22.6, 2.4], say: Q.view(0), when: Q.viewLeft(0) });
  // Simmer Fen
  put('fen1', { t: 'npc', foe: 'goose', who: 'goose', at: [15, 14.6], dir: 'w', say: Q.gooseMeet, when: f => f.goose === 2 }); put('fen2', { t: 'npc', foe: 'sheep', who: 'sheep', at: [4.6, 9.6], dir: 'e', say: Q.lamb(1), when: Q.lambLeft(1), r: 0.3 }); put('fen3', { t: 'look', at: [15.6, 1.6], say: Q.view(1), when: Q.viewLeft(1), reach: 1.6 });
  // Gallowglass Hall
  put('gate', { t: 'npc', foe: 'goose', who: 'goose', at: [9.6, 16.4], dir: 'w', say: Q.gooseMeet, when: f => f.goose === 3 }, { t: 'look', at: [6.6, 10.4], show: 'loose', say: Q.speechBit(0), when: f => f.speechOn && !f.speech0 }, { t: 'npc', foe: 'sheep', who: 'sheep', at: [17.6, 15.4], dir: 'w', say: Q.lamb(2), when: Q.lambLeft(2), r: 0.3 });
  say('foyer', 'lady', f => f.b2 && !f.towelDone && (!f.towelOn || f.towel === 3), Q.ladyTowel);
  // The Dry Sea
  say('shore', 'skipper', f => f.towelOn && f.towel !== 3 && !f.towelDone, Q.skipperTowel); say('trench', 'kraken', f => f.b3 && !f.pen5, Q.penKraken);
  put('shore', { t: 'npc', foe: 'goose', who: 'goose', at: [16.4, 3.4], dir: 'w', say: Q.gooseMeet, when: f => f.goose === 4 }, { t: 'look', at: [18.4, 1.4], say: Q.view(2), when: Q.viewLeft(2) }); put('wreck', { t: 'look', at: [10.4, 3.4], show: 'loose', say: Q.speechBit(1), when: f => f.speechOn && !f.speech1 }, { t: 'npc', foe: 'sheep', who: 'sheep', at: [1.6, 6.4], dir: 'e', say: Q.lamb(3), when: Q.lambLeft(3), r: 0.3 });
  // The Pop-Up Castle
  say('throne', 'king', f => f.towel === 1 && f.kingTold, Q.kingHat); say('throne', 'king', f => f.end && !f.clubDone && (!f.clubOn || f.clubBook), Q.clubKing);
  put('gatehouse', { t: 'look', at: [2.4, 9.6], show: 'loose', say: Q.speechBit(2), when: f => f.speechOn && !f.speech2 }); put('meadow', { t: 'npc', foe: 'sheep', who: 'sheep', at: [17.6, 12.6], dir: 'w', say: Q.lamb(4), when: Q.lambLeft(4), r: 0.3 }); put('roof', { t: 'look', at: [13.4, 9.4], say: Q.view(3), when: f => f.b4 && Q.viewLeft(3)(f) });
  // The end of the stacks
  put('top', { t: 'look', at: [8, 1.4], say: Q.view(4), when: f => f.end && Q.viewLeft(4)(f) });
  const air = { margin: 'birds', fen1: 'soup', fen2: 'soup', fen3: 'falls', kitchen: 'fire', gate: 'rain', foyer: 'clock', dining: 'fire', gallery: 'clock', study: 'fire', shore: 'waves', wreck: 'wind', pools: 'waves', point: 'waves', trench: 'deep', meadow: 'wind', roof: 'wind', hall: 'fire', inn: 'fire', top: 'wind', closed1: 'deep', closed2: 'deep' }; for (const k in air) R[k].air = air[k];
}
/** The board by the arch: what is wanted, and what might be. */
function* board(w, s) {
  const f = s.flags, on = opened(f), wip = on.filter(q => q.at(f) === 1), tips = [[(f.cutdown || f.end) && !f.goose, 'Old Tobble has lost part of a story.'], [f.jumped && !f.speechOn, 'The Mayor has lost forty minutes.'], [f.b2 && !f.towelOn, 'Lady Gallowglass would like a word, and a towel.'], [f.b3 && !f.pen1, 'Somebody in the Trench has a letter to post.'], [f.b3 && !f.nightTold && !f.nightIn, 'Nobody at the Dog-Eared Dog is getting any sleep.'], [f.end && !f.clubOn, 'King Foldwick is not in a book club.']].filter(q => q[0]).map(q => q[1]);
  yield* w.talk(`| [REQUESTS]. ${wip.length ? `You have ${wip.length === 1 ? 'one slip' : wip.length + ' slips'} in the satchel.` : on.length ? 'Nothing outstanding.' : 'The board is mostly pins.'}\n${tips.length ? tips.map(t => '| Pinned up: ' + t).join('\n') : f.gooseDone && on.length === SLIPS.length ? '| There is nothing left on it but a drawing of you, with a goose.' : '| Nothing new today.'}`);
}
