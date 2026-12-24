// The fifth age, a thousand years on, where the river stops being one.
import { M, type Place } from './map';
import { begin, carve, cave, room, wayOut, type Flags } from './places';

const { dirt, sand, mud, water, shallow, cobble, flag, plank, dark, grate } = M;
export const TIDE_ROOMS = { entry: [18, 28], east: [34, 27], north: [34, 9], stair: [19, 9], west: [6, 27] } as const;

export const SEA: Record<string, (f: Flags) => Place> = {
  'sea:town': (f) => {
    const p = begin('town', 'sea', 46, 34, f), lit = !!f.light;
    p.mood = { mul: lit ? '#fffaf0' : '#eef4f8', air: 'spray', clouds: 0.16, ...(lit ? {} : { fog: '#c8dce4', fogA: 0.16 }) }; p.music = 'sea';
    p.line([[35, -1], [34, 8], [35, 16]], 10, sand).line([[35, -1], [34, 8], [35, 16]], 7, water).line([[35, -1], [34, 8], [35, 16]], 8, shallow, [sand]);
    p.blob(44, 27, 15, 13, sand).rect(32, 14, 14, 20, sand).blob(45, 27, 13.6, 12, water).rect(34, 15, 12, 19, water).rect(33, 16, 1, 14, shallow);
    p.rect(12, 15, 18, 6, cobble).rect(28, 15, 3, 13, flag).line([[16, 34], [16, 20]], 3, cobble).line([[2, 14], [12, 16]], 3, dirt);
    p.rect(30, 19, 4, 2, plank); p.block(34, 19, 1, 2); p.prop('ferry', 36, 21.4, { b: [1, 1], id: 'ferry' }).spot('ferry', 33, 19, 1, 2, { mark: 'boat' });
    p.prop('rod', 32.5, 19.1).spot('rod', 32, 18);
    p.prop('boulder', 22.5, 17.6, { moss: 1 }).spot('boulder', 21, 17, 3, 1).prop('railing', 20.5, 18.2, { b: [0, 0] }).prop('railing', 24.5, 18.2, { b: [0, 0] });
    const H = [[6, 11, '#4a8fa8', 'white'], [12, 10, '#c8684c', 'white'], [25, 10, '#4a8fa8', 'timber'], [6, 22, '#d9a441', 'white'], [11, 25, '#4a8fa8', 'plank']] as const;
    H.forEach(([x, y, roof, wall], i) => p.prop('house', x, y, { w: 5, v: i, roof, wall, b: [5, 2], chimney: i % 2 ? 1 : -1, wh: 30, rh: 22, lit: 1, door: 0.25 + (i % 3) * 0.25, col: ['#d8dcd4', '#e6d8c0', undefined, '#cfe0dc', '#6f8f98'][i] }));
    // the museum, which has columns, because it has seen a picture
    p.prop('house', 18.5, 11, { w: 6, v: 6, roof: '#7a5a8c', wall: 'stone', b: [6, 2], wh: 34, rh: 22, door: 0.5, col: '#d0c8bc', win: 'arch' }).exit(18, 10, 1, 1, 'sea:museum', 9, 13, 3).prop('pillar', 16.4, 12, {}).prop('pillar', 20.6, 12, {});
    p.prop('stall', 25, 23.4, { c: '#4a8fa8' }).prop('barrel', 27.4, 23.6).prop('crate', 29.6, 26).prop('crate', 28.6, 26.6).prop('net', 7, 18.2).prop('net', 20.5, 24.4).prop('bench', 26.4, 15.4).prop('buoy', 29.6, 16.8, { b: [0, 0] });
    p.prop('sail', 39.5, 19, { b: [0, 0] }).prop('sail', 42, 28, { c: '#4a8fb0', b: [0, 0] }).prop('buoy', 36.6, 26, { b: [0, 0] }).prop('buoy', 43.4, 17, { b: [0, 0] });
    if (f.cord) p.prop('cords', 27, 17.6, { n: 7 }).prop('cords', 11, 21.4, { n: 5 }).prop('cords', 30, 14.4, { n: 6, b: [1, 1] });
    if (f.day) p.prop('bunting', 15, 14.4, { w: 6 }).prop('shrine', 28.5, 18.6, { n: 8, b: [0, 0] }).spot('shrine', 28, 18);
    for (const [x, y] of [[13, 14.6], [24, 14.6], [13, 22], [28.6, 21]] as const) p.prop('lamp', x, y, { vane: f.lamps ? 1 : undefined, off: f.lamps ? undefined : 1 }).light(x, y - 2.4, f.lamps ? 50 : 1, '#d8fff4', false);
    p.npc('sula', 'sula', 29, 23, 0).npc('mudge', 'mudge', 31, 21, 2, {}).npc('jory', 'jory', 20, 20, 0, { wander: true }).npc('salter1', 'salterw', 25, 21, 0, { name: 'Fishwife' }).npc('salter2', 'salter', 9, 15, 0, { wander: true }).npc('salter3', 'salterw', 14, 27, 0);
    if (lit) p.npc('lost1', 'settler', 17, 22, 2, { name: 'Somebody from up the coast' });
    p.exit(14, 34, 5, 1, 'sea:strand', 16, 2, 0);
    p.scatter([['tree', { k: 'willow' }], ['bush'], ['reeds'], ['tree', { k: 'birch' }]], 26, 0, 0, 34, 34).scatter([['reeds'], ['rock']], 8, 27, 26, 7, 8, [sand], 1.6);
    return p;
  },
  'sea:strand': (f) => {
    const p = begin('strand', 'sea', 48, 34, f), lit = !!f.light; p.name = 'The Long Strand';
    p.mood = { mul: lit ? '#fff6e4' : '#dfe8ee', air: 'spray', clouds: 0.18, ...(lit ? {} : { fog: '#b8ccd8', fogA: 0.22 }) }; p.music = 'sea'; p.wild = true;
    p.rect(0, 9, 48, 25, sand).blob(8, 8, 12, 5, sand).blob(34, 9, 9, 4, sand); p.rect(0, 26, 48, 8, water).rect(41, 9, 7, 25, water); for (let x = 0; x < 48; x++) { const d = Math.round(Math.sin(x * 0.5) * 1.2 + 25); for (let y = d; y < 27; y++) p.set(x, y, y < d + 1 ? shallow : water); }
    p.blob(38, 14, 5, 4, sand).blob(12, 18, 3, 1.6, shallow, [sand]).blob(26, 21, 4, 1.7, shallow, [sand]).blob(20, 13, 2.6, 1.3, mud, [sand]).line([[16, -1], [16, 8], [20, 12]], 3, dirt).line([[20, 15], [30, 16], [37, 15]], 2, cobble);
    p.exit(14, -1, 5, 1, 'sea:town', 16, 32, 3);
    p.prop('tower', 38, 13, { b: [4, 2], lit: lit ? 1 : undefined }).exit(37, 12, 2, 1, 'sea:light', 18, 31, 3); if (lit) p.light(38.6, 4, 150, '#ffe9a0', false);
    p.prop('drift', 9, 20, { v: 0 }).prop('drift', 30, 23, { v: 1 }).prop('drift', 23, 17, { v: 2 }).prop('drift', 5, 14, { v: 3 }).prop('net', 13, 12).prop('reedboat', 28, 13, {}).prop('sail', 44, 24, { b: [0, 0], c: '#d9a441' });
    p.spot('strandpile', 8, 20, 2, 1);
    if (!lit) p.foe('ss1', 'gulls', 'gull', 24, 22).foe('ss2', 'urchins', 'urchin', 10, 16).foe('ss3', 'lodgers', 'hermit', 33, 19).foe('ss4', 'prows', 'prow', 28, 18);
    else { p.foe('ss1', 'gulls', 'gull', 24, 22).npc('finder1', 'salter', 11, 21, 1, { name: 'Somebody looking' }).npc('finder2', 'salterw', 29, 21, 0, { name: 'Somebody looking' }).npc('sula2', 'sula', 34, 15, 1); }
    p.chest('s-str1', 3, 18).chest('s-str2', 35, 22);
    p.scatter([['reeds'], ['bush'], ['tree', { k: 'willow' }]], 26, 0, 0, 48, 9).scatter([['rock'], ['reeds'], ['rock']], 13, 0, 11, 40, 13, [sand], 2.4);
    return p;
  },
  'sea:museum': (f) => {
    const p = room('sea:museum', 'sea', 20, 16, flag, 'stone', 'The Osselmouth Museum', f); p.music = 'museum'; p.mood = { mul: '#e0d4cc', air: 'motes' };
    wayOut(p, 9, 15, 'sea:town', 18, 11); p.rect(8, 5, 4, 8, M.rug);
    const shown: [string, Record<string, unknown>][] = [['kettle', {}], ['spoon', {}], [f.bell ? 'bell' : 'boot', f.bell ? { p: { s: 0.5 } } : {}], ['reedboat', {}], [f.tree ? 'sapling' : 'log', f.tree ? { p: { k: f.tree } } : {}], [f.lamps ? 'lantern' : 'candles', {}]];
    shown.forEach(([k, o], i) => { const x = i % 2 ? 15 : 5, y = 6 + Math.floor(i / 2) * 3; p.prop('case', x, y, { k, ...o }).spot(`case:${i}`, x - 1, y - 1, 2, 1).light(x, y - 1.5, 34, '#fff0c8', false); });
    p.prop('statue', 10, 5, { k: f.charter ? 'nan' : f.heron ? 'heron' : 'crake' }).spot('museumstatue', 9, 4, 2, 1);
    p.npc('pell', 'pell', 12, 8, 1).light(10, 4, 80);
    return p;
  },
  // ---- the drowned light: the tide is in or it is out, and either way half the doors are wrong
  'sea:light': (f) => {
    const p = cave('sea:light', 'sea', 42, 34, 'stone', 'The Drowned Light', '#8fb8c8', 'light'), out = !!f.tide;
    carve(p, flag, [13, 23, 11, 11], [29, 21, 10, 11], [30, 5, 9, 9], [14, 4, 10, 11], [2, 21, 8, 11]);
    p.exit(16, 33, 5, 1, 'sea:strand', 37, 14, 0).exit(17, 3, 4, 1, 'sea:lamp', 12, 21, 3);
    const mat = (m: 5 | 6, x: number, y: number, w: number, h: number) => { p.raise(x, y, w, h, 0).rect(x, y, w, h, m); };
    // rafts float when the tide is in; when it goes out they sit at the bottom of a slot too deep to climb out of
    for (const [x, y] of [[24, 25], [24, 7]] as const) { const w = y === 25 ? 5 : 6; mat(out ? mud : water, x, y, w, 4); if (out) { p.block(x, y, w, 4); for (let i = 0; i < w; i++) p.prop('raft', x + i + 0.5, y + 3.8, { b: [0, 0] }); } else p.rect(x, y + 2, w, 2, plank); }
    // culverts: open when the tide is out, full to the roof when it is in
    for (const [x, y, w, h] of [[10, 24, 3, 4], [33, 14, 3, 7]] as const) { mat(out ? mud : water, x, y, w, h); if (out && w === 3 && h === 7) p.rect(34, 14, 1, 7, sand); }
    for (const [i, x, y] of [[0, 15, 25], [1, 36, 24], [2, 32, 8], [3, 16, 7]] as const) p.prop('lever', x + 0.5, y + 1, { on: out ? 1 : undefined }).spot(`tidewheel:${i}`, x, y);
    for (const [x, y] of [[14, 24], [22, 24], [30, 22], [37, 22], [31, 6], [37, 6], [15, 5], [22, 5], [3, 22], [8, 22]] as const) p.prop('lantern', x + 0.5, y + 0.3, { b: [0, 0] }).light(x + 0.5, y, 58, '#8ff0e4', false);
    p.prop('drift', 20.5, 25, { v: 1 }).prop('drift', 31, 30, { v: 2 }).prop('drift', 5, 31, { v: 3 }).prop('drift', 36, 12, { v: 1 }).prop('barrel', 22.5, 31).prop('crate', 14.5, 31).prop('pillar', 16, 12).prop('pillar', 21, 12).prop('net', 6, 23);
    p.foe('sl1', 'lampfish', 'lampfish', 32, 26).foe('sl2', 'lodgers2', 'hermit', 34, 10).foe('sl3', 'prows2', 'prow', 19, 10);
    p.chest('s-l1', 4, 27).chest('s-l2', 37, 28).chest('s-l3', 37, 9).prop('fire', 6.5, 28).light(6.5, 27, 70).spot('save:sl', 6, 27, 1, 1, { mark: 'rest' }).spot('tideverse', 19, 25, 2, 1);
    p.music = 'under'; p.back = 'light'; p.mood.air = 'motes'; return p;
  },
  'sea:lamp': (f) => {
    const p = cave('sea:lamp', 'sea', 26, 24, 'stone', 'The Lamp Room', f.light ? '#fff0d0' : '#7fa0b8', 'light');
    carve(p, flag, [4, 5, 18, 12], [10, 16, 6, 8]); p.exit(10, 23, 6, 1, 'sea:light', 18, 5, 0);
    p.prop('lens', 13, 8, { lit: f.light ? 1 : undefined, b: [2, 1] }).light(13, 6, f.light ? 160 : 50, f.light ? '#ffe9a0' : '#8ff0e4', false).spot('greatlens', 12, 7, 2, 1);
    for (const [x, y, v] of [[6, 8, 0], [20, 8, 1], [6, 14, 2], [20, 14, 3]] as const) if (!f.light) p.prop('drift', x, y, { v }); else if (v < 2) p.prop('crate', x, y);
    if (!f.light) p.foe('letgo', 'letgo', 'letgo', 12, 11, true);
    p.music = f.light ? 'sea' : 'under'; p.back = 'light'; return p;
  },
};
void [shallow, dark, grate];
