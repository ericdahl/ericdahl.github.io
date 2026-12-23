// People talking, with their faces.
import { portrait, type Mood } from '../art/people';
import { CAST, NAMES, type Who } from '../art/cast';
import { grey } from '../art/px';
import { DIM, GOLD, List, type App, type Pen, type Scene } from './app';

const faces = new Map<string, HTMLCanvasElement>();
export function face(w: Who, m: Mood = 'calm', still = false) {
  const k = w + m + still; let c = faces.get(k);
  if (!c) { const a = portrait(CAST[w], m); c = (still ? grey(a, 0.95) : a).canvas(); faces.set(k, c); }
  return c;
}
export interface Say { who?: Who; name?: string; text: string; mood?: Mood; still?: boolean; ask?: string[]; top?: boolean }
export class Talk implements Scene {
  over = true; private shown = 0; private list: List | null; done: number | null = null; private lines: string[] | null = null; private page = 0; private blip = 0;
  constructor(private a: App, private s: Say) { this.list = s.ask ? new List(s.ask.map((label) => ({ label }))) : null; }
  private get full() { return (this.lines ?? []).slice(this.page * 3, this.page * 3 + 3).join('').length; }
  update(dt: number) {
    const k = this.a.inp, last = !this.lines || (this.page + 1) * 3 >= this.lines.length, ready = this.lines !== null && this.shown >= this.full;
    if (!ready) { const was = Math.floor(this.shown); this.shown += dt * (k.held.has('fast') ? 240 : 62); if (Math.floor(this.shown) > was && (this.blip -= dt) <= 0) { this.blip = 0.055; this.a.snd.play('blip', this.s.who ? 0.7 + (NAMES[this.s.who].length % 5) * 0.13 : 1); } if (k.hit.has('ok') || k.tap || k.hit.has('back')) this.shown = 9999; return; }
    if (last && this.list) { const r = this.list.update(this.a); if (r !== null) this.done = r; return; }
    if (k.hit.has('ok') || k.hit.has('back') || k.tap || (k.held.has('fast') && this.shown > this.full + 14)) { this.a.snd.play('turn'); if (last) this.done = 0; else { this.page++; this.shown = 0; } } else this.shown += dt * 62;
  }
  draw() {}
  ui(p: Pen) {
    const w = Math.min(p.W - 12, 470), x = (p.W - w) / 2, h = 66, y = this.s.top ? 8 : p.H - h - 6, f = this.s.who, tx = x + (f ? 74 : 14), tw = w - (f ? 86 : 28);
    if (!this.lines) this.lines = p.wrap(this.s.text, tw, 11);
    p.panel(x, y, w, h);
    if (f) { p.box(x + 5, y + 5, 60, 56, '#0a1722'); const c = face(f, this.s.mood, this.s.still); p.g.save(); p.g.beginPath(); p.g.rect(x + 5, y - 20, 60, 81); p.g.clip(); p.img(c, x + 3, y - 3); p.g.restore(); const n = this.s.name ?? NAMES[f], nw = p.width(n, 9, true) + 12; p.panel(x + 68, y - 9, nw, 15, { a: 1, col: '#2c5a5c' }); p.text(n, x + 74, y + 1.5, { size: 9, bold: true, col: GOLD }); }
    let left = Math.floor(this.shown);
    this.lines.slice(this.page * 3, this.page * 3 + 3).forEach((l, i) => { const s = l.slice(0, left); left -= l.length; if (s) p.text(s, tx, y + 22 + i * 14.5, { size: 11, col: f ? undefined : '#dfe8dc' }); if (left < 0) left = 0; });
    const last = (this.page + 1) * 3 >= this.lines.length;
    if (this.shown >= this.full) {
      if (last && this.list) { const lw = Math.max(90, ...this.s.ask!.map((s) => p.width(s, 11) + 28)), lh = this.s.ask!.length * 17 + 10, lx = x + w - lw - 4, ly = this.s.top ? y + h + 4 : y - lh - 12; p.panel(lx, ly, lw, lh); this.list.draw(p, lx + 6, ly + 5, lw - 12, 17, 11); }
      else p.text('▼', x + w - 14, y + h - 7 + Math.sin(p.t * 6) * 1.2, { size: 8, col: DIM });
    }
  }
}
export async function talk(a: App, s: Say): Promise<number> { const t = new Talk(a, s); a.push(t); await a.until(() => t.done !== null); a.pop(t); return t.done!; }
