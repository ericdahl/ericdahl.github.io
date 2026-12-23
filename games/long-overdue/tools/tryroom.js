import { plan, drawRoom, tile } from '../src/world/room.js';
import { Screen, col } from '../src/core/gfx.js';
import { Rig, sprite } from '../src/core/raster.js';
import { cast, pose } from '../src/art/people.js';
import { png } from './png.js';
const def = { id: 'try', key: { '.': [0, 'grass'], ':': [0, 'path'], '1': [0.5, 'grass'], '2': [1, 'grass'], '3': [1.5, 'moss'], '~': [-0.3, 'broth'], 's': [1, 'stone'], 'b': [0.25, 'toast'] }, map: [
'333333222222....', '333222222221....', '3322211111......', '322111..........', '2211....:::::...', '221.....:...:...', '211..~~~:~~~:...', '21..~~~~b~~~:...', '1...~~~~b~~~:...', '1....~~~:~~.:sss', '........:...:sss', '::::::::::::::::', '........:.......', '........:.......'] };
let t0 = performance.now();
const p = plan(def), r = drawRoom(def, p, [['tree', 1.5, 1.5], ['tree', 4.5, 2.5], ['cottage', 13.7, 2], ['broccoli', 1.4, 5.5], ['bush', 5, 5], ['lamp', 10.6, 10.6], ['fence', 5.5, 12.6], ['fence', 6.5, 12.6], ['dropbox', 0, 0], ['flowers', 3, 12], ['well', 11, 5.4], ['chair', 14.5, 10], ['post', 7, 10.5]].filter(q => q[0] !== 'dropbox').map(([kind, x, y], i) => ({ kind, x, y, z: tile(p, x, y), o: { seed: i } })));
console.log(r.w, r.h, performance.now() - t0);
const s = new Screen(480, 270); s.room(r, r.ox, r.oy + 14 * 10, 1.3, y => col(0x9cc8d8));
[['wren', 7, 12, 0.5], ['crumb', 9.5, 11.5, 1.57], ['nibs', 6, 11, -0.5], ['tilda', 11, 12, 2], ['marrow', 8.5, 8, 1.2]].forEach(([w, x, y, a]) => { const g = new Rig(); g.at(0, 0, 0, 0, 0, a, () => cast(g, w, pose('walk', 0.2))); const z = tile(p, x, y); s.shadow(x, y, z, 0.3); s.figure(sprite(g.p, 20), x, y, z, { ghost: 1 }); });
s.card(90, 196, 300, 62, { rule: 27 }); s.text('Wren Tally', 100, 203, 0xb8423a); s.para("Excuse me. That book was due back a hundred years ago. I'm going to have to ask you for eleven pence, and possibly the bridge.", 100, 217, 280, 0x2a2438);
png('/tmp/room.png', 480, 270, s.px, 2);
