// Let the AI play both sides and take a picture whenever something of a given kind happens.
import { start } from './driver.mjs';
const D = await start();
const { G, app } = D;
const id = process.argv[2] ?? 'market', lv = +(process.argv[3] ?? 6), n = +(process.argv[4] ?? 8);
const m = G.buildMap(G.MAPS[id]);
app.board.setMap(m, G.MAPS[id].sky);
const F = (o) => G.makeFoe(o, lv, 1 + Math.floor(lv / 6), 5);
const free = []; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (!m.block[y * m.w + x] && !['deep', 'void', 'lava'].includes(m.terr[y * m.w + x])) free.push([x, y]);
const near = (cx, cy) => { free.sort((a, b) => Math.abs(a[0] - cx) + Math.abs(a[1] - cy) - Math.abs(b[0] - cx) - Math.abs(b[1] - cy)); return free.shift(); };
const A = (process.env.A ?? 'captain,kindler,lancer,poacher,lampwright').split(','), B = (process.env.B ?? 'vanguard,ranger,kindler,lampwright,cutpurse').split(',');
const us = [];
A.forEach((j, i) => { const [x, y] = near(m.w / 2 + 1, m.h / 2 + 2); us.push(F({ id: `p${i}`, job: j, x, y, dir: 2, team: 0, f: 'penny' })); });
B.forEach((j, i) => { const [x, y] = near(m.w / 2 - 1, m.h / 2 - 3); us.push(F({ id: `e${i}`, ...(G.JOBS?.[j] || !['wolf', 'boar', 'bogmaw', 'wisp', 'harpy', 'bear', 'hollow', 'saint', 'direwolf'].includes(j) ? { job: j } : { beast: j }), x, y, dir: 0, f: 'morcant' })); });
const b = G.createBattle({ map: m, units: us, goal: { t: 'rout' }, protect: [], seed: +(process.env.SEED ?? 4), bag: { salve: 5 }, marks: 200 });
const f = new G.Fight(app, { battle: b, title: m.name, onEnd: (w) => { console.log('won', w); } });
app.show(f);
await D.step(3);
let shots = 0, last = D.log.length, t = 0;
while (shots < n && !b.over && t < 200) {
  await D.step(0.1, 0.05); t += 0.1;
  const fresh = D.log.slice(last); last = D.log.length;
  const k = fresh.find((l) => l.startsWith('fx_') && !['fx_slash', 'fx_pierce'].includes(l)) ?? (process.env.ALL && fresh.find((l) => l === 'crit'));
  if (k) { await D.step(0.12, 0.04); D.shot(`w${shots}`); console.log(shots, k, t.toFixed(1)); shots++; await D.step(0.5, 0.05); last = D.log.length; }
}
