import type { Look } from '../sim/types';
import { INK, type Gui } from './gui';
import { portrait, type Mood } from './portraits';

export interface Speaker { name: string; look: Look; job: string; color?: string }
/** How high somebody's voice sits, in hertz. Steady for a person, different between people. */
export function pitchOf(w: Speaker): number {
  const L = w.look, h = [...w.name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 97, 7) / 97;
  return (L.body !== 'human' ? 92 : L.age === 'young' ? 285 : L.fem ? 205 : L.beard ? 108 : 132) * (0.9 + h * 0.28) * (L.age === 'old' ? 0.9 : 1);
}
interface Line { who: Speaker | null; text: string; mood: Mood; side: 'left' | 'right'; done: () => void }

/** The speech box. One line at a time, typed out; a click finishes the line, another moves on. */
export class Talk {
  line: Line | null = null;
  shown = 0;
  private typing = false;
  private lines: string[] = [];
  private key = '';
  private slide = 0;
  private lastSide: 'left' | 'right' = 'right';
  private lastWho = '';
  skipping = false;
  /** Called for each few letters, with the speaker's pitch, or none for the narrator. */
  tick: (hz?: number) => void = () => {};
  private opts: { list: string[]; ask: string; done: (i: number) => void; t: number } | null = null;
  get busy() { return !!this.line || !!this.opts; }

  choose(list: string[], ask = 'Well?'): Promise<number> { return new Promise((done) => { this.opts = { list, ask, done, t: 0 }; }); }
  private drawChoice(ui: Gui): void {
    const o = this.opts!;
    o.t = Math.min(1, o.t + ui.dt * 4);
    const w = Math.min(560, ui.W - 60), h = o.list.length * 46 + 74, x = (ui.W - w) / 2, y = (ui.H - h) / 2 + (1 - o.t) * 16;
    ui.block('choice-all', { x: 0, y: 0, w: ui.W, h: ui.H });
    ui.g.globalAlpha = o.t;
    ui.panel('choice', { x, y, w, h }, { title: o.ask });
    const i = ui.list('choice', { x: x + 20, y: y + 48, w: w - 40, h: h - 66 }, o.list.map((s) => { const k = s.indexOf(':'); return k > 0 ? { label: s.slice(0, k), sub: s.slice(k + 1).trim() } : { label: s }; }), { row: 46, size: 19 });
    ui.g.globalAlpha = 1;
    if (i >= 0 && o.t >= 1) { this.opts = null; o.done(i); }
  }

  say(who: Speaker | null, text: string, mood: Mood = 'calm', side?: 'left' | 'right'): Promise<void> {
    if (this.skipping) return Promise.resolve();
    const s = side ?? (who?.name === this.lastWho ? this.lastSide : this.lastSide === 'left' ? 'right' : 'left');
    if (who && who.name !== this.lastWho) this.slide = 0;
    this.lastSide = s; this.lastWho = who?.name ?? '';
    return new Promise((done) => { this.line = { who, text, mood, side: s, done }; this.shown = 0; this.key = ''; });
  }
  draw(ui: Gui): void {
    if (this.opts && !this.line) { this.drawChoice(ui); return; }
    const l = this.line;
    if (!l) return;
    const g = ui.g, w = Math.min(780, ui.W - 40), h = 124, x = (ui.W - w) / 2, y = ui.H - h - 18;
    this.slide = Math.min(1, this.slide + ui.dt * 6);
    const pw = l.who ? 132 : 0, ph = pw * 1.2, left = l.side === 'left';
    ui.block('talk-all', { x: 0, y: 0, w: ui.W, h: ui.H });
    ui.panel('talk', { x, y, w, h });
    if (l.who) {
      const px = left ? x + 18 - (1 - this.slide) * 24 : x + w - pw - 18 + (1 - this.slide) * 24, py = y + h - ph - 14;
      g.save(); g.globalAlpha = this.slide;
      g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 14;
      g.drawImage(portrait(l.who.look, l.who.job, l.mood, 280, this.typing && Math.floor(this.shown / 4) % 2 === 0 ? 1 : (ui.time + l.who.name.length * 0.7) % 3.7 < 0.13 ? 2 : 0), px, py, pw, ph);
      g.shadowBlur = 0; g.lineWidth = 2.4; g.strokeStyle = l.who.color ?? INK.line; g.strokeRect(px, py, pw, ph);
      g.restore();
    }
    const tx = left && l.who ? x + pw + 40 : x + 26, tw = w - (l.who ? pw + 68 : 52);
    if (l.who) ui.text(l.who.name, tx, y + 31, { size: 21, font: 'title', color: l.who.color ?? INK.gold });
    const key = `${l.text}|${Math.round(tw)}`;
    if (key !== this.key) { this.lines = ui.wrap(l.text, tw, 18.5, 'serif', 500); this.key = key; }
    const total = this.lines.reduce((s, q) => s + q.length, 0);
    const before = Math.floor(this.shown / 3);
    this.shown = Math.min(total, this.shown + ui.dt * 62);
    if (Math.floor(this.shown / 3) !== before && this.shown < total) this.tick(l.who ? pitchOf(l.who) : undefined);
    this.typing = this.shown < total && !!l.text[Math.floor(this.shown)]?.trim();
    let left2 = Math.floor(this.shown), ly = y + (l.who ? 56 : 42);
    for (const q of this.lines) { if (left2 <= 0) break; ui.text(q.slice(0, left2), tx, ly, { size: 18.5, font: 'serif', italic: !l.who, color: l.who ? '#fbf3e0' : '#d9cfb4' }); left2 -= q.length; ly += 23.5; }
    const full = this.shown >= total;
    if (full) { const b = Math.sin(ui.time * 6) * 2, cx = x + w - (left || !l.who ? 26 : pw + 44); g.fillStyle = INK.gold; g.beginPath(); g.moveTo(cx - 6, y + h - 22 + b); g.lineTo(cx + 6, y + h - 22 + b); g.lineTo(cx, y + h - 14 + b); g.closePath(); g.fill(); }
    if (ui.button('talk-skip', { x: ui.W - 92, y: 14, w: 78, h: 28 }, 'Skip', { size: 14 })) { this.skipping = true; this.next(); return; }
    if (ui.p.released && !ui.p.dragging || ui.key('Enter', ' ', 'z', 'ArrowRight')) { if (full) this.next(); else this.shown = total; }
  }
  private next(): void { const l = this.line; this.line = null; l?.done(); }
}
