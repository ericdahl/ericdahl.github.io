import { ITEMS } from '../data/items';
import { job } from '../data/jobs';
import { buildMap, mapSpec } from '../data/maps';
import { node } from '../data/world';
import type { Char, Item, Slot } from '../sim/types';
import { canEquip } from '../sim/units';
import { INK, type Gui } from '../ui/gui';
import { icon, iconOf } from '../ui/icons';
import { face } from '../ui/panels';
import type { App, Screen } from './app';
import { MAX_COMPANY, equip, hands, hire, hirePrice, put, sellPrice, stock, worth, type Save } from './company';

const TABS = [['weapon', 'Arms'], ['body', 'Armour'], ['acc', 'Charms'], ['use', 'Remedies'], ['sell', 'Sell'], ['hire', 'Tavern']] as const;
type Tab = (typeof TABS)[number][0];
const KEEP = [
  'Mind the step. Mind the prices. Mind your own business.', 'All of it’s good. Some of it’s even paid for.', 'You break it, you’ve bought it. You bleed on it, same.', 'I don’t take the shiny ones any more. Old coin only.',
];

export class Shop implements Screen {
  private tab: Tab = 'weapon';
  private wear = '';
  private line: string;
  constructor(private app: App, private s: Save, private at: string, private done: () => void) {
    const m = mapSpec('market');
    app.board.setMap(buildMap(m), 'dusk');
    const b = app.board, st = b.stage;
    st.zoom = st.zoomTo = 6.5; st.look(9.4, 4.6, true); st.shift = { x: 0.33, y: 0 }; st.yaw = st.yawTo = Math.PI / 4;
    b.spawn('keep', '', { body: 'human', skin: '#d69c70', hair: '#7a4a26', style: 'bald', beard: 'full', c1: '#8a5c35', c2: '#d9a441', scale: 1.08 }, 'recruit', {}, 0, 9, 4, 0);
    const w = s.chars[0]; b.spawn('wren', '', w.look, w.job, w.eq, 0, 9, 6, 2);
    b.spawn('b', '', s.chars[1].look, s.chars[1].job, s.chars[1].eq, 0, 10, 7, 2);
    this.line = KEEP[s.battles % KEEP.length];
    app.sound.music('town');
  }
  leave(): void { this.app.board.stage.shift = { x: 0, y: 0 }; }
  update(): void { /* still life */ }
  draw(ui: Gui): void {
    const { s } = this, W = ui.W, H = ui.H, w = Math.min(690, W - 250), h = H - 24, x = 12;
    ui.panel('s-main', { x, y: 12, w, h });
    ui.text(node(this.at).name, x + 20, 44, { size: 27, font: 'title', color: INK.gold });
    ui.text(`${s.marks.toLocaleString('en-US')} marks`, x + w - 22, 42, { size: 19, weight: 800, align: 'right', color: INK.gold }); icon(ui.g, 'marks', x + w - 34 - ui.measure(`${s.marks.toLocaleString('en-US')} marks`, 19, 'body', 800), 36, 8);
    const tw = (w - 40) / TABS.length;
    TABS.forEach(([t, l], i) => { if (ui.button(`st-${t}`, { x: x + 20 + i * tw, y: 56, w: tw - 6, h: 30 }, l, { on: this.tab === t, size: 15.5, keys: [String(i + 1)] })) { this.tab = t; ui.setFocus('shop', 0); } });
    const r = { x: x + 20, y: 98, w: w - 40, h: h - 152 };
    if (this.tab === 'hire') this.tavern(ui, r); else this.goods(ui, r);
    if (ui.button('s-back', { x: x + 20, y: H - 54, w: 140, h: 32 }, 'Leave', { sound: 'back' }) || ui.key('Escape', 'Backspace')) this.done();
    ui.text(this.line, x + 178, H - 32, { size: 15, font: 'serif', italic: true, color: INK.dim, max: w - 200 });
  }
  private goods(ui: Gui, r: { x: number; y: number; w: number; h: number }): void {
    const { s } = this, sell = this.tab === 'sell';
    const list: Item[] = sell ? Object.keys(s.stash).map((i) => ITEMS[i]).filter((i) => i && i.price > 0) : stock(s).filter((i) => (this.tab === 'weapon' ? i.slot === 'weapon' || i.slot === 'off' : this.tab === 'body' ? i.slot === 'head' || i.slot === 'body' : i.slot === this.tab));
    if (!sell) list.sort((a, b) => a.slot === b.slot ? (a.kind ?? '') === (b.kind ?? '') ? b.tier - a.tier : (a.kind ?? '') < (b.kind ?? '') ? -1 : 1 : 0);
    const lw = r.w * 0.5;
    const rows = list.map((i) => ({ label: i.name, right: `${sell ? sellPrice(i) : i.price}`, sub: i.desc, off: !sell && s.marks < i.price, icon: (g: Gui['g'], a: number, b: number, z: number) => icon(g, iconOf(i), a, b, z), color: undefined }));
    if (!rows.length) { ui.text(sell ? 'Nothing spare in the wagon.' : 'Sold out.', r.x, r.y + 24, { size: 16, color: INK.dim }); return; }
    let foc = ui.focused('shop');
    const k = ui.list('shop', { x: r.x, y: r.y, w: lw, h: r.h }, rows, { row: 41, size: 16, onHover: (q) => { foc = q; } });
    const it = list[Math.min(foc, list.length - 1)], x = r.x + lw + 20, w = r.w - lw - 20;
    icon(ui.g, iconOf(it), x + 16, r.y + 20, 16);
    ui.text(it.name, x + 42, r.y + 18, { size: 20, weight: 800, color: '#fff3d8', max: w - 42 });
    ui.text(`${it.wp ? `Power ${it.wp}` : ''}${it.wp && s.stash[it.id] ? '   ' : ''}${s.stash[it.id] ? `${s.stash[it.id]} in the wagon` : ''}`, x + 42, r.y + 37, { size: 13.5, color: INK.dim });
    let y = ui.para(it.desc, x, r.y + 62, w, { size: 15.5, font: 'serif' }) + 4;
    if (it.slot !== 'use') {
      ui.text(sell ? 'Who could wear it' : 'Tap a face to buy it for them', x, y + 8, { size: 13, color: INK.gold, weight: 700 }); y += 18;
      const can = s.chars.map((c) => ({ c, slot: it.slot as Slot, ok: canEquip(c, it, it.slot as Slot) })), cols = Math.floor((w + 6) / 48);
      can.forEach(({ c, slot, ok }, i) => {
        const q = { x: x + (i % cols) * 48, y: y + Math.floor(i / cols) * 70, w: 40, h: 48 }, z = ui.zone(`sf${i}`, q);
        const old = c.eq[slot] ? worth(c, ITEMS[c.eq[slot]!]) : 0, d = worth(c, it) - old;
        face(ui, { look: c.look, job: c.job }, q, z.hot && ok ? INK.gold : ok ? (d > 0.1 ? INK.good : INK.line) : '#3a3a48', ok ? 0 : 0.72);
        if (c.eq[slot] === it.id) ui.text('Worn', q.x + 20, q.y + 62, { size: 12, align: 'center', color: INK.dim }); else if (ok) ui.text(d > 0.1 ? 'Better' : d < -0.1 ? 'Worse' : 'Same', q.x + 20, q.y + 62, { size: 12, align: 'center', color: d > 0.1 ? INK.good : d < -0.1 ? INK.bad : INK.dim });
        if (z.hot) this.wear = c.name;
        if (z.hot && !sell) ui.tip = { x: q.x - 100, y: q.y - 90, title: `${c.name}, ${job(c.job).name}`, body: ok ? `Wearing: ${c.eq[slot] ? ITEMS[c.eq[slot]!].name : 'nothing'}. ${c.eq[slot] ? ITEMS[c.eq[slot]!].desc : ''}` : `A ${job(c.job).name} cannot use this.` };
        if (z.click && ok && !sell && c.eq[slot] !== it.id) this.buyFor(c, slot, it);
      });
    }
    const by = r.y + r.h - 38, price = sell ? sellPrice(it) : it.price;
    if (ui.button('s-go', { x, y: by, w: it.slot === 'use' && !sell ? w * 0.6 : w, h: 36 }, `${sell ? 'Sell' : 'Buy'} for ${price}`, { primary: true, off: !sell && s.marks < price, sound: 'coin' }) || k >= 0 && !ui.p.touch) this.deal(it, 1, sell);
    if (it.slot === 'use' && !sell && ui.button('s-5', { x: x + w * 0.6 + 6, y: by, w: w * 0.4 - 6, h: 36 }, `Five, ${price * 5}`, { off: s.marks < price * 5, sound: 'coin', size: 15 })) this.deal(it, 5, false);
  }
  private deal(it: Item, n: number, sell: boolean): void {
    const { s } = this;
    if (sell) { if (!s.stash[it.id]) return; put(s, it.id, -1); s.marks += sellPrice(it); } else { if (s.marks < it.price * n) return; s.marks -= it.price * n; put(s, it.id, n); }
    this.app.sound.play('coin');
  }
  private buyFor(c: Char, slot: Slot, it: Item): void {
    const { s } = this;
    if (!s.stash[it.id]) { if (s.marks < it.price) { this.app.sound.play('deny'); return; } s.marks -= it.price; put(s, it.id); this.app.sound.play('coin'); }
    equip(s, c, slot, it.id);
    const b = this.app.board; const id = c.id === 'wren' ? 'wren' : c.id === s.chars[1].id ? 'b' : '';
    if (id) { const a = b.actors.get(id)!; b.spawn(id, '', c.look, c.job, c.eq, 0, a.x, a.y, 0).fig.play('cheer'); }
  }
  private tavern(ui: Gui, r: { x: number; y: number; w: number; h: number }): void {
    const { s } = this, list = hands(s);
    if (!list.length) { ui.text('Nobody left at the bar who can stand. Come back after the next job.', r.x, r.y + 24, { size: 16, color: INK.dim, max: r.w }); return; }
    const cw = (r.w - 12) / 2, ch = Math.min(168, (r.h - 10) / 2);
    list.slice(0, 4).forEach((c, i) => {
      const q = { x: r.x + (i % 2) * (cw + 12), y: r.y + Math.floor(i / 2) * (ch + 10), w: cw, h: ch };
      ui.g.fillStyle = 'rgba(255,255,255,0.05)'; ui.round(q, 5); ui.g.fill();
      face(ui, { look: c.look, job: c.job }, { x: q.x + 10, y: q.y + 10, w: 74, h: 89 }, INK.line);
      const x = q.x + 96, w = cw - 106;
      ui.text(c.name, x, q.y + 28, { size: 18, weight: 800, color: '#fff3d8', max: w });
      ui.text(`Level ${c.level} ${job(c.job).name}`, x, q.y + 46, { size: 14, color: INK.dim, max: w });
      ui.text(`Nerve ${c.nerve}   Kindle ${c.kindle}`, x, q.y + 64, { size: 14, color: INK.dim });
      ui.text(c.nerve > 62 ? 'Has done this before.' : c.kindle > 62 ? 'Sees things in candles.' : c.level > 1 ? 'Needs the money.' : 'Lied about something.', x, q.y + 83, { size: 14, font: 'serif', italic: true, color: '#cfc4a8', max: w });
      const p = hirePrice(c);
      if (ui.button(`h${i}`, { x: x, y: q.y + ch - 42, w, h: 32 }, s.chars.length >= MAX_COMPANY ? 'No room' : `Hire for ${p}`, { primary: s.marks >= p, off: s.marks < p || s.chars.length >= MAX_COMPANY, size: 15.5, sound: 'win_small' })) hire(s, c);
    });
    void this.wear;
  }
}
