// The picture the player sees: a pixel buffer with depth, put on the canvas once a frame.
import { V } from './raster.js';
import { each, wide, wrap, LINE } from './font.js';
import { DXY, DZ, UPZ } from '../world/room.js';

export const col = (h, a = 255) => (a << 24 | (h & 255) << 16 | (h >> 8 & 255) << 8 | h >> 16 & 255) >>> 0;
const blend = (d, r, g, b, a) => { const k = 1 - a; return (255 << 24 | ((d >> 16 & 255) * k + b * a) << 16 | ((d >> 8 & 255) * k + g * a) << 8 | ((d & 255) * k + r * a)) >>> 0; };
void V;

export class Screen {
  constructor(w, h) { this.size(w, h); }
  size(w, h) { this.w = w; this.h = h; this.bytes = new Uint8ClampedArray(w * h * 4); this.px = new Uint32Array(this.bytes.buffer); this.z = new Float32Array(w * h); }

  /** The room, seen with its middle point camX, camY (room pixels) at the middle of the screen. */
  room(r, camX, camY, t, sky) {
    const { w, h, px, z } = this, x0 = Math.round(camX - w / 2), y0 = Math.round(camY - h / 2);
    this.r = r; this.x0 = x0; this.y0 = y0; this.hw = r.hw; this.zs = r.zs;
    for (let y = 0; y < h; y++) {
      const Y = y + y0, o = y * w, c = sky ? sky(y / h) : 0xff1e1012;
      if (Y < 0 || Y >= r.h) { px.fill(c, o, o + w); z.fill(-1e9, o, o + w); continue; }
      const a = Math.max(0, -x0), b = Math.min(w, r.w - x0), s = Y * r.w + x0;
      if (a > 0) { px.fill(c, o, o + a); z.fill(-1e9, o, o + a); } if (b < w) { const e = Math.max(b, 0); px.fill(c, o + e, o + w); z.fill(-1e9, o + e, o + w); }
      if (b <= a) continue;
      z.set(r.z.subarray(s + a, s + b), o + a); px.set(r.px.subarray(s + a, s + b), o + a);
      for (let x = a; x < b; x++) if (px[o + x] === 0) px[o + x] = c;
      if (r.fx) for (let x = a; x < b; x++) {
        const f = r.fx[s + x]; if (!f) continue;
        const k = f - 1, u = k & 63, v = k >> 6, q = RIP[((v + t * 9 | 0) & 63) << 6 | (u + t * 5 | 0) & 63] + RIP[((u - t * 7 | 0) & 63) << 6 | (v + 21 + t * 4 | 0) & 63];
        if (q > 1.32) px[o + x] = blend(px[o + x], 255, 255, 250, 0.38); else if (q > 1.16) px[o + x] = blend(px[o + x], 255, 255, 250, 0.14); else if (q < 0.62) px[o + x] = blend(px[o + x], 0, 0, 30, 0.12);
      }
    }
  }
  /** World to screen. */
  at(x, y, z) { return [this.r.ox - this.x0 + (x - y) * this.hw, this.r.oy - this.y0 + (x + y) * this.hw / 2 - z * this.zs]; }
  depth(x, y, z) { return (x + y) * DXY + z * DZ; }

  /** A figure at a world spot. o: mul [r,g,b], flash 0..1 (to white or o.to), alpha, ghost (shows faintly behind things), front (ignores depth). */
  figure(s, x, y, z, o = {}) {
    const [X, Y] = this.at(x, y, z), D = this.depth(x, y, z) + (o.bias ?? 0.02), sx = Math.round(X) - s.ax, sy = Math.round(Y) - s.ay;
    const { w, h, px, z: zb } = this, a = Math.max(0, -sx), b = Math.min(s.w, w - sx), c = Math.max(0, -sy), d = Math.min(s.h, h - sy);
    const m = o.mul, fl = o.flash ?? 0, al = o.alpha ?? 1, to = o.to ?? 0xffffff, plain = (!m || (m[0] === 1 && m[1] === 1 && m[2] === 1)) && !fl && al === 1;
    const tr = to >> 16 & 255, tg = to >> 8 & 255, tb = to & 255;
    for (let j = c; j < d; j++) {
      let i = j * s.w + a, q = (sy + j) * w + sx + a;
      for (let k = a; k < b; k++, i++, q++) {
        const p = s.px[i]; if (!p) continue;
        const dep = s.z[i] + D;
        if (!o.front && dep <= zb[q]) { if (o.ghost && ((k + j) & 1)) px[q] = blend(px[q], 90, 110, 190, 0.42); continue; }
        if (plain) { px[q] = p; zb[q] = dep; continue; }
        let r = p & 255, g = p >> 8 & 255, e = p >> 16 & 255;
        if (m) { r = Math.min(255, r * m[0]); g = Math.min(255, g * m[1]); e = Math.min(255, e * m[2]); }
        if (fl) { r += (tr - r) * fl; g += (tg - g) * fl; e += (tb - e) * fl; }
        if (al < 1) { px[q] = blend(px[q], r, g, e, al); if (al > 0.6) zb[q] = dep; } else { px[q] = (255 << 24 | e << 16 | g << 8 | r) >>> 0; zb[q] = dep; }
      }
    }
  }
  /** A soft round shadow on level ground at height z. */
  shadow(x, y, z, rad, k = 0.42) {
    const [X, Y] = this.at(x, y, z), rx = rad * this.hw * 1.414, ry = rx / 2, D = this.depth(x, y, z), { w, h, px, z: zb } = this, per = 2 * DXY / this.hw;
    for (let j = Math.max(0, Math.ceil(Y - ry)); j <= Math.min(h - 1, Y + ry); j++) { const dy = (j - Y) / ry, d0 = D + (j - Y) * per; for (let i = Math.max(0, Math.ceil(X - rx)); i <= Math.min(w - 1, X + rx); i++) { const dx = (i - X) / rx, e = dx * dx + dy * dy; if (e > 1) continue; const q = j * w + i; if (Math.abs(zb[q] - d0) < 0.16) px[q] = blend(px[q], 20, 14, 40, k * (e > 0.7 ? 0.6 : 1)); } }
  }
  /** A flat ring on the ground. */
  ring(x, y, z, rad, c, a = 1, th = 1.6) {
    const [X, Y] = this.at(x, y, z), rx = rad * this.hw * 1.414; this.hoop(X, Y, rx, rx / 2, c, a, th);
  }
  hoop(X, Y, rx, ry, c, a = 1, th = 1.6) {
    const { w, h, px } = this, r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255, ix = Math.max(0.01, rx - th), iy = Math.max(0.01, ry - th);
    for (let j = Math.max(0, Math.floor(Y - ry)); j <= Math.min(h - 1, Y + ry); j++) for (let i = Math.max(0, Math.floor(X - rx)); i <= Math.min(w - 1, X + rx); i++) { const dx = i - X, dy = j - Y; if (dx * dx / (rx * rx) + dy * dy / (ry * ry) <= 1 && dx * dx / (ix * ix) + dy * dy / (iy * iy) >= 1) px[j * w + i] = blend(px[j * w + i], r, g, b, a); }
  }
  rect(x, y, w, h, c, a = 1) {
    x = Math.round(x); y = Math.round(y); const x1 = Math.min(this.w, Math.round(x + w)), y1 = Math.min(this.h, Math.round(y + h)); x = Math.max(0, x); y = Math.max(0, y); if (x1 <= x) return;
    if (a >= 1) { const v = col(c); for (let j = y; j < y1; j++) this.px.fill(v, j * this.w + x, j * this.w + x1); return; }
    const r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255; for (let j = y; j < y1; j++) for (let i = x; i < x1; i++) { const q = j * this.w + i; this.px[q] = blend(this.px[q], r, g, b, a); }
  }
  dot(x, y, c, a = 1) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) { const q = y * this.w + x; this.px[q] = a >= 1 ? col(c) : blend(this.px[q], c >> 16 & 255, c >> 8 & 255, c & 255, a); } }
  disc(X, Y, r, c, a = 1) { for (let j = Math.ceil(-r); j <= r; j++) { const q = Math.sqrt(r * r - j * j); this.rect(X - q, Y + j, q * 2, 1, c, a); } }
  line(x0, y0, x1, y1, c, a = 1, th = 1) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; th > 1 ? this.rect(x - th / 2, y - th / 2, th, th, c, a) : this.dot(x, y, c, a); } }
  /** Letters. o: k size, a alpha, edge colour, wave (time). */
  text(s, x, y, c = 0x2a2438, o = {}) {
    const k = o.k ?? 1, a = o.a ?? 1; x = Math.round(x); y = Math.round(y);
    if (o.edge !== undefined) { const e = { k, a, wave: o.wave }; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [-1, -1], [1, -1]]) this.text(s, x + i * Math.ceil(k / 2), y + j * Math.ceil(k / 2), o.edge, e); }
    let n = 0;
    return each(s, (g, gx) => { const up = o.wave !== undefined ? Math.round(Math.sin(o.wave * 6 + n * 0.7) * 1.4 * k) : 0; n++; for (let j = 0; j < g.rows.length; j++) for (let i = 0, b = g.rows[j]; b; i++, b >>= 1) if (b & 1) k === 1 ? this.dot(x + gx + i, y + j + up, c, a) : this.rect(x + (gx + i) * k, y + j * k + up, k, k, c, a); }) * k;
  }
  mid(s, x, y, c, o = {}) { return this.text(s, x - wide(s, o.k ?? 1) / 2, y, c, o); }
  right(s, x, y, c, o = {}) { return this.text(s, x - wide(s, o.k ?? 1), y, c, o); }
  para(s, x, y, w, c, o = {}) { const l = wrap(s, w, o.k ?? 1); l.forEach((q, i) => o.mid ? this.mid(q, x + w / 2, y + i * LINE * (o.k ?? 1), c, o) : this.text(q, x, y + i * LINE * (o.k ?? 1), c, o)); return l.length * LINE * (o.k ?? 1); }
  /** A card of thick paper. */
  card(x, y, w, h, o = {}) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); const c = o.c ?? 0xf7ecd4, e = o.e ?? 0x2f2740;
    this.rect(x + 2, y + 3, w, h, 0x120c1c, 0.35); this.rect(x + 1, y, w - 2, h, e); this.rect(x, y + 1, w, h - 2, e); this.rect(x + 1, y + 1, w - 2, h - 2, c);
    this.rect(x + 1, y + h - 3, w - 2, 2, 0xc8ab80, 0.6); this.rect(x + 1, y + 1, w - 2, 1, 0xffffff, 0.8);
    if (o.rule) for (let j = y + o.rule; j < y + h - 5; j += LINE) this.rect(x + 4, j, w - 8, 1, 0x9ab8c8, 0.35);
    if (o.top) { this.rect(x + 1, y + 1, w - 2, 3, o.top); }
  }
  bar(x, y, w, h, f, c, bg = 0x3a3048) { this.rect(x, y, w, h, 0x1c1628); this.rect(x + 1, y + 1, w - 2, h - 2, bg); const q = Math.round((w - 2) * Math.max(0, Math.min(1, f))); this.rect(x + 1, y + 1, q, h - 2, c); if (h > 3) this.rect(x + 1, y + 1, q, 1, 0xffffff, 0.35); }
  /** A finished picture straight on to the screen. */
  pic(s, x, y, o = {}) {
    const X = Math.round(x), Y = Math.round(y), cl = o.clip ?? [0, 0, this.w, this.h], fl = o.flash ?? 0, k = o.k ?? 1;
    for (let j = 0; j < s.h * k; j++) { const yy = Y + j; if (yy < Math.max(0, cl[1]) || yy >= Math.min(this.h, cl[3])) continue; for (let i = 0; i < s.w * k; i++) { const xx = X + (o.flip ? s.w * k - 1 - i : i), p = s.px[(j / k | 0) * s.w + (i / k | 0)]; if (!p || xx < Math.max(0, cl[0]) || xx >= Math.min(this.w, cl[2])) continue; const q = yy * this.w + xx; if (o.dark !== undefined) this.px[q] = blend(this.px[q], 30, 20, 45, o.dark); else this.px[q] = fl ? blend(p, 255, 255, 255, fl) : p; } }
  }
  /** The shape of a sprite as a shadow, blown up. */
  shade(s, x, y, k, a, c = 0x140e24) { for (let j = 0; j < s.h * k; j++) for (let i = 0; i < s.w * k; i++) if (s.px[(j / k | 0) * s.w + (i / k | 0)]) this.dot(x + i, y + j, c, a); }
  /** A far-off picture: only where there is nothing but sky. */
  far(s, x, y) {
    const { w, h, px, z } = this, X = Math.round(x), Y = Math.round(y), a = Math.max(0, -X), b = Math.min(s.w, w - X), c = Math.max(0, -Y), d = Math.min(s.h, h - Y);
    for (let j = c; j < d; j++) for (let i = a, o = j * s.w + a, q = (Y + j) * w + X + a; i < b; i++, o++, q++) if (s.px[o] && z[q] < -1e8) px[q] = s.px[o];
  }
  farDot(x, y, c, a = 1) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h && this.z[y * this.w + x] < -1e8) this.dot(x, y, c, a); }
  /** Night: everything away from the lights sinks into the dark. lights: [x, y, radius] on the screen. */
  night(lights, k, c = [18, 14, 40]) {
    const { w, h, px } = this, on = [], C = [c[2], c[1], c[0]];
    for (let y = 0; y < h; y += 2) { on.length = 0; for (const [a, b, r] of lights) { const dy = (y - b) * 1.7; if (dy < r && dy > -r) on.push(a, dy * dy, 1 / (r * r)); } const n = on.length; for (let x = 0; x < w; x += 2) {
      let m = 1; for (let i = 0; i < n; i += 3) { const dx = x - on[i], d = (dx * dx + on[i + 1]) * on[i + 2]; if (d < m) m = d; } if (m < 1) m = Math.sqrt(m);
      const e = Math.min(1, Math.max(0, (m - 0.45) / 0.55)), q = Math.floor(e * 6 + ((x >> 1) + (y >> 1) & 1) * 0.5) / 6 * k; if (q <= 0) continue; const u = 1 - q;
      for (let j = 0; j < 2 && y + j < h; j++) for (let i = 0; i < 2 && x + i < w; i++) { const o = (y + j) * w + x + i, p = px[o]; px[o] = (255 << 24 | ((p >> 16 & 255) * u + C[0] * q) << 16 | ((p >> 8 & 255) * u + C[1] * q) << 8 | ((p & 255) * u + C[2] * q)) >>> 0; }
    } }
  }
  dim(a, c = 0x120c1c) { this.rect(0, 0, this.w, this.h, c, a); }
}
/** Two octaves of lumps that repeat every 64. */
const RIP = new Float32Array(4096);
{ const r = new Float32Array(256); let n = 7; for (let i = 0; i < 256; i++) { n = (n * 1103515245 + 12345) & 0x7fffffff; r[i] = n / 0x7fffffff; }
  const sm = t => t * t * (3 - 2 * t), at = (x, y, c) => { const s = 64 / c, a = Math.floor(x / s), b = Math.floor(y / s), u = sm(x / s - a), v = sm(y / s - b), g = (i, j) => r[((j % c) * 16 + (i % c)) & 255]; return (g(a, b) * (1 - u) + g(a + 1, b) * u) * (1 - v) + (g(a, b + 1) * (1 - u) + g(a + 1, b + 1) * u) * v; };
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) RIP[y * 64 + x] = at(x, y, 8) * 0.65 + at(x, y, 16) * 0.35; }
export { UPZ };
