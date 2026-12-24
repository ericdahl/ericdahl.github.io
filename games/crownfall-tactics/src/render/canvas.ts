/** Canvas creation goes through here so the shot tools can supply their own in Node. */
export type Ctx = CanvasRenderingContext2D;
let make: (w: number, h: number) => HTMLCanvasElement = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
};
export const setCanvasMaker = (f: typeof make) => { make = f; };
export const newCanvas = (w: number, h: number) => make(w, h);
export function ctxOf(c: HTMLCanvasElement): Ctx {
  const x = c.getContext('2d');
  if (!x) throw new Error('No 2D canvas');
  return x;
}

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };

export type RGB = [number, number, number];
export function rgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const hex = (c: readonly number[]) => `#${c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a: string, b: string, t: number) => { const p = rgb(a), q = rgb(b); return hex([lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)]); };
export const shade = (c: string, f: number) => (f >= 0 ? mix(c, '#fff4dc', f) : mix(c, '#150f1c', -f));

/** Repeatable noise for textures and scenery. */
export function hash2(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Smooth noise that tiles every `p` cells. */
export function noise(x: number, y: number, p: number, s = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = smooth(x - xi), fy = smooth(y - yi);
  const w = (n: number) => ((n % p) + p) % p;
  const a = hash2(w(xi), w(yi), s), b = hash2(w(xi + 1), w(yi), s), c = hash2(w(xi), w(yi + 1), s), d = hash2(w(xi + 1), w(yi + 1), s);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}
