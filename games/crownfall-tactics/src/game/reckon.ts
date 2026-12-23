import { item } from '../data/items';
import { job } from '../data/jobs';
import { INK, type Gui } from '../ui/gui';
import { icon, iconOf } from '../ui/icons';
import { face } from '../ui/panels';
import type { App, Screen } from './app';
import type { Report, Save } from './company';

/** After the battle: pay, points and who is limping. */
export class Reckoning implements Screen {
  private t = 0;
  private snd = 0;
  constructor(private app: App, private s: Save, private r: Report, private done: () => void) {}
  update(dt: number): void { this.t += dt; }
  draw(ui: Gui): void {
    const { r, s } = this, W = ui.W, H = ui.H, w = Math.min(860, W - 40), h = Math.min(560, H - 24), x = (W - w) / 2, y = (H - h) / 2;
    ui.g.fillStyle = `rgba(8,8,18,${Math.min(0.5, this.t)})`; ui.g.fillRect(0, 0, W, H);
    ui.panel('rk', { x, y, w, h });
    ui.text('Contract met', x + 24, y + 42, { size: 32, font: 'title', color: INK.gold }); ui.text(r.title, x + w - 24, y + 40, { size: 17, font: 'serif', italic: true, align: 'right', color: '#d9cfb4' });
    ui.rule(x + 18, y + 54, w - 36);
    const lw = Math.min(290, w * 0.36), k = Math.min(1, this.t * 1.1);
    let yy = y + 82;
    const line = (a: string, b: string, c: string = INK.text) => { ui.text(a, x + 24, yy, { size: 16.5 }); ui.text(b, x + 24 + lw - 10, yy, { size: 16.5, weight: 800, align: 'right', color: c }); yy += 24; };
    if (r.pay) line('Pay', `${Math.round(r.pay * k)}`, INK.gold);
    if (r.clause !== undefined) line(r.clause ? 'Clause met' : 'Clause missed', r.clause ? `+${Math.round(r.bonus * k)}` : '0', r.clause ? INK.good : INK.faint);
    if (r.loose) line('Found on the field', `+${Math.round(r.loose * k)}`, INK.gold);
    ui.rule(x + 20, yy - 12, lw); yy += 10; line('In the purse', `${s.marks.toLocaleString('en-US')}`, INK.gold);
    if (r.found.length) { yy += 8; ui.text('Into the wagon', x + 24, yy, { size: 13.5, weight: 700, color: INK.gold }); yy += 22; const n: Record<string, number> = {}; for (const i of r.found) n[i] = (n[i] ?? 0) + 1; for (const [i, q] of Object.entries(n).slice(0, 7)) { icon(ui.g, iconOf(item(i)), x + 34, yy - 5, 9); ui.text(`${item(i).name}${q > 1 ? ` ×${q}` : ''}`, x + 50, yy, { size: 16 }); yy += 23; } }
    for (const n of r.lost) { yy += 4; ui.text(`${n} did not come back.`, x + 24, yy, { size: 16, font: 'serif', italic: true, color: INK.bad, max: lw }); yy += 20; }
    for (const id of r.joined) { yy += 4; ui.text(`${s.chars.find((c) => c.id === id)?.name} joins the company.`, x + 24, yy, { size: 16, font: 'serif', italic: true, color: INK.good, max: lw }); yy += 20; }
    const px = x + lw + 44, pw = w - lw - 68, n = r.people.length, rh = Math.min(66, (h - 130) / Math.max(1, n));
    r.people.forEach((p, i) => {
      const c = s.chars.find((q) => q.id === p.id), py = y + 66 + i * rh, a = Math.max(0, Math.min(1, (this.t - 0.25 - i * 0.12) * 1.3));
      if (c) face(ui, { look: c.look, job: c.job }, { x: px, y: py + 2, w: (rh - 8) * 0.84, h: rh - 8 }, p.hurt ? INK.bad : INK.line, p.hurt ? 0.4 : 0, p.lv > p.lv0 ? 'smile' : 'calm');
      const tx = px + rh * 0.84 + 6, tw = pw - rh * 0.84 - 6;
      ui.text(p.name, tx, py + 18, { size: 16.5, weight: 700, max: tw * 0.5 });
      const got = p.xp * a, at = p.xp0 + got, lv = p.lv0 + Math.floor(at / 100);
      ui.text(`Level ${lv}${lv > p.lv0 ? '  up!' : ''}`, tx + tw * 0.52, py + 18, { size: 15, weight: 700, color: lv > p.lv0 ? INK.good : INK.dim });
      ui.bar(tx, py + 27, tw - 4, 6, (at % 100) / 100, INK.gold);
      const jl = p.jl > p.jl0 && a >= 1;
      ui.text(p.jp ? `${job(p.job).name} +${Math.round(p.jp * a)} JP${jl ? `, now level ${p.jl}` : ''}` : 'Watched the wagon', tx, py + 48, { size: 13.5, color: jl ? '#bfe3ff' : INK.dim, max: tw * 0.55 });
      const note = p.hurt ? (c ? 'Hurt: sits out the next one' : 'Buried here') : p.opened.length && a >= 1 ? `Can now be a ${p.opened.map((j) => job(j).name).join(' or ')}` : p.kills ? `${p.kills} felled` : '';
      if (note) ui.text(note, tx + tw - 4, py + 48, { size: 13.5, align: 'right', color: p.hurt ? INK.bad : p.opened.length ? INK.gold : INK.dim, max: tw * 0.45 });
      if (lv > p.lv0 && this.snd <= i) { this.snd = i + 1; this.app.sound.play('win_small'); }
    });
    if (ui.button('rk-go', { x: x + w - 184, y: y + h - 52, w: 160, h: 36 }, 'Onward', { primary: true, keys: ['Enter', ' ', 'z'] })) { if (this.t < 1.2) this.t = 10; else this.done(); }
  }
}
export class Beaten implements Screen {
  private t = 0;
  constructor(private why: string, private retry: () => void, private leave_: () => void, private tip = '') {}
  update(dt: number): void { this.t += dt; }
  draw(ui: Gui): void {
    const a = Math.min(1, this.t), w = 460, more = this.tip ? 26 + ui.wrap(this.tip, 400, 15).length * 19 : 0, h = 232 + more, x = (ui.W - w) / 2, y = (ui.H - h) / 2;
    ui.g.fillStyle = `rgba(16,6,12,${a * 0.68})`; ui.g.fillRect(0, 0, ui.W, ui.H);
    ui.g.globalAlpha = a;
    ui.panel('bt', { x, y, w, h });
    ui.text('The company breaks', ui.W / 2, y + 52, { size: 34, font: 'title', align: 'center', color: '#f0a08a' });
    ui.para(this.why, x + 30, y + 80, w - 60, { size: 16, font: 'serif', italic: true, align: 'center', color: '#d9cfb4' });
    if (this.tip) { ui.rule(x + 30, y + 122, w - 60); ui.para(this.tip, x + 30, y + 144, w - 60, { size: 15, color: INK.text }); }
    ui.g.globalAlpha = 1;
    if (this.t < 0.6) return;
    if (ui.button('bt-r', { x: x + 30, y: y + 130 + more, w: w - 60, h: 36 }, 'Fight it again', { primary: true, keys: ['Enter'] })) this.retry();
    if (ui.button('bt-l', { x: x + 30, y: y + 174 + more, w: w - 60, h: 34 }, 'Back to the map', { keys: ['Escape'] })) this.leave_();
  }
}
/** A page of words on black: chapters, and the end. */
export class Card_ implements Screen {
  private t = 0;
  private over = false;
  constructor(private app: App, private big: string, private top: string, private line: string, private done: () => void, private hold = 3.4, private credits: string[] = []) {}
  flat = true;
  update(dt: number): void { this.t += dt; if (this.t > this.hold && !this.credits.length) this.finish(); }
  private finish(): void { if (this.over) return; this.over = true; this.done(); }
  draw(ui: Gui): void {
    const g = ui.g, a = Math.min(1, this.t * 1.4) * (this.credits.length ? 1 : Math.min(1, Math.max(0, (this.hold - this.t) * 2)));
    g.fillStyle = '#0b0a14'; g.fillRect(0, 0, ui.W, ui.H);
    g.save(); g.globalAlpha = a;
    const cy = this.credits.length ? ui.H * 0.2 : ui.H * 0.46;
    // A lamp, burning low
    const f = g.createRadialGradient(ui.W / 2, cy - 88, 2, ui.W / 2, cy - 88, 120 + Math.sin(this.t * 7) * 6); f.addColorStop(0, 'rgba(255,190,90,0.5)'); f.addColorStop(1, 'rgba(255,150,50,0)'); g.fillStyle = f; g.fillRect(0, 0, ui.W, ui.H);
    g.beginPath(); g.moveTo(ui.W / 2, cy - 112 + Math.sin(this.t * 9) * 2); g.quadraticCurveTo(ui.W / 2 + 11, cy - 90, ui.W / 2, cy - 78); g.quadraticCurveTo(ui.W / 2 - 11, cy - 90, ui.W / 2, cy - 112 + Math.sin(this.t * 9) * 2); g.fillStyle = '#ffe9a8'; g.fill();
    ui.text(this.top, ui.W / 2, cy - 38, { size: 19, align: 'center', color: INK.dim, font: 'serif' });
    ui.text(this.big, ui.W / 2, cy + 14, { size: 58, font: 'title', align: 'center', color: '#f6dba0' });
    ui.rule(ui.W / 2 - 180, cy + 32, 360);
    ui.text(this.line, ui.W / 2, cy + 62, { size: 20, font: 'serif', italic: true, align: 'center', color: '#d9cfb4' });
    this.credits.forEach((c, i) => ui.text(c, ui.W / 2, cy + 112 + i * 25, { size: 17, align: 'center', color: '#cfc4a8', alpha: Math.max(0, Math.min(1, this.t - 0.8 - i * 0.35)) }));
    g.restore();
    if (this.credits.length) { if (this.t > 2 && ui.button('cd-go', { x: ui.W / 2 - 90, y: ui.H - 60, w: 180, h: 36 }, 'Go on', { primary: true, keys: ['Enter', ' '] })) this.finish(); } else if (this.t > 0.5 && (ui.p.released || ui.key('Enter', ' ', 'Escape'))) this.finish();
    void this.app;
  }
}
