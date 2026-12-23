// The drawing kit. Everything in the game is painted from simple lit shapes onto small pixel buffers.
export type Ramp = readonly [number, number, number][];

let canvasMaker: (w: number, h: number) => HTMLCanvasElement = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
};
export const setCanvasMaker = (f: typeof canvasMaker) => { canvasMaker = f; };
export const makeCanvas = (w: number, h: number) => canvasMaker(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)));
export const ctxOf = (c: HTMLCanvasElement) => c.getContext('2d') as CanvasRenderingContext2D;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
export const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)]!;

export function hex(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
export const mix = (a: readonly number[], b: readonly number[], t: number): [number, number, number] =>
  [a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t, a[2]! + (b[2]! - a[2]!) * t];

const ramps = new Map<string, Ramp>();
/** Five tones of a colour: shadows lean to violet, lights lean to warm. */
export function ramp(h: string, n = 5): Ramp {
  const key = h + n;
  let r = ramps.get(key);
  if (r) return r;
  const c = hex(h), dark = [36, 22, 58], light = [255, 244, 206];
  const out: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) * 2 - 1;
    out.push(t < 0 ? mix(c, dark, -t * 0.62) : mix(c, light, t * 0.5));
  }
  r = out;
  ramps.set(key, r);
  return r;
}

// ---- noise -----------------------------------------------------------------
export function hash(x: number, y: number, s = 0): number {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263 + (s | 0) * 1274126177;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function noise(x: number, y: number, s = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x: number, y: number, s = 0) => noise(x, y, s) * 0.55 + noise(x * 2.1, y * 2.1, s + 7) * 0.3 + noise(x * 4.3, y * 4.3, s + 13) * 0.15;
export function rng(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const seedOf = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h | 0; };

// ---- shapes ----------------------------------------------------------------
export interface Opt {
  /** Add to the light level, by position. */ tex?: (x: number, y: number) => number;
  clip?: (x: number, y: number) => boolean;
  /** Raise or lower the whole shape. */ lift?: number;
  line?: boolean;
  flat?: number;
  alpha?: number;
  dither?: number;
}
const LX = -0.46, LY = -0.62, LZ = 0.64;

export class Art {
  d: Uint8ClampedArray<ArrayBuffer>;
  private mask: Uint8Array;
  constructor(public w: number, public h: number, public ox = 0, public oy = 0, public s = 1) {
    this.w = Math.ceil(w); this.h = Math.ceil(h);
    this.d = new Uint8ClampedArray(this.w * this.h * 4);
    this.mask = new Uint8Array(this.w * this.h);
  }
  put(x: number, y: number, c: readonly number[], a = 1) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4, d = this.d;
    if (a >= 1 || d[i + 3] === 0) { d[i] = c[0]!; d[i + 1] = c[1]!; d[i + 2] = c[2]!; d[i + 3] = a >= 1 ? 255 : Math.max(d[i + 3]!, a * 255); return; }
    d[i] = d[i]! + (c[0]! - d[i]!) * a; d[i + 1] = d[i + 1]! + (c[1]! - d[i + 1]!) * a; d[i + 2] = d[i + 2]! + (c[2]! - d[i + 2]!) * a;
    d[i + 3] = Math.max(d[i + 3]!, a * 255);
  }
  /** One pixel (or a small block when drawn large) in figure units. */
  dot(x: number, y: number, c: readonly number[], w = 1, h = 1, a = 1) {
    const X = Math.round(this.ox + x * this.s - w / 2), Y = Math.round(this.oy + y * this.s - h / 2);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(X + i, Y + j, c, a);
  }
  rect(x: number, y: number, w: number, h: number, c: readonly number[], a = 1) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.put(i, j, c, a);
  }
  /** The shared painter: `f` gives a normal for every pixel inside the shape. Coordinates are in pixels. */
  shape(x0: number, y0: number, x1: number, y1: number, r: Ramp, f: (x: number, y: number) => readonly [number, number, number] | null, o: Opt = {}) {
    x0 = Math.max(0, Math.floor(x0) - 1); y0 = Math.max(0, Math.floor(y0) - 1);
    x1 = Math.min(this.w - 1, Math.ceil(x1) + 1); y1 = Math.min(this.h - 1, Math.ceil(y1) + 1);
    if (x1 < x0 || y1 < y0) return;
    const m = this.mask, W = this.w, n = r.length, dither = o.dither ?? 0.55;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = y * W + x;
      m[k] = 0;
      const ux = (x + 0.5 - this.ox) / this.s, uy = (y + 0.5 - this.oy) / this.s;
      if (o.clip && !o.clip(ux, uy)) continue;
      const q = f(x + 0.5, y + 0.5);
      if (!q) continue;
      m[k] = 1;
      let l = o.flat ?? (0.46 + 0.56 * (q[0] * LX + q[1] * LY + q[2] * LZ - 0.3));
      l += (o.lift ?? 0) + (o.tex ? o.tex(ux, uy) : 0);
      let i = Math.floor(l * n + bayer(x, y) * dither);
      i = i < 0 ? 0 : i >= n ? n - 1 : i;
      this.put(x, y, r[i]!, o.alpha ?? 1);
    }
    if (o.line === false) return;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = y * W + x;
      if (m[k]) continue;
      if ((x > x0 && m[k - 1]) || (x < x1 && m[k + 1]) || (y > y0 && m[k - W]) || (y < y1 && m[k + W])) {
        const i = k * 4;
        if (this.d[i + 3]! > 128) { this.d[i] = this.d[i]! * 0.55; this.d[i + 1] = this.d[i + 1]! * 0.5; this.d[i + 2] = this.d[i + 2]! * 0.62; }
      }
    }
  }
  ell(cx: number, cy: number, rx: number, ry: number, r: Ramp, o: Opt = {}, rot = 0) {
    const s = this.s, X = this.ox + cx * s, Y = this.oy + cy * s, A = rx * s, B = ry * s, c = Math.cos(rot), q = Math.sin(rot), R = Math.max(A, B);
    this.shape(X - R, Y - R, X + R, Y + R, r, (x, y) => {
      const dx = x - X, dy = y - Y, u = (dx * c + dy * q) / A, v = (-dx * q + dy * c) / B, k = u * u + v * v;
      return k > 1 ? null : [u * c - v * q, u * q + v * c, Math.sqrt(1 - k)];
    }, o);
  }
  cap(x1: number, y1: number, x2: number, y2: number, r1: number, r2: number, r: Ramp, o: Opt = {}) {
    const s = this.s, ax = this.ox + x1 * s, ay = this.oy + y1 * s, bx = this.ox + x2 * s, by = this.oy + y2 * s, ra = r1 * s, rb = r2 * s;
    const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy || 1e-6, R = Math.max(ra, rb);
    this.shape(Math.min(ax, bx) - R, Math.min(ay, by) - R, Math.max(ax, bx) + R, Math.max(ay, by) + R, r, (x, y) => {
      let t = ((x - ax) * vx + (y - ay) * vy) / L; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = x - ax - vx * t, dy = y - ay - vy * t, q = ra + (rb - ra) * t, k = (dx * dx + dy * dy) / (q * q);
      return k > 1 ? null : [dx / q, dy / q, Math.sqrt(1 - k)];
    }, o);
  }
  /** A filled outline, shaded like cloth hung round a pole. */
  poly(pts: readonly (readonly [number, number])[], r: Ramp, o: Opt = {}) {
    const s = this.s, P = pts.map(([x, y]) => [this.ox + x * s, this.oy + y * s] as const);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    let row = -1, xs: number[] = [];
    this.shape(x0, y0, x1, y1, r, (x, y) => {
      if (y !== row) {
        row = y; xs = [];
        for (let i = 0; i < P.length; i++) {
          const a = P[i]!, b = P[(i + 1) % P.length]!;
          if ((a[1] <= y) !== (b[1] <= y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
        }
        xs.sort((p, q) => p - q);
      }
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const l = xs[i]!, h = xs[i + 1]!;
        if (x >= l && x <= h) { const u = h - l < 1 ? 0 : (x - l) / (h - l) * 2 - 1; return [u * 0.85, (y - y0) / (y1 - y0 + 1) * 0.5 - 0.3, Math.sqrt(1 - u * u * 0.7)]; }
      }
      return null;
    }, o);
  }
  /** The dark line round the outside. */
  outline(dark = 0.32, tint: readonly number[] = [24, 14, 40]) {
    const { w, h, d } = this, add: number[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4;
      if (d[k + 3]! > 100) continue;
      let r = 0, g = 0, b = 0, n = 0;
      const see = (i: number) => { if (d[i + 3]! > 100) { r += d[i]!; g += d[i + 1]!; b += d[i + 2]!; n++; } };
      if (x > 0) see(k - 4); if (x < w - 1) see(k + 4); if (y > 0) see(k - w * 4); if (y < h - 1) see(k + w * 4);
      if (n) add.push(k, r / n * dark + tint[0]! * (1 - dark), g / n * dark + tint[1]! * (1 - dark), b / n * dark + tint[2]! * (1 - dark));
    }
    for (let i = 0; i < add.length; i += 4) { const k = add[i]!; d[k] = add[i + 1]!; d[k + 1] = add[i + 2]!; d[k + 2] = add[i + 3]!; d[k + 3] = 255; }
    return this;
  }
  /** Drop anything that is not joined to the bottom edge: broken walls do not float. */
  settle() {
    const { w, h, d } = this, seen = new Uint8Array(w * h), q: number[] = [];
    for (let y = h - 6; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (d[i * 4 + 3]) { seen[i] = 1; q.push(i); } }
    while (q.length) { const i = q.pop()!, x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && d[j * 4 + 3]) { seen[j] = 1; q.push(j); } }
    for (let i = 0; i < w * h; i++) if (!seen[i]) d[i * 4 + 3] = 0;
    return this;
  }
  /** Recolour everything. */
  tint(f: (r: number, g: number, b: number, x: number, y: number) => readonly number[]) {
    const d = this.d;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { const p = i / 4, c = f(d[i]!, d[i + 1]!, d[i + 2]!, p % this.w, (p / this.w) | 0); d[i] = c[0]!; d[i + 1] = c[1]!; d[i + 2] = c[2]!; }
    return this;
  }
  flip() {
    const { w, h, d } = this;
    for (let y = 0; y < h; y++) for (let x = 0; x < w >> 1; x++) {
      const a = (y * w + x) * 4, b = (y * w + w - 1 - x) * 4;
      for (let i = 0; i < 4; i++) { const t = d[a + i]!; d[a + i] = d[b + i]!; d[b + i] = t; }
    }
    return this;
  }
  canvas(): HTMLCanvasElement {
    const c = makeCanvas(this.w, this.h), g = ctxOf(c), im = g.createImageData(this.w, this.h);
    im.data.set(this.d);
    g.putImageData(im, 0, 0);
    return c;
  }
}
export const grey = (a: Art, k = 0.85) => a.tint((r, g, b) => { const l = r * 0.3 + g * 0.55 + b * 0.15; return mix([r, g, b], [l * 0.9 + 18, l * 0.95 + 20, l + 28], k); });
