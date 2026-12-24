// Netty's game: books slide along the rail; press as each one meets its gap.
import { banner } from './title.js';
const COL = [0xc8443a, 0x3a6ea5, 0xe0a13a, 0x4a8a5a, 0x7a4a8a, 0x2f7a78];
export class Shelving {
  constructor(g) { this.g = g; this.t = 0; this.n = 0; this.lives = 3; this.books = []; this.at = 1.6; this.speed = 130; this.say = ''; this.sayT = 0; this.k = 0; this.done = false; this.filled = []; }
  update(dt) {
    this.t += dt; const h = this.g.input, A = this.g.audio; if (this.over) { if (this.t - this.over > 0.7 && h.any) { this.result = this.n; this.done = true; } return; } if (this.t < 1) return;
    this.at -= dt; if (this.at < 0) { const c = COL[this.k % 6]; this.books.push({ x: 0, c, v: this.speed * (this.k > 12 && this.k % 5 === 4 ? 1.5 : this.k > 18 && this.k % 7 === 3 ? 0.65 : 1), t: this.t }); this.k++; this.speed = Math.min(330, 130 + this.k * 6.5); this.at = Math.max(0.52, 1.25 - this.k * 0.025) + (this.k % 6 === 5 ? 0.35 : 0); }
    const T = this.gap ?? 250; for (const b of this.books) if (!b.in) b.x += b.v * dt; const auto = this.g.s.opts.help === 3, ease = this.g.s.opts.help === 0 ? 1.6 : 1;
    if (h.any || (auto && this.books.some(b => !b.in && b.x >= T))) { const b = this.books.filter(q => !q.in).sort((a, c) => c.x - a.x)[0]; if (b) { const d = Math.abs(b.x - T) / b.v; if (d < 0.05 * ease || auto) { b.in = 2; this.hit(b, 2); } else if (d < 0.12 * ease) { b.in = 1; this.hit(b, 1); } else if (b.x > T - 90) { b.in = -1; b.fall = this.t; this.miss(); } A.tick(Math.max(0, b.in ?? 0), Math.min(6, this.n / 5 | 0)); } }
    for (const b of this.books) if (!b.in && b.x > T + b.v * 0.13 * ease) { b.in = -1; b.fall = this.t; this.miss(); } this.books = this.books.filter(b => !b.in || (b.fall ? this.t - b.fall < 1 : this.t - b.done < 0.35));
  }
  hit(b, q) { this.n++; b.done = this.t; this.say = q === 2 ? 'Spot on!' : 'In it goes'; this.sayT = this.t; if (this.n >= 50) { this.over = this.t; this.say = 'That is every shelf!'; } this.filled.push(b.c); if (this.filled.length > 26) this.filled.shift(); this.g.audio.sfx('land'); }
  miss() { this.lives--; this.say = 'Oops!'; this.sayT = this.t; this.g.audio.sfx('crack'); if (this.lives <= 0) { this.over = this.t; this.g.audio.sfx('down'); } }
  draw(scr) {
    const w = scr.w, h = scr.h, y = h * 0.55; scr.dim(0.6); this.gap = w * 0.62; scr.z.fill(-1e9); banner(scr, 'SHELVING', w / 2, 46, 0xe0a13a, 11, this.t); scr.card(w / 2 - 60, 54, 120, 18); scr.mid(`Shelved: ${this.n}`, w / 2 - 22, 59, 0x2a2438); for (let i = 0; i < 3; i++) scr.rect(w / 2 + 26 + i * 10, 59, 7, 9, i < this.lives ? 0xc8443a : 0xd0c0a0);
    scr.rect(0, y + 34, w, 8, 0x7a4a30); scr.rect(0, y + 34, w, 2, 0xa86a40); scr.rect(0, y - 26, w, 6, 0x7a4a30); scr.rect(0, y - 20, w, 54, 0x3a2430); this.filled.forEach((c, i) => { const x = this.gap + 22 + i * 13; if (x < w) { scr.rect(x, y - 12 + (i * 7 % 9), 12, 46 - (i * 7 % 9), 0x1c1420); scr.rect(x + 1, y - 11 + (i * 7 % 9), 10, 45 - (i * 7 % 9), c); scr.rect(x + 1, y - 3 + (i * 7 % 9), 10, 2, 0xf0d890); } });
    const g = this.gap; scr.rect(g - 11, y - 18, 22, 52, 0x241a30); scr.rect(g - 11, y - 18, 22, 2, 0xffe060); scr.rect(g - 11, y - 18, 2, 52, 0xffe060); scr.rect(g + 9, y - 18, 2, 52, 0xffe060); for (const b of this.books) { const f = b.fall ? (this.t - b.fall) : 0, x = b.in > 0 ? g : b.x, yy = b.in > 0 ? y - 12 : y - 12 + f * f * 260; scr.rect(x - 9, yy, 18, 46, 0x1c1420); scr.rect(x - 8, yy + 1, 16, 44, b.in > 0 && this.t - b.done < 0.12 ? 0xffffff : b.c); scr.rect(x - 8, yy + 9, 16, 3, 0xf0d890); scr.rect(x - 8, yy + 34, 16, 2, 0xf0d890); if (!b.in && b.x > g - 100) { const d = (g - b.x) / b.v; if (d > 0) scr.hoop(g, y + 8, 28 + d * 60, 28 + d * 60, 0xffe060, 0.7, 2); } }
    if (this.t - this.sayT < 0.6 && this.say) scr.mid(this.say, g, y - 44 - (this.t - this.sayT) * 14, 0xffffff, { edge: 0x241a30, k: 1 }); scr.mid(this.over ? `${this.n} on the shelf! Press to finish.` : 'Press as each book reaches the gap', w / 2, h - 34, 0xffffff, { edge: 0x241a30 });
  }
}
