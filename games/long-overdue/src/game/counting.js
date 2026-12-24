// Counting sheep: press as each one reaches the fence. The wolf wants help over it. Do not help the wolf.
import { banner } from './title.js';
import { beast } from '../art/figures.js';
import { NIGHT } from '../art/night.js';
void NIGHT;
const { min, max, sin, abs, floor, PI } = Math;
export class CountSheep {
  constructor(g) { this.g = g; this.full = false; this.t = 0; this.n = 0; this.lives = 3; this.flock = []; this.at = 1.4; this.k = 0; this.say = ''; this.sayT = -9; this.done = false; this.beat = 0; }
  update(dt) {
    this.t += dt; const h = this.g.input, A = this.g.audio, help = this.g.s.opts.help; if (this.over) { if (this.t - this.over > 0.8 && h.any) { this.result = this.n; this.done = true; } return; } if (this.t < 1) return;
    this.at -= dt; if (this.at < 0) { const k = this.k++, wolf = k > 5 && (k % 7 === 6 || (k > 20 && k % 5 === 3)), v = min(210, 96 + k * 2.6) * (k > 12 && k % 6 === 4 ? 1.4 : 1); this.flock.push({ x: -30, v, wolf, slow: k > 15 && k % 8 === 5, t: this.t, k }); this.at = max(0.62, 1.35 - k * 0.018) + (k % 8 === 7 ? 0.5 : 0); }
    const F = this.fence ?? 270, ease = help === 0 ? 1.6 : help === 2 ? 0.8 : 1; for (const b of this.flock) { if (b.over === undefined && !b.oops) { const near = F - b.x; b.x += b.v * dt * (b.slow && near > 40 && near < 80 ? 0.35 : 1); } else b.x += b.v * dt * (b.oops ? 0.2 : 1); }
    const next = this.flock.filter(b => b.over === undefined && !b.oops && b.x < F + 30).sort((a, c) => c.x - a.x)[0], auto = help === 3 && next && !next.wolf && next.x >= F;
    if ((h.any || auto) && next) { const d = abs(next.x - F) / next.v; if (d < 0.14 * ease || auto) { next.over = this.t; if (next.wolf) this.miss('That was the wolf!'); else { this.n++; const q = d < 0.055 * ease; this.tell(q ? ['Lovely', 'Over she goes', 'Like a feather'][this.n % 3] : 'Over'); A.tick(q ? 2 : 1, min(6, floor(this.n / 6))); A.sfx('jump', 0.5); if (this.n >= 40) { this.over = this.t; this.tell('Forty! That is the lot!'); A.jingle('level'); } } } else if (F - next.x < 90 && !next.wolf) { next.oops = this.t; this.miss('Bump'); } }
    for (const b of this.flock) if (b.over === undefined && !b.oops && b.x > F + b.v * 0.15 * ease) { if (b.wolf) { b.oops = this.t; b.gone = 1; this.tell('Nice try, wolf'); A.sfx('chime'); } else { b.oops = this.t; this.miss('Bump'); } }
    this.flock = this.flock.filter(b => b.x < (this.g.scr?.w ?? 480) + 60 && !(b.oops && this.t - b.oops > 0.9));
  }
  tell(s) { this.say = s; this.sayT = this.t; }
  miss(s) { this.lives--; this.tell(s); this.g.audio.sfx('no'); if (this.lives <= 0) { this.over = this.t; this.g.audio.sfx('down'); } }
  draw(scr) {
    const w = scr.w, h = scr.h, F = this.fence = w * 0.58, y = h * 0.64, t = this.t; scr.dim(0.62, 0x14123a); scr.z.fill(-1e9); for (let i = 0; i < 40; i++) scr.dot((i * 97) % w, (i * 61) % (y - 40), 0xffffff, 0.35 + 0.3 * sin(t + i));
    for (let x = 0; x < w; x += 2) { const q = sin(x * 0.02) * 7 + sin(x * 0.047 + 1) * 4; scr.rect(x, y + 6 + q, 2, h, 0x5a58a0); scr.rect(x, y + 6 + q, 2, 2, 0x8a88d0); } const ground = x => y + 6 + sin(x * 0.02) * 7 + sin(x * 0.047 + 1) * 4;
    banner(scr, 'COUNTING', w / 2, 46, 0xb8a8f0, 11, t); scr.card(w / 2 - 60, 54, 120, 18); scr.mid(`Counted: ${this.n}`, w / 2 - 22, 59, 0x2a2438); for (let i = 0; i < 3; i++) scr.rect(w / 2 + 26 + i * 10, 59, 7, 9, i < this.lives ? 0x7a5ac0 : 0xd0c0a0);
    const g0 = ground(F); for (const s of [-13, 13]) { scr.rect(F + s - 2, g0 - 22, 5, 26, 0x1c1430); scr.rect(F + s - 1, g0 - 21, 3, 24, 0xf0e4c8); } for (const q of [-17, -9]) { scr.rect(F - 15, g0 + q, 31, 4, 0x1c1430); scr.rect(F - 14, g0 + q + 1, 29, 2, 0xf0e4c8); }
    for (const b of this.flock) { const a = b.over !== undefined ? (t - b.over) * 1.9 : -1, up = a >= 0 && a < 1 ? sin(a * PI) * 44 : 0, s = beast(b.wolf ? 'wolf' : 'sheep', { t: t * 1.6 + b.k * 0.3, act: 0, x: { run: 1 } }, -PI / 4, 24), sh = b.oops ? sin((t - b.oops) * 40) * 2 : 0; if (b.gone && floor(t * 14) % 2) continue; scr.pic(s, b.x - s.w / 2 + sh, ground(b.x) - s.h + 6 - up); if (b.over === undefined && !b.oops && b.x > F - 110 && b.x < F) { const d = (F - b.x) / b.v; if (this.g.s.opts.rings) scr.hoop(F, g0 - 14, 20 + d * 60, 20 + d * 60, b.wolf ? 0x6a6078 : 0xffe060, 0.75, 2); if (b.wolf) scr.mid('?', b.x, ground(b.x) - s.h - 6, 0xffb0a0, { edge: 0x1c1430, k: 2 }); } }
    if (t - this.sayT < 0.7 && this.say) scr.mid(this.say, F, g0 - 72 - (t - this.sayT) * 14, 0xffffff, { edge: 0x241a30 }); scr.mid(this.over ? `${this.n}. Press to stop.` : 'Press as each sheep reaches the fence. Not the wolf.', w / 2, h - 26, 0xffffff, { edge: 0x241a30 });
  }
}
