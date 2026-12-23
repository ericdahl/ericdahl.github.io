// Five places, four ages. The ground stays put; what people did upstream changes what stands on it.
import { M, Place, type EraId } from './map';
import { SEA } from './sea';

export type Flags = Record<string, number | string | undefined>;
/** How much later than the Reed Age each age is, for growing trees. */
const { grass, meadow, dirt, sand, mud, water, shallow, bed, cobble, flag, plank, snow, crop, brick, dark, rug, fall, moss } = M;

export const PLACE_NAMES: Record<string, Partial<Record<EraId, string>>> = {
  town: { reed: 'Reedfoot', bell: 'Osselminster', mill: 'Osselby Mills', quiet: 'What is left of Osselby', sea: 'Osselmouth' },
  strand: { sea: 'The Long Strand' },
  hill: { reed: 'The Ring of Nine', bell: 'The Abbey Hill', mill: 'Crake’s Mill', quiet: 'The Fallen Mill' },
  wood: { reed: 'The Deep Wood', bell: 'The Prior’s Coppice', mill: 'Stumpfield', quiet: 'The Standing Dead' },
  fen: { reed: 'The Wide Fen', bell: 'Eelmarsh', mill: 'The Flats', quiet: 'The Dust' },
  gorge: { reed: 'The Falls of Ossel', bell: 'Hermit’s Leap', mill: 'The Iron Weir', quiet: 'The Foot of the Weir' },
};
export const ERA_NAME: Record<EraId, string> = { reed: 'The Reed Age', bell: 'The Bell Age', mill: 'The Mill Age', quiet: 'The Quiet Age', sea: 'The Sea Age' };
export const ERA_WHEN: Record<EraId, string> = { reed: 'two thousand years upstream', bell: 'eight hundred years upstream', mill: 'home', quiet: 'three hundred years downstream', sea: 'a thousand years downstream, and out' };

const dry = (e: EraId, f: Flags) => e === 'quiet' && !f.dam;
const wet = (e: EraId, f: Flags) => (dry(e, f) ? bed : water);

export function begin(kind: string, e: EraId, w: number, h: number, f: Flags) {
  const p = new Place(`${e}:${kind}`, e, w, h, e === 'quiet' && !f.dam ? snow : grass);
  p.name = PLACE_NAMES[kind]?.[e] ?? '';
  p.theme = e === 'mill' && f.dam ? 'mill2' : e === 'quiet' && f.dam ? 'quiet2' : e;
  p.mood = e === 'reed' ? (f.night ? { mul: '#4f62a8', air: 'rain', fog: '#2c3560', fogA: 0.2 } : f.day ? { mul: '#eef2ff', air: 'motes', clouds: 0.16 } : { mul: '#ffd798', air: 'motes', clouds: 0 })
    : e === 'bell' ? { mul: '#fff0d8', air: 'leaves', clouds: 0.18 }
      : e === 'mill' ? (f.eve ? { mul: '#7f78a8', air: 'soot', fog: '#4a4260', fogA: 0.18 } : f.dam ? { mul: '#fff8ea', air: 'motes', clouds: 0.18 } : { mul: '#d3c4b0', air: 'soot', fog: '#8a7a70', fogA: 0.16 })
        : f.dam ? { mul: '#f4ffee', air: 'motes', clouds: 0.18 } : { mul: '#aab4d0', air: 'ash', fog: '#8f9ab4', fogA: 0.18 };
  if (e === 'sea') { p.theme = 'sea'; p.music = 'sea'; return p; }
  p.music = e === 'quiet' && !f.dam ? 'quiet' : e === 'reed' && f.night ? 'storm' : e;
  return p;
}
const tkind = (f: Flags) => (typeof f.tree === 'string' && f.tree ? f.tree : '');

// ---------------------------------------------------------------------------
function town(e: EraId, f: Flags): Place {
  const p = begin('town', e, 46, 34, f), W = wet(e, f), R: [number, number][] = [[35, -1], [34, 8], [36, 18], [35, 26], [37, 35]];
  p.line(R, 10, e === 'quiet' && !f.dam ? bed : sand).line(R, 7, W);
  if (e !== 'quiet' || f.dam) p.line(R, 8, shallow, [sand]);
  const way = e === 'reed' ? dirt : e === 'bell' ? dirt : e === 'mill' ? cobble : dirt;
  p.line([[-1, 14], [10, 14], [16, 16], [30, 19]], 3, way).line([[16, 34], [16, 26], [18, 17]], 3, way).line([[24, 18], [28, 11], [31, 10]], 3, way);
  p.line([[40, 10], [46, 10]], 3, way);
  p.exit(-1, 12, 1, 5, `${e}:hill`, 43, 21, 1).exit(14, 34, 5, 1, `${e}:fen`, 17, 2, 0).exit(46, 8, 1, 5, `${e}:wood`, 2, 17, 2);
  // the jetty, and the ferry
  p.rect(30, 19, 4, 2, plank); p.block(34, 19, 1, 2);
  p.prop('ferry', 36, 21.4, { b: [1, 1], id: 'ferry' }).spot('ferry', 33, 19, 1, 2, { mark: 'boat' });
  p.spot('boulder', 21, 17, 3, 1);
  if (f.still && !f.eve && !f.night) p.prop('rod', 32.5, 19.1).spot('rod', 32, 18);
  if (e === 'reed') {
    p.rect(30, 9, 10, 3, shallow);
    p.prop('boulder', 22.5, 17.6);
    p.blob(17, 20, 4, 2.4, dirt).prop('fire', 17.5, 21, { id: 'fire' }).light(17.5, 20, 60);
    for (const [x, y, v] of [[8, 11, 0], [14, 10, 1], [21, 10, 2], [8, 22, 3], [26, 26, 1]] as const) p.prop('hut', x, y, { v, b: [3, 2], door: 0.5 });
    p.prop('rack', 12, 19).prop('rack', 23, 24, {}).prop('reedboat', 36, 26, {}).prop('reedboat', 33.6, 16, {}).prop('log', 14.5, 22.4);
    p.npc('esk', 'esk', 28, 17, 0, { hidden: !!f.day }).npc('ibb', 'ibb', 30, 17, 0, { hidden: !!f.day, wander: !f.day });
    p.npc('oda', 'oda', 18, 18, 0).npc('bram', 'bram', 29, 22, 2).npc('weaver', 'reedwoman', 11, 12, 0, { wander: true }).npc('child1', 'child', 13, 24, 0, { wander: true }).npc('trader-r', 'reedman', 20, 12, 0);
    if (!f.oru) p.npc('oru', 'oru', 24, 15, 0);
    if (f.cord) p.prop('cords', 25, 19.4, { n: 7 });
    if (f.pike) p.prop('goldsign', 22.5, 22, {});
    if (!f.night) p.spot('save:rt', 17, 20); else { p.spot('nightspot', 23, 12, 2, 14, { auto: true }); p.npcs = []; p.lights = [{ x: 17.5, y: 20, r: 40, c: '#7f8fd0' }]; }
    p.scatter([['reeds'], ['reeds'], ['fern']], 26, 27, 0, 18, 34, [sand, grass], 1.1).scatter([['tree'], ['tree', { k: 'birch' }], ['fern'], ['bush']], 34, 0, 0, 46, 34);
  }
  if (e === 'bell') {
    p.blob(20, 19, 6, 3.4, cobble).prop('boulder', 22.5, 17.6, { moss: 1 }).prop('cross', 22.5, 16.3, {});
    const H = [[6, 11, 4, 0, 'thatch'], [12, 10, 5, 1, 'thatch'], [21, 10, 4, 2, 'tile'], [6, 21, 4, 3, 'thatch'], [11, 24, 4, 1, 'thatch'], [24, 26, 5, 2, 'thatch']] as const;
    for (const [x, y, w, v, rf] of H) p.prop('house', x, y, { w, v, roof: rf, wall: 'timber', b: [w, 2], chimney: v % 2 ? 1 : -1, lit: 1, gable: v === 2 ? 0.5 : undefined });
    if (f.fever) p.prop('house', 5, 29, { w: 4, v: 5, roof: 'tile', wall: 'timber', b: [4, 2], chimney: 1, lit: 1 }).prop('house', 10.5, 31, { w: 4, v: 2, roof: 'thatch', wall: 'timber', b: [4, 2], lit: 1 }).prop('bunting', 13, 17, { w: 7 });
    // the foundry
    p.prop('house', 28, 15.6, { w: 4, v: 4, roof: 'tile', wall: 'stone', b: [4, 2], chimney: 1, door: 0.3, sign: 'hammer', lit: 1 }).exit(26, 15, 1, 1, 'bell:foundry', 7, 9, 3);
    p.prop('well', 15, 20.6).prop('stall', 17, 24, { c: '#4a7a8c' }).prop('barrel', 20, 24).prop('cart', 9, 17.6).prop('hay', 4, 17.4).prop('sacks', 25.5, 21.6);
    p.npc('wat', 'wat', 29, 12, 2).npc('tibb', 'tibb', 13, 12, 0).npc('stallkeeper', 'farmw', 17, 22, 0).npc('fever1', 'farmer', 7, 23, 0, {}).npc('villager-b', 'farmer', 19, 15, 0, { wander: true }).npc('almoner', 'monk', 24, 20, 0);
    if (f.day) p.prop('shrine', 28.5, 18.6, { n: 6 }).spot('shrine', 28, 18);
    if (f.pike) p.prop('goldsign', 26.5, 11.6, {}); if (f.cat) p.prop('catbowl', 14.6, 11.4, { full: 1 }).prop('catbowl', 5.4, 24.4, {});
    // the bridge
    if (f.bridge) { p.rect(30, 9, 10, 3, flag); for (let x = 30; x < 40; x++) p.prop('railing', x + 0.5, 9.2, { b: [1, 0] }).prop('railing', x + 0.5, 12.6, { b: [1, 0] }); }
    else { p.rect(30, 9, 3, 3, flag).block(33, 9, 1, 3); p.prop('crate', 29.5, 9).prop('heap', 38.5, 9.5, { v: 2 }).prop('block', 32.5, 12, {}); p.rect(38, 9, 2, 3, flag); }
    p.scatter([['tree'], ['tree', { k: 'autumn' }], ['tree', { k: 'birch' }], ['bush']], 26, 0, 0, 46, 34).scatter([['reeds']], 10, 28, 0, 18, 34, [sand], 1.2);
  }
  if (e === 'mill') {
    p.rect(12, 15, 14, 6, cobble).prop('boulder', 22.5, 17.6);
    p.prop('statue', 22.5, 16.4, { k: f.charter ? 'nan' : f.heron ? 'heron' : 'crake' });
    const rows = [[5, 11], [10, 11], [15, 10], [20, 10], [5, 22], [10, 23]] as const;
    rows.forEach(([x, y], i) => p.prop('house', x, y, { w: 5, v: i, roof: f.dam ? 'slate' : 'soot', wall: f.dam ? 'brick' : 'soot', b: [5, 2], chimney: 1, wh: 46, rh: 20, lit: 1, door: 0.25 + (i % 3) * 0.25, sign: i === 2 ? 'letter' : i === 3 ? 'pot' : i === 1 ? 'coin' : undefined }));
    p.exit(14, 9, 1, 0, '', 0, 0, 0).exits.pop();
    if (f.fever) p.prop('house', 5, 30, { w: 5, v: 7, roof: 'slate', wall: 'brick', b: [5, 2], chimney: 1, wh: 46, rh: 20, lit: 1, col: '#a05a48' }).prop('house', 11, 31, { w: 5, v: 8, roof: 'tile', wall: 'brick', b: [5, 2], chimney: 1, wh: 30, rh: 22, lit: 1, sign: 'hammer' }).npc('smith-m', 'handw', 12, 32, 0, { name: 'Dot Brazier' });
    // the ferry house
    p.prop('house', 27, 16, { w: 4, v: 3, roof: 'plank', wall: 'plank', b: [4, 2], chimney: -1, door: 0.7, sign: 'boat', lit: 1, col: '#5f7f80' }).exit(27, 15, 1, 1, 'mill:ferryhouse', 7, 9, 3);
    p.props.filter((q) => q.o.sign === 'letter').forEach(() => p.exit(15, 9, 1, 1, 'mill:post', 7, 9, 3));
    if (f.bridge) { p.rect(30, 9, 10, 3, cobble); for (let x = 30; x < 40; x++) p.prop('railing', x + 0.5, 9.2, { b: [1, 0] }).prop('railing', x + 0.5, 12.6, { b: [1, 0] }); p.npc('toll', 'clerk', 29, 13, 0, { name: 'Bridge clerk' }); }
    if (f.pike) p.prop('goldsign', 24.4, 11.4, {}); if (f.cat) p.prop('catbowl', 18.6, 12.4, { full: 1 }).prop('catbowl', 28.6, 17.3, { c: '#4a8fa8' }).prop('catbowl', 7.5, 12.4, {}); if (f.read) p.prop('board', 7, 17, {}).prop('bench', 5, 18.6);
    if (f.bell) p.prop('planter', 18, 20.5);
    if (f.day) p.prop('shrine', 28.5, 18.6, { n: 6 }).spot('shrine', 28, 18).prop('bunting', 17, 14.4, { w: 8 });
    for (const [x, y] of [[13, 14], [25, 14], [13, 21.4], [25, 22], [6, 16], [28, 22]] as const) p.prop('lamp', x, y, { vane: f.lamps ? 1 : undefined }).light(x, y - 2.4, f.lamps ? 62 : 44, f.lamps ? '#d8fff4' : '#ffb65c', !f.lamps);
    p.prop('postbox', 17.6, 11.4, { id: 'postbox' }).prop('bench', 19, 14.5).prop('barrel', 29.5, 18).prop('crate', 29.5, 23).prop('crate', 28.5, 24);
    if (f.dam) p.prop('barge', 37, 29, {});
    if (!f.dam) p.npc('marl-still', 'marl', 31, 19, 2, { still: true, hidden: !f.still }).npc('marl', 'marl', 31, 19, 1, { hidden: !(f.go1 && !f.still) });
    else p.npc('marl', 'marl', 29, 20, 0);
    if (f.end === 'sing') p.npc('esk-home', 'esk', 31, 20, 2).prop('reedboat', 33.8, 24, {});
    if (f.heron) p.prop('heron', 30.4, 25, {}).prop('nest', 27.5, 14, {});
    if (f.book) p.npc('skip1', 'child', 17, 21, 2, { name: 'Skipping child' }).npc('skip2', 'child', 19, 21, 1, { name: 'Skipping child' });
    p.npc('kit', 'kit', 20, 19, 0, { wander: true }).npc('pym', 'pym', 21, 11, 0).npc('clerk', 'clerk', 10, 12, 0).npc('hand1', 'hand', 15, 18, 2, {}).npc('handw1', 'handw', 16, 18, 1).npc('juno', 'juno', 26, 23, 0);
    if (tkind(f) === 'apple') p.prop('stall', 14, 25.2, { c: '#6f9a45' }).npc('cider', 'farmw', 14, 23, 0, { name: 'Cider seller' }).prop('barrel', 12, 25).prop('barrel', 16.6, 25);
    p.scatter([['tree'], ['bush']], f.dam ? 22 : 12, 0, 0, 46, 34).scatter([['reeds']], 6, 28, 0, 18, 34, [sand], 1.4);
  }
  if (e === 'quiet') {
    const g = !!f.dam, sn = g ? undefined : 1;
    p.prop('boulder', 22.5, 17.6, { moss: g ? 1 : undefined });
    if (f.charter || f.heron) p.prop('statue', 22.5, 16.4, { k: f.charter ? 'nan' : 'heron', c: '#7f8c94' });
    for (const [x, y, v] of [[5, 11, 0], [10, 11, 1], [20, 10, 3], [5, 22, 4], [10, 23, 5]] as const) p.prop('house', x, y, { w: 5, v, roof: 'ash', wall: 'ash', b: [5, 2], wh: 46, rh: 20, ruin: 0.5 + v * 0.1, snow: sn, ivy: g ? 1 : undefined, door: null });
    if (f.fever) p.prop('house', 11, 31, { w: 5, v: 8, roof: 'tile', wall: 'ash', b: [5, 2], chimney: 1, wh: 30, rh: 22, lit: g ? 1 : undefined, snow: sn, sign: 'hammer' });
    p.prop('house', 15, 10, { w: 5, v: 2, roof: 'ash', wall: 'ash', b: [5, 2], wh: 40, rh: 22, snow: sn, sign: 'letter', chimney: 1, lit: f.post ? 1 : undefined, ivy: g ? 1 : undefined }).exit(15, 9, 1, 1, 'quiet:post', 7, 9, 3);
    if (f.post) p.light(15, 8, 50);
    p.prop('postbox', 17.6, 11.4, { old: 1 }).prop('heap', 27, 16, { v: 2 }).prop('heap', 13, 18, { v: 1 });
    for (const [x, y] of [[13, 14], [25, 14], [13, 21.4], [25, 22]] as const) { p.prop('lamp', x, y, f.lamps ? { vane: 1 } : { off: 1 }); if (f.lamps) p.light(x, y - 2.4, 70, '#d8fff4', false); p.spot('lampglass', Math.floor(x), Math.ceil(y) - 1); }
    if (f.day) p.prop('shrine', 28.5, 18.6, { n: 6 }).spot('shrine', 28, 18);
    if (f.bridge) { if (g) { p.rect(30, 9, 10, 3, plank); for (let x = 30; x < 40; x++) p.prop('fence', x + 0.5, 9.2, { b: [1, 0] }).prop('fence', x + 0.5, 12.6, { b: [1, 0] }); } else p.prop('arch', 36, 9, { b: [4, 1] }); } else if (g) p.rect(30, 9, 10, 3, shallow);
    if (f.pike) { if (g) p.prop('goldsign', 24.4, 11.4, {}); else p.prop('bigbones', 35.5, 23.6); } if (f.cat) p.prop('catbowl', 16.8, 11.8, { full: f.post ? 1 : undefined }); if (f.read) p.prop('chalk', 7, 17, {}).spot('chalk', 6, 16, 2, 1);
    if (!g) p.prop('barge', 35, 28, { b: [5, 1] });
    if (g) { p.npc('settler1', 'settler', 18, 20, 0).npc('settler2', 'settlerw', 20, 21, 1).npc('settler3', 'child', 19, 23, 0, { wander: true }).prop('fire', 17.5, 23).prop('cart', 14, 21.5).light(17.5, 22, 50); if (f.orchard) for (const [x, y] of [[27, 27], [24, 29], [28, 31], [21, 28]] as const) p.prop('tree', x, y, { k: 'apple' }); }
    if (f.heron) p.prop('heron', 30.5, 24, { id: 'heron' }).spot('heron', 30, 23);
    p.scatter(g ? [['tree', { k: 'oak' }], ['bush'], ['fern'], ['tree', { k: 'birch' }]] : [['tree'], ['rock'], ['tree']], g ? 28 : 16, 0, 0, 46, 34);
  }
  return p;
}

// ---------------------------------------------------------------------------
function hill(e: EraId, f: Flags): Place {
  const p = begin('hill', e, 46, 38, f), way = e === 'mill' ? cobble : dirt;
  p.raise(6, 3, 34, 24, 1); p.raise(0, 0, 46, 3, 1);
  p.line([[46, 21], [42, 21], [42, 30], [23, 31], [23, 26]], 3, way).line([[23, 24], [23, 20]], 3, way).line([[31, 14], [31, -1]], 3, way);
  p.stairs(22, 27, 3, 1);
  p.exit(46, 19, 1, 5, `${e}:town`, 1, 14, 2).exit(29, -1, 5, 1, `${e}:gorge`, 11, 35, 3);
  if (e === 'reed') {
    p.blob(23, 14, 10, 7.5, meadow).blob(23, 14, 6.4, 4.6, dirt);
    for (let i = 0; i < 9; i++) { const t = -1.57 + i / 9 * 6.283; p.prop('menhir', 23.5 + Math.cos(t) * 8.4, 15.5 + Math.sin(t) * 6, { v: i % 4, lit: f.day ? undefined : 1, crack: f.day && i === 0 ? 1 : undefined }); }
    p.prop('doorway', 12, 9, { b: [2, 1] }).exit(11, 9, 2, 1, 'reed:barrow', 20, 30, 3).block(11, 9, 2, 1, 0);
    p.prop('heap', 9, 9, { c: '#7fa646', v: 1 }).prop('heap', 15, 9, { c: '#7fa646', v: 2 });
    p.spot('ring', 22, 13, 3, 2);
    p.npc('watcher', 'reedwoman', 26, 23, 0);
    p.scatter([['tree'], ['tree', { k: 'birch' }], ['fern'], ['bush']], 46, 0, 0, 46, 38);
  }
  if (e === 'bell') {
    p.prop('abbey', 22, 17, { b: [16, 4], nobell: f.bell ? 1 : undefined, lit: 1 });
    p.rect(20, 17, 12, 4, flag).line([[31, 18], [31, 4]], 2, flag);
    // a wall and a gatehouse shut the front; the back is only a path
    for (let x = 6; x < 40; x++) if (x < 21 || x > 25) p.block(x, 24, 1, 1);
    for (let x = 7; x < 40; x += 1) if (x < 21 || x > 25) p.prop('block', x + 0.5, 25, { b: [1, 1] });
    p.prop('gate', 23.5, 25, { open: f.bell ? 1 : undefined, b: [2, 0] });
    p.block(21, 24, 1, 1).block(25, 24, 1, 1);
    if (!f.bell) p.block(22, 24, 3, 1).spot('gate', 22, 25, 3, 1);
    p.npc('porter', 'monk', 26, 26, 0, { name: 'Brother Porter' });
    p.prop('doorway', 34, 9, { b: [2, 0], shut: undefined }).exit(33, 8, 2, 1, 'bell:undercroft', 6, 26, 3).block(32, 8, 1, 1).block(35, 8, 1, 1).block(33, 7, 2, 1);
    p.prop('heap', 36.4, 9, { c: '#6b8f4c', v: 2 }).prop('heap', 31.6, 9, { c: '#6b8f4c', v: 1, b: [1, 1] });
    for (let i = 0; i < 6; i++) p.prop('grave', 9 + (i % 3) * 2, 20 + Math.floor(i / 3) * 2, { v: i });
    p.rect(33, 13, 6, 7, crop).rect(8, 11, 4, 6, crop);
    p.npc('scribe', 'scribe', 28, 20, 0).npc('gardener', 'monk', 32, 17, 2, { name: 'Brother Gardener' });
    if (f.bell) p.npc('severin', 'severin', 24, 20, 0);
    if (f.heron) p.prop('nest', 12.5, 10, {}).prop('nest', 36, 22, {}).prop('heron', 14, 18, {});
    if (f.bell) p.exit(26, 17, 2, 1, 'bell:nave', 9, 17, 3);
    p.scatter([['tree'], ['tree', { k: 'autumn' }], ['bush']], 34, 0, 0, 46, 38);
  }
  if (e === 'mill') {
    p.prop('mill', 21, 18, { b: [18, 5], lit: 1, open: f.dam ? 1 : undefined, ivy: f.dam ? 1 : undefined });
    p.rect(8, 18, 30, 7, f.dam ? cobble : brick).line([[31, 18], [31, 4]], 3, cobble);
    p.exit(18, 17, 2, 1, 'mill:floor', 20, 27, 3).block(18, 17, 2, 1, 0);
    p.prop('truck', 10, 22).prop('truck', 13, 22).prop('crate', 34, 21).prop('crate', 35, 21).prop('sacks', 36, 22).prop('heap', 9, 25, { c: '#3a3644', v: 2 });
    p.spot('milldoor', 18, 18, 2, 1);
    p.npc('nan', 'nan', 25, 21, 0).npc('hand2', 'hand', 14, 24, 0).npc('hand3', 'handw', 29, 22, 1, { wander: true });
    if (!f.dam && f.quietseen) p.npc('crake', 'crake', 22, 20, 0);
    if (tkind(f) === 'oak') p.prop('greattree', 37, 32, { k: 'oak', age: 2, b: [3, 2] }).spot('greattree', 36, 32, 3, 1);
    for (const [x, y] of [[12, 19.4], [27, 19.4], [20, 30], [36, 30]] as const) p.prop('lamp', x, y, { vane: f.lamps ? 1 : undefined }).light(x, y - 2.4, 46, f.lamps ? '#d8fff4' : '#ffb65c');
    p.scatter([['tree'], ['stump'], ['bush']], f.dam ? 30 : 20, 0, 0, 46, 38);
  }
  if (e === 'quiet') {
    p.prop('mill', 21, 18, { b: [18, 4], ruin: 1, ivy: f.dam ? 1 : undefined });
    p.rect(8, 18, 30, 6, f.dam ? moss : cobble);
    p.prop('gear', 30, 21, { v: 1, c: '#77747f' }).prop('gear', 12, 23, { v: 2, c: '#77747f' }).prop('heap', 26, 22, { v: 2 }).prop('truck', 35, 23);
    p.chest('q-hill', 9, 15);
    if (!f.dam) p.foe('qh1', 'stillfolk', 'stillman', 16, 21).foe('qh2', 'ashmoths', 'moth', 31, 10).foe('qh3', 'stillfolk', 'stillman', 34, 30);
    else p.npc('settler4', 'settler', 24, 21, 0);
    if (tkind(f) === 'oak') p.prop('greattree', 37, 32, { k: 'oak', age: 3, b: [3, 2], dead: f.dam ? undefined : 1 }).spot('greattree', 36, 32, 3, 1);
    p.scatter(f.dam ? [['tree', { k: 'birch' }], ['bush'], ['fern']] : [['tree'], ['rock']], 24, 0, 0, 46, 38);
  }
  return p;
}

// ---------------------------------------------------------------------------
function wood(e: EraId, f: Flags): Place {
  const p = begin('wood', e, 46, 38, f), t = tkind(f), g = !!f.dam;
  p.line([[-1, 17], [10, 18], [18, 22], [24, 20]], 3, dirt).line([[24, 20], [30, 12], [24, 6], [23, -1]], 3, dirt).line([[24, 21], [34, 27], [40, 24]], 2, dirt);
  p.blob(24, 20, 6, 4.4, e === 'quiet' && !g ? snow : grass).blob(24, 20, 2.4, 1.6, dirt);
  p.raiseBlob(38, 8, 7, 5, 1).raiseBlob(8, 32, 7, 4, 1);
  p.exit(-1, 15, 1, 5, `${e}:town`, 44, 10, 1).exit(21, -1, 5, 1, `${e}:gorge`, 33, 35, 3);
  p.spot('glade', 23, 19, 3, 2, { mark: 'glade' });
  if (e === 'reed') {
    if (t) p.prop('sapling', 24.5, 20.5, { k: t, b: [1, 1] });
    p.npc('keeper', 'reedman', 28, 22, 1, { name: 'Seed-keeper' });
    if (!f.heron) p.prop('rack', 38, 22.4).npc('chick', 'child', 39, 24, 0, { name: 'Tam' }).spot('net', 37, 22, 3, 1); else p.prop('heron', 38, 22, {});
    p.chest('r-wood', 41, 26);
    p.foe('rw1', 'boars', 'boar', 14, 12).foe('rw2', 'wisps', 'wisp', 34, 19).foe('rw3', 'boars', 'boar', 28, 31).foe('rw4', 'ticks', 'tick', 18, 7);
    p.scatter([['tree', { k: 'elder', s: 1.3 }], ['tree', { k: 'elder' }], ['tree', { k: 'birch' }], ['fern'], ['fern'], ['pine']], 120, 0, 0, 46, 38, undefined, 1.25);
  }
  if (e === 'bell') {
    if (t) p.prop('greattree', 24.5, 20.6, { k: t, age: 1, b: [3, 2] });
    p.npc('charcoal', 'farmer', 31, 25, 1, { name: 'Charcoal burner' }).prop('heap', 34, 25, { c: '#5a4038', v: 1 }).prop('log', 29, 28.4);
    p.chest('b-wood', 9, 11);
    p.foe('bw1', 'crows', 'crow', 13, 14).foe('bw2', 'imps', 'imp', 28, 9).foe('bw3', 'crows', 'crow', 15, 27);
    p.scatter([['tree'], ['tree', { k: 'autumn' }], ['tree', { k: 'birch' }], ['bush'], ['stump']], 96, 0, 0, 46, 38, undefined, 1.3);
  }
  if (e === 'mill') {
    if (t) p.prop('greattree', 24.5, 20.6, { k: t, age: 2, b: [3, 2], dead: undefined });
    p.prop('truck', 33, 25).prop('log', 30, 24).prop('log', 31, 29).prop('log', 37, 28).prop('cart', 15, 16);
    p.npc('navvy', 'hand', 28, 25, 1, { name: 'Navvy' }).chest('m-wood', 40, 23);
    p.foe('mw1', 'rats', 'rat', 12, 24).foe('mw2', 'eels', 'eel', 33, 14).foe('mw3', 'rats', 'rat', 35, 31);
    p.scatter(g ? [['tree', { k: 'oak' }], ['bush'], ['stump'], ['tree', { k: 'birch' }]] : [['stump'], ['stump'], ['tree'], ['bush']], g ? 50 : 40, 0, 0, 46, 38);
  }
  if (e === 'quiet') {
    if (t) p.prop('greattree', 24.5, 20.6, { k: t, age: 3, b: [3, 2], dead: g ? undefined : 1 });
    p.chest('q-wood', 40, 23);
    if (t === 'willow') p.blob(28, 23, 2.6, 1.6, shallow);
    if (!g) p.foe('qw1', 'ashmoths', 'moth', 14, 13).foe('qw2', 'paper', 'paper', 32, 24).foe('qw3', 'stillfolk', 'stillman', 27, 8);
    p.scatter(g ? [['tree', { k: 'oak' }], ['fern'], ['tree', { k: 'birch' }], ['bush']] : [['tree'], ['tree'], ['tree'], ['rock'], ['stump']], 90, 0, 0, 46, 38, undefined, 1.35);
  }
  return p;
}

// ---------------------------------------------------------------------------
function fen(e: EraId, f: Flags): Place {
  const p = begin('fen', e, 48, 36, f), g = !!f.dam, cut = !!f.drain, W = wet(e, f);
  const pools = [[8, 12, 5, 3], [22, 11, 5, 2.6], [33, 18, 6, 3.6], [12, 23, 6, 3], [25, 27, 6, 3], [40, 28, 5, 4], [40, 9, 5, 3]] as const;
  const filled = e === 'reed' || (e === 'bell' && !cut) || (e === 'mill' && !cut) || (e === 'quiet' && g && !cut);
  p.line([[16, -1], [17, 5], [15, 9], [17, 16], [24, 19], [22, 23], [30, 24], [34, 30]], 3, dirt);
  if (filled) for (const [x, y, rx, ry] of pools) p.blob(x, y, rx + 1, ry + 1, mud, [grass, snow]).blob(x, y, rx, ry, e === 'mill' ? shallow : water, [mud, grass, snow]).blob(x, y, rx, ry, water, [shallow]);
  else if (e === 'quiet' && !g) for (const [x, y, rx, ry] of pools) p.blob(x, y, rx, ry, bed, [snow, grass]);
  p.exit(14, -1, 5, 1, `${e}:town`, 16, 32, 3);
  if (cut && e !== 'reed') {
    p.line([[48, 14], [30, 14], [20, 19], [-1, 20]], 4, e === 'quiet' && !g ? bed : sand).line([[48, 14], [30, 14], [20, 19], [-1, 20]], 3, W);
    p.rect(16, 16, 3, 6, plank); for (const x of [15.8, 19.2]) for (let y = 17; y < 22; y++) void [x, y];
    if (e !== 'quiet') { p.rect(3, 8, 9, 7, crop).rect(24, 21, 12, 5, crop).rect(3, 25, 11, 6, crop).rect(27, 4, 11, 6, crop); p.line([[17, 21], [22, 23]], 3, dirt); }
    else if (g) { p.rect(4, 9, 7, 5, crop).rect(25, 21, 9, 5, crop); p.line([[17, 21], [22, 23]], 3, dirt); }
  }
  if (e === 'reed') {
    p.npc('eeler', 'bram', 19, 15, 0, { name: 'Eel-catcher' }).prop('reedboat', 23, 11.6, {}).chest('r-fen', 34, 31);
    p.foe('rf1', 'skippers', 'skipper', 14, 18).foe('rf2', 'wisps', 'wisp', 28, 22).foe('rf3', 'skippers', 'skipper', 36, 24);
    p.scatter([['reeds'], ['reeds'], ['fern'], ['tree', { k: 'alder' }], ['tree', { k: 'willow' }]], 80, 0, 0, 48, 36, [grass, mud], 1.2);
  }
  if (e === 'bell') {
    p.npc('digger', 'monk', 20, 15, 0, { name: 'Brother Ditcher' }).spot('sluice', 21, 16, 2, 2).prop('peat', 23, 16).prop('peat', 24.4, 16.4).chest('b-fen', 34, 31);
    if (!cut) { p.line([[48, 14], [38, 14]], 3, water).prop('fence', 37, 13).prop('fence', 37, 16); p.foe('bf1', 'leeches', 'leech', 15, 20).foe('bf2', 'leeches', 'leech', 28, 23); } else p.npc('farmer-b', 'farmer', 22, 25, 0).prop('hay', 9, 17);
    p.scatter([['reeds'], ['reeds'], ['tree', { k: 'alder' }], ['bush']], cut ? 24 : 60, 0, 0, 48, 36, [grass, mud], 1.3);
  }
  if (e === 'mill') {
    if (cut) { p.prop('barge', 34, 16, {}).npc('bargee', 'handw', 20, 15, 0, { name: 'Bargewoman' }).prop('hay', 9, 17).prop('hay', 30, 28).npc('farmer-m', 'farmer', 24, 28, 0); p.prop('house', 40, 22, { w: 5, v: 1, roof: 'slate', wall: 'brick', b: [5, 2], chimney: 1 }); }
    else { p.npc('squatter', 'hand', 20, 17, 0, { name: 'Mudlark' }).foe('mf1', 'crabs', 'crab', 14, 14).foe('mf2', 'eels', 'eel', 28, 23); p.prop('heap', 25, 17, { c: '#4a4050', v: 1 }); }
    p.chest('m-fen', 34, 31);
    p.scatter([['reeds'], ['stump'], ['bush'], ['rock']], cut ? 26 : 44, 0, 0, 48, 36, [grass, mud], 1.5);
  }
  if (e === 'quiet') {
    if (!g) p.prop('barge', 34, 15, { b: [5, 1] }).prop('reedboat', 24, 12, {}).foe('qf1', 'paper', 'paper', 15, 13).foe('qf2', 'ashmoths', 'moth', 29, 23).foe('qf3', 'stillfolk', 'stillman', 22, 20);
    p.chest('q-fen', 34, 31);
    if (g) p.npc('settler5', 'settlerw', 21, 24, 0);
    p.scatter(g ? [['reeds'], ['bush'], ['tree', { k: 'willow' }], ['fern']] : [['tree'], ['rock'], ['reeds']], g ? 60 : 30, 0, 0, 48, 36, [grass, mud, snow], 1.4);
  }
  return p;
}

// ---------------------------------------------------------------------------
function gorge(e: EraId, f: Flags): Place {
  const p = begin('gorge', e, 44, 38, f), g = !!f.dam, W = wet(e, f);
  p.raise(0, 0, 44, 12, 2).raise(0, 12, 14, 8, 1).raise(30, 12, 14, 8, 1);
  const R: [number, number][] = [[22, -1], [22, 16], [21, 26], [23, 39]];
  p.line(R, 11, e === 'quiet' && !g ? bed : sand, [grass, snow]).line(R, 9, W);
  // both banks climb to the top of the falls
  p.line([[11, 38], [11, 28], [8, 22]], 3, dirt).line([[33, 38], [33, 28], [36, 22]], 3, dirt).line([[8, 20], [8, 16], [10, 14]], 3, dirt).line([[36, 20], [36, 16], [34, 14]], 3, dirt).line([[10, 11], [10, 6], [17, 6]], 3, dirt).line([[34, 11], [34, 6], [27, 6]], 3, dirt);
  p.stairs(7, 20, 3, 1).stairs(35, 20, 3, 1).stairs(9, 12, 3, 2).stairs(33, 12, 3, 2);
  p.raise(9, 13, 3, 1, 1).raise(33, 13, 3, 1, 1);
  p.exit(9, 38, 5, 1, `${e}:hill`, 31, 2, 0).exit(31, 38, 5, 1, `${e}:wood`, 23, 2, 0);
  for (let x = 17; x < 28; x++) for (let y = 11; y < 20; y++) if (p.face1(x, y) || y === 11) { if (!dry(e, f)) p.set(x, y, fall); }
  const cross = (m: 10 | 11 | 7) => p.rect(17, 5, 11, 3, m);
  if (e === 'reed') {
    cross(shallow);
    for (let i = 0; i < 6; i++) p.prop('menhir', 17.5 + i * 2, 4.8, { v: i % 4, lit: f.day ? undefined : 1 });
    p.spot('weirstones', 20, 5, 4, 2);
    if (f.day) p.npc('esk-up', 'esk', 0, 0, 0, { hidden: true });
    p.foe('rg1', 'ticks', 'tick', 35, 27).foe('rg2', 'boars', 'boar', 10, 27);
    p.chest('r-gorge', 3, 16);
    p.scatter([['tree', { k: 'elder' }], ['pine'], ['fern'], ['rock']], 60, 0, 0, 44, 38);
  }
  if (e === 'bell') {
    cross(plank);
    p.prop('house', 4, 7, { w: 3, v: 1, wall: 'stone', roof: 'moss', b: [3, 2], wh: 22, rh: 20, chimney: 1 }).npc('hermit', 'reedman', 6, 8, 0, { name: 'The hermit' });
    if (!f.cat) p.prop('puss', 12.5, 9.4, { b: [0, 0] }).spot('puss', 12, 8);
    p.foe('bg1', 'crows', 'crow', 34, 26).foe('bg2', 'imps', 'imp', 36, 17).foe('bg3', 'crows', 'crow', 9, 26);
    p.chest('b-gorge', 40, 16);
    p.scatter([['pine'], ['tree', { k: 'birch' }], ['tree', { k: 'autumn' }], ['rock'], ['bush']], 58, 0, 0, 44, 38);
  }
  if (e === 'mill') {
    cross(plank);
    if (!g) { for (let y = 12; y < 20; y++) for (let x = 16; x < 29; x++) p.set(x, y, bed); p.line([[22, 20], [21, 26], [23, 39]], 9, bed).line([[22, 20], [21, 26], [23, 39]], 2, shallow); p.prop('dam', 22.5, 16, { w: 16, h: 118, gates: 1, b: [0, 0] }); p.block(15, 9, 15, 7); p.rect(15, 5, 15, 3, plank); p.block(15, 9, 15, 6); p.npc('engineer', 'hand', 30, 7, 0, { name: 'Dam foreman' }); }
    else { p.prop('dam', 9.6, 12, { w: 6, h: 50, c: '#6a6474', b: [0, 0] }).props.pop(); p.prop('heap', 14.5, 24, { v: 1, c: '#6a6474' }).prop('heap', 29, 25, { v: 2, c: '#6a6474' }).npc('engineer', 'hand', 30, 7, 0, { name: 'Out-of-work foreman' }); }
    p.foe('mg1', 'crabs', 'crab', 35, 26).foe('mg2', 'rats', 'rat', 10, 27);
    p.chest('m-gorge', 40, 16);
    p.prop('truck', 38, 24).prop('crate', 6, 24).prop('crate', 5, 24);
    p.scatter([['stump'], ['rock'], ['tree'], ['pine']], 40, 0, 0, 44, 38);
  }
  if (e === 'quiet') {
    if (!g) {
      for (let y = 8; y < 20; y++) for (let x = 14; x < 31; x++) p.set(x, y, bed);
      p.prop('dam', 22.5, 17, { w: 19, h: 190, c: '#5d6274', b: [0, 0] }); p.block(13, 9, 19, 8); p.rect(13, 5, 19, 3, flag);
      p.prop('doorway', 22.5, 17.6, { b: [0, 0] }).exit(22, 17, 1, 1, 'quiet:damworks', 19, 28, 3).block(22, 17, 1, 1, 0).block(20, 17, 2, 1).block(23, 17, 2, 1);
      p.foe('qg1', 'stillfolk', 'stillman', 21, 27).foe('qg2', 'paper', 'paper', 34, 27).foe('qg3', 'ashmoths', 'moth', 11, 29);
      p.spot('damplate', 24, 18, 2, 1);
      for (let y = 20; y < 38; y++) for (let x = 14; x < 30; x++) if (p.at(x, y) === bed) p.set(x, y, bed);
    } else { cross(plank); p.prop('heap', 14.5, 24, { v: 1 }).prop('heap', 30, 25, { v: 2 }).prop('pillar', 15.5, 22, { broken: 1 }); if (f.heron) p.prop('heron', 16, 27, {}).prop('heron', 28, 30, {}); }
    p.chest('q-gorge', 3, 16);
    p.scatter(g ? [['pine'], ['tree', { k: 'birch' }], ['fern'], ['bush']] : [['tree'], ['rock'], ['pine']], 46, 0, 0, 44, 38);
  }
  return p;
}

// ---- rooms -----------------------------------------------------------------
export function room(id: string, e: EraId, w: number, h: number, floor: typeof plank | typeof flag | typeof brick | typeof dirt, face: string, name: string, f: Flags): Place {
  const p = new Place(id, e, w, h, dark);
  p.theme = e === 'mill' && f.dam ? 'mill2' : e; p.indoor = true; p.face = face; p.name = name; p.raise(0, 0, w, h, 2);
  p.raise(1, 2, w - 2, h - 3, 0).rect(1, 2, w - 2, h - 3, floor);
  p.music = e; p.mood = { mul: '#c9a98c', air: 'motes' };
  return p;
}
/** Open a doorway in the bottom wall that leads out. */
export function wayOut(p: Place, x: number, y: number, to: string, tx: number, ty: number) {
  p.raise(x, y, 2, p.h - y, 0).rect(x, y, 2, p.h - y, p.at(x, y - 1)); p.exit(x, p.h - 1, 2, 1, to, tx, ty, 0);
}
/** Carve floor out of solid ground. */
export function carve(p: Place, floor: 10 | 11 | 14 | 3 | 21 | 4, ...r: [number, number, number, number][]) { for (const [x, y, w, h] of r) p.raise(x, y, w, h, 0).rect(x, y, w, h, floor); }
export function cave(id: string, e: EraId, w: number, h: number, face: string, name: string, mul: string, theme?: string): Place {
  const p = new Place(id, e, w, h, dark);
  p.raise(0, 0, w, h, 2); p.face = face; p.name = name; p.mood = { mul, air: 'motes' }; p.wild = true; p.indoor = true; if (theme) p.theme = theme;
  return p;
}

const ROOMS: Record<string, (f: Flags) => Place> = {
  'mill:ferryhouse': (f) => {
    const p = room('mill:ferryhouse', 'mill', 14, 12, plank, '#6f8a88', 'The Ferry House', f);
    p.rect(5, 5, 4, 3, rug); wayOut(p, 6, 11, 'mill:town', 27, 17);
    p.prop('bed', 2.5, 6.6).prop('bed', 11.5, 6.6).prop('table', 7, 6.4).prop('stove', 4.5, 4.4).prop('shelf', 9, 4.2).prop('barrel', 1.8, 10).light(4.5, 4, 60).light(7, 5, 70);
    if (!f.still && !f.go1) p.npc('marl', 'marl', 9, 7, 1);
    p.spot('bed', 11, 5, 1, 2).spot('reedboat', 8, 4, 2, 1);
    return p;
  },
  'mill:post': (f) => {
    const p = room('mill:post', 'mill', 14, 12, plank, '#8a6a52', 'Osselby Post Office', f);
    wayOut(p, 6, 11, 'mill:town', 15, 10);
    p.prop('counter', 6, 6).prop('counter', 8, 6).prop('shelf', 3, 4.2, { k: 'letters' }).prop('shelf', 11, 4.2, { k: 'letters' }).prop('sacks', 2.4, 9.6).prop('stove', 11.5, 8).light(7, 5, 80).light(11.5, 7.4, 40);
    p.npc('postmistress', 'handw', 7, 4, 0, { name: 'Postmistress' }).spot('postcounter', 5, 6, 4, 1);
    return p;
  },
  'quiet:post': (f) => {
    const p = room('quiet:post', 'quiet', 14, 12, plank, '#6d6a7a', 'Osselby Post Office', f);
    wayOut(p, 6, 11, 'quiet:town', 15, 10); p.mood = { mul: f.post ? '#c2a890' : '#7f8ab0', air: f.post ? 'motes' : 'ash' };
    if (!f.dam) p.music = f.post ? 'ambrose' : 'quiet';
    p.prop('counter', 6, 6).prop('counter', 8, 6).prop('shelf', 3, 4.2, { k: 'letters' }).prop('shelf', 11, 4.2, { k: 'letters' }).prop('letters', 2.4, 9).prop('letters', 4, 10.4).prop('letters', 11, 10);
    if (f.post) { p.prop('stove', 11.5, 8).light(11.5, 7.4, 60).light(7, 5, 80); if (!f.ambrose) p.npc('ambrose', 'ambrose', 7, 4, 0); else if (f.dam) p.npc('settler6', 'settlerw', 7, 4, 0, { name: 'Acting postmistress' }); }
    p.spot('qpostcounter', 5, 6, 4, 1).spot('deadletters', 10, 4, 2, 1);
    return p;
  },
  'bell:foundry': (f) => {
    const p = room('bell:foundry', 'bell', 14, 12, dirt, 'stone', 'Brazier’s Foundry', f);
    wayOut(p, 6, 11, 'bell:town', 26, 16);
    p.prop('boiler', 3.5, 6, { c: '#8a5a4a' }).prop('bell', 9.5, 7, { crack: 1, c: '#a8803c' }).prop('anvil', 6.5, 6).prop('sacks', 12, 10).prop('crate', 1.8, 10).light(3.5, 5, 90, '#ff8a3c').light(9, 5, 50);
    if (!f.hild) p.npc('hild', 'hild', 7, 7, 0); else p.npc('prentice', 'kit', 7, 7, 0, { name: 'Prentice' });
    p.spot('hildbell', 9, 7, 2, 1);
    return p;
  },
  'bell:nave': (f) => {
    const p = room('bell:nave', 'bell', 20, 20, flag, 'stone', 'The Abbey', f);
    wayOut(p, 9, 19, 'bell:hill', 26, 18); p.rect(9, 5, 2, 14, rug); p.music = 'abbey'; p.mood = { mul: '#b9a6b0', air: 'motes' };
    for (const x of [4, 15]) for (const y of [8, 12, 16]) p.prop('pillar', x + 0.5, y);
    p.prop('altar', 10, 5).prop('candles', 7, 5).prop('candles', 13, 5).light(7, 4, 50).light(13, 4, 50).prop('shelf', 3, 4.2).prop('shelf', 17, 4.2);
    p.npc('scribe2', 'monk', 16, 6, 0, { name: 'Brother Chandler' }).spot('record', 2, 4, 2, 1).chest('b-nave', 17, 9);
    for (const x of [6, 14]) p.light(x, 10, 70, '#8fb0ff', false).prop('skylight', x, 11, {});
    return p;
  },
  // ---- under the abbey: ring three bells in the right order
  'bell:undercroft': (f) => {
    const p = cave('bell:undercroft', 'bell', 40, 32, 'stone', 'The Undercroft', '#8d82aa');
    carve(p, flag, [3, 20, 8, 8], [5, 26, 3, 6], [11, 23, 6, 4], [17, 19, 10, 9], [21, 12, 3, 8], [14, 6, 17, 7], [31, 8, 5, 3], [33, 11, 3, 8], [30, 19, 8, 7], [4, 8, 7, 6], [11, 9, 3, 3], [21, 2, 3, 5]);
    p.exit(5, 31, 3, 1, 'bell:hill', 34, 10, 0);
    for (const [x, y] of [[4, 22], [10, 22], [18, 21], [26, 21], [15, 8], [30, 8]] as const) p.prop('candles', x + 0.5, y).light(x + 0.5, y - 1, 56);
    for (const [x, y] of [[19, 24], [25, 24], [17, 10], [27, 10]] as const) p.prop('pillar', x + 0.5, y);
    p.prop('bell', 5.6, 10, { s: 0.9, id: 'b-low', b: [2, 1] }).spot('bell:low', 5, 10, 2, 1).prop('bell', 34, 22, { s: 0.6, b: [1, 1] }).spot('bell:high', 33, 22, 2, 1).prop('bell', 22.5, 24, { s: 0.75, b: [1, 1] }).spot('bell:mid', 22, 24, 1, 1);
    p.spot('bellverse', 13, 24, 3, 1).prop('sign', 14.5, 24.9, { b: [0, 0] });
    if (!f.ucgate) { for (let x = 21; x < 24; x++) p.prop('shut', x + 0.5, 6.2, { k: 'grate', b: [1, 1] }); }
    p.exit(21, 1, 3, 1, 'bell:belfry', 11, 29, 3);
    p.foe('uc1', 'rats2', 'bellrat', 14, 25).foe('uc2', 'imps', 'imp', 22, 16).foe('uc3', 'novices', 'novice', 27, 8).foe('uc4', 'novices', 'novice', 34, 15);
    p.chest('b-uc1', 36, 23).chest('b-uc2', 9, 12);
    p.spot('save:uc', 18, 7, 1, 1, { mark: 'rest' }).prop('fire', 18.5, 8, { b: [0, 0] }).light(18.5, 7, 70); p.block(18, 7);
    p.music = 'under'; p.back = 'crypt'; return p;
  },
  'bell:belfry': (f) => {
    const p = cave('bell:belfry', 'bell', 24, 32, 'stone', 'The Belfry', f.bell ? '#c4bcd8' : '#8f84b0');
    carve(p, plank, [9, 22, 6, 8], [10, 14, 4, 9], [5, 5, 14, 10]);
    p.exit(10, 30, 3, 1, 'bell:undercroft', 22, 4, 0); p.raise(10, 29, 3, 3, 0).rect(10, 29, 3, 3, plank);
    for (const x of [6, 17]) for (const y of [7, 13]) p.prop('pillar', x + 0.5, y);
    if (!f.bell) p.prop('bell', 12, 9, { s: 1.7, up: 12, b: [3, 1] }).foe('ringer', 'ringer', 'ringer', 11, 11, true); else p.prop('bell', 12, 10, { s: 1.7, crack: 1, b: [3, 1] });
    p.light(8, 6, 90, '#9fb8ff', false).light(16, 6, 90, '#9fb8ff', false).light(12, 24, 50);
    p.spot('greatbell', 10, 9, 4, 2); p.music = 'under'; p.back = 'belfry'; return p;
  },
  // ---- under the ring: the same crossing, over and over
  'reed:barrow': (f) => {
    const n = Number(f.tally ?? 0), p = cave('reed:barrow', 'reed', 40, 34, 'rock', 'Under the Ring', '#a08e8a');
    carve(p, dirt, [18, 22, 5, 12], [12, 14, 17, 9], [13, 6, 3, 9], [19, 6, 3, 9], [25, 6, 3, 9]);
    p.exit(18, 33, 5, 1, n ? 'loop:out' : 'reed:hill', 12, 10, 0);
    // three ways on; the right one has one more mark than you have counted
    const right = [1, 2, 0, 1][n] ?? 0;
    const marks = [0, 1, 2].map((i) => (i === right ? n + 1 : [n + 3, n === 0 ? 4 : n][(i + n) % 2]!));
    marks.forEach((m, i) => { const x = 13 + i * 6; p.prop('menhir', x - 0.5 + 0, 15, { v: i, lit: 1 }).spot(`tally:${m}`, x - 1, 14, 1, 1).exit(x, 5, 3, 1, `loop:${i === right ? 'on' : 'back'}`, 20, 30, 3); });
    for (const [x, y] of [[13, 21], [27, 21], [19, 27], [22, 27]] as const) p.prop('lantern', x + 0.5, y).light(x + 0.5, y - 1, 60);
    p.foe(`ba${n}`, n % 2 ? 'ticks2' : 'wisps2', n % 2 ? 'tick' : 'wisp', 20, 17);
    if (n === 1) p.chest('r-bar1', 27, 18); if (n === 3) p.chest('r-bar2', 13, 18);
    if (n === 2) p.prop('fire', 14.5, 18).light(14.5, 17, 60).spot('save:ba', 14, 17, 1, 1, { mark: 'rest' });
    p.spot('barrowverse', 20, 24, 1, 1); p.music = 'under'; p.back = 'barrow'; return p;
  },
  'reed:heart': (f) => {
    const p = cave('reed:heart', 'reed', 24, 26, 'rock', 'The Ninth Stone', f.day ? '#8a90b8' : '#d8a868');
    carve(p, dirt, [9, 17, 5, 9]); p.raiseBlob(11.5, 10, 8.4, 7, 0).blob(11.5, 10, 8.4, 7, dirt); p.exit(9, 25, 5, 1, 'reed:hill', 12, 10, 0);
    p.prop('menhir', 12, 8, { v: 3, lit: f.day ? undefined : 1, crack: f.day ? 1 : undefined }).light(12, 7, 110, f.day ? '#8fa0e0' : '#ffd070', false);
    if (!f.day) p.foe('ninth', 'ninth', 'sunstone', 11, 9, true);
    for (const [x, y] of [[5, 9], [18, 9], [7, 14], [16, 14]] as const) p.prop('lantern', x + 0.5, y);
    p.music = 'under'; p.back = 'barrow'; return p;
  },
  // ---- inside the dead dam
  'quiet:damworks': (f) => {
    const p = cave('quiet:damworks', 'quiet', 42, 32, '#5d6274', 'Inside the Weir', '#8f98b8'), s = Number(f.sluice ?? 0);
    p.mood.air = 'ash';
    carve(p, 14, [18, 22, 6, 10], [6, 18, 30, 5], [6, 8, 6, 11], [30, 8, 6, 11], [18, 8, 6, 8], [12, 9, 6, 3], [24, 9, 6, 3], [18, 2, 6, 7], [2, 19, 4, 3]);
    p.rect(19, 9, 4, 6, M.grate).exit(18, 31, 6, 1, 'quiet:gorge', 22, 19, 0).exit(18, 1, 6, 1, 'quiet:lamproom', 11, 20, 3);
    // three gates, three wheels: each wheel moves two gates
    const g = [!!(s & 1), !!(s & 2), !!(s & 4)];
    [[12, 10], [27, 10], [20, 7]].forEach(([x, y], i) => { if (!g[i]) for (let k = 0; k < (i === 2 ? 6 : 3); k++) p.prop('shut', (i === 2 ? 18 + k : x!) + 0.5, i === 2 ? y! : 10 + k, { k: 'grate', b: [1, 1] }); });
    p.prop('lever', 8.5, 11, { on: s & 1 ? 1 : undefined }).spot('wheel:0', 8, 10).prop('lever', 33.5, 11, { on: s & 2 ? 1 : undefined }).spot('wheel:1', 33, 10).prop('lever', 10.5, 21, { on: s & 4 ? 1 : undefined }).spot('wheel:2', 10, 20);
    for (const [x, y] of [[7, 19], [34, 19], [19, 24], [22, 24], [16, 19], [25, 19]] as const) p.prop('lamp', x + 0.5, y, f.lamps ? { vane: 1 } : { off: 1 }).light(x + 0.5, y - 2, f.lamps ? 74 : 30, f.lamps ? '#d8fff4' : '#7f90c8', false);
    p.prop('gear', 14, 19.6, { v: 1, c: '#77747f' }).prop('gear', 28, 19.6, { v: 2, c: '#77747f' }).prop('boiler', 32.5, 22.6, { c: '#6a6a78', cold: 1 });
    p.foe('dw1', 'stillfolk2', 'stillman', 15, 21).foe('dw2', 'clockticks', 'clocktick', 32, 14).foe('dw3', 'clockticks', 'clocktick', 9, 14).foe('dw4', 'stillfolk2', 'stillman', 20, 11);
    p.chest('q-dw1', 3, 20).chest('q-dw2', 34, 15).spot('plans', 35, 9, 1, 2).prop('shelf', 35, 9.2, { b: [1, 1] });
    p.prop('fire', 27.5, 22, { b: [1, 1] }).light(27.5, 21, 60).spot('save:dw', 27, 21, 1, 1, { mark: 'rest' });
    p.music = 'quietdeep'; p.back = 'dam'; return p;
  },
  'quiet:lamproom': (f) => {
    const p = cave('quiet:lamproom', 'quiet', 24, 24, '#5d6274', 'The Keeper’s Room', '#8590b8');
    p.mood.air = 'ash'; carve(p, 14, [5, 6, 14, 10], [9, 15, 6, 9]); p.exit(9, 23, 6, 1, 'quiet:damworks', 20, 4, 0);
    p.prop('table', 8, 8).prop('shelf', 14, 7.2).prop('stillwall', 12, 7, { b: [1, 1] }).light(12, 6, 90, '#9fe0ff', false);
    if (!f.nobody) p.foe('nobody', 'nobody', 'nobody', 11, 9, true);
    p.spot('keeperdesk', 7, 8, 2, 1); p.music = 'quietdeep'; p.back = 'dam'; return p;
  },
  // ---- Crake's mill
  'mill:floor': (f) => {
    const p = cave('mill:floor', 'mill', 42, 30, 'brick', 'The Weaving Floor', '#a08c86'); p.mood.air = 'soot';
    carve(p, plank, [4, 18, 34, 8], [18, 25, 6, 5], [4, 9, 10, 9], [28, 9, 10, 9], [14, 11, 14, 3], [19, 3, 4, 8]);
    p.exit(18, 29, 6, 1, 'mill:hill', 18, 19, 0).exit(19, 2, 4, 1, 'mill:engine', 14, 20, 3);
    for (let i = 0; i < 5; i++) p.prop('loom', 7 + i * 7, 21, { v: i % 4 }).prop('loom', 7 + i * 7, 25.4, { v: (i + 2) % 4 });
    p.prop('loom', 6, 12, { v: 1 }).prop('loom', 11, 12, { v: 2 }).prop('gear', 31, 12.4, { v: 1 }).prop('gear', 35, 12.4, { v: 2 });
    for (const [x, y] of [[5, 19], [36, 19], [13, 10], [28, 10], [19, 5], [22, 5]] as const) p.light(x + 0.5, y, 60).prop('lantern', x + 0.5, y + 0.2, { b: [0, 0] });
    if (!f.steam && !f.charter) { p.prop('pipe', 16.5, 12, {}).prop('pipe', 20.5, 12, {}).prop('pipe', 24.5, 12, {}); p.spot('steam:0', 16, 11, 1, 3, { auto: true }).spot('steam:1', 24, 11, 1, 3, { auto: true }); p.solid.fill(0, 0, 0); p.block(16, 11, 1, 1, 0).block(20, 11, 1, 1, 0).block(24, 11, 1, 1, 0); }
    if (!f.charter) p.foe('mf-a', 'spiders', 'spider', 10, 23).foe('mf-b', 'spiders', 'spider', 32, 23).foe('mf-c', 'crabs2', 'crab', 9, 15).foe('mf-d', 'crabs2', 'crab', 32, 15); else p.foe('mf-c', 'crabs2', 'crab', 9, 15).npc('hand4', 'hand', 14, 23, 0).npc('hand5', 'handw', 27, 23, 0).npc('hand6', 'handw', 22, 27, 0);
    p.chest('m-mf1', 5, 14).chest('m-mf2', 36, 14).prop('fire', 20.5, 15, { b: [0, 0] }).props.pop();
    p.prop('stove', 37, 24).light(37, 23, 60).spot('save:mf', 36, 23, 2, 1, { mark: 'rest' });
    p.music = 'factory'; p.back = 'factory'; return p;
  },
  'mill:engine': (f) => {
    const p = cave('mill:engine', 'mill', 30, 24, 'brick', 'The Engine House', '#b08a78'); p.mood.air = 'embers';
    carve(p, 14, [4, 6, 22, 11], [12, 16, 6, 8]); p.exit(12, 23, 6, 1, 'mill:floor', 20, 4, 0);
    for (const x of [6, 24]) p.prop('boiler', x, 9.6, {}).light(x, 8, 90, '#ff8a3c');
    p.prop('gear', 10, 8.4, { v: 0 }).prop('gear', 20, 8.4, { v: 1 });
    if (!f.dam) p.foe('engine', 'engine', 'engine', 14, 10, true);
    p.music = 'factory'; p.back = 'factory'; return p;
  },
  // ---- the weir itself, where all the ages leak into one another
  'weir:steps': () => {
    const p = cave('weir:steps', 'reed', 40, 36, 'rock', 'The Headwater', '#a9b8e8', 'weir'); p.indoor = false; p.mood.air = 'motes';
    carve(p, 21, [16, 28, 8, 8], [14, 20, 12, 9], [6, 20, 9, 4], [6, 10, 4, 11], [6, 8, 14, 4], [26, 22, 8, 4], [30, 12, 4, 11], [22, 12, 9, 4], [18, 2, 4, 14]);
    p.exit(16, 35, 8, 1, 'river', 0, 0, 0).exit(18, 1, 4, 1, 'weir:rooms', 20, 31, 3);
    p.line([[12, 36], [12, 26], [3, 18], [3, 0]], 3, water, [dark]).line([[28, 36], [28, 28], [37, 18], [37, 0]], 3, water, [dark]);
    for (const [x, y] of [[15, 21], [24, 21], [7, 9], [31, 13]] as const) p.prop('menhir', x + 0.5, y, { v: 1, lit: 1 }).light(x + 0.5, y - 1, 60, '#8ff0e4', false);
    p.foe('ws1', 'stillhounds', 'hound', 8, 15).foe('ws2', 'echoes', 'echo', 31, 17).foe('ws3', 'stillhounds', 'hound', 20, 9);
    p.chest('w-1', 33, 25).chest('w-2', 6, 10); p.music = 'weir'; p.back = 'weir'; return p;
  },
  'weir:rooms': (f) => {
    const later = !!f.leak, p = cave('weir:rooms', 'reed', 42, 34, 'stone', later ? 'The Weir, later' : 'The Weir, then', later ? '#8f9cc8' : '#e8c89a', later ? 'weir' : 'bell');
    p.mood.air = later ? 'ash' : 'motes';
    carve(p, 10, [16, 26, 10, 8], [4, 18, 34, 9], [4, 6, 12, 8], [8, 13, 3, 6], [24, 6, 14, 8], [31, 13, 3, 6], [18, 2, 4, 9], [15, 8, 10, 3]);
    p.exit(16, 33, 10, 1, 'weir:steps', 20, 4, 0).exit(18, 1, 4, 1, 'weir:hour', 9, 40, 3);
    // a chasm: bridged then, fallen in later. A wall: whole then, but worn away later if the water was let run on it
    p.rect(24, 18, 3, 9, water); if (!later) p.rect(24, 21, 3, 3, plank); 
    if (later && f.washed) p.rect(28, 13, 9, 1, shallow).raise(28, 13, 3, 1, 2);
    if (!(later && f.washed)) for (let k = 0; k < 3; k++) p.prop('shut', 31.5 + k, 15, { k: 'stone', b: [1, 1] });
    // a door: shut then, rotted later
    if (!later) for (let k = 0; k < 3; k++) p.prop('shut', 8.5 + k, 16, { k: 'plank', b: [1, 1] });
    p.prop('lever', 6.5, 9, { on: f.washed ? 1 : undefined }).spot('weirwheel', 6, 8);
    for (const [x, y, i] of [[20, 24, 0], [35, 21, 1], [13, 8, 2], [27, 8, 3]] as const) p.prop('stillwall', x + 0.5, y + 1, { b: [1, 1] }).spot(`leak:${i}`, x, y, 1, 1, { mark: 'leak' }).light(x + 0.5, y, 70, '#8ff0e4', false);
    if (later) p.prop('heap', 14, 25, { v: 1 }).prop('pillar', 6, 21, { broken: 1 }).prop('pillar', 36, 25, { broken: 1 }).prop('tree', 29.5, 21, { k: 'dead' }); else p.prop('pillar', 6, 21).prop('pillar', 36, 25).prop('pillar', 14, 21).prop('candles', 17.5, 20.4).light(17.5, 19, 50);
    if (later) p.foe('wr1', 'echoes', 'echo', 12, 22).foe('wr2', 'stillhounds', 'hound', 33, 24); else p.foe('wr3', 'echoes2', 'echo', 12, 22);
    // the wall across the north room keeps you honest: only later is the far door open
    if (!later) for (let k = 0; k < 4; k++) p.prop('shut', 18.5 + k, 6, { k: 'stone', b: [1, 1] });
    for (let y = 8; y < 11; y++) if (!(later && f.washed)) p.prop('shut', 16.5, y + 1, { k: 'grate', b: [1, 1] });
    p.chest('w-3', 5, 12).chest('w-4', 36, 12).spot('save:wr', 22, 28, 1, 1, { mark: 'rest' }).prop('fire', 22.5, 29, {}).light(22.5, 28, 60);
    p.music = 'weir'; p.back = 'weir'; return p;
  },
  'weir:hour': () => {
    const p = cave('weir:hour', 'reed', 20, 44, 'rock', 'The Kept Hour', '#c8b8d8', 'weir');
    carve(p, 21, [7, 6, 5, 38]); p.raiseBlob(9.5, 8, 7, 5, 0).blob(9.5, 8, 7, 5, moss);
    p.exit(7, 43, 5, 1, 'weir:rooms', 20, 4, 0).exit(7, 3, 5, 1, 'weir:last', 13, 22, 3); p.raise(7, 2, 5, 3, 0).rect(7, 2, 5, 3, moss);
    [36, 29, 22, 15].forEach((y, i) => { p.spot(`hour:${i}`, 7, y, 5, 1, { auto: true }); p.raise(3, y - 3, 4, 4, 0).rect(3, y - 3, 4, 4, meadow).raise(12, y - 3, 4, 4, 0).rect(12, y - 3, 4, 4, meadow); for (let q = 0; q < 4; q++) p.prop('stillwall', 6.5, y - 2 + q, { b: [1, 1] }).prop('stillwall', 12.5, y - 2 + q, { b: [1, 1] }); });
    p.npc('h0a', 'esk', 4, 34, 2, { still: true }).npc('h0b', 'ibb', 14, 34, 1, { still: true }).npc('h1a', 'esk', 4, 27, 3, { still: true }).npc('h1b', 'oda', 14, 27, 1, { still: true }).npc('h2a', 'severin', 4, 20, 2, { still: true }).npc('h2b', 'weirkeeper', 14, 20, 1).npc('h3a', 'crake', 4, 13, 2, { still: true }).npc('h3b', 'weirkeeper', 14, 13, 1);
    p.light(9.5, 8, 120, '#ffe0a0', false).prop('fire', 13.5, 8).spot('save:wh', 13, 7, 1, 1, { mark: 'rest' }).foe('wh1', 'echoes2', 'echo', 9, 11);
    p.music = 'weir'; p.back = 'weir'; return p;
  },
  'weir:last': (f) => {
    const p = cave('weir:last', 'reed', 28, 26, 'rock', 'The Day Before', '#ffd798', 'reed'); p.indoor = false;
    p.raiseBlob(13.5, 13, 11, 9, 0).blob(13.5, 13, 11, 9, grass).line([[13, 26], [13, 18]], 4, dirt); p.raise(11, 21, 5, 5, 0).rect(11, 21, 5, 5, dirt);
    p.exit(11, 25, 5, 1, 'weir:hour', 9, 5, 0); p.blob(13.5, 8, 6, 2.4, water).rect(12, 9, 3, 2, plank);
    if (!f.won) p.foe('esk', 'weirkeeper', 'weirkeeper', 13, 12, true); else p.spot('again', 12, 10, 3, 1);
    p.scatter([['reeds'], ['fern']], 20, 3, 4, 21, 18, [grass], 1.2); p.music = 'reed'; p.back = 'weir'; return p;
  },
};

const names = new Map<string, string>();
/** What a place is called, without painting it. */
export function nameOf(id: string, f: Flags): string { let n = names.get(id); if (n === undefined) { n = build(id, f).name; names.set(id, n); } return n; }
const OUT: Record<string, (e: EraId, f: Flags) => Place> = { town, hill, wood, fen, gorge };
Object.assign(ROOMS, SEA);
export const OUTDOORS = Object.keys(OUT);
export const allPlaces = () => [...OUTDOORS.flatMap((k) => (['reed', 'bell', 'mill', 'quiet'] as EraId[]).map((e) => `${e}:${k}`)), ...Object.keys(ROOMS)];
export function build(id: string, f: Flags): Place {
  const [e, k] = id.split(':') as [EraId, string];
  const p = ROOMS[id] ? ROOMS[id]!(f) : OUT[k]!(e, f);
  if (['wood', 'fen', 'gorge'].includes(k) || (e === 'quiet' && !f.dam && !p.indoor)) p.wild = true;
  if (!p.back) p.back = k;
  // a way north out of a cave is an opening right to the edge
  if (p.indoor || p.id.startsWith('weir')) for (const x of p.exits) if (x.dir === 3 && x.y > 0) { const m = p.at(x.x, x.y + 3); p.raise(x.x, 0, x.w, x.y + 3, 0).rect(x.x, 0, x.w, x.y + 3, m === dark ? flag : m); }
  // a doorway must be open, whatever stands round it
  for (const x of p.exits) for (let j = x.y; j < x.y + x.h; j++) for (let i = x.x; i < x.x + x.w; i++) if (i >= 0 && j >= 0 && i < p.w && j < p.h) p.solid[j * p.w + i] = 0;
  return p;
}
