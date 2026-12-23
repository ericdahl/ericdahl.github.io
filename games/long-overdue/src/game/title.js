// The title page: the name of the game in thick letters, standing in the library.
import { Rig, sprite } from '../core/raster.js';
import { glyph } from '../core/font.js';
import { arena } from './battle.js';
import { col } from '../core/gfx.js';
import { mix } from '../core/raster.js';
import { person, beast } from '../art/figures.js';
import { mover } from '../art/figures.js';
import { Settings, clockOf } from './menu.js';
const letters = new Map();
/** A letter built out of blocks. */
export function block(ch, c, hw, turn = 0) { const k = ch + c + hw + turn; let s = letters.get(k); if (!s) { const g = new Rig(), q = glyph(ch); g.at(0, 0, 0, 0, 0, -Math.PI / 4 + turn, () => { q.rows.forEach((r, j) => { for (let i = 0; i < q.w; i++) if (r >> i & 1) g.box([(i - q.w / 2 + 0.5) * 0.2, 0, (7 - j) * 0.2], [0.104, 0.16, 0.104], j % 7 === 0 ? mix(c, 0xffffff, 0.15) : c, { bev: 0.02, gloss: 0.15 }); }); }); s = sprite(g.p, hw); letters.set(k, s); } return s; }
export function banner(scr, text, x, y, c, hw, t = 0, gap = 1.0) { let w = 0; for (const ch of text) w += (ch === ' ' ? 2 : glyph(ch).w + gap) * 0.2 * hw * 1.414; let X = x - w / 2; [...text].forEach((ch, i) => { const gw = (ch === ' ' ? 2 : glyph(ch).w + gap) * 0.2 * hw * 1.414; if (ch !== ' ') { const s = block(ch, c, hw), d = Math.min(1, Math.max(0, t * 3 - i * 0.16)), up = (1 - d) * (1 - d) * -60 + (d >= 1 ? Math.sin(t * 1.6 + i * 0.6) * 1.2 : 0); if (d > 0) scr.pic(s, X + gw / 2 - s.w / 2 + 1, y + up - s.h); } X += gw; }); }
export class Title {
  constructor(g) { this.g = g; this.full = true; this.t = 0; this.i = 0; this.sub = null; }
  get list() { const has = this.g.slot(0); return [...(has ? [['Carry on', () => this.g.load(0)]] : []), ['New borrower', () => this.start()], ...([1, 2, 3].some(n => this.g.slot(n)) ? [['Open a saved place', () => { this.sub = 'slots'; this.j = 0; }]] : []), ['Settings', () => { this.sub = new Settings(this.g); }]]; }
  start() { if (this.g.slot(0) && !this.sure) { this.sure = true; this.say = 'This replaces “Carry on”. Press again to begin.'; return; } this.g.fresh(); }
  update(dt) {
    this.t += dt; const h = this.g.input, A = this.g.audio, L = this.list; if (this.sub instanceof Settings) { this.sub.update(dt); if (this.sub.done) this.sub = null; return; }
    if (this.sub === 'slots') { const S = [1, 2, 3].filter(n => this.g.slot(n)); if (h.hit.up || h.hit.down) { this.j = (this.j + (h.hit.up ? S.length - 1 : 1)) % S.length; A.sfx('move'); } if (h.hit.back) { this.sub = null; A.sfx('back'); } if (h.tap) { const z = this.zones?.findIndex(q => h.tap[1] >= q && h.tap[1] < q + 24); if (z >= 0 && z < S.length) { A.sfx('ok'); this.g.load(S[z]); } else this.sub = null; return; } if (h.hit.ok) { A.sfx('ok'); this.g.load(S[this.j]); } return; }
    if (this.t < 0.3) return; if (h.hit.up) { this.i = (this.i + L.length - 1) % L.length; A.sfx('move'); this.sure = false; } if (h.hit.down) { this.i = (this.i + 1) % L.length; A.sfx('move'); this.sure = false; } if (h.tap) { const z = this.zones?.findIndex(q => h.tap[1] >= q && h.tap[1] < q + 18); if (z >= 0 && z < L.length) { if (z !== this.i) this.sure = false; this.i = z; A.sfx('ok'); L[z][1](); } return; } if (h.hit.ok) { A.sfx('ok'); L[this.i][1](); }
  }
  draw(scr) {
    const a = arena('stacks'), r = a.pic, t = this.t; scr.room(r, r.ox + Math.sin(t * 0.1) * 12, r.oy + (scr.w < 360 ? 90 : 128), t, () => col(0x2a2030)); scr.dim(0.24, 0x2a1030);
    [['tilda', 3.2, 7.2, -0.1], ['marrow', 4.6, 7.4, 0.1], ['wren', 6.2, 6.4, 0.3], ['crumb', 7.2, 5.2, 0.6], ['nibs', 8.2, 3.9, 0.9]].forEach(([w, x, y, k]) => { scr.shadow(x, y, 0, 0.34); scr.figure(person(w, 'idle', t * 0.45 + k, Math.PI / 4 + k * 0.2, 30, w === 'wren' ? 'happy' : 'ok'), x, y, 0); }); void beast;
    for (let i = 0; i < 7; i++) { const x = ((i * 97 + t * (10 + i * 2)) % (scr.w + 40)) - 20, y = ((i * 61 + t * (12 + i)) % (scr.h + 40)) - 20; scr.pic(mover('scrap', t * 0.25 + i * 0.17, null, 0, 18, 12), x, y); }
    const small = scr.w < 360, hw = small ? 15 : 22; if (small) { banner(scr, 'LONG', scr.w / 2, 70, 0xf6e6c0, hw + 3, t); banner(scr, 'OVERDUE', scr.w / 2, 122, 0xc8443a, hw + 3, t - 0.4); } else { banner(scr, 'LONG OVERDUE', scr.w / 2, 64, 0xd8503e, hw, t); }
    if (t > 1.2) scr.mid('An RPG of good manners and well-timed stamping', scr.w / 2, small ? 128 : scr.h < 250 ? 62 : 70, 0xffe9b8, { edge: 0x140e1c, a: Math.min(1, (t - 1.2) * 2) });
    if (this.sub instanceof Settings) { this.sub.draw(scr); return; }
    if (this.sub === 'slots') { const S = [1, 2, 3].filter(n => this.g.slot(n)), w = 220, h = S.length * 24 + 22, x = scr.w / 2 - w / 2, y = scr.h - h - 14; scr.card(x, y, w, h, { top: 0x2f8f86 }); this.zones = S.map((n, i) => { const s = this.g.slot(n), Y = y + 10 + i * 24; if (i === this.j) scr.rect(x + 5, Y, w - 10, 22, 0xf0c878); scr.text(`Place ${n}: level ${s.lv}`, x + 12, Y + 7, 0x2a2438); scr.right(clockOf(s.time), x + w - 12, Y + 7, 0x6a5a6a); return Y; }); return; }
    const L = this.list, w = 140, h = L.length * 18 + 12, x = scr.w / 2 - w / 2, y = scr.h - h - 12; if (t > 0.8) { scr.card(x, y, w, h, { top: 0xc8443a }); this.zones = L.map((q, i) => { const Y = y + 7 + i * 18; if (i === this.i) scr.rect(x + 5, Y, w - 10, 17, 0xf0c878); scr.mid(q[0], scr.w / 2, Y + 5, 0x2a2438); return Y; }); if (this.sure) scr.mid(this.say, scr.w / 2, y - 14, 0xffe08a, { edge: 0x241a30 }); }
  }
}
