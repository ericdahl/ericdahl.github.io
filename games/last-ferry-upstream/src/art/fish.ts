// Fish, and the other things that come up on a line. Painted side on, facing left.
import { Art, ctxOf, hash, hex, makeCanvas, ramp } from './px';

export interface FishLook { body: string; belly: string; fin: string; len: number; ht: number; spots?: 'bars' | 'dots' | 'line' | 'scales'; glow?: string; shape?: 'fish' | 'eel' | 'flat' | 'boot' | 'spoon' | 'bones' | 'buttons' | 'kettle' }
const cache = new Map<string, HTMLCanvasElement>();
export function fishPic(id: string, l: FishLook, s = 1): HTMLCanvasElement {
  const k = `${id}${s}`; let c = cache.get(k); if (c) return c;
  const L = l.len, h = l.ht, W = (L + 26) * s, H = (h + 26) * s, a = new Art(W, H, W / 2, H / 2, s), b = ramp(l.body, 6), y = ramp(l.belly, 6), f = ramp(l.fin, 6), dk = hex('#1c1426');
  const tex = (u: number, v: number) => (l.spots === 'bars' ? (Math.sin(u * 0.9) > 0.55 ? -0.2 : 0) : l.spots === 'dots' ? (hash(Math.floor(u / 2.4), Math.floor(v / 2.4), 3) > 0.76 ? -0.26 : 0) : l.spots === 'line' ? (Math.abs(v) < 0.9 ? -0.24 : 0) : l.spots === 'scales' ? ((Math.floor(u / 1.6) + Math.floor(v / 1.6)) % 2 ? 0.12 : -0.05) : 0);
  const eye = (x: number, yy: number) => { a.ell(x, yy, 1.7, 1.7, ramp('#f2ead0'), { line: false }); a.dot(x - 0.2, yy, dk, Math.max(1, Math.round(1.4 * s)), Math.max(1, Math.round(1.4 * s))); };
  switch (l.shape ?? 'fish') {
    case 'eel': for (let i = 0; i <= 22; i++) { const t = i / 22, x = -L / 2 + t * L, q = Math.sin(t * 7) * h * 0.55; a.ell(x, q, 3.4 - t * 1.6, h * (0.34 - t * 0.18), b, { line: i % 6 === 0, tex }); } eye(-L / 2 - 0.4, -1); break;
    case 'flat': a.ell(0, 0, L * 0.42, h * 0.5, b, { tex }); a.poly([[-L * 0.3, -h * 0.35], [0, -h * 0.72], [L * 0.3, -h * 0.35]], f); a.poly([[-L * 0.3, h * 0.35], [0, h * 0.72], [L * 0.3, h * 0.35]], f); a.cap(L * 0.4, 0, L * 0.62, 2, 1.6, 0.6, b); eye(-L * 0.28, -2.4); eye(-L * 0.2, -3.6); break;
    case 'boot': a.cap(6, -9, 5, 6, 5.4, 5, b); a.cap(5, 7, -9, 8, 4.6, 4.4, b); a.poly([[-14, 11], [11, 11], [11, 14], [-14, 14]], ramp('#3a2a28')); a.ell(6, -13, 5.4, 2.2, [dk]); for (let i = 0; i < 4; i++) a.dot(1.4, -5 + i * 3, hex('#d8c8a0'), Math.ceil(3 * s), Math.ceil(s)); break;
    case 'spoon': a.cap(-2, 0, 12, 0, 1, 1, b); a.ell(-7, 0, 6, 4, b); a.ell(-7, 0, 4, 2.4, b, { lift: -0.25, line: false }); break;
    case 'bones': { const w = ramp('#ded6c4', 6); a.cap(-L * 0.24, 0, L * 0.42, 0, 1, 0.8, w); for (let i = 0; i < 8; i++) { const x = -L * 0.18 + i * L * 0.07, r = h * 0.42 * (1 - i * 0.09); a.cap(x, 0, x + 2, -r, 0.8, 0.5, w); a.cap(x, 0, x + 2, r, 0.8, 0.5, w); } a.poly([[-L * 0.5, 1], [-L * 0.36, -h * 0.34], [-L * 0.2, -h * 0.2], [-L * 0.2, h * 0.2], [-L * 0.36, h * 0.3]], w); a.ell(-L * 0.34, -h * 0.08, 1.8, 1.8, [dk]); a.poly([[L * 0.4, 0], [L * 0.52, -h * 0.4], [L * 0.47, 0], [L * 0.52, h * 0.4]], w); break; }
    case 'buttons': for (let i = 0; i < 14; i++) { const t = i * 2.4, r = Math.sqrt(i) * 3.4; a.ell(Math.cos(t) * r, Math.sin(t) * r * 0.7, 2.6, 2.4, ramp(['#c9b27a', '#8a92a8', '#b8483c', '#4a7a8c', '#e6dcc4'][i % 5]!)); for (const q of [-0.6, 0.6]) a.dot(Math.cos(t) * r + q, Math.sin(t) * r * 0.7, dk); } break;
    case 'kettle': a.ell(0, 3, 10, 8, b, { tex: (_u, v) => (Math.abs(v - 5) < 0.8 ? -0.2 : 0) }); a.cap(-9, 2, -15, -4, 2, 1.4, b); a.ell(0, -5, 5, 2, b); a.ell(0, -7.4, 1.4, 1.4, ramp('#c9b27a')); for (let i = 0; i <= 10; i++) { const t = 3.4 + i * 0.25; a.dot(Math.cos(t) * 9, -3 + Math.sin(t) * 10, dk, Math.ceil(1.6 * s), Math.ceil(1.6 * s)); } break;
    default: {
      a.poly([[L * 0.36, 0], [L * 0.56, -h * 0.56], [L * 0.5, 0], [L * 0.56, h * 0.56]], f, { tex: (_u, v) => (Math.floor(v * 1.2 + 40) % 2 ? -0.08 : 0.06) });
      a.poly([[-L * 0.12, -h * 0.4], [L * 0.02, -h * 0.82], [L * 0.24, -h * 0.34]], f); a.poly([[L * 0.08, h * 0.36], [L * 0.2, h * 0.7], [L * 0.28, h * 0.26]], f);
      const top = (u: number) => h * 0.5 * Math.sin(Math.min(1, Math.max(0, (u + L * 0.5) / (L * 0.9))) ** 0.62 * 3.14);
      const pts: [number, number][] = []; for (let i = 0; i <= 14; i++) { const u = -L * 0.5 + L * 0.9 * i / 14; pts.push([u, -Math.max(i === 14 ? h * 0.1 : 0.3, top(u))]); } for (let i = 14; i >= 0; i--) { const u = -L * 0.5 + L * 0.9 * i / 14; pts.push([u, Math.max(i === 14 ? h * 0.1 : 0.3, top(u) * 0.92)]); }
      a.poly(pts, b, { tex: (u, v) => tex(u, v) - v / h * 0.4 }); a.poly(pts, y, { clip: (u, v) => v > h * 0.12 + Math.abs(u) / L * h * 0.2, line: false }); a.poly([[-L * 0.2, h * 0.1], [-L * 0.02, h * 0.4], [-L * 0.06, h * 0.06]], f);
      for (let v = -3; v <= 3; v++) a.dot(-L * 0.24 + Math.abs(v) * 0.5, v * h * 0.09, b[1]!, 1, Math.ceil(h * 0.09 * s)); a.cap(-L * 0.5, h * 0.05, -L * 0.42, h * 0.1, 0.5, 0.4, [dk], { line: false }); eye(-L * 0.36, -h * 0.1);
      if (l.glow) { a.cap(-L * 0.3, -h * 0.4, -L * 0.52, -h * 0.8, 0.5, 0.5, f); a.ell(-L * 0.54, -h * 0.8, 2.2, 2.2, ramp(l.glow), { flat: 0.9 }); }
    }
  }
  a.outline(); c = a.canvas(); cache.set(k, c); return c;
}
const dim = new Map<string, HTMLCanvasElement>();
/** Only the shape of it. */
export function shape(c: HTMLCanvasElement, id: string, col: string): HTMLCanvasElement { const k = id + col + c.width; let s = dim.get(k); if (!s) { s = makeCanvas(c.width, c.height); const g = ctxOf(s); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); dim.set(k, s); } return s; }
