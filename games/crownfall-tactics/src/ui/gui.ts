import { clamp, ctxOf, newCanvas, type Ctx } from '../render/canvas';

export const FONT = { body: '"Alegreya Sans", "Trebuchet MS", sans-serif', serif: 'Alegreya, Georgia, serif', title: '"Grenze Gotisch", Alegreya, serif' };
export const INK = { bg: '#12152299', panel: '#151a2b', panel2: '#1f2740', line: '#b48a48', soft: '#5d5540', text: '#f1e9d6', dim: '#a9a28f', faint: '#6f6c66', gold: '#f0c56a', good: '#8fdc9a', bad: '#f0887a', blue: '#8fc7f5', hot: '#f3d58c', foe: '#e0705f', ally: '#7fc0e8' };

export interface Rect { x: number; y: number; w: number; h: number }
export interface TextOpts { size?: number; font?: keyof typeof FONT; color?: string; align?: 'left' | 'center' | 'right'; weight?: number; italic?: boolean; max?: number; shadow?: boolean; alpha?: number; stroke?: string; base?: 'top' | 'middle' }

export interface Pointer { x: number; y: number; down: boolean; pressed: boolean; released: boolean; right: boolean; wheel: number; moved: boolean; touch: boolean; dragX: number; dragY: number; dragging: boolean }

/** Small immediate-mode interface on a 2D canvas. Everything is laid out in units that scale with the window. */
export class Gui {
  g!: Ctx;
  W = 1120; H = 630; s = 1; // size in units, and pixels per unit
  p: Pointer = { x: -99, y: -99, down: false, pressed: false, released: false, right: false, wheel: 0, moved: false, touch: false, dragX: 0, dragY: 0, dragging: false };
  keys: string[] = [];
  time = 0;
  dt = 0;
  sound: (id: string) => void = () => {};
  /** Set while the player is steering with keys, so the focus ring shows. */
  keyed = false;
  private zones: { id: string; r: Rect }[] = [];
  private last: { id: string; r: Rect }[] = [];
  private hotId = '';
  private hotWas = '';
  private focus = new Map<string, number>();
  private scroll = new Map<string, number>();
  private pressId = '';
  tip: { x: number; y: number; title: string; body: string; foot?: string } | null = null;

  /** Tab walks every button on screen; Enter then presses the ringed one. */
  private ring = '';
  private fire = '';
  private steer(): void {
    this.fire = '';
    if (this.p.moved || this.p.pressed) this.ring = '';
    // A sheet over the whole screen keeps Tab off whatever is behind it
    const top = this.last.reduce((n, z, i) => (z.id.startsWith('#') && z.r.w >= this.W && z.r.h >= this.H ? i : n), -1);
    const ids = this.last.slice(top + 1).filter((z) => !z.id.startsWith('#')).map((z) => z.id);
    if (this.ring && !ids.includes(this.ring)) this.ring = '';
    const d = this.key('Tab') ? 1 : this.key('BackTab') ? -1 : 0;
    if (d && ids.length) { const i = ids.indexOf(this.ring); this.ring = ids[i < 0 ? (d > 0 ? 0 : ids.length - 1) : (i + d + ids.length) % ids.length]; this.sound('hover'); this.keyed = true; }
    else if (this.ring && this.key('Enter', ' ')) { this.fire = this.ring; this.keyed = true; }
    else if (this.keys.length) this.ring = '';
  }

  begin(g: Ctx, pxW: number, pxH: number, dt: number): void {
    this.g = g; this.dt = dt; this.time += dt;
    this.s = Math.max(0.8, Math.min(pxW / 1120, pxH / 630));
    this.W = pxW / this.s; this.H = pxH / this.s;
    this.last = this.zones; this.zones = [];
    // Whatever was on top last frame under the pointer is hot now
    this.hotId = '';
    for (let i = this.last.length - 1; i >= 0; i--) if (inside(this.last[i].r, this.p.x, this.p.y)) { this.hotId = this.last[i].id; break; }
    if (this.p.touch && !this.p.dragging && (!this.hotId || this.hotId.startsWith('#'))) this.hotId = this.near() || this.hotId;
    if (this.hotId !== this.hotWas) { if (this.hotId && !this.hotId.startsWith('#') && !this.p.touch) this.sound('hover'); this.hotWas = this.hotId; }
    if (this.p.pressed) this.pressId = this.hotId;
    if (this.p.moved || this.p.pressed) this.keyed = false;
    if (this.keys.length) this.keyed = true;
    this.tip = null;
    this.steer();
  }
  /** A finger is blunter than a mouse: the closest button within a fingertip of a near miss, if nothing lies over it. */
  private near(): string {
    const { x, y } = this.p, tip = 44 / this.s;
    let from = -1, best = '', bd = 1e9;
    this.last.forEach((z, i) => { if (z.id.startsWith('#') && inside(z.r, x, y)) from = i; });
    for (let i = from + 1; i < this.last.length; i++) {
      const { id, r } = this.last[i];
      if (id.startsWith('#')) continue;
      const px = Math.max(0, (tip - r.w) / 2), py = Math.max(0, (tip - r.h) / 2);
      if (!inside({ x: r.x - px, y: r.y - py, w: r.w + px * 2, h: r.h + py * 2 }, x, y)) continue;
      const d = Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.h));
      if (d < bd) { bd = d; best = id; }
    }
    return best;
  }
  end(): void {
    const z = this.ring && this.zones.find((q) => q.id === this.ring);
    if (z) { const g = this.g, { x, y, w, h } = z.r; g.save(); g.lineWidth = 2; g.strokeStyle = INK.hot; this.round({ x: x - 3, y: y - 3, w: w + 6, h: h + 6 }, 6); g.stroke(); g.restore(); }
    if (this.tip) this.drawTip();
    this.p.pressed = this.p.released = this.p.right = this.p.moved = false; this.p.wheel = 0; this.p.dragX = this.p.dragY = 0;
    this.keys = [];
  }
  /** Is the pointer over any panel or button? */
  get over() { return !!this.hotId; }

  key(...names: string[]): boolean {
    const i = this.keys.findIndex((k) => names.includes(k));
    if (i < 0) return false;
    this.keys.splice(i, 1);
    return true;
  }
  /** Claim an area so clicks do not fall through to the board. */
  block(id: string, r: Rect): void { this.zones.push({ id: `#${id}`, r }); }
  zone(id: string, r: Rect): { hot: boolean; click: boolean; held: boolean } {
    this.zones.push({ id, r });
    const hot = this.hotId === id || this.ring === id;
    return { hot, click: this.fire === id || this.hotId === id && this.p.released && this.pressId === id && !this.p.dragging, held: this.hotId === id && this.p.down };
  }

  // ---- drawing

  text(s: string, x: number, y: number, o: TextOpts = {}): number {
    const g = this.g;
    g.font = `${o.italic ? 'italic ' : ''}${o.weight ?? 500} ${o.size ?? 16}px ${FONT[o.font ?? 'body']}`;
    g.textAlign = o.align ?? 'left'; g.textBaseline = o.base === 'middle' ? 'middle' : 'alphabetic';
    const w = g.measureText(s).width;
    const squeeze = o.max && w > o.max ? o.max / w : 1;
    g.save();
    if (o.alpha !== undefined) g.globalAlpha *= o.alpha;
    if (squeeze < 1) { g.translate(x, y); g.scale(squeeze, 1); x = 0; y = 0; }
    if (o.shadow !== false) { g.fillStyle = 'rgba(8,8,16,0.6)'; g.fillText(s, x + 0.6, y + 1.2); }
    if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = Math.max(2.5, (o.size ?? 16) * 0.2); g.strokeStyle = o.stroke; g.strokeText(s, x, y); }
    g.fillStyle = o.color ?? INK.text;
    g.fillText(s, x, y);
    g.restore();
    return w * squeeze;
  }
  measure(s: string, size = 16, font: keyof typeof FONT = 'body', weight = 500): number { this.g.font = `${weight} ${size}px ${FONT[font]}`; return this.g.measureText(s).width; }
  wrap(s: string, w: number, size = 16, font: keyof typeof FONT = 'body', weight = 500): string[] {
    this.g.font = `${weight} ${size}px ${FONT[font]}`;
    const out: string[] = [];
    for (const para of s.split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const t = line ? `${line} ${word}` : word;
        if (this.g.measureText(t).width > w && line) { out.push(line); line = word; } else line = t;
      }
      out.push(line);
    }
    return out;
  }
  para(s: string, x: number, y: number, w: number, o: TextOpts & { lead?: number } = {}): number {
    const lead = o.lead ?? (o.size ?? 16) * 1.24;
    for (const l of this.wrap(s, w, o.size, o.font, o.weight)) { this.text(l, o.align === 'center' ? x + w / 2 : x, y, o); y += lead; }
    return y;
  }

  round(r: Rect, rad = 5): void {
    const g = this.g, { x, y, w, h } = r, q = Math.min(rad, w / 2, h / 2);
    g.beginPath(); g.moveTo(x + q, y); g.arcTo(x + w, y, x + w, y + h, q); g.arcTo(x + w, y + h, x, y + h, q); g.arcTo(x, y + h, x, y, q); g.arcTo(x, y, x + w, y, q); g.closePath();
  }
  panel(id: string, r: Rect, o: { title?: string; alpha?: number; plain?: boolean } = {}): void {
    const g = this.g, { x, y, w, h } = r;
    this.block(id, r);
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 16; g.shadowOffsetY = 4;
    const f = g.createLinearGradient(0, y, 0, y + h);
    f.addColorStop(0, '#222b47'); f.addColorStop(1, '#131728');
    g.globalAlpha *= o.alpha ?? 0.95; g.fillStyle = f; this.round(r, 6); g.fill();
    g.restore();
    g.lineWidth = 1.4; g.strokeStyle = INK.line; this.round({ x: x + 3, y: y + 3, w: w - 6, h: h - 6 }, 4); g.stroke();
    if (!o.plain) {
      g.lineWidth = 0.7; g.strokeStyle = 'rgba(180,138,72,0.45)'; this.round({ x: x + 6, y: y + 6, w: w - 12, h: h - 12 }, 3); g.stroke();
      g.fillStyle = INK.line;
      for (const [cx, cy] of [[x + 4.5, y + 4.5], [x + w - 4.5, y + 4.5], [x + 4.5, y + h - 4.5], [x + w - 4.5, y + h - 4.5]]) { g.beginPath(); g.moveTo(cx, cy - 4.5); g.lineTo(cx + 4.5, cy); g.lineTo(cx, cy + 4.5); g.lineTo(cx - 4.5, cy); g.closePath(); g.fill(); }
    }
    if (o.title) {
      this.text(o.title, x + 18, y + 29, { size: 23, font: 'title', weight: 500, color: INK.gold });
      this.rule(x + 16, y + 38, w - 32);
    }
  }
  rule(x: number, y: number, w: number): void {
    const g = this.g, f = g.createLinearGradient(x, 0, x + w, 0);
    f.addColorStop(0, 'rgba(180,138,72,0)'); f.addColorStop(0.12, 'rgba(200,155,85,0.8)'); f.addColorStop(0.88, 'rgba(200,155,85,0.8)'); f.addColorStop(1, 'rgba(180,138,72,0)');
    g.fillStyle = f; g.fillRect(x, y, w, 1.2);
  }
  bar(x: number, y: number, w: number, h: number, f: number, c: string, c2 = '#0b0d16', ghost = 0): void {
    const g = this.g;
    g.fillStyle = c2; this.round({ x, y, w, h }, h / 2); g.fill();
    const paint = (k: number, col: string) => { if (k <= 0) return; g.save(); this.round({ x, y, w, h }, h / 2); g.clip(); g.fillStyle = col; g.fillRect(x, y, w * clamp(k), h); g.restore(); };
    if (ghost > f) paint(ghost, 'rgba(255,240,220,0.65)');
    paint(f, c);
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x + h / 2, y + 0.8, Math.max(0, w * clamp(f) - h), Math.max(0.8, h * 0.22));
    g.lineWidth = 0.8; g.strokeStyle = 'rgba(0,0,0,0.65)'; this.round({ x, y, w, h }, h / 2); g.stroke();
  }

  button(id: string, r: Rect, label: string, o: { on?: boolean; off?: boolean; size?: number; keys?: string[]; hint?: string; align?: 'left' | 'center'; primary?: boolean; sound?: string } = {}): boolean {
    const g = this.g;
    const z = this.zone(id, r);
    const hot = z.hot && !o.off;
    g.save();
    if (o.off) g.globalAlpha *= 0.45;
    const f = g.createLinearGradient(0, r.y, 0, r.y + r.h);
    if (o.primary || o.on) { f.addColorStop(0, hot ? '#ffe2a0' : '#eec372'); f.addColorStop(1, hot ? '#d99f48' : '#b57f36'); } else { f.addColorStop(0, hot ? '#445382' : '#2d3659'); f.addColorStop(1, hot ? '#2c3558' : '#1b2138'); }
    g.fillStyle = f; this.round({ ...r, y: r.y + (z.held ? 1 : 0) }, 5); g.fill();
    g.lineWidth = 1.2; g.strokeStyle = hot ? INK.hot : 'rgba(200,155,85,0.65)'; g.stroke();
    const dark = o.primary || o.on;
    const size = o.size ?? 17;
    this.text(label, o.align === 'left' ? r.x + 12 : r.x + r.w / 2, r.y + r.h / 2 + size * 0.33 + (z.held ? 1 : 0), { size, align: o.align ?? 'center', color: dark ? '#2a1a0c' : hot ? '#fff3d2' : INK.text, weight: 700, shadow: !dark, max: r.w - 14 });
    if (o.hint && !this.p.touch) this.text(o.hint, r.x + r.w - 8, r.y + r.h / 2 + 4, { size: 11, align: 'right', color: dark ? '#5a3c18' : INK.dim, shadow: false });
    g.restore();
    const hit = !o.off && (z.click || (o.keys ? this.key(...o.keys) : false));
    if (z.click && o.off) this.sound('deny');
    if (hit) this.sound(o.sound ?? 'ok');
    return hit;
  }

  /** A list steered by pointer or arrows. Returns the picked index, or -1. */
  list(id: string, r: Rect, rows: { label: string; right?: string; off?: boolean; sub?: string; icon?: (g: Ctx, x: number, y: number, s: number) => void; color?: string; mark?: boolean }[], o: { row?: number; keys?: boolean; size?: number; onHover?: (i: number) => void } = {}): number {
    const g = this.g, rh = o.row ?? 30, size = o.size ?? 17;
    let f = clamp(this.focus.get(id) ?? 0, 0, Math.max(0, rows.length - 1));
    const total = rows.length * rh;
    let sc = clamp(this.scroll.get(id) ?? 0, 0, Math.max(0, total - r.h));
    const overList = inside(r, this.p.x, this.p.y);
    if (overList && this.p.wheel) sc = clamp(sc + Math.sign(this.p.wheel) * rh, 0, Math.max(0, total - r.h));
    if (overList && this.p.dragging && this.p.down) sc = clamp(sc - this.p.dragY, 0, Math.max(0, total - r.h));
    let picked = -1;
    if (o.keys !== false && rows.length) {
      if (this.key('ArrowDown', 's')) { f = (f + 1) % rows.length; this.sound('hover'); sc = Math.min(Math.max(sc, (f + 1) * rh - r.h), f * rh); }
      if (this.key('ArrowUp', 'w')) { f = (f - 1 + rows.length) % rows.length; this.sound('hover'); sc = Math.min(Math.max(sc, (f + 1) * rh - r.h), f * rh); }
    }
    sc = Math.max(0, sc);
    g.save(); g.beginPath(); g.rect(r.x - 4, r.y, r.w + 8, r.h); g.clip();
    rows.forEach((row, i) => {
      const y = r.y + i * rh - sc;
      if (y + rh < r.y || y > r.y + r.h) return;
      const rr = { x: r.x, y: Math.max(r.y, y), w: r.w, h: Math.min(rh - 2, r.y + r.h - y, y + rh - 2 - r.y) };
      const z = this.zone(`${id}:${i}`, rr);
      if (z.hot && (this.p.moved || this.p.pressed)) f = i;
      const hot = i === f && (z.hot || this.keyed || o.keys !== false);
      if (hot) {
        const q = g.createLinearGradient(r.x, 0, r.x + r.w, 0);
        q.addColorStop(0, 'rgba(240,197,106,0.34)'); q.addColorStop(1, 'rgba(240,197,106,0.03)');
        g.fillStyle = q; this.round({ x: r.x, y, w: r.w, h: rh - 2 }, 4); g.fill();
        g.fillStyle = INK.gold; g.fillRect(r.x, y + 3, 2.4, rh - 8);
      }
      const tx = r.x + 11 + (row.icon ? 24 : 0);
      if (row.icon) { g.save(); if (row.off) g.globalAlpha *= 0.4; row.icon(g, r.x + 20, y + rh / 2 - 1, 9); g.restore(); }
      const ty = y + rh / 2 + size * 0.32 - (row.sub ? 6 : 1);
      const rw = row.right ? this.text(row.right, r.x + r.w - 9, ty, { size: size - 2, align: 'right', color: row.off ? INK.faint : INK.dim }) : 0;
      this.text(row.label, tx, ty, { size, color: row.off ? INK.faint : row.color ?? (hot ? '#fff3d2' : INK.text), weight: hot ? 700 : 500, max: r.w - (tx - r.x) - rw - 16 });
      if (row.sub) this.text(row.sub, tx, ty + 14, { size: 12.5, color: INK.dim, max: r.w - (tx - r.x) - 12 });
      if (row.mark) { g.fillStyle = INK.gold; g.beginPath(); g.arc(r.x + r.w - 6 - rw - 8, y + rh / 2 - 1, 3, 0, 7); g.fill(); }
      if (hot) o.onHover?.(i);
      if (z.click) picked = i;
    });
    g.restore();
    if (total > r.h) { const k = r.h / total; g.fillStyle = 'rgba(180,138,72,0.25)'; g.fillRect(r.x + r.w + 1, r.y, 2.5, r.h); g.fillStyle = INK.line; g.fillRect(r.x + r.w + 1, r.y + sc * k, 2.5, r.h * k); }
    if (o.keys !== false && rows.length && this.key('Enter', ' ', 'z')) picked = f;
    this.focus.set(id, f); this.scroll.set(id, sc);
    if (picked >= 0) { if (rows[picked].off) { this.sound('deny'); return -1; } this.sound('ok'); }
    return picked;
  }
  focused(id: string): number { return this.focus.get(id) ?? 0; }
  setFocus(id: string, i: number): void { this.focus.set(id, i); }

  slider(id: string, r: Rect, v: number): number {
    const z = this.zone(id, { x: r.x - 8, y: r.y - 6, w: r.w + 16, h: r.h + 12 });
    if (this.p.down && this.pressId === id) v = clamp((this.p.x - r.x) / r.w);
    this.bar(r.x, r.y + r.h / 2 - 3, r.w, 6, v, INK.line);
    this.g.fillStyle = z.hot ? '#fff3d2' : INK.gold; this.g.beginPath(); this.g.arc(r.x + r.w * v, r.y + r.h / 2, 8, 0, 7); this.g.fill();
    return v;
  }

  private drawTip(): void {
    const t = this.tip!;
    const w = 268, lines = this.wrap(t.body, w - 28, 14.5);
    const h = 40 + lines.length * 18 + (t.foot ? 20 : 0);
    const x = clamp(t.x, 8, this.W - w - 8), y = clamp(t.y, 8, this.H - h - 8);
    this.panel('tip', { x, y, w, h }, { plain: true, alpha: 0.98 });
    this.text(t.title, x + 14, y + 24, { size: 17, weight: 700, color: INK.gold, max: w - 28 });
    let yy = y + 43;
    for (const l of lines) { this.text(l, x + 14, yy, { size: 14.5, color: INK.text }); yy += 18; }
    if (t.foot) this.text(t.foot, x + 14, yy + 2, { size: 13, color: INK.dim });
  }
}
export const inside = (r: Rect, x: number, y: number) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;

/** Draw once, reuse. Keyed bitmaps for portraits and other costly art. */
const store = new Map<string, HTMLCanvasElement>();
export function cached(key: string, w: number, h: number, draw: (g: Ctx) => void): HTMLCanvasElement {
  let c = store.get(key);
  if (!c) { c = newCanvas(Math.ceil(w), Math.ceil(h)); draw(ctxOf(c)); store.set(key, c); if (store.size > 400) store.delete(store.keys().next().value as string); }
  return c;
}
