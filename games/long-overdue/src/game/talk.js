// The talking box. Lines are written "who.mood| words", one to a line; "| words" is nobody.
// [square brackets] make a word red.
import { portrait } from '../art/figures.js';
import { wrap, each, wide, LINE } from '../core/font.js';
import { HEROES } from './data.js';
import { mix } from '../core/raster.js';

export const NAMES = { colophon: 'Madam Colophon', colo: 'Madam Colo', vellum: 'Mrs Vellum', abridger: 'The Abridger', tobble: 'Old Tobble', netty: 'Netty', oriel: 'Oriel', finch: 'Finch', grocer: 'Mr Dabb', innkeep: 'Mrs Bolster', mayor: 'Mayor Quillon', poet: 'Ambrose', ladle: 'Chef Ladle', potboy: 'Sprig', lady: 'Lady Gallowglass', colonel: 'Colonel Bluster', cook: 'Mrs Suet', butler: 'Mr Didditt', skipper: 'Skipper Brine', deckhand: 'Coil', king: 'King Foldwick', page: 'Pim the Page', guard: 'Sir Crease', dreamer: 'Princess Tuck', dot: 'Dot', nod: 'Old Nod', wink: 'Wink', gribble: 'Gribble', sheep: 'A sheep', goose: 'The goose', hours: 'The Small Hours', hour1: 'One', hour2: 'Two', hour3: 'Three', kraken: 'The Kraken’t', souffle: 'The Grand Soufflé', dragon: 'Concertina', volume: 'Volume One', redpen: 'The Red Pen', terms: 'The Terms & Conditions' };
export const nameOf = who => HEROES[who]?.name ?? NAMES[who] ?? who;
const TINT = { wren: 0x2f8f86, nibs: 0xc79a62, crumb: 0xc8843c, marrow: 0x7a6a8a, tilda: 0x2f6f9a, colophon: 0x6b2f45, abridger: 0x3a3048, vellum: 0x9a4a3a, volume: 0x5a2438 };

export class Talk {
  constructor(g, lines, f, choices) {
    this.g = g; this.f = f; this.lines = lines.trim().split('\n').map(l => { const i = l.indexOf('|'); if (i < 0) return { who: '', text: l.trim() }; const [who, mood = 'ok'] = l.slice(0, i).trim().split('.'); return { who, mood, text: l.slice(i + 1).trim().replaceAll('\\n', '\n') }; });
    this.choices = choices; this.sel = 0; this.i = -1; this.next();
  }
  next() { if (++this.i >= this.lines.length) { this.done = true; this.g.audio.sfx('pop', 0.4); return; } const l = this.lines[this.i]; this.n = 0; this.t = 0; this.at = 0; this.who = l.who; this.cut = null; if (l.who && this.f?.w) { const q = this.f.w.find(l.who); if (q && !this.f.keepMood) q.mood = l.mood; } }
  get last() { return this.i === this.lines.length - 1; }
  get busy() { return this.cut && this.n < this.total; }
  layout(w) { if (this.cut && this.cw === w) return; const l = this.lines[this.i]; this.cw = w; this.cut = wrap(l.text, w); this.total = this.cut.join('\n').length; }
  update(dt, inp) {
    this.t += dt; if (!this.cut) this.layout(this.cw ?? 280); if (this.done) return;
    const rows = 3, end = Math.min(this.cut.length, this.at + rows), stop = this.cut.slice(0, end).join('\n').length;
    if (this.n < stop) {
      const old = this.n; this.n = Math.min(stop, this.n + dt * (this.g.s.opts.fast ? 140 : 52)); const c = this.cut.join('\n')[Math.floor(this.n) - 1]; if (Math.floor(this.n / 3) !== Math.floor(old / 3) && c && c !== ' ') this.g.audio.blip(this.who);
      if (inp.any && this.t > 0.08) { this.n = stop; } return;
    }
    const pick = this.last && this.choices && end >= this.cut.length;
    if (pick) {
      if (inp.hit.up) { this.sel = (this.sel + this.choices.length - 1) % this.choices.length; this.g.audio.sfx('move'); } if (inp.hit.down) { this.sel = (this.sel + 1) % this.choices.length; this.g.audio.sfx('move'); }
      if (inp.tap) { const z = this.zones?.findIndex(b => inp.tap[0] >= b[0] && inp.tap[0] <= b[0] + b[2] && inp.tap[1] >= b[1] && inp.tap[1] <= b[1] + b[3]); if (z >= 0) { this.answer = z; this.done = true; this.g.audio.sfx('ok'); } return; }
      if (inp.hit.ok) { this.answer = this.sel; this.done = true; this.g.audio.sfx('ok'); } return;
    }
    if (inp.any || (this.g.s.opts.auto && this.t > 1.2 + this.total * 0.04)) { if (end < this.cut.length) this.at += rows; else this.next(); }
  }
  draw(scr) {
    if (this.done) return; const l = this.lines[this.i], face = l.who && (HEROES[l.who] || NAMES[l.who]), w = Math.min(scr.w - 12, 380), h = 56, x = (scr.w - w) / 2, y = scr.h - h - 8, px = face ? 58 : 10; this.layout(w - px - 12);
    scr.card(x, y, w, h);
    if (face) {
      const c = TINT[l.who] ?? 0x6a8a7a, s = portrait(l.who, l.mood, this.busy && Math.floor(this.t * 9) % 2 ? 1 : 0, 46); scr.rect(x + 5, y + 5, 46, 46, 0x2f2740); scr.rect(x + 6, y + 6, 44, 44, mix(c, 0xffffff, 0.45)); scr.rect(x + 6, y + 30, 44, 20, mix(c, 0xffffff, 0.25)); scr.pic(s, x + 28 - s.w / 2, y + 50 - s.h, { clip: [x + 6, y + 6, x + 50, y + 50] });
      const n = nameOf(l.who), nw = wide(n) + 12; scr.card(x + 54, y - 8, nw, 15, { c: 0xc8443a }); scr.text(n, x + 60, y - 4, 0xfff6e4);
    }
    let left = Math.floor(this.n); const rows = this.cut; for (let i = 0; i < this.at; i++) left -= rows[i].length + 1;
    let red = false; for (let i = 0; i < this.at; i++) for (const c of rows[i]) { if (c === '[') red = true; if (c === ']') red = false; }
    for (let i = this.at; i < Math.min(rows.length, this.at + 3) && left > 0; i++) { let q = x + px; const Y = y + 12 + (i - this.at) * (LINE + 2); each(rows[i].replace(/[[\]]/g, ''), () => {}); for (const c of rows[i]) { if (left-- <= 0) break; if (c === '[') { red = true; continue; } if (c === ']') { red = false; continue; } q += scr.text(c, q, Y, red ? 0xc8443a : 0x2a2438); } left--; }
    if (!this.busy || this.n >= rows.slice(0, this.at + 3).join('\n').length) { if (!(this.last && this.choices)) scr.text('v̌'[0] === 'v' ? '>' : '>', x + w - 11, y + h - 13 + Math.round(Math.sin(this.t * 6)), 0xc8443a); }
    if (this.last && this.choices && this.n >= this.total) {
      const cw = Math.max(...this.choices.map(c => wide(c))) + 26, ch = this.choices.length * 16 + 8, cx = x + w - cw - 4, cy = y - ch - 4; scr.card(cx, cy, cw, ch); this.zones = this.choices.map((c, i) => { const b = [cx + 3, cy + 4 + i * 16, cw - 6, 16]; if (i === this.sel) scr.rect(b[0], b[1], b[2], b[3], 0xf0c878); scr.text(c, cx + 16, b[1] + 4, 0x2a2438); if (i === this.sel) scr.text('>', cx + 7, b[1] + 4, 0xc8443a); return b; });
    }
  }
}
