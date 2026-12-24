// Draws a place: the ground, what stands on it, who walks about, the light and the weather.
import { ctxOf, makeCanvas, noise } from '../art/px';
import { paintGround } from '../art/ground';
import { prop, type Sprite } from '../art/props';
import { puff } from '../art/tiny';
import { M, T, type Place } from '../world/map';

export interface Actor { x: number; y: number; img: HTMLCanvasElement; ox: number; oy: number; lift?: number; alpha?: number; shadow?: number }
const FLAT = new Set(['bunting', 'skylight']);
/** How far the top of a thing leans in the wind, in pixels. */
const LEAN: Record<string, number> = { tree: 1.5, greattree: 1.8, pine: 1.3, sapling: 0.8, sail: 1 };
const NOSHADOW = new Set(['bunting', 'skylight', 'ferry', 'reedboat', 'barge', 'letters', 'railing']);
let glowTex: HTMLCanvasElement | null = null;
function glow() {
  if (glowTex) return glowTex;
  const c = makeCanvas(64, 64), g = ctxOf(c), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return (glowTex = c);
}
const tinted = new Map<string, HTMLCanvasElement>();
export function glowOf(col: string) {
  let c = tinted.get(col);
  if (!c) { c = makeCanvas(64, 64); const g = ctxOf(c); g.drawImage(glow(), 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, 64, 64); tinted.set(col, c); }
  return c;
}
let shadowTex: HTMLCanvasElement | null = null;
export function shadow() {
  if (!shadowTex) { shadowTex = makeCanvas(32, 16); const g = ctxOf(shadowTex); for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) { const d = ((x - 15.5) / 16) ** 2 + ((y - 7.5) / 8) ** 2; if (d < 1) { g.fillStyle = `rgba(24,16,44,${d < 0.7 ? 0.38 : 0.2})`; g.fillRect(x, y, 1, 1); } } }
  return shadowTex;
}

export class View {
  ground: HTMLCanvasElement;
  things: { s: Sprite; x: number; y: number; id?: string; kind: string; sway: number }[];
  private glints: number[] = [];
  private stacks: { x: number; y: number; k: number; soot: boolean }[] = [];
  private lightBuf: HTMLCanvasElement | null = null;
  constructor(public p: Place) {
    this.ground = paintGround(p);
    const g = ctxOf(this.ground);
    this.things = p.props.map((q) => ({ s: prop(q.kind, q.o, p.theme), x: Math.round(q.x * T), y: Math.round(q.y * T), id: q.id, kind: q.kind, sway: q.kind === 'reeds' || q.kind === 'fern' || q.kind === 'bunting' ? 1 : 0 }));
    g.imageSmoothingEnabled = false;
    for (const t of this.things) if (!NOSHADOW.has(t.kind)) { const [rx, ry] = t.s.sh ?? [t.s.c.width * 0.46, 7]; g.drawImage(shadow(), t.x - rx + 3, t.y - ry, rx * 2 + 4, ry * 2); }
    this.things.sort((a, b) => a.y - b.y);
    // smoke, where somebody is home
    for (const q of p.props) {
      const o = q.o, x = Math.round(q.x * T), y = Math.round(q.y * T), n = (k: string, d: number) => (typeof o[k] === 'number' ? o[k] as number : d);
      if (q.kind === 'house' && o.chimney && o.lit && !o.ruin) { const W = n('w', 4) * 16; this.stacks.push({ x: x + (n('chimney', 1) > 0 ? W / 2 - 14 : 14 - W / 2), y: y - n('stilt', 0) - n('wh', 26) - n('rh', 30) - 11, k: 1, soot: p.theme === 'mill' }); }
      else if (q.kind === 'mill' && !o.ruin && !o.open) for (const c of [-97, -55]) this.stacks.push({ x: x + c, y: y - 194, k: 2.6, soot: true });
      else if (q.kind === 'fire' && !o.out) this.stacks.push({ x, y: y - 16, k: 0.6, soot: false });
    }
    for (let i = 0; i < p.w * p.h; i++) if (p.mat[i] === M.water || p.mat[i] === M.shallow || p.mat[i] === M.fall) this.glints.push(i);
  }
  /** Swap one thing's picture (a chest that opens). */
  redo(id: string, kind: string, o: Record<string, unknown>) { for (const t of this.things) if (t.id === id) t.s = prop(kind, o, this.p.theme); }

  draw(g: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, t: number, actors: Actor[] = [], light = true, under?: () => void) {
    cx = Math.round(cx); cy = Math.round(cy);
    g.imageSmoothingEnabled = false;
    g.fillStyle = this.p.indoor ? '#120e1c' : '#1a1426'; g.fillRect(0, 0, w, h);
    g.drawImage(this.ground, -cx, -cy);
    const p = this.p;
    // moving water
    for (const i of this.glints) {
      const x = (i % p.w) * T - cx, y = Math.floor(i / p.w) * T - cy;
      if (x < -T || y < -T || x > w || y > h) continue;
      const m = p.mat[i]!;
      if (m === M.fall) { for (let k = 0; k < 4; k++) { const q = (t * 90 + noise(i, k) * 64 + k * 16) % 32; g.fillStyle = k % 2 ? 'rgba(235,250,255,0.55)' : 'rgba(190,230,240,0.4)'; if (q < 16) g.fillRect(x + ((i * 7 + k * 5) % 15), y + Math.floor(q), 1, 6); } continue; }
      const ph = noise(i, 3) * 9, a = (t * 0.55 + ph) % 3;
      if (a < 1) { g.fillStyle = `rgba(235,250,255,${0.42 * Math.sin(a * Math.PI)})`; const ox = Math.floor(noise(i, 9) * 9), oy = Math.floor(noise(i, 5) * 11 + a * 5); g.fillRect(x + ox, y + oy, 5, 1); g.fillRect(x + ox + 2, y + oy + 1, 5, 1); }
    }
    under?.();
    // everything that stands up, from the back forward
    const list: { y: number; f: () => void }[] = [];
    for (const q of this.things) {
      const x = q.x - q.s.ox - cx, y = q.y - q.s.oy - cy;
      if (x > w || y > h || x + q.s.c.width < 0 || y + q.s.c.height < 0) continue;
      list.push({ y: q.y + (FLAT.has(q.kind) ? 40 : 0), f: () => { const lean = LEAN[q.kind]; if (lean) { this.leaning(g, q.s.c, x, y, Math.sin(t * 1.05 + q.x * 0.021 + q.y * 0.013) * lean * (0.65 + 0.35 * Math.sin(t * 0.31 + q.x * 0.008))); return; } const s = q.sway ? Math.round(Math.sin(t * 1.6 + q.x * 0.3) * 0.6) : 0; g.drawImage(q.s.c, x + s, y + (q.id === 'ferry' ? Math.round(Math.sin(t * 1.3) * 1) : 0)); } });
    }
    for (const a of actors) {
      const x = Math.round(a.x - a.ox - cx), y = Math.round(a.y - a.oy - cy);
      if (x > w || y > h || x + a.img.width < 0 || y + a.img.height < 0) continue;
      list.push({ y: a.y, f: () => { if (a.shadow !== 0) { const r = a.shadow ?? 7; g.drawImage(shadow(), Math.round(a.x - cx - r), Math.round(a.y - cy - 4), r * 2, 7); } if (a.alpha !== undefined) g.globalAlpha = a.alpha; g.drawImage(a.img, x, y - Math.round(a.lift ?? 0)); g.globalAlpha = 1; } });
    }
    list.sort((a, b) => a.y - b.y);
    for (const q of list) q.f();
    for (const s of this.stacks) { const X = s.x - cx, Y = s.y - cy; if (X < -90 || X > w + 90 || Y < -20 || Y > h + 130) continue; const n = s.k > 2 ? 9 : 6; for (let i = 0; i < n; i++) { const a = (t * 0.16 + i / n + noise(s.x, i) * 0.06) % 1, r = Math.round((1.8 + a * 5) * Math.min(s.k, 2)); g.globalAlpha = Math.sin(Math.min(1, a * 5) * 1.57) * (1 - a) * (s.soot ? 0.9 : 0.85); g.drawImage(puff(r, s.soot ? '#3a3444' : '#e6e2e6'), Math.round(X + a * a * 34 * s.k + Math.sin(t * 0.8 + i * 2 + s.x) * 2 * a - r), Math.round(Y - a * 40 * Math.min(1.8, s.k) - r)); } g.globalAlpha = 1; }
    if (light) this.light(g, cx, cy, w, h, t);
  }
  /** Draw something with its feet still and its head in the wind. */
  private leaning(g: CanvasRenderingContext2D, c: HTMLCanvasElement, x: number, y: number, s: number) {
    const w = c.width, h = c.height, a = Math.floor(h * 0.3), b = Math.floor(h * 0.56), d = Math.floor(h * 0.74), s1 = Math.round(s), s2 = Math.round(s * 0.6), s3 = Math.round(s * 0.3);
    if (!s1) { g.drawImage(c, x, y); return; }
    g.drawImage(c, 0, 0, w, a, x + s1, y, w, a); g.drawImage(c, 0, a, w, b - a, x + s2, y + a, w, b - a); g.drawImage(c, 0, b, w, d - b, x + s3, y + b, w, d - b); g.drawImage(c, 0, d, w, h - d, x, y + d, w, h - d);
  }
  light(g: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, t: number) {
    const m = this.p.mood;
    if (m.clouds) { g.globalAlpha = m.clouds * 1.5; for (let i = 0; i < 6; i++) { const x = ((((i * 311 + t * 9 - cx) % 1400) + 1400) % 1400) - 300, y = ((i * 173) % 620) - 60 - cy; g.drawImage(glowOf('#1c1638'), x, y, 260, 100); g.drawImage(glowOf('#1c1638'), x + 90, y + 34, 220, 90); } g.globalAlpha = 1; }
    if (m.mul !== '#ffffff' || this.p.lights.length) {
      if (!this.lightBuf || this.lightBuf.width !== Math.ceil(w) || this.lightBuf.height !== Math.ceil(h)) this.lightBuf = makeCanvas(w, h);
      const l = ctxOf(this.lightBuf);
      l.globalCompositeOperation = 'source-over'; l.fillStyle = m.mul; l.fillRect(0, 0, w, h);
      l.globalCompositeOperation = 'lighter'; l.imageSmoothingEnabled = true;
      for (const q of this.p.lights) { const f = q.flick ? 1 + Math.sin(t * 7 + q.x * 3) * 0.03 + Math.sin(t * 13 + q.y) * 0.02 : 1, r = q.r * f, x = q.x * T - cx, y = q.y * T - cy; if (x + r < 0 || y + r < 0 || x - r > w || y - r > h) continue; l.globalAlpha = 0.6; l.drawImage(glowOf(q.c), x - r, y - r, r * 2, r * 2); l.globalAlpha = 1; }
      g.globalCompositeOperation = 'multiply'; g.drawImage(this.lightBuf, 0, 0); g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.16; for (const q of this.p.lights) { const r = q.r * 0.5, x = q.x * T - cx, y = q.y * T - cy; if (x + r < 0 || y + r < 0 || x - r > w || y - r > h) continue; g.drawImage(glowOf(q.c), x - r, y - r, r * 2, r * 2); } g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    if (m.fog && m.fogA) { g.fillStyle = m.fog; for (let i = 0; i < 4; i++) { g.globalAlpha = m.fogA * (0.5 + i * 0.18); const y = h * (0.1 + i * 0.26) + Math.sin(t * 0.2 + i) * 14; g.beginPath(); for (let x = 0; x <= w; x += 12) g.lineTo(x, y + noise(x / 60 + t * 0.12 * (i + 1) + cx / 60, i) * 46); g.lineTo(w, y + 70); g.lineTo(0, y + 70); g.fill(); } g.globalAlpha = 1; }
    air(g, m.air ?? 'none', cx, cy, w, h, t);
  }
}
export function air(g: CanvasRenderingContext2D, kind: string, cx: number, cy: number, w: number, h: number, t: number) {
  if (kind === 'none') return;
  const n = kind === 'rain' ? 130 : kind === 'ash' ? 70 : 34, mod = (a: number, b: number) => ((a % b) + b) % b;
  for (let i = 0; i < n; i++) {
    const a = noise(i, 1, 9), b = noise(i * 1.7, 5, 3), c = noise(i, 8, 5);
    if (kind === 'rain') { const x = mod(a * 900 - t * 90 - cx, w + 20) - 10, y = mod(b * 900 + t * (420 + c * 120) - cy, h + 20) - 10; g.fillStyle = 'rgba(190,210,255,0.42)'; g.fillRect(x, y, 1, 7); }
    else if (kind === 'ash') { const x = mod(a * 1700 + Math.sin(t * 0.6 + i) * 12 + t * 6 - cx, w + 8) - 4, y = mod(b * 1900 + t * (9 + c * 16) - cy, h + 8) - 4; g.fillStyle = `rgba(232,238,250,${0.4 + c * 0.5})`; g.fillRect(x, y, c > 0.55 ? 2 : 1, c > 0.55 ? 2 : 1); }
    else if (kind === 'leaves') { if (i > 16) break; const x = mod(a * 1700 + t * 16 + Math.sin(t + i) * 14 - cx, w + 8) - 4, y = mod(b * 1900 + t * (12 + c * 12) - cy, h + 8) - 4; g.fillStyle = ['#d08a3a', '#c9a245', '#a8542f'][i % 3]!; g.fillRect(x, y, Math.sin(t * 3 + i) > 0 ? 3 : 2, Math.sin(t * 3 + i) > 0 ? 1 : 2); }
    else if (kind === 'soot') { const x = mod(a * 1700 + t * 9 - cx, w + 8) - 4, y = mod(b * 1900 - t * (5 + c * 8) - cy, h + 8) - 4; g.fillStyle = 'rgba(40,30,46,0.5)'; g.fillRect(x, y, c > 0.6 ? 2 : 1, 1); }
    else if (kind === 'embers') { const x = mod(a * 1700 + Math.sin(t * 1.5 + i) * 10 - cx, w + 8) - 4, y = mod(b * 1900 - t * (18 + c * 26) - cy, h + 8) - 4; g.fillStyle = c > 0.5 ? '#ffb24a' : '#ff7a3a'; g.fillRect(x, y, 1, 1); }
    else if (kind === 'spray') { const x = mod(a * 1700 - t * (26 + c * 30) - cx, w + 8) - 4, y = mod(b * 1900 + Math.sin(t * 0.8 + i) * 10 - cy, h + 8) - 4; g.fillStyle = `rgba(240,252,255,${0.25 + c * 0.4})`; g.fillRect(x, y, c > 0.5 ? 2 : 1, 1); }
    else { const x = mod(a * 1700 + Math.sin(t * 0.5 + i) * 20 - cx, w + 8) - 4, y = mod(b * 1900 - t * 4 - cy, h + 8) - 4; g.fillStyle = `rgba(255,244,200,${0.25 + 0.45 * Math.abs(Math.sin(t * 0.9 + i))})`; g.fillRect(x, y, 1, 1); }
  }
}
