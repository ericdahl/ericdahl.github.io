// Fishing off the jetty, in whichever age you happen to be standing.
import { backdrop } from '../art/backdrop';
import { CAST } from '../art/cast';
import { fishPic, shape, type FishLook } from '../art/fish';
import { person } from '../art/people';
import { ctxOf, hash, makeCanvas, noise } from '../art/px';
import { puff } from '../art/tiny';
import type { EraId } from '../world/map';
import type { Flags } from '../world/places';
import { DIM, GOLD, INK, RED, TEAL, type App, type Pen, type Scene } from './app';

export interface Fish { id: string; name: string; txt: string; deep: 0 | 1 | 2; size: [number, number]; pull: number; pence: number; at: EraId[]; when?: (f: Flags) => boolean; rare?: number; look: FishLook }
const wet = (f: Flags) => !!f.dam, dusty = (f: Flags) => !f.dam;
export const FISH: Fish[] = [
  { id: 'dace', name: 'Silver dace', txt: 'Quick, bright, and not very bright.', deep: 0, size: [4, 9], pull: 0.2, pence: 4, at: ['reed', 'bell'], look: { body: '#a8bcc8', belly: '#eef2ee', fin: '#c98a5a', len: 26, ht: 9, spots: 'line' } },
  { id: 'tench', name: 'Reed tench', txt: 'It has been meaning to go somewhere since this afternoon.', deep: 2, size: [9, 18], pull: 0.45, pence: 11, at: ['reed'], look: { body: '#6f8a3f', belly: '#c9b45a', fin: '#4a5f34', len: 32, ht: 16, spots: 'scales' } },
  { id: 'lamprey', name: 'Lamprey', txt: 'All mouth. Put it down.', deep: 1, size: [12, 26], pull: 0.4, pence: 9, at: ['reed', 'bell'], look: { body: '#6a6a4a', belly: '#b0a878', fin: '#5a5a3a', len: 40, ht: 10, shape: 'eel', spots: 'dots' } },
  { id: 'gold', name: 'Small golden pike', txt: 'No longer than your hand, and furious about it. There is only the one.', deep: 1, size: [5, 7], pull: 0.35, pence: 40, at: ['reed'], when: (f) => !f.pike, rare: 0.8, look: { body: '#e0a83a', belly: '#f6e6a8', fin: '#c9682e', len: 28, ht: 8, spots: 'bars' } },
  { id: 'chub', name: 'Abbot’s chub', txt: 'So called for the waistline.', deep: 1, size: [10, 22], pull: 0.5, pence: 13, at: ['bell'], look: { body: '#8a7a5a', belly: '#efe0b8', fin: '#a8503a', len: 34, ht: 18, spots: 'scales' } },
  { id: 'carp', name: 'Fishpond carp', txt: 'It got out on a Friday, and who can blame it.', deep: 2, size: [14, 30], pull: 0.6, pence: 20, at: ['bell'], look: { body: '#b8803a', belly: '#f0d8a0', fin: '#8a4a2e', len: 38, ht: 19, spots: 'scales' } },
  { id: 'boot', name: 'Brother Ditcher’s other boot', txt: 'There is a leech in it. The leech seems happy.', deep: 2, size: [11, 11], pull: 0.1, pence: 1, at: ['bell'], rare: 0.5, look: { body: '#7a4f38', belly: '#7a4f38', fin: '#7a4f38', len: 26, ht: 26, shape: 'boot' } },
  { id: 'stickle', name: 'Soot stickleback', txt: 'It leaves a mark on your hand.', deep: 0, size: [2, 4], pull: 0.15, pence: 3, at: ['mill'], look: { body: '#4a4654', belly: '#a85a4a', fin: '#33303e', len: 20, ht: 8 } },
  { id: 'loach', name: 'Boiler loach', txt: 'Comes up already warm.', deep: 2, size: [7, 14], pull: 0.35, pence: 9, at: ['mill'], look: { body: '#8a6248', belly: '#c9a888', fin: '#6a4434', len: 34, ht: 9, shape: 'eel', spots: 'bars' } },
  { id: 'spoon', name: 'A teaspoon', txt: '“S.C.” There must be a set.', deep: 1, size: [5, 5], pull: 0.05, pence: 6, at: ['mill'], rare: 0.5, look: { body: '#c8d0dc', belly: '#c8d0dc', fin: '#c8d0dc', len: 24, ht: 10, shape: 'spoon' } },
  { id: 'salmon', name: 'Homecoming salmon', txt: 'Eight hundred years of its family have been told there was a way through.', deep: 1, size: [22, 40], pull: 0.75, pence: 34, at: ['mill', 'quiet'], when: wet, look: { body: '#7f94ac', belly: '#f4d8cc', fin: '#5f6f8a', len: 42, ht: 16, spots: 'dots' } },
  { id: 'bones', name: 'Fossil dace', txt: 'You cast into the dust, and after a while something bit. You decide not to ask.', deep: 0, size: [4, 9], pull: 0.2, pence: 14, at: ['quiet'], when: dusty, look: { body: '#ded6c4', belly: '#ded6c4', fin: '#ded6c4', len: 32, ht: 14, shape: 'bones' } },
  { id: 'buttons', name: 'Two hundred buttons', txt: 'Every one of them off a different coat.', deep: 1, size: [1, 1], pull: 0.3, pence: 18, at: ['quiet'], when: dusty, look: { body: '#c9b27a', belly: '#c9b27a', fin: '#c9b27a', len: 26, ht: 20, shape: 'buttons' } },
  { id: 'kettle', name: 'A kettle', txt: 'Dented, dry, and still faintly cross. You know this kettle.', deep: 2, size: [12, 12], pull: 0.35, pence: 12, at: ['quiet'], when: dusty, rare: 0.7, look: { body: '#6d7488', belly: '#6d7488', fin: '#6d7488', len: 32, ht: 24, shape: 'kettle' } },
  { id: 'trout', name: 'First trout', txt: 'The first there has been. It does not know that.', deep: 0, size: [8, 20], pull: 0.45, pence: 16, at: ['quiet'], when: wet, look: { body: '#8f7a4a', belly: '#f2e2b0', fin: '#b8683a', len: 32, ht: 13, spots: 'dots' } },
  { id: 'glass', name: 'Glass eel', txt: 'You can see what it is thinking, and it is mostly “sea”.', deep: 2, size: [6, 14], pull: 0.4, pence: 15, at: ['quiet', 'sea'], when: wet, look: { body: '#a8d8d8', belly: '#e0f4f0', fin: '#8fc0c8', len: 36, ht: 9, shape: 'eel' } },
  { id: 'mullet', name: 'Harbour mullet', txt: 'Has eaten a good deal of the harbour.', deep: 0, size: [8, 18], pull: 0.35, pence: 10, at: ['sea'], look: { body: '#7a92a4', belly: '#eef0ea', fin: '#5a6f84', len: 32, ht: 11, spots: 'line' } },
  { id: 'bream', name: 'Sunset bream', txt: 'Pink above, pinker below.', deep: 1, size: [9, 20], pull: 0.5, pence: 18, at: ['sea'], look: { body: '#d8786a', belly: '#f8d8c0', fin: '#e8a04a', len: 30, ht: 19, spots: 'bars' } },
  { id: 'plaice', name: 'Lost plaice', txt: 'It was only going to be for the weekend.', deep: 2, size: [10, 24], pull: 0.4, pence: 17, at: ['sea'], look: { body: '#9a7a50', belly: '#d8c090', fin: '#7a5c3c', len: 34, ht: 20, shape: 'flat', spots: 'dots' } },
  { id: 'lampfish', name: 'Finch’s lamp-fish', txt: 'White light, all night, from the sea. The museum says it is a coincidence.', deep: 2, size: [6, 12], pull: 0.65, pence: 30, at: ['sea'], when: (f) => !!f.lamps, look: { body: '#3a4468', belly: '#6a78a0', fin: '#2c3454', len: 30, ht: 18, glow: '#d8fff4' } },
  { id: 'old', name: 'Old Gold', txt: 'You put this back, once. It fitted in your hand. It looks at you for a while, and you would swear it is the same look.', deep: 2, size: [58, 84], pull: 1, pence: 120, at: ['bell', 'mill', 'quiet', 'sea'], when: (f) => !!f.pike && !!f.dam, rare: 0.55, look: { body: '#d89a30', belly: '#f8e6a0', fin: '#b85a28', len: 58, ht: 18, spots: 'bars' } },
];
export const fishAt = (era: EraId, f: Flags) => FISH.filter((q) => q.at.includes(era) && (!q.when || q.when(f)));

/** One go with the line, as pure rules: no drawing, so that it can be tried out in a test. */
export class Cast {
  phase: 'sink' | 'wait' | 'bite' | 'play' | 'caught' | 'lost' = 'sink'; deep = 0; pull = 0.3; way = 1; run = false; why = ''; nibble = 0; fish: Fish | null = null; size = 0; t = 0; private left = 0; private nibs = 0; private missed = 0; private slack = 0;
  constructor(private era: EraId, private f: Flags, private rnd: () => number) {}
  private choose() { const all = fishAt(this.era, this.f), want = Math.min(2, Math.floor(this.deep * 3)), w = all.map((q) => (q.rare ?? 1) * (q.deep === want ? 5 : 1)); let r = this.rnd() * w.reduce((a, b) => a + b, 0); this.fish = all.find((_q, i) => (r -= w[i]!) <= 0) ?? all[0]!; const [a, b] = this.fish.size; this.size = Math.round((a + (b - a) * this.rnd() ** 1.5) * 2) / 2; }
  private settle(first = false) { this.phase = 'wait'; this.left = (first ? 1 : 0.8) + this.rnd() * 2.2; this.nibs = Math.floor(this.rnd() * 3); }
  /** `hit` is a press this frame, `hold` whether it is held down. */
  step(dt: number, hit: boolean, hold: boolean) {
    this.t += dt; this.nibble = Math.max(0, this.nibble - dt * 3);
    if (this.phase === 'sink') { this.deep = 0.5 - 0.5 * Math.cos(this.t * 2.5); if (hit) { this.choose(); this.settle(true); } }
    else if (this.phase === 'wait') { this.left -= dt; if (hit) { this.lose('Too soon. It had not made up its mind.'); return; } if (this.left <= 0) { if (this.nibs > 0) { this.nibs--; this.nibble = 1; this.left = 0.5 + this.rnd() * 1.1; } else { this.phase = 'bite'; this.left = 0.85 - this.fish!.pull * 0.2; } } }
    else if (this.phase === 'bite') { this.left -= dt; if (hit) { this.phase = 'play'; this.pull = 0.35; this.way = 1; this.left = 1; this.run = false; } else if (this.left <= 0) { if (++this.missed > 1) this.lose('It got bored, and went.'); else this.settle(); } }
    else if (this.phase === 'play') {
      const p = this.fish!.pull; this.left -= dt; if (this.left <= 0) { this.run = !this.run; this.left = this.run ? 0.5 + p * 0.9 : 1.1 + this.rnd() * 1.2 - p * 0.4; }
      if (hold) { this.way -= (this.run ? 0.06 : 0.36 - p * 0.12) * dt; this.pull += (this.run ? 0.55 + p * 0.9 : 0.24 + p * 0.12) * dt; } else { this.way += (this.run ? 0.05 + p * 0.12 : 0.02) * dt; this.pull -= 0.7 * dt; }
      this.way = Math.min(1.15, this.way); if (this.pull >= 1) { this.lose('The line snaps.'); return; } if (this.pull <= 0) { this.pull = 0; this.slack += dt; if (this.slack > 1.5) { this.lose('The line goes slack, and so do you.'); return; } } else this.slack = 0;
      if (this.way <= 0) this.phase = 'caught';
    }
  }
  private lose(s: string) { this.phase = 'lost'; this.why = s; }
}

export type Verdict = 'back' | 'sell' | 'keep' | null;
/** The jetty from the side, with the water cut away. */
export class Fishing implements Scene {
  c: Cast; done: { fish: Fish; size: number; best: boolean } | null | undefined; private t = 0; private bg: HTMLCanvasElement; private size = ''; private after = 0; private last = ''; private bits: { x: number; y: number; vx: number; vy: number; t: number; r: number }[] = []; private girl: HTMLCanvasElement; private dusty: boolean; private clicked = 0;
  constructor(private a: App, private era: EraId, private f: Flags, private theme: string, private best: Record<string, number>) { this.c = new Cast(era, f, Math.random); this.dusty = era === 'quiet' && !f.dam; this.girl = person({ ...CAST.teal, tool: 'none' }, 2, { raise: 0.5, crouch: 0.3 }).canvas(); this.bg = this.paint(); a.snd.music('fishing'); }
  private get top() { return Math.round(this.a.H * 0.36); }
  private paint() {
    const { W, H } = this.a; this.size = `${W}x${H}`; const c = makeCanvas(W, H), g = ctxOf(c), y0 = this.top; g.drawImage(backdrop(this.theme, 'town', W, H, y0 - 14, 5), 0, 0);
    const [hi, lo]: [number[], number[]] = this.dusty ? [[122, 122, 138], [54, 52, 72]] : this.era === 'sea' ? [[74, 178, 188], [22, 58, 104]] : this.era === 'mill' && !this.f.dam ? [[84, 104, 104], [32, 38, 52]] : [[78, 156, 160], [22, 52, 84]];
    const im = g.getImageData(0, y0, W, H - y0), bed = H - 26; for (let y = 0; y < H - y0; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, k = Math.floor((y / (H - y0) + (noise(x / 30, y / 9, 3) - 0.5) * 0.12) * 9 + (((x + y) & 1) - 0.5) * 0.7) / 9, floor = y + y0 > bed + noise(x / 16, 2, 4) * 9 - 4; for (let q = 0; q < 3; q++) im.data[i + q] = floor ? [64, 54, 60][q]! * (0.7 + hash(x >> 1, y >> 1, 5) * 0.5) * (this.dusty ? 1.15 : 1) : hi[q]! + (lo[q]! - hi[q]!) * Math.max(0, Math.min(1, k)); im.data[i + 3] = 255; } g.putImageData(im, 0, y0);
    // the jetty, and its feet in the water
    for (const x of [18, 64, 108]) { g.fillStyle = '#4a3430'; g.fillRect(x, y0 - 6, 7, 74); g.fillStyle = '#6e4c3a'; g.fillRect(x + 1, y0 - 6, 2, 74); } for (let x = 0; x < 126; x++) { g.fillStyle = x % 9 === 0 ? '#3a2824' : hash(x >> 3, 1) > 0.5 ? '#94693f' : '#855c38'; g.fillRect(x, y0 - 12, 1, 7); } g.fillStyle = '#2c1c1c'; g.fillRect(0, y0 - 5, 126, 2);
    return c;
  }
  update(dt: number) {
    if (this.size !== `${this.a.W}x${this.a.H}`) this.bg = this.paint();
    const k = this.a.inp, c = this.c, hit = k.hit.has('ok') || k.press, was = c.phase, nib = c.nibble; this.t += dt; if (this.after > 0) { this.after += dt; if (this.after > 0.5 && (hit || k.hit.has('back'))) this.finish(); return; }
    if (k.hit.has('back')) { this.a.snd.play('back'); this.done = null; return; } if (this.t < 0.3) return;
    const held = k.held.has('ok') || k.down; c.step(dt, hit, held); const [hx, hy] = this.hook();
    if (was !== c.phase) { if (c.phase === 'wait' && was === 'sink') this.a.snd.play('plop'); if (c.phase === 'bite') this.a.snd.play('bite'); if (c.phase === 'play') { this.a.snd.play('splash'); this.spray(hx, 9); } if (c.phase === 'lost') { this.a.snd.play(c.why.includes('snap') ? 'snap' : 'no'); this.last = c.why; this.after = 0.01; } if (c.phase === 'caught') { this.a.snd.play('catch'); this.spray(hx, 20); this.after = 0.01; } }
    if (c.nibble > nib) this.a.snd.play('plop', 1.4); if (c.phase === 'play' && held && (this.clicked -= dt) <= 0) { this.clicked = 0.07 + c.pull * 0.05; this.a.snd.play('reel', 0.8 + c.pull * 0.6); } if (c.phase === 'play' && c.run && Math.random() < 0.3) this.spray(hx, 1); void hy;
    for (const b of this.bits) { b.t -= dt; b.vy += 200 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } this.bits = this.bits.filter((b) => b.t > 0);
  }
  private spray(x: number, n: number) { for (let i = 0; i < n; i++) this.bits.push({ x, y: this.top, vx: (Math.random() - 0.5) * 80, vy: -30 - Math.random() * 90, t: 0.7, r: 1 + (i % 2) }); }
  private finish() { const c = this.c; if (c.phase !== 'caught') { this.c = new Cast(this.era, this.f, Math.random); this.after = 0; this.t = 0; this.last = ''; return; } const q = c.fish!; this.done = { fish: q, size: c.size, best: c.size > (this.best[q.id] ?? 0) }; }
  /** Where the hook is. */
  private hook(): [number, number] { const { W, H } = this.a, c = this.c, y0 = this.top + 16, y1 = H - 44, x0 = Math.min(W * 0.5, 250), y = y0 + (y1 - y0) * c.deep; if (c.phase === 'play' || c.phase === 'caught') { const q = Math.max(0, c.way), sx = 142; return [sx + (x0 + 70 - sx) * q + Math.sin(this.t * (c.run ? 9 : 3)) * (c.run ? 13 : 5), this.top + 6 + (y - this.top) * Math.min(1, q + 0.05) + Math.sin(this.t * 4) * 3]; } return [x0, y]; }
  draw(g: CanvasRenderingContext2D, W: number, H: number) {
    g.imageSmoothingEnabled = false; g.drawImage(this.bg, 0, 0); const t = this.t, y0 = this.top, c = this.c, [hx, hy] = this.hook();
    if (!this.dusty) { g.globalAlpha = 0.07; g.fillStyle = '#eaffff'; for (let i = 0; i < 6; i++) { const x = ((i * 97 + Math.sin(t * 0.3 + i) * 20) % (W + 60)) - 20; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + 16, y0); g.lineTo(x - 30, H - 24); g.lineTo(x - 70, H - 24); g.fill(); } g.globalAlpha = 1; for (let x = 0; x < W; x += 3) { const q = Math.sin(x * 0.08 + t * 2) * 1.4 + Math.sin(x * 0.21 - t * 1.3); g.fillStyle = 'rgba(232,252,252,0.75)'; g.fillRect(x, y0 + Math.round(q), 3, 1); g.fillStyle = 'rgba(200,240,244,0.25)'; g.fillRect(x, y0 + 2 + Math.round(q), 3, 1); } }
    // weed on the bed
    for (let i = 0; i < 26; i++) { const x = (i * 71 + 13) % W, h = 10 + hash(i, 4) * 26; g.fillStyle = this.dusty ? '#5a5866' : i % 2 ? '#2f6a54' : '#3f7a4a'; for (let j = 0; j < h; j += 2) g.fillRect(Math.round(x + Math.sin(t * (this.dusty ? 0 : 1.2) + i + j * 0.12) * j * 0.12), H - 26 - j, 2, 2); }
    // shapes going about their business
    const all = fishAt(this.era, this.f); for (let i = 0; i < 9; i++) { const q = all[i % all.length]!, v = 9 + hash(i, 2) * 16, dir = i % 2 ? 1 : -1, x = ((hash(i, 7) * 900 + t * v * dir) % (W + 120) + W + 120) % (W + 120) - 60, y = y0 + 22 + (H - 74 - y0) * ((q.deep + hash(i, 5) * 0.9) / 3) + Math.sin(t * 0.8 + i) * 4, p = fishPic(q.id, q.look), s = this.shade(p, q.id), z = q.id === 'old' ? 1.5 : 0.8; g.save(); g.globalAlpha = 0.34; g.translate(Math.round(x), Math.round(y)); if (dir > 0) g.scale(-1, 1); g.drawImage(s, -s.width * z / 2, -s.height * z / 2, s.width * z, s.height * z); g.restore(); }
    // Teal, the pole and the line
    const bend = c.phase === 'play' ? 6 + c.pull * 16 : c.nibble * 5, tx = 142, ty = y0 - 46 + bend; g.drawImage(this.girl, 88, y0 - 45); g.strokeStyle = '#6e4a34'; g.lineWidth = 2; g.beginPath(); g.moveTo(104, y0 - 22); g.quadraticCurveTo(126, y0 - 42, tx, ty); g.stroke();
    g.strokeStyle = c.phase === 'play' && c.pull > 0.75 ? '#ff8a70' : 'rgba(240,244,240,0.8)'; g.lineWidth = 1; g.beginPath(); g.moveTo(tx, ty); if (c.phase === 'play' || c.phase === 'caught') g.lineTo(hx, hy); else { g.quadraticCurveTo((tx + hx) / 2, ty + 22, hx, y0 - 2 + c.nibble * 3); g.moveTo(hx, y0); g.lineTo(hx, hy); } g.stroke();
    if (c.phase !== 'play' && c.phase !== 'caught') { const dip = c.phase === 'bite' ? 7 + Math.sin(t * 30) * 2 : c.nibble * 4 + Math.sin(t * 2.4); g.fillStyle = '#f2ead8'; g.fillRect(Math.round(hx) - 2, Math.round(y0 - 6 + dip), 5, 4); g.fillStyle = '#d2483a'; g.fillRect(Math.round(hx) - 2, Math.round(y0 - 3 + dip), 5, 3); g.fillStyle = '#d8dce4'; g.fillRect(Math.round(hx), Math.round(hy), 1, 4); g.fillRect(Math.round(hx) - 2, Math.round(hy) + 3, 3, 1); }
    if (c.fish && (c.phase === 'play' || c.phase === 'bite' || (c.phase === 'wait' && c.nibble > 0))) { const p = fishPic(c.fish.id, c.fish.look), s = c.phase === 'play' ? p : this.shade(p, c.fish.id), z = c.fish.id === 'old' ? 1.3 : 1, off = c.phase === 'play' ? 0 : c.phase === 'bite' ? 4 : 16 * (1 - c.nibble) + 6; g.save(); g.globalAlpha = c.phase === 'play' ? 1 : 0.55; g.translate(Math.round(hx + p.width * z * 0.42 + off), Math.round(hy + 2)); g.rotate(c.phase === 'play' ? Math.sin(t * (c.run ? 22 : 9)) * (c.run ? 0.3 : 0.14) : 0); g.drawImage(s, -p.width * z / 2, -p.height * z / 2, p.width * z, p.height * z); g.restore(); }
    for (const b of this.bits) { g.globalAlpha = Math.min(1, b.t * 2); g.drawImage(puff(b.r, this.dusty ? '#c0c0cc' : '#e4fafa'), Math.round(b.x), Math.round(b.y)); } g.globalAlpha = 1;
  }
  private shade(p: HTMLCanvasElement, id: string) { return shape(p, id, this.dusty ? '#3a384c' : '#0f3048'); }
  ui(p: Pen) {
    const { W, H } = p, c = this.c, say = this.after > 0 ? (c.phase === 'caught' ? '' : this.last) : c.phase === 'sink' ? 'Press to stop the hook where you want it. Different fish keep to different depths.' : c.phase === 'wait' ? 'Wait. Small dips are only nibbles.' : c.phase === 'bite' ? 'Now!' : c.run ? 'It’s running! Let go!' : 'Hold to reel in. Let go when it runs, or the line will snap.';
    if (say) { const w = Math.min(W - 20, p.width(say, 11) + 28); p.panel((W - w) / 2, H - 24, w, 19, { a: 0.9 }); p.text(say, W / 2, H - 11, { size: 11, align: 'center', col: c.phase === 'bite' ? GOLD : c.run && c.phase === 'play' && !this.after ? RED : INK }); }
    if (c.phase === 'sink' || c.phase === 'wait') { const [hx, hy] = this.hook(), n = ['shallow', 'middling', 'deep'][Math.min(2, Math.floor(c.deep * 3))]!; p.text(n, hx + 9, hy + 5, { size: 9, col: TEAL }); }
    if (c.phase === 'bite') p.text('!', this.hook()[0], this.top - 14 + Math.sin(p.t * 30) * 2, { size: 24, bold: true, align: 'center', col: GOLD });
    if (c.phase === 'play' && !this.after) { const x = W - 30, y = 40, h = H - 92; p.panel(x - 8, y - 16, 28, h + 24, { a: 0.85 }); p.text('line', x + 6, y - 5, { size: 8, align: 'center', col: DIM }); p.box(x, y, 12, h, '#0a1420'); p.box(x, y, 12, h * 0.2, '#8a2f35', 0.7); const v = Math.min(1, c.pull) * h; p.box(x, y + h - v, 12, v, c.pull > 0.8 ? '#ff6a4a' : c.pull > 0.55 ? '#f0b04a' : '#58c8a0'); }
    if (this.after > 0 && c.phase === 'caught' && c.fish) { const q = c.fish, pic = fishPic(q.id, q.look, q.id === 'old' ? 2 : 3), L = p.wrap(q.txt, 230, 10), w = 262, h = 92 + L.length * 13, x = (W - w) / 2, y = Math.max(8, (H - h) / 2 - 8), k = Math.min(1, this.after * 5); p.panel(x, y, w, h, { a: k }); p.g.globalAlpha = k; p.g.imageSmoothingEnabled = false; const z = Math.min(1, 200 / pic.width, 52 / pic.height); p.g.drawImage(pic, W / 2 - pic.width * z / 2, y + 34 - pic.height * z / 2 + Math.sin(p.t * 3) * 1.5, pic.width * z, pic.height * z); p.g.globalAlpha = 1; p.text(q.name, W / 2, y + 72, { size: 14, bold: true, align: 'center', col: GOLD, a: k }); L.forEach((l, i) => p.text(l, W / 2, y + 86 + i * 13, { size: 10, align: 'center', a: k })); if (q.size[1] > q.size[0]) p.text(`${c.size} inches${c.size > (this.best[q.id] ?? 0) ? (this.best[q.id] ? ', your best yet' : ', the first you’ve had') : ''}`, W / 2, y + h - 5, { size: 9.5, align: 'center', col: TEAL, a: k }); }
    else { p.panel(W - 60, 4, 54, 17, { a: 0.8 }); p.text('Leave', W - 33, 15.5, { size: 9, align: 'center', col: DIM }); if (p.inp.tap && p.inp.over(W - 60, 4, 54, 17)) this.done = null; }
  }
}
