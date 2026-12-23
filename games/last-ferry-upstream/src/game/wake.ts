// The moment after: what you changed, running downstream through every age below it.
import { ERA_NAME, build, type Flags } from '../world/places';
import { ctxOf, makeCanvas, noise } from '../art/px';
import { CAST } from '../art/cast';
import { person, stilled } from '../art/people';
import { T } from '../world/map';
import { DIM, GOLD, TEAL, type App, type Pen, type Scene } from './app';
import { DEEDS, deed, effText, type Deed, type Effect } from './deeds';
import { View, type Actor } from './view';

export function snapshot(at: [string, number, number], f: Flags, w: number, h: number, t = 1): HTMLCanvasElement {
  const p = build(at[0], f), v = new View(p), c = makeCanvas(w, h);
  const acts: Actor[] = p.npcs.filter((n) => !n.hidden).map((n) => { const s = (n.still ? stilled : person)({ ...CAST[n.who], tool: 'none' }, n.dir); return { x: n.x * T + 8, y: n.y * T + 12, img: s.canvas(), ox: s.ox, oy: s.oy }; });
  const cx = Math.max(0, Math.min(p.w * T - w, at[1] * T + 8 - w / 2)), cy = Math.max(0, Math.min(p.h * T - h, at[2] * T - h / 2));
  v.draw(ctxOf(c), cx, cy, w, h, t, acts); return c;
}
interface Panel { e: Effect; a: HTMLCanvasElement; b: HTMLCanvasElement; k: number }
export class Wake implements Scene {
  panels: Panel[] = []; private t = 0; ready = false; finished = false; private pw: number; private ph: number; private todo: Effect[]; private d: Deed; private out = 0;
  constructor(private a: App, id: string, private was: Flags, private now: Flags) {
    this.d = deed(id); this.todo = this.d.eff.slice(); const n = this.todo.length;
    this.pw = Math.floor(Math.min(n === 1 ? 260 : 190, (a.W - 20 - (n - 1) * 8) / n)); this.ph = Math.min(118, Math.round(this.pw * 0.78));
  }
  update(dt: number) {
    const k = this.a.inp;
    // paint one place a frame, so that nothing stalls
    if (this.todo.length) { const e = this.todo.shift()!; this.panels.push({ e, a: snapshot(e.at, this.was, this.pw, this.ph), b: snapshot(e.at, this.now, this.pw, this.ph), k: 0 }); return; }
    if (!this.ready) { this.ready = true; this.a.snd.play('wake'); }
    this.t += dt * (k.held.has('fast') ? 3 : 1);
    this.panels.forEach((p, i) => { const s = 0.9 + i * 1.25; if (p.k === 0 && this.t > s) this.a.snd.play('ripple', 1 - i * 0.12); p.k = Math.max(0, Math.min(1, (this.t - s) / 1.1)); });
    const end = 0.9 + this.panels.length * 1.25 + 0.4;
    if (k.hit.has('ok') || k.tap || k.hit.has('back')) { if (this.t < end) this.t = end; else this.out = 1; }
    if (this.out) this.finished = true;
  }
  draw(g: CanvasRenderingContext2D, W: number, H: number) {
    const f = g.createLinearGradient(0, 0, W, 0); f.addColorStop(0, '#0f2a3a'); f.addColorStop(1, '#1f5a6c'); g.fillStyle = f; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 3) { const s = 1 + noise(y / 30, 2) * 2; g.fillStyle = `rgba(160,230,235,${0.05 + noise(y / 9, 5) * 0.1})`; for (let i = 0; i < 4; i++) { const x = ((noise(y, i) * 900 + this.t * 60 * s) % (W + 120)) - 60; g.fillRect(x, y, 26 + noise(y, i, 3) * 50, 1); } }
    this.panels.forEach((p, i) => {
      const [x, y] = this.at(i), n = this.panels.length; void n; g.fillStyle = '#081019'; g.fillRect(x - 3, y - 3, this.pw + 6, this.ph + 6); g.fillStyle = '#c9b27a'; g.fillRect(x - 2, y - 2, this.pw + 4, this.ph + 4);
      g.drawImage(p.a, x, y);
      if (p.k > 0) { // the change comes through as a wave from the left
        const front = p.k * (this.pw + 40); for (let c = 0; c < this.pw; c += 2) { if (c > front) break; const d = front - c, w = d < 40 ? Math.sin(d * 0.35) * (1 - d / 40) * 7 : 0; g.drawImage(p.b, c, 0, 2, this.ph, x + c, y + w * 0.4, 2, this.ph); if (d < 26) { g.fillStyle = `rgba(200,250,250,${0.5 * (1 - d / 26)})`; g.fillRect(x + c, y, 2, this.ph); } }
        g.fillStyle = '#c9b27a'; g.fillRect(x - 2, y - 2, this.pw + 4, 2); g.fillRect(x - 2, y + this.ph, this.pw + 4, 2); g.fillStyle = '#081019'; g.fillRect(x - 3, y - 6, this.pw + 6, 3); g.fillRect(x - 3, y + this.ph + 2, this.pw + 6, 3);
      }
    });
  }
  private at(i: number): [number, number] { const n = this.panels.length + this.todo.length, w = n * this.pw + (n - 1) * 8; return [Math.round((this.a.W - w) / 2 + i * (this.pw + 8)), 66]; }
  ui(p: Pen) {
    p.text(this.d.line, p.W / 2, 28, { size: 13, bold: true, align: 'center', col: GOLD }); p.text('and downstream of that…', p.W / 2, 43, { size: 10, align: 'center', col: DIM });
    this.panels.forEach((q, i) => { const [x, y] = this.at(i); p.text(ERA_NAME[q.e.era], x + this.pw / 2, y - 8, { size: 9, align: 'center', col: '#d6e2d8' }); if (q.k > 0.4) p.wrap(effText(this.d, q.e, this.now), this.pw - 4, 10).forEach((l, j) => p.text(l, x + this.pw / 2, y + this.ph + 18 + j * 12.5, { size: 10, align: 'center', a: Math.min(1, (q.k - 0.4) * 2) })); });
    if (this.t > 0.9 + this.panels.length * 1.25 + 0.4) p.text('▼', p.W / 2, p.H - 10 + Math.sin(p.t * 6), { size: 9, align: 'center', col: TEAL });
  }
}
export { DEEDS };
