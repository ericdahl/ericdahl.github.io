// Pictures of whole places: node maps.mjs mill:town dam=1,bridge=1
import { load, makeCanvas, save } from './env.mjs';
const A = await load('src/art/index.ts'); A.setCanvasMaker(makeCanvas);
const f = Object.fromEntries((process.argv[3] ?? '').split(',').filter(Boolean).map((s) => { const [k, v] = s.split('='); return [k, isNaN(+v) ? v : +v]; }));
const ids = process.argv[2] === 'all' ? A.allPlaces() : process.argv[2].split(','), k = +(process.argv[4] ?? 1);
const cv = ids.map((id) => { const p = A.build(id, f), v = new A.View(p), c = makeCanvas(p.w * 16, p.h * 16); 
  const acts = [...p.npcs.filter((n) => !n.hidden).map((n) => { const s = (n.still ? A.stilled : A.person)(A.CAST[n.who], n.dir); return { x: n.x * 16 + 8, y: n.y * 16 + 13, img: s.canvas(), ox: s.ox, oy: s.oy }; })];
  v.draw(c.getContext('2d'), 0, 0, c.width, c.height, 2, acts); const g = c.getContext('2d'); for (const q of p.foes) { g.fillStyle = '#f0f'; g.fillRect(q.x * 16 + 4, q.y * 16 + 4, 8, 8); } return c; });
const cols = Math.min(+(process.argv[5] ?? 2), cv.length), W = Math.max(...cv.map((c) => c.width)), H = Math.max(...cv.map((c) => c.height)), o = makeCanvas(W * cols * k, H * Math.ceil(cv.length / cols) * k), g = o.getContext('2d');
cv.forEach((c, i) => g.drawImage(c, (i % cols) * W * k, Math.floor(i / cols) * H * k, c.width * k, c.height * k));
console.log(save('maps', o));
