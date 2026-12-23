// The map: an open book with the country standing up out of it.
import { propArt } from '../world/room.js';
import { person } from '../art/figures.js';
import { banner } from './title.js';
const PLACES = [
  { id: 'margin', room: 'margin', mark: 'S2', name: 'Margin', x: 0.2, y: 0.64, ok: () => true, art: [['cottage', 0, 0, { roof: 0x8a5a8a }], ['house', -26, -8, { roof: 0x3f7a78, w: 1.4, d: 1.1 }]], text: 'Home. The Lending House, the inn and most of a bridge.' },
  { id: 'fen', room: 'fen1', mark: 'S', name: 'Simmer Fen', x: 0.38, y: 0.4, ok: f => f.jumped, art: [['pot', 0, 2], ['broccoli', -20, 0], ['broccoli', 18, -6, { seed: 2 }]], text: 'Used to be a valley. Now it is soup. Bring a spoon.' },
  { id: 'hall', room: 'gate', mark: 'S', name: 'Gallowglass Hall', x: 0.53, y: 0.7, ok: f => f.b1, art: [['house', 0, 0, { roof: 0x3a3a58, wall: 0x8a86a0, lit: 1, w: 1.5, d: 1.1, h: 1.8 }], ['pine', -30, 4], ['pine', 28, 6]], text: 'It is always raining and somebody is always dead.' },
  { id: 'sea', room: 'shore', mark: 'S', name: 'The Dry Sea', x: 0.68, y: 0.36, ok: f => f.b2, art: [['ship', 0, 0], ['palm', 34, 6]], text: 'A sea that got out of its book and went up a hill.' },
  { id: 'castle', room: 'meadow', mark: 'S', name: 'The Pop-Up Castle', x: 0.83, y: 0.64, ok: f => f.b3, art: [['tower', -14, 0], ['tower', 14, 4, { cap: 0x4a7ab0 }], ['ptree', 32, 8]], text: 'Open carefully. Do not pull too hard.' },
  { id: 'night', room: 'quilt', mark: 'S', name: 'The Long Goodnight', x: 0.92, y: 0.3, ok: f => f.b3, art: [['pillow', -8, 2], ['moonlamp', 10, 0], ['pillow', 18, 8, { c: 0xf0d0dc }]], text: 'A bedtime book, due back tomorrow. It has been bedtime for a while.' },
];
export class Atlas {
  constructor(g, from) { this.g = g; this.full = true; this.t = 0; this.i = Math.max(0, PLACES.findIndex(p => p.id === from)); this.x = PLACES[this.i].x; this.y = PLACES[this.i].y; this.walk = 0; }
  open(i) { return PLACES[i]?.ok(this.g.s.flags); }
  update(dt) {
    this.t += dt; const h = this.g.input, A = this.g.audio, p = PLACES[this.i], d = Math.hypot(p.x - this.x, p.y - this.y); if (this.leaving) { this.leaving -= dt; if (this.leaving <= 0) { this.g.enter(p.room, p.id === 'margin' ? 'S' : 'S'); } return; }
    if (d > 0.008) { const v = 0.42 * dt; this.x += (p.x - this.x) / d * Math.min(d, v); this.y += (p.y - this.y) / d * Math.min(d, v); this.walk += dt; } else { this.x = p.x; this.y = p.y; if (this.want !== undefined && this.want !== this.i) { this.i += Math.sign(this.want - this.i); return; } this.want = undefined; }
    if (h.tap && this.spots) { let b = -1, bd = 34; this.spots.forEach(([X, Y], i) => { const q = Math.hypot(X - h.tap[0], Y - 8 - h.tap[1]); if (q < bd && this.open(i)) { bd = q; b = i; } }); if (b === this.i && d < 0.01) this.enter(); else if (b >= 0) { this.want = b; A.sfx('move'); } return; }
    if (d > 0.008) return; const s = h.hit.right || h.hit.up ? 1 : h.hit.left || h.hit.down ? -1 : 0; if (s && this.open(this.i + s)) { this.i += s; A.sfx('move'); } else if (s) A.sfx('no'); if (h.hit.ok) this.enter();
  }
  enter() { this.g.audio.sfx('page'); this.leaving = 0.35; }
  draw(scr) {
    const w = scr.w, h = scr.h, f = this.g.s.flags; scr.z.fill(-1e9); scr.rect(0, 0, w, h, 0x5a3a2a); for (let i = 0; i < 6; i++) scr.rect(0, i * h / 6, w, 1, 0x4a2e22); const X = 10, Y = 26, W = w - 20, H = h - 64; scr.rect(X - 4, Y - 2, W + 8, H + 8, 0x7a2f35); for (let i = 3; i >= 0; i--) scr.rect(X - i, Y + i, W + i * 2, H, i % 2 ? 0xe0d0ac : 0xf4e8cc); scr.rect(w / 2 - 1, Y, 2, H, 0xc8b088); for (let i = 1; i < 10; i++) { scr.rect(w / 2 - i, Y, 1, H, 0x8a6a48, 0.14 - i * 0.013); scr.rect(w / 2 + i, Y, 1, H, 0x8a6a48, 0.14 - i * 0.013); }
    const P = p => [X + p.x * W, Y + p.y * H]; for (let i = 0; i < 90; i++) { const a = X + 6 + (i * 73) % (W - 12), b = Y + 6 + (i * 47 + i * i * 3) % (H - 12); scr.rect(a, b, 3, 1, 0xb8a078, 0.45); }
    for (let i = 0; i + 1 < PLACES.length; i++) { const [a, b] = P(PLACES[i]), [c, d] = P(PLACES[i + 1]), on = this.open(i + 1); if (!on) continue; const n = Math.floor(Math.hypot(c - a, d - b) / 7); for (let j = 1; j < n; j++) { const k = j / n; scr.rect(a + (c - a) * k - 1, b + (d - b) * k + Math.sin(k * Math.PI) * -6, 3, 2, 0xc8443a); } }
    this.spots = PLACES.map(P); PLACES.forEach((p, i) => { const [x, y] = P(p), on = this.open(i); if (!on) { scr.mid('?', x, y - 8, 0xb8a078, { k: 2 }); return; } for (const [k, dx, dy, o] of p.art) { const s = propArt(k, o ?? {}, w < 360 ? 7 : 10).pic, z = w < 360 ? 0.7 : 1; scr.pic(s, x + dx * z - s.ax, y - 8 + dy * z - s.ay); } if (p.id === 'night') for (let j = 0; j < 3; j++) { const u = (this.t * 0.25 + j / 3) % 1; scr.text(u > 0.5 ? 'Z' : 'z', x + 4 + u * 14, y - 20 - u * 26, 0x5a58a0, { a: Math.min(1, (1 - u) * 3) }); } if (p.id === 'hall') for (let j = 0; j < 14; j++) { const a = x - 34 + (j * 23) % 68, b = y - 52 + ((j * 31 + this.t * 60) % 50); scr.line(a, b, a - 1, b + 4, 0x7a90c0, 0.7); } });
    const x = X + this.x * W, y = Y + this.y * H + 8, p = PLACES[this.i], far = Math.hypot(p.x - this.x, p.y - this.y) > 0.008, s = person('wren', far ? 'walk' : 'idle', far ? this.walk * 2 : this.t * 0.5, far && p.x < this.x ? Math.PI * 0.7 : 0.3, 11); scr.hoop(x, y, 9, 5, 0xc8443a, 0.9, 1.5); scr.pic(s, x - s.ax, y - s.ay); if (w > 330) banner(scr, 'MARGINALIA', w / 2, 27, 0xe0a13a, 9, this.t + 1, 1.2);
    if (!far) { scr.card(w / 2 - Math.min(150, w / 2 - 6), h - 37, Math.min(300, w - 12), 32, { top: 0xc8443a }); scr.mid(p.name, w / 2, h - 31, 0xc8443a); scr.mid(p.text, w / 2, h - 19, 0x4a4058); } if (this.leaving) scr.dim(1 - this.leaving / 0.35); void f;
  }
}
