// Makes the icons from the game's own figures. The svg holds the same picture as squares of colour.
import fs from 'node:fs';
import { Rig, sprite } from '../src/core/raster.js';
import { tools } from '../src/art/people.js';
import { png } from './png.js';
const N = 36, px = new Uint32Array(N * N), at = new URL('..', import.meta.url).pathname; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) px[y * N + x] = Math.hypot(x - 17.5, y - 17.5) < 16 ? 0xff5a4fd8 : 0xff868f2f;
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = Math.hypot(x - 17.5, y - 17.5); if (d < 14.4) px[y * N + x] = 0xffd4ecf7; }
const g = new Rig(); g.at(0, 0, 0, 0.35, 0.5, 0.6, () => tools.stamp(g)); const s = sprite(g.p, 17); const X = 18 - (s.w >> 1), Y = 18 - (s.h >> 1); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const c = s.px[y * s.w + x], i = (Y + y) * N + X + x; if (c && X + x >= 0 && X + x < N && Y + y >= 0 && Y + y < N) px[i] = c; }
png(at + 'icon-180.png', N, N, px, 5); png(at + 'icon-512.png', N, N, px, 14);
let r = ''; for (let y = 0; y < N; y++) for (let x = 0; x < N;) { const c = px[y * N + x]; let n = 1; while (x + n < N && px[y * N + x + n] === c) n++; r += `<path fill="#${(c & 255).toString(16).padStart(2, '0')}${(c >> 8 & 255).toString(16).padStart(2, '0')}${(c >> 16 & 255).toString(16).padStart(2, '0')}" d="M${x} ${y}h${n}v1h-${n}z"/>`; x += n; }
fs.writeFileSync(at + 'icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${N} ${N}" shape-rendering="crispEdges">${r}</svg>\n`);
