// A run of still pictures with words under them: the beginning, and the ends.
import type { Flags } from '../world/places';
import type { App, Pen, Scene } from './app';
import { snapshot } from './wake';

export interface Frame { at: [string, number, number]; f: Flags; t: string }
export class Reel implements Scene {
  i = 0; done = false; private t = 0; private pic: HTMLCanvasElement | null = null; private size = ''; private old: HTMLCanvasElement | null = null;
  constructor(private a: App, private frames: Frame[]) {}
  update(dt: number) {
    const sz = `${this.a.W}x${this.a.H}`; if (sz !== this.size) { this.size = sz; this.pic = this.old = null; }
    if (!this.pic) { const q = this.frames[this.i]!; this.pic = snapshot(q.at, q.f, this.a.W + 40, this.a.H - 52); return; }
    const k = this.a.inp; this.t += dt; if (k.hit.has('ok') || k.tap || k.hit.has('back') || (k.held.has('fast') && this.t > 0.6)) { if (this.t < 0.5) return; this.a.snd.play('turn'); if (this.i + 1 >= this.frames.length) this.done = true; else { this.old = this.pic; this.pic = null; this.i++; this.t = 0; } }
  }
  draw(g: CanvasRenderingContext2D, W: number, H: number) { g.fillStyle = '#0a0814'; g.fillRect(0, 0, W, H); const x = -Math.min(40, this.t * 5); if (this.old && this.t < 0.7) g.drawImage(this.old, -40, 0); if (this.pic) { g.globalAlpha = Math.min(1, this.t / 0.7); g.drawImage(this.pic, x, 0); g.globalAlpha = 1; } }
  ui(p: Pen) { p.box(0, p.H - 52, p.W, 53, '#0a0814'); p.box(0, p.H - 53, p.W, 1, '#c9b27a', 0.7); const L = p.wrap(this.frames[this.i]!.t, Math.min(462, p.W - 14), 12); L.forEach((l, i) => p.text(l, p.W / 2, p.H - 22 - (L.length - 1) * 7.2 + i * 14.4, { size: 12, align: 'center', a: Math.min(1, this.t * 1.6) })); }
}
export async function reel(a: App, frames: Frame[]) { const r = new Reel(a, frames); a.push(r); await a.fade(0, 0.5); await a.until(() => r.done); await a.fade(1, 0.6); a.pop(r); }
