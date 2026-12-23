import { CHAPTERS } from '../data/story';
import { talksFor } from '../data/story/talks';
import { NODES, ROADS, SITES, node, type Hunt, type Node } from '../data/world';
import { INK, type Gui } from '../ui/gui';
import { MH, MW, atlas, drawRoad, placeArt, roadPoint } from '../ui/atlas';
import { icon } from '../ui/icons';
import { face } from '../ui/panels';
import type { App, Screen } from './app';
import { canRoam, chapterOf, fit, hasShop, huntsOpen, isOpen, nextStory, topLevel, type Save } from './company';

export interface WorldActs { story(): void; hunt(h: Hunt): void; roam(at: string): void; camp(): void; shop(at: string): void; menu(): void; save(): void }

export class WorldMap implements Screen {
  flat = true;
  private pick: string;
  private road: { path: string[]; leg: number; t: number; then: () => void } | null = null;
  private at: { x: number; y: number };
  private zoomT = 0;

  constructor(private app: App, private s: Save, private act: WorldActs) {
    this.pick = nextStory(s)?.node ?? s.at;
    this.at = node(s.at);
    app.sound.music('map');
  }
  update(dt: number): void {
    const r = this.road;
    if (!r) return;
    const a = r.path[r.leg], b = r.path[r.leg + 1];
    if (!b) { this.road = null; this.s.at = a; r.then(); return; }
    const l = Math.hypot(node(a).x - node(b).x, node(a).y - node(b).y);
    r.t += (dt * 260) / l;
    this.at = roadPoint(a, b, Math.min(1, r.t));
    if (r.t >= 1) { r.t = 0; r.leg++; this.app.sound.play('step'); this.s.at = b; }
  }
  private route(to: string): string[] {
    const prev = new Map<string, string>([[this.s.at, '']]), q = [this.s.at];
    while (q.length) {
      const a = q.shift()!;
      if (a === to) break;
      for (const [x, y] of ROADS) for (const [p, r] of [[x, y], [y, x]]) if (p === a && !prev.has(r) && isOpen(this.s, r)) { prev.set(r, a); q.push(r); }
    }
    const path: string[] = [];
    for (let c: string | undefined = to; c; c = prev.get(c)) path.unshift(c);
    return prev.has(to) ? path : [to];
  }
  private go(to: string, then: () => void): void { if (this.road) return; if (this.s.at === to) { then(); return; } this.road = { path: this.route(to), leg: 0, t: 0, then }; }

  draw(ui: Gui): void {
    const { s } = this, g = ui.g, W = ui.W, H = ui.H, side = 304;
    g.fillStyle = '#2b2430'; g.fillRect(0, 0, W, H);
    const mw = W - side, k = Math.max(mw / MW, H / MH), ox = Math.min(0, (mw - MW * k) / 2) + 0, oy = (H - MH * k) / 2;
    g.save(); g.beginPath(); g.rect(0, 0, W - side, H); g.clip();
    // Follow the company a little when the sheet is wider than the window
    const pan = Math.max(mw - MW * k, Math.min(0, mw / 2 - (this.road ? this.at.x : (this.at.x + node(this.pick).x) / 2) * k)), px = MW * k > mw ? pan : ox;
    this.zoomT += (px - this.zoomT) * Math.min(1, ui.dt * 5) || 0;
    const X = MW * k > mw ? this.zoomT : ox;
    g.translate(X, oy); g.scale(k, k);
    g.fillStyle = '#8a9e9e'; g.fillRect(-400, -400, 1800, 1400);
    g.drawImage(atlas(k * ui.s), 0, 0, MW, MH);
    const n = nextStory(s);
    for (const [a, b] of ROADS) if (isOpen(s, a) && isOpen(s, b)) drawRoad(g, a, b, false);
    const hunts = huntsOpen(s);
    for (const q of [...NODES].sort((a, b) => a.y - b.y)) {
      if (!isOpen(s, q.id)) continue;
      const r = { x: (q.x - 26) * k + X, y: (q.y - 26) * k + oy, w: 52 * k, h: 48 * k };
      const z = ui.zone(`n-${q.id}`, r);
      if (z.click && !this.road) { this.pick = q.id; this.app.sound.play('ok'); }
      const on = this.pick === q.id;
      if (on || z.hot) { g.beginPath(); g.ellipse(q.x, q.y + 6, 31, 17, 0, 0, 7); g.fillStyle = on ? 'rgba(240,197,106,0.5)' : 'rgba(255,240,200,0.32)'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#7a4a26'; g.stroke(); }
      placeArt(g, q.art, q.x, q.y, 1.06);
      const story = n?.node === q.id;
      const f = Math.sin(ui.time * 4) * 3;
      if (story) { g.save(); g.translate(q.x, q.y - 44 + f); g.fillStyle = '#c8402f'; g.strokeStyle = '#2a140c'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 13); g.lineTo(-9, -2); g.arc(0, -5, 9.5, Math.PI - 0.3, 0.3); g.closePath(); g.fill(); g.stroke(); ui.text('!', 0, 0, { size: 16, weight: 800, align: 'center', color: '#fff3d8', shadow: false }); g.restore(); } else if (hunts.some((h) => h.at === q.id)) { icon(g, 'skull', q.x + 23, q.y - 21, 9); }
      ui.text(q.name, q.x, q.y + 34, { size: 16, font: 'serif', weight: 700, align: 'center', color: '#33200f', stroke: '#ecdcb6', shadow: false });
    }
    // The company, a pennon on a stick
    const { x, y } = this.at, w = Math.sin(ui.time * 5) * 2;
    g.lineWidth = 2.4; g.strokeStyle = '#2a140c'; g.beginPath(); g.moveTo(x - 14, y + 4); g.lineTo(x - 14, y - 34); g.stroke();
    g.beginPath(); g.moveTo(x - 14, y - 34); g.quadraticCurveTo(x - 2, y - 38 + w, x + 12, y - 29 - w); g.quadraticCurveTo(x, y - 22 + w, x - 14, y - 18); g.closePath(); g.fillStyle = '#3f6f8f'; g.fill(); g.lineWidth = 1.5; g.stroke();
    g.beginPath(); g.arc(x - 6, y - 27.5, 4, 0, 7); g.fillStyle = '#e8b04a'; g.fill(); g.stroke();
    g.restore();

    // Heading
    const day = s.ended !== undefined ? 'After' : `Day ${n?.day ?? 366}`;
    const ch = CHAPTERS[chapterOf(s)];
    ui.panel('w-head', { x: 12, y: 12, w: 316, h: 58 }, { plain: true, alpha: 0.9 });
    ui.text(s.ended !== undefined ? 'The company, afterwards' : ch.name, 28, 38, { size: 23, font: 'title', color: INK.gold, max: 284 });
    ui.text(`${day}   ·   ${s.marks.toLocaleString('en-US')} marks   ·   ${s.chars.length} in the company`, 28, 58, { size: 14, color: INK.dim, max: 284 });

    this.side(ui, node(this.pick), { x: W - side, y: 0, w: side, h: H });
    if (ui.key('Escape')) this.act.menu();
    for (const [keys, dx, dy] of [[['ArrowUp', 'w'], 0, -1], [['ArrowDown', 's'], 0, 1], [['ArrowLeft', 'a'], -1, 0], [['ArrowRight', 'd'], 1, 0]] as const) if (ui.key(...keys) && !this.road) {
      const a = node(this.pick), off = (q: Node) => { const x = q.x - a.x, y = q.y - a.y, l = Math.hypot(x, y); return (x * dx + y * dy) / l < 0.4 ? Infinity : l * (2 - (x * dx + y * dy) / l); };
      const to = NODES.filter((q) => q.id !== a.id && isOpen(s, q.id) && off(q) < Infinity).sort((p, q) => off(p) - off(q))[0];
      if (to) { this.pick = to.id; this.app.sound.play('hover'); }
    }
  }

  private side(ui: Gui, q: Node, r: { x: number; y: number; w: number; h: number }): void {
    const { s } = this, g = ui.g, n = nextStory(s);
    g.fillStyle = '#171b2d'; g.fillRect(r.x, r.y, r.w, r.h); g.fillStyle = INK.line; g.fillRect(r.x, 0, 1.6, r.h);
    ui.block('w-side', r);
    const x = r.x + 20, w = r.w - 40, busy = !!this.road;
    ui.text(q.name, x, 40, { size: 27, font: 'title', color: INK.gold, max: w }); ui.rule(x - 6, 50, w + 12);
    let y = ui.para(q.line, x, 71, w, { size: 15.5, font: 'serif', color: '#d9cfb4' }) + 6;
    const btn = (id: string, t: string, o: Parameters<Gui['button']>[3] = {}) => { const hit = ui.button(id, { x, y, w, h: 36 }, t, { ...o, off: o.off || busy }); y += 42; return hit; };
    if (n?.node === q.id) {
      const ls = ui.wrap(n.blurb, w - 26, 15), h = ls.length * 18.5 + 82;
      g.fillStyle = 'rgba(200,64,47,0.14)'; ui.round({ x: x - 4, y, w: w + 8, h: h + 42 }, 6); g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(224,112,95,0.6)'; g.stroke();
      ui.text(n.title, x + 9, y + 25, { size: 19, weight: 800, color: '#ffd9c8', max: w - 18 });
      let yy = y + 45; for (const l of ls) { ui.text(l, x + 9, yy, { size: 15 }); yy += 18.5; }
      const lv = topLevel(s), hard = n.level - lv;
      ui.text(`Foes around level ${n.level}`, x + 9, yy + 4, { size: 14, color: hard >= 3 ? INK.bad : hard >= 1 ? INK.gold : INK.good }); if (n.pay) ui.text(`${n.pay} marks`, x + w - 9, yy + 4, { size: 14, align: 'right', color: INK.gold });
      ui.text(`Your best are level ${lv}`, x + 9, yy + 22, { size: 14, color: INK.dim });
      y += h;
      const off = s.chars.filter(fit).length === 0;
      if (ui.button('w-story', { x: x + 6, y, w: w - 12, h: 34 }, 'March', { primary: true, keys: ['Enter'], off: off || busy })) this.go(q.id, this.act.story);
      y += 50;
    }
    for (const h of huntsOpen(s).filter((z) => z.at === q.id)) {
      const ls = ui.wrap(h.text, w - 26, 14.5), hh = ls.length * 18 + 54;
      if (y + hh + 40 > r.h - 150) break;
      g.fillStyle = 'rgba(240,197,106,0.1)'; ui.round({ x: x - 4, y, w: w + 8, h: hh + 40 }, 6); g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(240,197,106,0.45)'; g.stroke();
      icon(g, 'skull', x + 14, y + 18, 8); ui.text(h.title, x + 28, y + 24, { size: 17, weight: 800, color: INK.gold, max: w - 38 });
      let yy = y + 44; for (const l of ls) { ui.text(l, x + 9, yy, { size: 14.5 }); yy += 18; }
      ui.text(`Level ${h.level}`, x + 9, yy + 2, { size: 13.5, color: h.level > topLevel(s) + 2 ? INK.bad : INK.dim }); ui.text(`${h.marks} marks, and a keepsake`, x + w - 9, yy + 2, { size: 13.5, align: 'right', color: INK.dim });
      y += hh;
      if (ui.button(`w-h-${h.id}`, { x: x + 6, y, w: w - 12, h: 30 }, 'Take the job', { size: 15, off: busy })) this.go(q.id, () => this.act.hunt(h));
      y += 48;
    }
    if (hasShop(s, q.id) && btn('w-shop', 'Shops and tavern')) this.go(q.id, () => this.act.shop(q.id));
    if (SITES[q.id] && canRoam(s, q.id) && btn('w-roam', 'Look for trouble')) this.go(q.id, () => this.act.roam(q.id));
    if (this.s.at !== q.id && y < r.h - 200 && btn('w-go', 'Travel here', { keys: ['Enter'] })) this.go(q.id, () => {});
    // Always at the foot
    y = r.h - 138;
    ui.rule(x - 6, y - 12, w + 12);
    const list = s.chars.slice(0, 7);
    list.forEach((c, i) => { face(ui, { look: c.look, job: c.job }, { x: x + i * 38, y, w: 33, h: 39 }, c.hurt ? '#e0705f' : INK.line, c.hurt ? 0.5 : 0); });
    y += 48;
    if (ui.button('w-camp', { x, y, w, h: 36 }, talksFor(s).length ? 'The company: a word by the fire' : 'The company', { size: talksFor(s).length ? 15 : undefined, primary: n?.node !== q.id, keys: ['c'], hint: 'C', off: busy })) this.act.camp();
    y += 42;
    if (ui.button('w-save', { x, y, w: (w - 8) / 2, h: 30 }, 'Save', { size: 15, off: busy })) this.act.save();
    if (ui.button('w-menu', { x: x + (w + 8) / 2, y, w: (w - 8) / 2, h: 30 }, 'Menu', { size: 15, off: busy })) this.act.menu();
  }
}
