// Out on the water, between one age and the next.
import { CAST } from '../art/cast';
import { person } from '../art/people';
import { prop } from '../art/props';
import { ctxOf, makeCanvas, noise } from '../art/px';
import type { EraId } from '../world/map';
import { ERA_NAME, ERA_WHEN, PLACE_NAMES } from '../world/places';
import { DIM, GOLD, INK, TEAL, type App, type Pen, type Scene } from './app';
import type { State } from './state';
import { snapshot } from './wake';

export type Stop = EraId | 'head';
const YEAR: Record<Stop, number> = { head: -2600, reed: -2000, bell: -800, mill: 0, quiet: 300, sea: 1000 };
export function stops(s: State): Stop[] { const f = s.f, o: Stop[] = []; if (f.head) o.push('head'); if (f.toReed) o.push('reed'); o.push('bell', 'mill'); if (f.toQuiet) o.push('quiet'); if (f.dam && f.ambrose) o.push('sea'); return o; }
export class River implements Scene {
  i: number; pics = new Map<Stop, HTMLCanvasElement>(); choice: Stop | null | undefined; private list: Stop[]; private x = 0; private todo: Stop[]; private boat = prop('ferry', {}, 'bell'); private crew: HTMLCanvasElement[]; private col = 0; private go = 0; private from: Stop; private oar = 0; private drift = 0;
  constructor(private a: App, private st: State, from: Stop) {
    this.from = from; this.list = stops(st); this.i = Math.max(0, this.list.indexOf(from)); this.x = this.i; this.todo = this.list.slice(); this.crew = st.party.map((id) => person({ ...CAST[id], tool: id === 'teal' ? 'pole' : 'none' }, 0).canvas()); a.snd.music('river');
  }
  update(dt: number) {
    const k = this.a.inp; if (this.todo.length) { const s = this.todo.shift()!; this.pics.set(s, s === 'head' ? snapshot(['weir:steps', 19, 18], this.st.f, 264, 168) : snapshot([`${s}:town`, 25, 16], this.st.f, 264, 168)); }
    if (this.go > 0) { this.go += dt * (k.held.has('fast') ? 2 : 1); if ((this.oar -= dt) <= 0) { this.oar = 0.42; this.a.snd.play('row', 0.9 + Math.random() * 0.2); } if (this.go > 1.5 || (this.go > 0.25 && (k.hit.has('ok') || k.tap))) this.choice = this.list[this.i]!; return; }
    const n = this.list.length, go = (d: number) => { const j = Math.max(0, Math.min(n - 1, this.i + d)); if (j !== this.i) { this.i = j; this.a.snd.play('move'); } };
    if (k.hit.has('left') || k.hit.has('up')) go(-1); if (k.hit.has('right') || k.hit.has('down')) go(1);
    this.x += (this.i - this.x) * Math.min(1, dt * 5); this.col += dt;
    if (k.tap) { const d = Math.round((k.x - this.a.W / 2) / 150); if (k.y > this.a.H - 34) { if (k.x > this.a.W / 2) this.pick(); else this.leave(); } else if (d === 0) this.pick(); else go(d); return; }
    if (k.hit.has('ok')) this.pick(); if (k.hit.has('back')) this.leave();
  }
  private pick() { this.a.snd.play('ok'); if (this.list[this.i] === this.from) this.choice = this.from; else this.go = 0.001; }
  /** Which way the boat is being taken: -1 up the river, 1 down it, 0 while you make up your mind. */
  private get way() { return this.go ? Math.sign(YEAR[this.list[this.i]!] - YEAR[this.from]) * Math.sin(Math.min(1, this.go / 1.5) * 3.14) : 0; }
  private leave() { this.a.snd.play('back'); this.choice = null; }
  draw(g: CanvasRenderingContext2D, W: number, H: number) {
    const run = this.way; this.drift += run * 5; const t = this.a.t, f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#0c1330'); f.addColorStop(0.42, '#2b4a78'); f.addColorStop(0.43, '#183a56'); f.addColorStop(1, '#0a1c30'); g.fillStyle = f; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { const x = (noise(i, 1) * 1600 - this.x * 40) % (W + 10), y = noise(i, 2) * H * 0.42; g.fillStyle = `rgba(230,240,255,${0.3 + 0.6 * Math.abs(Math.sin(t * 0.7 + i))})`; g.fillRect((x + W + 10) % (W + 10), y, i % 9 === 0 ? 2 : 1, 1); }
    const hz = H * 0.42; g.fillStyle = '#122444'; for (let x = 0; x < W; x++) { const h = noise((x + this.x * 90 + this.drift * 1.4) / 46, 4) * 26 + 4; g.fillRect(x, hz - h, 1, h); }
    for (let y = Math.floor(hz); y < H; y += 2) { const k = (y - hz) / (H - hz); for (let i = 0; i < 5; i++) { const w = (10 + k * 60 * noise(y, i, 2)) * (1 + Math.abs(run) * 1.6), x = ((noise(y, i) * 1400 + t * (8 + k * 50) - this.x * (60 + k * 260) - this.drift * (8 + k * 60) * 0.22) % (W + 80) + W + 80) % (W + 80) - 40; g.fillStyle = `rgba(150,220,235,${0.05 + 0.14 * noise(y / 7, i + t * 0.3)})`; g.fillRect(x, y, w, 1); } }
    const bx = Math.round(W / 2), by = Math.round(H * 0.79 + Math.sin(t * 1.4) * 1.5); this.crew.forEach((c, i) => g.drawImage(c, bx - 20 + (i === 0 ? 24 : (i - 1) * 12 - 8), by - 43 + (i === 0 ? -1 : 1))); g.drawImage(this.boat.c, bx - this.boat.ox, by - this.boat.oy);
    g.fillStyle = 'rgba(200,240,245,0.35)'; for (let i = 0; i < 7; i++) g.fillRect(bx - 36 - i * 9 - ((t * 20) % 9), by - 1 + (i % 3) * 2, 6, 1);
  }
  ui(p: Pen) {
    const s = this.list[this.i]!, name = s === 'head' ? 'The Headwater' : ERA_NAME[s], when = s === 'head' ? 'as far upstream as there is' : `${PLACE_NAMES.town![s]}, ${ERA_WHEN[s]}`;
    const g = p.g, W = p.W; g.imageSmoothingEnabled = false;
    if (this.go > 0) { const q = Math.min(1, this.go / 1.2), e = q * q * (3 - 2 * q), y = Math.round(YEAR[this.from] + (YEAR[s] - YEAR[this.from]) * e), a = Math.min(1, this.go * 5); p.text(y === 0 ? 'home' : Math.abs(y).toLocaleString('en-GB'), W / 2, 74, { size: 38, bold: true, align: 'center', col: GOLD, a }); p.text(y === 0 ? 'the last ferry, tonight' : y < 0 ? 'years upstream' : 'years downstream', W / 2, 94, { size: 12, align: 'center', col: INK, a }); if (this.go > 0.9) p.text(name, W / 2, 124, { size: 15, bold: true, align: 'center', col: TEAL, a: Math.min(1, (this.go - 0.9) * 4) }); return; } // the ages, moored along the bank
    this.list.forEach((q, i) => { const x = Math.round(W / 2 + (i - this.x) * 150 - 66), on = i === this.i, y = 58 - (on ? 6 : 0), c = this.pics.get(q); if (x > W || x < -140) return; g.fillStyle = '#081019'; g.fillRect(x - 3, y - 3, 138, 90); g.fillStyle = on ? '#f2c66a' : '#6d7a80'; g.fillRect(x - 2, y - 2, 136, 88); g.fillStyle = '#0c1330'; g.fillRect(x, y, 132, 84); g.globalAlpha = on ? 1 : 0.55; if (c) g.drawImage(c, x, y, 132, 84); g.globalAlpha = 1; });
    if (s === 'sea' && !this.st.f.seaseen) p.text('new', W / 2 + p.width(name, 16, true) / 2 + 8, 22, { size: 9, col: TEAL }); p.text(name, p.W / 2, 26, { size: 16, bold: true, align: 'center', col: GOLD }); p.text(when, p.W / 2, 41, { size: 10, align: 'center', col: INK });
    if (this.i > 0) p.text('◀ upstream', 12, 162, { size: 10, col: TEAL }); if (this.i < this.list.length - 1) p.text('downstream ▶', p.W - 12, 162, { size: 10, align: 'right', col: TEAL });
    p.panel(p.W / 2 - 104, p.H - 28, 100, 20, { a: 0.85 }); p.text('Stay here', p.W / 2 - 54, p.H - 14.5, { size: 10, align: 'center', col: DIM }); p.panel(p.W / 2 + 4, p.H - 28, 100, 20, { a: 0.95, col: '#2c5a5c' }); p.text('Row there', p.W / 2 + 54, p.H - 14.5, { size: 10, align: 'center', col: GOLD });
  }
}
void ctxOf; void makeCanvas;
