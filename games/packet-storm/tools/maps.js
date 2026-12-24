// node tools/maps.js out.png   all sixteen maps side by side
import { make, save } from './pic.js'; import * as F from '../src/draw/field.js'; import * as sim from '../src/sim/sim.js'; import { shift, perksFor } from './bot.js';
F.setMaker(make); const c = make(4 * 380, 4 * 520), g = c.getContext('2d'); const from = +(process.argv[3] || 0), n = +(process.argv[4] || 16);
for (let i = from; i < from + n; i++) { let S = null; const fx = new F.Sparks(); shift({ level: i, skill: 0.7, perks: perksFor(i * 2), watch: s => { for (const e of s.ev) fx.take(e); fx.step(1 / 30); if (s.wave === 4 && s.queue.length < 9 && !S) { S = sim.open(sim.keep(s)); S.fx = Object.assign(new F.Sparks(), { list: [...fx.list] }); } } }); const f = S.fx; delete S.fx; const p = make(360, 500), q = p.getContext('2d'); F.draw(q, S, f, { x: 0, y: 14, k: 1, w: 360, h: 500, dpr: 1, t: 2.2, calm: true }); g.drawImage(p, (i % 4) * 380 + 10, ((i - from) / 4 | 0) * 520 + 10); }
save(c, process.argv[2]);
