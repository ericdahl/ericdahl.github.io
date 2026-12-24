import { Rig, sprite, camera } from '../src/core/raster.js';
import { png } from './png.js';
import * as P from '../src/art/people.js';
export function sheet(file, items, hw, cw, ch, cols, scale = 2, bg = 0xff6a7a5a) {
  const rows = Math.ceil(items.length / cols), W = cw * cols, H = ch * rows, px = new Uint32Array(W * H).fill(bg);
  items.forEach((f, i) => { const g = new Rig(); f(g); const s = sprite(g.p, hw), x0 = (i % cols) * cw + (cw >> 1) - s.ax, y0 = (i / cols | 0) * ch + ch - 14 - s.ay;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const c = s.px[y * s.w + x], X = x0 + x, Y = y0 + y; if (c >>> 24 && X >= 0 && X < W && Y >= 0 && Y < H) px[Y * W + X] = c; } });
  png(file, W, H, px, scale);
}
if (process.argv[1].endsWith('cast.js')) {
  const t0 = performance.now();
  sheet('/tmp/cast.png', P.CAST.map(w => g => g.at(0, 0, 0, 0, 0, 0.5, () => P.cast(g, w, P.pose('idle', 0.1)))), 26, 70, 84, 9, 2);
  console.log(P.CAST.length, performance.now() - t0);
  const ps = ['walk', 'jump', 'windup', 'strike', 'cast', 'hurt', 'block', 'ko', 'win', 'sit', 'read'];
  sheet('/tmp/poses.png', ['wren', 'crumb', 'nibs', 'marrow', 'tilda'].flatMap(w => ps.map((n, i) => g => g.at(0, 0, 0, 0, 0, i * 0.785, () => P.cast(g, w, P.pose(n, 0.6))))), 26, 78, 84, 11, 2);
}
