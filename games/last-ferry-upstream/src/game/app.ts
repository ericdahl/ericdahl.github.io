// The loop, the buttons, and the frame everything is drawn in.
import { ctxOf, makeCanvas } from '../art/px';

export type Key = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'menu' | 'fast' | 'prev' | 'next';
const KEYS: Record<string, Key> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', KeyZ: 'ok', Enter: 'ok', Space: 'ok', KeyE: 'ok', KeyX: 'back', Escape: 'back', Backspace: 'back', KeyC: 'menu', KeyM: 'menu', Tab: 'menu', ShiftLeft: 'fast', ShiftRight: 'fast', KeyF: 'fast', KeyQ: 'prev', KeyR: 'next', BracketLeft: 'prev', BracketRight: 'next',
};
export class Input {
  held = new Set<Key>(); hit = new Set<Key>();
  x = -1; y = -1; down = false; tap = false; press = false; drag = 0; touch = false; moved = false; private dx = 0; private dy = 0; private at = 0;
  key(code: string, on: boolean) { const k = KEYS[code]; if (!k) return false; if (on) { if (!this.held.has(k)) this.hit.add(k); this.held.add(k); } else this.held.delete(k); return true; }
  tapKey(k: Key) { this.hit.add(k); }
  pointer(kind: 'down' | 'move' | 'up' | 'cancel', x: number, y: number, touch: boolean, now: number) {
    this.x = x; this.y = y; this.touch = touch; this.moved = true;
    if (kind === 'down') { this.down = true; this.press = true; this.dx = x; this.dy = y; this.drag = 0; this.at = now; }
    else if (kind === 'move' && this.down) this.drag = Math.max(this.drag, Math.hypot(x - this.dx, y - this.dy));
    else if (kind === 'up') { if (this.down && this.drag < 9 && now - this.at < 600) this.tap = true; this.down = false; if (touch) this.moved = false; }
    else if (kind === 'cancel') this.down = false;
  }
  /** End of a frame. A mouse only counts as pointing while it moves, so one left lying on the page does not fight the keys. */
  clear() { this.hit.clear(); this.tap = false; this.press = false; this.moved = false; }
  over(x: number, y: number, w: number, h: number) { return this.x >= x && this.x < x + w && this.y >= y && this.y < y + h; }
}

export interface Scene { update(dt: number): void; draw(g: CanvasRenderingContext2D, W: number, H: number): void; ui?(u: Pen): void; /** Draw what is underneath too. */ over?: boolean }
export interface Sounds { play(name: string, k?: number): void; music(name: string, fade?: number): void; hush(s: number): void; /** The sound of the place itself. */ air?(name: string): void; /** How close the river is, 0 to 1. */ near?(k: number): void }
export const SILENT: Sounds = { play() {}, music() {}, hush() {} };

export const INK = '#eef0e2', DIM = '#a9bdb8', GOLD = '#f2c66a', TEAL = '#7fe0d0', RED = '#ff8a70', DARK = '#0d1a26';
export interface TextOpt { size?: number; col?: string; align?: 'left' | 'center' | 'right'; bold?: boolean; shade?: string | null; a?: number }
/** Draws panels and words, in the same 270-high units as the picture. */
export class Pen {
  constructor(public g: CanvasRenderingContext2D, public W: number, public H: number, public inp: Input, public t: number) {}
  font(size: number, _bold = false) { this.g.font = `${size * 1.3}px "Jersey 15", "Trebuchet MS", sans-serif`; }
  text(s: string, x: number, y: number, o: TextOpt = {}) {
    const g = this.g; this.font(o.size ?? 10, o.bold); g.textAlign = o.align ?? 'left'; g.textBaseline = 'alphabetic';
    if (o.a !== undefined) g.globalAlpha = o.a;
    if (o.shade !== null) { g.fillStyle = o.shade ?? 'rgba(6,10,20,0.85)'; g.fillText(s, x + 0.8, y + 0.8); }
    g.fillStyle = o.col ?? INK; g.fillText(s, x, y); g.globalAlpha = 1;
  }
  width(s: string, size = 10, bold = false) { this.font(size, bold); return this.g.measureText(s).width; }
  wrap(s: string, w: number, size = 10): string[] {
    this.font(size); const out: string[] = [];
    for (const para of s.split('\n')) { let line = ''; for (const word of para.split(' ')) { const n = line ? `${line} ${word}` : word; if (this.g.measureText(n).width > w && line) { out.push(line); line = word; } else line = n; } out.push(line); }
    return out;
  }
  para(s: string, x: number, y: number, w: number, o: TextOpt = {}, gap = 1.28) { const L = this.wrap(s, w, o.size ?? 10); L.forEach((l, i) => this.text(l, x, y + i * (o.size ?? 10) * gap, o)); return y + L.length * (o.size ?? 10) * gap; }
  panel(x: number, y: number, w: number, h: number, o: { a?: number; col?: string; edge?: string } = {}) {
    const g = this.g; x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    g.globalAlpha = o.a ?? 0.94;
    const f = g.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, o.col ?? '#1d4450'); f.addColorStop(1, '#0f2334');
    g.fillStyle = '#081019'; g.fillRect(x + 2, y, w - 4, h); g.fillRect(x, y + 2, w, h - 4); g.fillRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle = o.edge ?? '#c9b27a'; g.fillRect(x + 3, y + 1, w - 6, h - 2); g.fillRect(x + 1, y + 3, w - 2, h - 6); g.fillRect(x + 2, y + 2, w - 4, h - 4);
    g.fillStyle = f; g.fillRect(x + 3, y + 2, w - 6, h - 4); g.fillRect(x + 2, y + 3, w - 4, h - 6);
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 3, y + 3, w - 6, 1);
    g.globalAlpha = 1;
  }
  box(x: number, y: number, w: number, h: number, c: string, a = 1) { this.g.globalAlpha = a; this.g.fillStyle = c; this.g.fillRect(x, y, w, h); this.g.globalAlpha = 1; }
  bar(x: number, y: number, w: number, h: number, k: number, c: string, back = '#0a1420') { this.box(x - 1, y - 1, w + 2, h + 2, '#050a12'); this.box(x, y, w, h, back); this.box(x, y, Math.max(0, Math.min(1, k)) * w, h, c); this.box(x, y, Math.max(0, Math.min(1, k)) * w, 1, 'rgba(255,255,255,0.35)'); }
  img(c: CanvasImageSource & { width: number; height: number }, x: number, y: number, k = 1) { this.g.imageSmoothingEnabled = false; this.g.drawImage(c, x, y, c.width * k, c.height * k); }
  hand(x: number, y: number) { const o = Math.sin(this.t * 7) * 1; const g = this.g; g.fillStyle = '#081019'; g.beginPath(); g.moveTo(x - 8 + o, y - 5); g.lineTo(x + 1 + o, y); g.lineTo(x - 8 + o, y + 5); g.fill(); g.fillStyle = GOLD; g.beginPath(); g.moveTo(x - 7 + o, y - 3.4); g.lineTo(x - 0.6 + o, y); g.lineTo(x - 7 + o, y + 3.4); g.fill(); }
  hot(x: number, y: number, w: number, h: number) { return this.inp.tap && this.inp.over(x, y, w, h); }
}

export interface Row { label: string; right?: string; off?: boolean; col?: string; tip?: string }
/** A list you can walk with the arrows or point at. */
export class List {
  i = 0; top = 0; private rects: [number, number, number, number, number][] = [];
  constructor(public rows: Row[], public cols = 1, public shown = 99) { while (this.rows[this.i]?.off && this.i < rows.length - 1) this.i++; if (this.rows[this.i]?.off) this.i = 0; }
  update(a: App): number | null {
    const n = this.rows.length, k = a.inp; if (!n) return null;
    const go = (d: number) => { this.i = ((this.i + d) % n + n) % n; a.snd.play('move'); };
    if (k.hit.has('down')) go(this.cols); if (k.hit.has('up')) go(-this.cols);
    if (this.cols > 1) { if (k.hit.has('right')) go(1); if (k.hit.has('left')) go(-1); }
    if (this.i < this.top * this.cols) this.top = Math.floor(this.i / this.cols); if (this.i >= (this.top + this.shown) * this.cols) this.top = Math.floor(this.i / this.cols) - this.shown + 1;
    for (const [j, x, y, w, h] of this.rects) if (k.over(x, y, w, h)) { if (k.moved && !k.touch && this.i !== j) this.i = j; if (k.tap) { this.i = j; k.tap = false; return this.pick(a); } }
    if (k.hit.has('ok')) { k.hit.delete('ok'); return this.pick(a); }
    return null;
  }
  private pick(a: App) { if (this.rows[this.i]!.off) { a.snd.play('no'); return null; } a.snd.play('ok'); return this.i; }
  draw(p: Pen, x: number, y: number, w: number, lh = 14, size = 10) {
    this.rects = []; const cw = w / this.cols;
    this.rows.forEach((r, j) => {
      const ry = Math.floor(j / this.cols) - this.top; if (ry < 0 || ry >= this.shown) return;
      const X = x + (j % this.cols) * cw, Y = y + ry * lh; this.rects.push([j, X, Y, cw, lh]);
      if (j === this.i) { p.box(X, Y + 1, cw - 2, lh - 1, '#7fe0d0', 0.16); p.hand(X + 3, Y + lh / 2 + 0.5); }
      p.text(r.label, X + 9, Y + lh * 0.5 + size * 0.36, { size, col: r.off ? '#6d8288' : r.col ?? INK });
      if (r.right) p.text(r.right, X + cw - 6, Y + lh * 0.5 + size * 0.36, { size, align: 'right', col: r.off ? '#6d8288' : GOLD });
    });
    const more = Math.ceil(this.rows.length / this.cols);
    if (this.top > 0) p.text('▲', x + w - 8, y + 2, { size: 7, col: GOLD }); if (this.top + this.shown < more) p.text('▼', x + w - 8, y + this.shown * lh + 4, { size: 7, col: GOLD });
  }
}

export class App {
  W = 480; H = 270; S = 2; low: HTMLCanvasElement; lg: CanvasRenderingContext2D; sg: CanvasRenderingContext2D; private big: HTMLCanvasElement | null = null;
  inp = new Input(); scenes: Scene[] = []; t = 0; snd: Sounds = SILENT; dark = 0; private darkTo = 0; private darkRate = 0; darkCol = '#0a0814'; private wave = false; shake = 0; hurry = false;
  private waits: { at?: number; f?: () => boolean; r: () => void }[] = [];
  constructor(public screen: HTMLCanvasElement) { this.sg = ctxOf(screen); this.low = makeCanvas(this.W, this.H); this.lg = ctxOf(this.low); }
  resize(pw: number, ph: number) {
    this.screen.width = pw; this.screen.height = ph;
    const asp = Math.max(1.3, Math.min(2.3, pw / ph)); this.W = Math.round(270 * asp); this.S = pw / this.W; this.H = Math.ceil(ph / this.S);
    this.low = makeCanvas(this.W, this.H); this.lg = ctxOf(this.low);
    const n = Math.ceil(this.S); this.big = n - this.S > 0.001 ? makeCanvas(this.W * n, this.H * n) : null;
  }
  get top() { return this.scenes[this.scenes.length - 1]; }
  push(s: Scene) { this.scenes.push(s); this.inp.clear(); }
  pop(s?: Scene) { if (s) this.scenes = this.scenes.filter((q) => q !== s); else this.scenes.pop(); this.inp.clear(); }
  set(s: Scene) { this.scenes = [s]; this.inp.clear(); }
  wait(s: number) { return new Promise<void>((r) => this.waits.push({ at: this.t + s, r })); }
  until(f: () => boolean) { return new Promise<void>((r) => this.waits.push({ f, r })); }
  /** Fade the picture out (1) or in (0). */
  fade(to: number, s = 0.4, col = '#0a0814', wave = false) { this.wave = wave; this.darkCol = col; this.darkTo = to; this.darkRate = 1 / Math.max(0.01, s); return this.until(() => this.dark === to); }
  update(dt: number) {
    this.t += dt;
    const d = this.darkRate * dt; this.dark = this.dark < this.darkTo ? Math.min(this.darkTo, this.dark + d) : Math.max(this.darkTo, this.dark - d);
    this.shake = Math.max(0, this.shake - dt * 14);
    this.top?.update(dt);
    if (this.waits.length) { const go = this.waits.filter((w) => (w.f ? w.f() : this.t >= w.at!)); if (go.length) { this.waits = this.waits.filter((w) => !go.includes(w)); for (const w of go) w.r(); } }
    this.inp.clear();
  }
  draw() {
    const g = this.lg, W = this.W, H = this.H;
    let i = this.scenes.length - 1; while (i > 0 && this.scenes[i]!.over) i--;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    for (let j = i; j < this.scenes.length; j++) this.scenes[j]!.draw(g, W, H);
    const s = this.sg, k = this.S, q = this.shake; s.setTransform(1, 0, 0, 1, 0, 0); s.imageSmoothingEnabled = false; s.globalAlpha = 1;
    s.fillStyle = '#0a0814'; s.fillRect(0, 0, this.screen.width, this.screen.height);
    // Straight to an uneven size, some game pixels come out wider than others and crawl when the view moves. So: up to a whole number first, then smoothly down.
    let pic = this.low; if (this.big) { const b = ctxOf(this.big); b.imageSmoothingEnabled = false; b.drawImage(this.low, 0, 0, this.big.width, this.big.height); pic = this.big; s.imageSmoothingEnabled = true; }
    s.drawImage(pic, (Math.sin(this.t * 71) * q) * k, (Math.cos(this.t * 57) * q) * k, W * k, H * k); s.imageSmoothingEnabled = false;
    s.setTransform(k, 0, 0, k, 0, 0);
    const p = new Pen(s, W, H, this.inp, this.t);
    for (let j = i; j < this.scenes.length; j++) this.scenes[j]!.ui?.(p);
    if (this.dark > 0 && this.wave && this.dark < 1) { // going somewhere: the river comes across, and goes on
      s.fillStyle = this.darkCol; const front = this.dark * (W + 70), out = this.darkTo < this.dark; for (let y = 0; y < H + 1; y += 3) { const e = Math.max(0, Math.min(W, front - 35 + Math.sin(y * 0.09 + this.t * 5) * 14 + Math.sin(y * 0.31) * 6)); if (out) s.fillRect(W - e, y, e, 3.2); else s.fillRect(0, y, e, 3.2); s.globalAlpha = 0.5; s.fillRect(out ? W - e - 5 : e, y, 5, 3.2); s.globalAlpha = 1; }
    } else if (this.dark > 0) { s.globalAlpha = this.dark; s.fillStyle = this.darkCol; s.fillRect(0, 0, W, H + 1); s.globalAlpha = 1; }
  }
}
