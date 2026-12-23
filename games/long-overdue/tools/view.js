// A picture of a room from a saved game: node tools/view.js out.png room x y [save] [seconds] [w] [h] [scale]
import fs from 'node:fs';
import { game, step, shot } from './driver.js';
const [out, room, x, y, save = '/tmp/loS/after.json', s = 2, w = 480, h = 270, k = 1] = process.argv.slice(2);
const g = game(Number(w), Number(h)); if (fs.existsSync(save)) { g.mem.set('long-overdue:0', fs.readFileSync(save, 'utf8')); g.load(0); } g.enter(room, 'S'); if (g.field.scene) g.field.scene = null; g.field.staged = false;
for (let i = 0; i < 30; i++) step(g); const f = g.field; if (x && x !== '-') { f.hero.x = Number(x); f.hero.y = Number(y); f.hero.z = f.floor(f.hero.x, f.hero.y, 50); f.trail = []; for (const p of f.pals) Object.assign(p, { x: f.hero.x - 0.8 - p.i * 0.7, y: f.hero.y + 0.5, z: f.hero.z }); f.cam = null; }
f.quiet = 99; f.name = 0; for (let i = 0; i < s * 60; i++) step(g); shot(g, out, Number(k));
