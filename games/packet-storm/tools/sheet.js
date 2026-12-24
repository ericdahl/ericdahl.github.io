// node tools/sheet.js out.png   every tower and every kind of traffic, large
import { make, save } from './pic.js'; import * as A from '../src/draw/art.js'; import { cableText } from '../src/draw/type.js'; import { TOWERS } from '../src/data/towers.js'; import { FOES } from '../src/data/foes.js';
const c = make(1500, 1500), g = c.getContext('2d'); g.fillStyle = A.THEMES[0].ground; g.fillRect(0, 0, 1500, 1500); let y = 90;
cableText(g, 'PACKET STORM 0123456789', 30, 20, 40, { color: '#ffc02e', under: '#172a33', underWide: 4 });
for (const k of Object.keys(TOWERS)) { [[1, ''], [2, ''], [3, ''], [3, 'a'], [3, 'b']].forEach(([l, b], i) => { g.save(); g.translate(80 + i * 130, y + 60); g.scale(2.6, 2.6); A.tower(g, k, l, b, { t: 1.3, a: 0.5 }); g.restore(); }); y += 122; }
let i = 0; for (const k of Object.keys(FOES)) { const x = 760 + (i % 5) * 145, yy = 170 + Math.floor(i / 5) * 190; g.save(); g.translate(x, yy); g.scale(2.6, 2.6); A.foe(g, k, FOES[k].size, { t: 1, seed: i }); g.restore(); g.fillStyle = '#172a33'; g.font = '18px sans-serif'; g.textAlign = 'center'; g.fillText(k, x, yy + 80); i++; }
g.save(); g.translate(800, 950); g.scale(3, 3); A.foe(g, 'trojan', 12, { veiled: true }); g.translate(50, 0); A.foe(g, 'zero', 14, { learned: true }); g.translate(50, 0); A.foe(g, 'retry', 10, { again: true }); g.translate(60, 0); A.server(g, 1, 1); g.translate(0, 60); A.server(g, 0.5, 1); g.translate(-70, 0); A.server(g, 0.1, 1); g.restore();
cableText(g, 'ABCDEFGHIJKLM', 700, 1300, 40, { color: '#fbf2dc', under: '#172a33', underWide: 4 }); cableText(g, 'NOPQRSTUVWXYZ', 700, 1370, 40, { color: '#fbf2dc', under: '#172a33', underWide: 4 }); cableText(g, '99.999% +12 3/8 !?', 700, 1440, 34, { color: '#172a33' });
save(c, process.argv[2]);
