// The way in: one valley, and all four of its ages going past.
import { backdrop } from '../art/backdrop';
import { CAST } from '../art/cast';
import { person } from '../art/people';
import { prop } from '../art/props';
import { ctxOf, makeCanvas, noise } from '../art/px';
import { DIM, GOLD, INK, List, TEAL, type App, type Pen, type Scene } from './app';
import { DIFFS } from './rules';
import { load, type State } from './state';
import { ERA_NAME, PLACE_NAMES } from '../world/places';
import type { EraId } from '../world/map';
import { air } from './view';

const AGES: [string, EraId, string][] = [['reed', 'reed', 'motes'], ['bell', 'bell', 'leaves'], ['mill', 'mill', 'soot'], ['quiet', 'quiet', 'ash'], ['quiet2', 'quiet', 'motes']];
export class Title implements Scene {
  pick: { kind: 'new'; diff: number } | { kind: 'load'; s: State } | null = null; private t = 0; private pics: HTMLCanvasElement[] = []; private size = ''; private list!: List; private mode: 'main' | 'diff' | 'load' | 'how' = 'main'; private slots: State[] = []; private boat = prop('ferry', {}, 'bell'); private girl = person({ ...CAST.teal, tool: 'pole' }, 2, { raise: 0.4, swing: -0.25 }, 1).canvas(); private marl = person(CAST.marl, 2).canvas();
  constructor(private a: App) { this.main(); a.snd.music('title'); }
  private main() { this.mode = 'main'; const auto = load('auto'), any = auto || [1, 2, 3].some((i) => load(`slot${i}`)); this.list = new List([...(auto ? [{ label: 'Carry on', right: '' }] : []), { label: 'New journey' }, { label: 'Load', off: !any }, { label: 'How to play' }]); }
  update(dt: number) {
    this.t += dt; const sz = `${this.a.W}x${this.a.H}`; if (sz !== this.size) { this.size = sz; this.pics = []; } // turned or resized: paint again
    if (this.pics.length < AGES.length) this.pics.push(this.paint(this.pics.length)); const k = this.a.inp;
    if (this.mode === 'how') { if (k.hit.has('ok') || k.hit.has('back') || k.tap) { this.a.snd.play('back'); this.main(); } return; }
    if (k.hit.has('back') && this.mode !== 'main') { this.a.snd.play('back'); this.main(); return; }
    const r = this.list.update(this.a); if (r === null) return; const l = this.list.rows[r]!.label;
    if (this.mode === 'main') { if (l === 'Carry on') this.pick = { kind: 'load', s: load('auto')! }; else if (l === 'New journey') { this.mode = 'diff'; this.list = new List(DIFFS.map((d) => ({ label: d.name, right: '', tip: d.txt }))); this.list.i = 1; } else if (l === 'Load') { this.mode = 'load'; this.slots = ['slot1', 'slot2', 'slot3', 'auto'].map((s) => load(s)).filter(Boolean) as State[]; this.list = new List(this.slots.map((s) => { const [e, p] = s.place.split(':') as [EraId, string]; return { label: `${PLACE_NAMES[p]?.[e] ?? ERA_NAME[e] ?? 'The Weir'}, level ${s.lv}`, right: `${Math.floor(s.time / 3600)}:${String(Math.floor(s.time / 60) % 60).padStart(2, '0')}` }; })); } else this.mode = 'how'; }
    else if (this.mode === 'diff') this.pick = { kind: 'new', diff: r }; else this.pick = { kind: 'load', s: this.slots[r]! };
  }
  private paint(i: number) { const [th, , sky] = AGES[i]!, W = this.a.W, H = this.a.H, hz = Math.round(H * 0.56), b = backdrop(th, 'town', W, H, hz, 3), c = makeCanvas(W, H), g = ctxOf(c); void sky; g.drawImage(b, 0, 0); return c; }
  draw(g: CanvasRenderingContext2D, W: number, H: number) {
    const t = this.t, n = AGES.length, S = 7, k = Math.floor(t / S), i = k % n, j = (i + 1) % n, q = Math.max(0, (t % S) - (S - 1.6)) / 1.6, A = this.pics[i], B = this.pics[j]; g.fillStyle = '#0f2334'; g.fillRect(0, 0, W, H); if (A) g.drawImage(A, 0, 0);
    if (B && q > 0) { const f = q * (W + 60); for (let x = 0; x < W && x < f; x += 2) { const d = f - x, y = d < 50 ? Math.sin(d * 0.3) * (1 - d / 50) * 5 : 0; g.drawImage(B, x, 0, 2, H, x, y, 2, H); if (d < 24) { g.fillStyle = `rgba(210,250,250,${0.4 * (1 - d / 24)})`; g.fillRect(x, 0, 2, H); } } }
    const dryA = AGES[i]![0] === 'quiet', dryB = AGES[j]![0] === 'quiet', y0 = Math.round(H * 0.66), front = q > 0 ? q * (W + 60) : -1;
    for (let y = y0; y < H; y++) { const d = (y - y0) / (H - y0); for (const [dry, x0, x1] of [[dryB, 0, Math.max(0, Math.min(W, front))], [dryA, Math.max(0, front), W]] as const) { if (x1 <= x0) continue; const e = noise(y / 5, 2) * 6; void e; g.fillStyle = dry ? `rgb(${110 - d * 40},${112 - d * 40},${130 - d * 40})` : y === y0 ? '#d8f0ee' : `rgb(${58 - d * 34},${132 - d * 62},${152 - d * 52})`; g.fillRect(x0, y, x1 - x0, 1); } }
    for (let y = y0 + 1; y < H; y += 2) { const d = (y - y0) / (H - y0); for (let m = 0; m < 5; m++) { const x = ((noise(y, m) * 1500 + t * (10 + d * 40)) % (W + 80)) - 40; if ((x < front ? dryB : dryA)) continue; g.fillStyle = `rgba(215,248,250,${0.08 + noise(y, m, 4) * 0.2})`; g.fillRect(x, y, 8 + d * 34, 1); } }
    const bx = Math.round(W * 0.7), dry = bx < front ? dryB : dryA, by = Math.round(H * 0.84 + (dry ? 3 : Math.sin(t * 1.3) * 1.6)), z = 1; g.drawImage(this.girl, bx - 6, by - 43 * z); g.drawImage(this.marl, bx - 30, by - 41); g.drawImage(this.boat.c, bx - this.boat.ox, by - this.boat.oy);
    air(g, AGES[i]![2], 0, 0, W, H, t); const gr = g.createLinearGradient(0, 0, W * 0.62, 0); gr.addColorStop(0, 'rgba(8,16,30,0.72)'); gr.addColorStop(1, 'rgba(8,16,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  ui(p: Pen) {
    const { W, H } = p, y = H * 0.2; if (this.mode !== 'how') {
      p.text('Last Ferry', 26, y, { size: 38, bold: true, col: GOLD, shade: '#0a1020' }); p.text('Upstream', 26, y + 34, { size: 38, bold: true, col: INK, shade: '#0a1020' }); p.text('One valley. Four ages. Mind what you drop in.', 28, y + 52, { size: 10.5, col: '#cfe4dc' });
      const n = this.list.rows.length; p.panel(24, y + 66, 196, n * 18 + 12, { a: 0.82 }); this.list.draw(p, 30, y + 72, 184, 18, 12); const t = this.list.rows[this.list.i]?.tip; if (t) p.text(t, 28, y + 66 + n * 18 + 28, { size: 10, col: TEAL });
      const [, e] = AGES[Math.floor(this.t / 7) % AGES.length]!; p.text(ERA_NAME[e], W - 12, H - 9, { size: 9, align: 'right', col: DIM }); return;
    }
    p.panel(20, 12, W - 40, H - 24); p.text('How to play', 34, 34, { size: 16, bold: true, col: GOLD }); const L: [string, string][] = [['Walk', 'Arrows or WASD. Or click or tap where you want to go, or hold and steer.'], ['Speak, look, choose', 'Enter, Space or Z. Or tap the thing itself.'], ['Back, menu', 'Esc or X, and C. On a phone, the corner button.'], ['Hurry', 'Hold Shift or F.'], ['Battles', 'Time is a river. Whoever reaches the landing acts. Push foes upstream to make them wait, and break what they are winding up to.'], ['Together', 'Two of you side by side on the river, with no foe between, can act as one.'], ['The ring', 'Press as it closes: you hit harder, or are hit softer. Turn this off in Settings if you like.'], ['The wake', 'What you do in one age comes out in the ages below. Go back up and choose again whenever you please.']]; let yy = 52; for (const [a, b] of L) { p.text(a, 36, yy, { size: 10, bold: true, col: TEAL }); yy = p.para(b, 150, yy, W - 190, { size: 10 }) + 5; }
  }
}
