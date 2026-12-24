import { ABILITIES } from '../data/abilities';
import { ITEMS, item } from '../data/items';
import { JOBS, JOB_LEVELS, PASSIVES, job } from '../data/jobs';
import { buildMap, mapSpec, type Sky } from '../data/maps';
import type { Char, Dir, PassiveKind, Slot, Stats } from '../sim/types';
import { canEquip, learned, statsOf } from '../sim/units';
import { INK, type Gui, type Rect } from '../ui/gui';
import { icon, iconOf } from '../ui/icons';
import { abilityFoot, face } from '../ui/panels';
import type { App, Screen } from './app';
import { talksFor, type FireTalk } from '../data/story/talks';
import { SLOTS, costOf, dismiss, dress, equip, jobsFor, learn, levelIn, missing, options, setJob, suggest, unlocked, type Save } from './company';

type Tab = 'kit' | 'learn' | 'habits' | 'jobs';
const TABS: [Tab, string][] = [['kit', 'Gear'], ['learn', 'Learn'], ['habits', 'Loadout'], ['jobs', 'Jobs']];
const SPOTS: [number, number, Dir][] = [[4, 4, 3], [6, 3, 1], [5, 3, 0], [4, 3, 3], [6, 4, 1], [3, 4, 3], [7, 3, 1], [3, 5, 3], [7, 4, 1], [5, 2, 0], [2, 3, 3], [8, 4, 1], [4, 2, 0], [6, 2, 0], [2, 5, 3], [8, 2, 1]];
/** Where whoever you are talking to comes and stands. */
const FRONT: [number, number] = [5, 6];
const SLOTNAME: Record<Slot, string> = { weapon: 'Weapon', off: 'Off hand', head: 'Head', body: 'Body', acc: 'Charm' };

/** Stand the whole company round the fire. */
export function pitch(app: App, s: Save, sky: Sky = 'dusk'): void {
  const b = app.board;
  b.setMap(buildMap(mapSpec('camp')), sky);
  s.chars.forEach((c, i) => { const [x, y, d] = SPOTS[i % SPOTS.length]; const a = b.spawn(c.id, c.name, c.look, c.job, c.eq, 0, x, y, d); if (c.hurt) { a.fig.hold = 'kneel'; a.fig.anim = 'kneel'; } });
  b.stage.zoom = b.stage.zoomTo = 6.2;
}

export class Camp implements Screen {
  private who: string;
  private tab: Tab = 'kit';
  private slot: Slot | null = null;
  private learnJob = '';
  private part: 'second' | PassiveKind | null = null;
  private jobPick = '';
  private sure = '';
  private scroll = 0;

  constructor(private app: App, private s: Save, private done: () => void, private talk: (t: FireTalk) => void = () => {}) {
    this.who = s.chars[0].id;
    pitch(app, s);
    app.sound.music('camp');
    this.focus();
  }
  enter(): void { this.app.board.stage.setShift(0.36, -0.06); }
  update(): void { /* nothing moves on its own */ }
  private get c(): Char { return this.s.chars.find((q) => q.id === this.who) ?? this.s.chars[0]; }
  private focus(): void {
    const b = this.app.board;
    this.s.chars.forEach((c, i) => {
      const a = b.actors.get(c.id);
      if (!a) return;
      const [x, y, d] = c.id === this.who ? [...FRONT, 0 as Dir] : SPOTS[i % SPOTS.length];
      if (a.x !== x || a.y !== y) { a.x = x; a.y = y; a.h = b.at(x, y).y; a.fig.face(d, true); if (c.id === this.who) b.fx.puff(b.at(x, y), 5); }
    });
    b.stage.look(FRONT[0] - 0.4, FRONT[1] - 0.4); b.stage.zoomTo = 4.6;
    this.slot = null; this.part = null; this.learnJob = this.c.job; this.jobPick = this.c.job; this.sure = '';
  }
  private redress(): void {
    const c = this.c, a = this.app.board.actors.get(c.id);
    if (!a) return;
    const n = this.app.board.spawn(c.id, c.name, c.look, c.job, c.eq, 0, a.x, a.y, 0);
    n.fig.play('cheer'); n.fig.hold = 'idle';
    this.app.board.fx.puff(this.app.board.at(n.x, n.y), 6);
  }

  draw(ui: Gui): void {
    const { s } = this, W = ui.W, H = ui.H;
    // Who
    const lw = 214, top = 12, rows = s.chars, rh = Math.max(40, Math.min(54, (H - top - 112) / Math.max(6, rows.length)));
    ui.panel('c-list', { x: 12, y: top, w: lw, h: H - 24 }, { title: 'The company' });
    const lh = H - 24 - 98, maxS = Math.max(0, rows.length * rh - lh);
    if (ui.p.x < 12 + lw) this.scroll = Math.max(0, Math.min(maxS, this.scroll + ui.p.wheel * 0.5 - (ui.p.dragging && ui.p.down ? ui.p.dragY : 0)));
    ui.g.save(); ui.g.beginPath(); ui.g.rect(12, top + 44, lw, lh); ui.g.clip();
    rows.forEach((c, i) => {
      const r = { x: 22, y: top + 46 + i * rh - this.scroll, w: lw - 20, h: rh - 4 };
      if (r.y + r.h < top + 44 || r.y > top + 44 + lh) return;
      const z = ui.zone(`cw${i}`, { ...r, y: Math.max(r.y, top + 44), h: Math.min(r.h, top + 44 + lh - r.y) }), on = c.id === this.who;
      if (on || z.hot) { ui.g.fillStyle = on ? 'rgba(240,197,106,0.24)' : 'rgba(240,197,106,0.1)'; ui.round(r, 4); ui.g.fill(); }
      face(ui, { look: c.look, job: c.job }, { x: r.x + 4, y: r.y + 3, w: (r.h - 6) * 0.84, h: r.h - 6 }, on ? INK.gold : INK.line, c.hurt ? 0.5 : 0);
      const tx = r.x + r.h * 0.84 + 10;
      ui.text(c.name, tx, r.y + r.h / 2 - 3, { size: 15.5, weight: 700, max: r.w - r.h - 2, color: on ? '#fff3d2' : INK.text });
      ui.text(c.hurt ? 'Hurt: sits out the next one' : `Lv ${c.level} ${job(c.job).name}`, tx, r.y + r.h / 2 + 13, { size: 13, color: c.hurt ? INK.bad : INK.dim, max: r.w - r.h - 2 });
      if (canLearn(c)) { ui.g.beginPath(); ui.g.arc(r.x + r.w - 9, r.y + 10, 4, 0, 7); ui.g.fillStyle = '#7fd0ff'; ui.g.fill(); }
      if (z.click && !on) { this.who = c.id; this.focus(); this.app.sound.play('ok'); }
    });
    ui.g.restore();
    // Somebody wants a word
    const say = talksFor(s)[0];
    if (say) {
      const tw = 214, tx = W - tw - 16, ty = 16;
      ui.panel('c-talk', { x: tx, y: ty, w: tw, h: 104 }, { plain: true });
      ui.text('By the fire', tx + 16, ty + 24, { size: 13, weight: 700, color: INK.gold });
      ui.text(say.title, tx + 16, ty + 46, { size: 17, font: 'serif', max: tw - 32 });
      if (ui.button('c-hear', { x: tx + 14, y: ty + 60, w: tw - 28, h: 32 }, 'Sit down with them', { size: 15, primary: true, keys: ['t'] })) { this.talk(say); return; }
    }
    if (ui.button('c-back', { x: 26, y: H - 56, w: lw - 28, h: 34 }, 'Back to the map', { size: 16, sound: 'back' }) || ui.key('Escape', 'Backspace')) { this.done(); return; }
    if (ui.key('ArrowDown', 's')) this.step(1);
    if (ui.key('ArrowUp', 'w')) this.step(-1);

    const c = this.c, x = 12 + lw + 10, w = Math.min(560, W - x - 230), h = H - 24;
    ui.panel('c-main', { x, y: 12, w, h });
    ui.text(c.name, x + 20, 44, { size: 27, font: 'title', color: INK.gold, max: w - 200 });
    ui.text(`Level ${c.level} ${job(c.job).name}`, x + 20, 64, { size: 15, color: INK.dim });
    ui.bar(x + w - 170, 34, 150, 7, c.xp / 100, INK.gold); ui.text(`${c.xp} of 100 XP`, x + w - 20, 58, { size: 13, align: 'right', color: INK.dim });
    const tw = (w - 40) / TABS.length;
    TABS.forEach(([t, l], i) => { if (ui.button(`tab-${t}`, { x: x + 20 + i * tw, y: 76, w: tw - 6, h: 30 }, l, { on: this.tab === t, size: 16, keys: [String(i + 1)] })) { this.tab = t; this.slot = null; this.part = null; } });
    const r = { x: x + 20, y: 122, w: w - 40, h: h - 124 };
    if (this.tab === 'kit') this.kit(ui, c, r);
    if (this.tab === 'learn') this.learning(ui, c, r);
    if (this.tab === 'habits') this.habits(ui, c, r);
    if (this.tab === 'jobs') this.jobs(ui, c, r);
    if (!c.named) {
      const bw = 200, bx = W - bw - 16;
      if (ui.button('c-go', { x: bx, y: H - 46, w: bw, h: 30 }, this.sure === c.id ? 'Really let them go?' : 'Let them go', { size: 14, off: s.chars.length <= 4 })) { if (this.sure === c.id) { dismiss(s, c); this.app.board.remove(c.id); this.who = s.chars[0].id; this.focus(); } else this.sure = c.id; }
    }
  }
  private step(d: number): void { const i = this.s.chars.findIndex((q) => q.id === this.who); this.who = this.s.chars[(i + d + this.s.chars.length) % this.s.chars.length].id; this.focus(); }

  private stats(ui: Gui, c: Char, r: Rect, other?: Stats): number {
    const a = statsOf(c), ev = (q: Stats) => Math.round(100 * (1 - (1 - q.ev / 100) * (1 - q.shield / 100) * (1 - q.cloak / 100)));
    const L: [string, number, number | undefined][] = [['HP', a.hp, other?.hp], ['MP', a.mp, other?.mp], ['Attack', a.pa, other?.pa], ['Magic', a.ma, other?.ma], ['Speed', a.sp, other?.sp], ['Move', a.mv, other?.mv], ['Jump', a.jump, other?.jump], ['Evade', ev(a), other ? ev(other) : undefined], ['Nerve', c.nerve, undefined], ['Kindle', c.kindle, undefined]];
    const cols = 5, cw = r.w / cols;
    L.forEach(([k, v, n], i) => {
      const x = r.x + (i % cols) * cw, y = r.y + Math.floor(i / cols) * 36, d = n !== undefined ? n - v : 0;
      ui.text(k, x, y + 11, { size: 12.5, color: INK.dim });
      const t = ui.text(String(Math.round(n ?? v)), x, y + 28, { size: 18, weight: 800, color: d > 0.04 ? INK.good : d < -0.04 ? INK.bad : INK.text });
      if (Math.abs(d) > 0.04) ui.text(`${d > 0 ? '+' : ''}${Math.round(d * 10) / 10}`, x + t + 5, y + 28, { size: 12.5, color: d > 0 ? INK.good : INK.bad });
    });
    return r.y + 78;
  }

  private kit(ui: Gui, c: Char, r: Rect): void {
    const { s } = this;
    let hoverStats: Stats | undefined;
    const slotY = r.y + 94, rh = 34;
    const lw = this.slot ? r.w * 0.45 : r.w;
    SLOTS.forEach((sl, i) => {
      const y = slotY + i * (rh + 4), it = c.eq[sl] ? item(c.eq[sl]!) : undefined, q = { x: r.x, y, w: lw, h: rh };
      const z = ui.zone(`k-${sl}`, q), on = this.slot === sl, n = options(s, c, sl).length;
      ui.g.fillStyle = on ? 'rgba(240,197,106,0.26)' : z.hot ? 'rgba(240,197,106,0.14)' : 'rgba(255,255,255,0.045)'; ui.round(q, 4); ui.g.fill();
      if (it) icon(ui.g, iconOf(it), q.x + 18, y + rh / 2, 11);
      ui.text(it?.name ?? 'Empty', q.x + 38, y + (this.slot ? 22 : 22), { size: 16.5, weight: 700, color: it ? INK.text : INK.faint, max: lw - (this.slot ? 48 : 250) });
      if (!this.slot) { ui.text(it?.desc ?? (n ? `${n} in the wagon will fit` : ''), q.x + lw - 10, y + 22, { size: 13.5, align: 'right', color: INK.dim, max: lw - 200 }); }
      if (z.click) { this.slot = on ? null : sl; this.app.sound.play('ok'); ui.setFocus('kit', 0); }
    });
    if (this.slot) {
      const sl = this.slot, list = options(s, c, sl), ox = r.x + lw + 14, ow = r.w - lw - 14, cur = c.eq[sl];
      ui.text(`${SLOTNAME[sl]}: in the wagon`, ox, slotY - 8, { size: 13.5, color: INK.gold, weight: 700 });
      const rows = [...(cur ? [{ label: 'Take it off', sub: ITEMS[cur].name, id: null as string | null }] : []), ...list.map((i) => ({ label: i.name, sub: i.desc, right: `×${s.stash[i.id]}`, icon: (g: Gui['g'], a: number, b: number, z: number) => icon(g, iconOf(i), a, b, z), id: i.id as string | null }))];
      if (!rows.length) ui.para('Nothing in the wagon fits. The towns sell more.', ox, slotY + 18, ow, { size: 15, color: INK.dim });
      let hov = -1;
      const p = ui.list('kit', { x: ox, y: slotY, w: ow, h: r.h - (slotY - r.y) - 10 }, rows, { row: 44, size: 16, keys: false, onHover: (i) => { hov = i; } });
      if (hov >= 0 && !ui.p.touch) { const t: Char = { ...c, eq: { ...c.eq } }; const id = rows[hov].id; if (id) t.eq[sl] = id; else delete t.eq[sl]; if (sl === 'weapon' && t.eq.off && !canEquip(t, item(t.eq.off), 'off')) delete t.eq.off; hoverStats = statsOf(t); }
      if (p >= 0) { equip(s, c, sl, rows[p].id); this.slot = null; this.redress(); }
    } else {
      const y = slotY + 5 * (rh + 4) + 8;
      if (y + 36 < r.y + r.h + 10) {
        if (ui.button('k-best', { x: r.x, y, w: 168, h: 32 }, 'Best of the wagon', { size: 15 })) { if (dress(s, c)) this.redress(); }
        if (ui.button('k-all', { x: r.x + 176, y, w: 168, h: 32 }, 'Dress everyone', { size: 15 })) { let n = 0; for (const q of s.chars) n += dress(s, q); if (n) this.redress(); }
      }
      const yy = y + 52;
      if (yy + 40 < r.y + r.h) ui.para(job(c.job).desc, r.x, yy, r.w, { size: 15, font: 'serif', italic: true, color: '#cfc4a8' });
    }
    this.stats(ui, c, r, hoverStats);
  }

  private learning(ui: Gui, c: Char, r: Rect): void {
    const mine = jobsFor(c).filter((j) => unlocked(c, j) && ((c.jpTotal[j] ?? 0) > 0 || j === c.job));
    if (!mine.includes(this.learnJob)) this.learnJob = c.job;
    const lw = 150;
    const jr = mine.map((j) => ({ label: job(j).name, sub: `Level ${levelIn(c, j)}, ${c.jp[j] ?? 0} JP`, mark: false, color: this.learnJob === j ? INK.gold : undefined }));
    const k = ui.list('lj', { x: r.x, y: r.y, w: lw, h: r.h - 56 }, jr, { row: 42, size: 15.5, keys: false });
    if (k >= 0) { this.learnJob = mine[k]; ui.setFocus('la', 0); }
    const j = job(this.learnJob), x = r.x + lw + 16, w = r.w - lw - 16, jp = c.jp[j.id] ?? 0;
    ui.text(j.set, x, r.y + 14, { size: 20, font: 'title', color: INK.gold }); ui.text(`${jp} JP to spend`, x + w, r.y + 14, { size: 15.5, weight: 700, align: 'right', color: '#bfe3ff' });
    const all = [...j.abilities, ...j.passives];
    const rows = all.map((id) => { const known = c.known.includes(id), cost = costOf(id), a = ABILITIES[id], p = PASSIVES[id]; return { label: a?.name ?? p.name, right: known ? 'Known' : `${cost} JP`, off: false, color: known ? '#9fd8a8' : jp >= cost ? INK.text : INK.faint, icon: (g: Gui['g'], a1: number, b1: number, z: number) => icon(g, p ? { reaction: 'shield', support: 'star', move: 'move' }[p.kind] : 'book', a1, b1, z * 0.85) }; });
    let hov = ui.focused('la');
    const dh = 92, i = ui.list('la', { x, y: r.y + 24, w, h: r.h - 34 - dh }, rows, { row: 28, size: 16, keys: false, onHover: (q) => { hov = q; } });
    const id = all[Math.min(hov, all.length - 1)], a = ABILITIES[id], p = PASSIVES[id];
    ui.rule(x, r.y + r.h - dh - 4, w);
    ui.text(a?.name ?? p.name, x, r.y + r.h - dh + 17, { size: 16.5, weight: 800, color: '#fff3d8' });
    if (p) ui.text({ reaction: 'Reaction', support: 'Support', move: 'Movement' }[p.kind], x + w, r.y + r.h - dh + 17, { size: 13.5, align: 'right', color: INK.dim }); else ui.text(abilityFoot(a), x + w, r.y + r.h - dh + 17, { size: 13, align: 'right', color: INK.dim, max: w * 0.6 });
    ui.para(a?.desc ?? p.desc, x, r.y + r.h - dh + 37, w - 120, { size: 15 });
    // For anybody who would rather be fighting
    if (ui.button('la-auto', { x: r.x, y: r.y + r.h - 44, w: lw, h: 32 }, 'Learn for me', { size: 14.5, off: !canLearn(c), sound: 'win_small' })) suggest(c);
    const known = c.known.includes(id), can = !known && jp >= costOf(id);
    if (ui.button('la-go', { x: x + w - 108, y: r.y + r.h - 44, w: 108, h: 32 }, known ? 'Known' : 'Learn', { primary: can, off: !can, size: 16, keys: ['Enter'], sound: 'win_small' })) learn(c, j.id, id);
    if (i >= 0 && ui.p.touch) { /* a tap only looks; the button learns */ }
  }

  private habits(ui: Gui, c: Char, r: Rect): void {
    const j = job(c.job);
    const kinds: ['second' | PassiveKind, string, string][] = [['second', 'Second skills', 'Carry the skills of another job you know.'], ['reaction', 'Reaction', 'What you do when hurt. Fires on a roll of Nerve.'], ['support', 'Support', 'Always working.'], ['move', 'Movement', 'How you get about.']];
    const rh = 50, nm = (k: 'second' | PassiveKind) => (k === 'second' ? (c.second ? job(c.second).set : undefined) : c[k] ? PASSIVES[c[k]!].name : undefined);
    const lw = this.part ? r.w * 0.44 : r.w;
    ui.text(`${j.set}, from ${j.name}`, r.x + 12, r.y + 18, { size: 17, weight: 700 }); if (!this.part) ui.text('Always carried', r.x + lw - 10, r.y + 18, { size: 13, align: 'right', color: INK.dim, max: lw * 0.4 });
    kinds.forEach(([k, t, d], i) => {
      const q = { x: r.x, y: r.y + 34 + i * (rh + 6), w: lw, h: rh }, z = ui.zone(`h-${k}`, q), on = this.part === k;
      ui.g.fillStyle = on ? 'rgba(240,197,106,0.26)' : z.hot ? 'rgba(240,197,106,0.14)' : 'rgba(255,255,255,0.045)'; ui.round(q, 4); ui.g.fill();
      ui.text(t, q.x + 12, q.y + 18, { size: 12.5, color: INK.gold, weight: 700 });
      ui.text(nm(k) ?? 'None', q.x + 12, q.y + 38, { size: 17, weight: 700, color: nm(k) ? INK.text : INK.faint, max: lw - 24 });
      if (!this.part) ui.text(k !== 'second' && c[k] ? PASSIVES[c[k]!].desc : d, q.x + lw - 12, q.y + 38, { size: 13.5, align: 'right', color: INK.dim, max: lw - 200 });
      if (z.click) { this.part = on ? null : k; this.app.sound.play('ok'); }
    });
    const inn = j.innate?.map((p) => PASSIVES[p].name);
    if (inn?.length && !this.part) ui.text(`${j.name}s always have ${inn.join(' and ')}.`, r.x + 12, r.y + 34 + 4 * (rh + 6) + 18, { size: 14, color: INK.dim });
    if (this.part) {
      const k = this.part, x = r.x + lw + 14, w = r.w - lw - 14;
      const ids = k === 'second' ? jobsFor(c).filter((q) => q !== c.job && learned(c, q).length) : c.known.filter((q) => PASSIVES[q]?.kind === k);
      const rows = [{ label: 'None', sub: '' }, ...ids.map((q) => (k === 'second' ? { label: job(q).set, sub: learned(c, q).map((a) => ABILITIES[a].name).join(', '), mark: c.second === q } : { label: PASSIVES[q].name, sub: PASSIVES[q].desc, mark: c[k] === q }))];
      if (!ids.length) ui.para(k === 'second' ? 'Learn something in another job first, and it can be carried here.' : 'None learned yet. Look under Learn: each job teaches a few.', x, r.y + 100, w, { size: 15, color: INK.dim });
      const i = ui.list('hp', { x, y: r.y + 4, w, h: r.h - 12 }, rows, { row: 44, size: 16, keys: false });
      if (i >= 0) { const id = i ? ids[i - 1] : undefined; if (k === 'second') c.second = id; else { c[k] = id; const off = SLOTS.filter((sl) => c.eq[sl] && !canEquip(c, item(c.eq[sl]!), sl)); for (const sl of off) equip(this.s, c, sl, null); if (off.length) this.redress(); } this.part = null; }
    }
  }

  private jobs(ui: Gui, c: Char, r: Rect): void {
    const list = jobsFor(c), cols = 4, cw = r.w / cols, ch = Math.min(52, (r.h - 118) / Math.ceil(list.length / cols));
    list.forEach((id, i) => {
      const q = { x: r.x + (i % cols) * cw, y: r.y + Math.floor(i / cols) * ch, w: cw - 6, h: ch - 5 }, z = ui.zone(`j-${id}`, q), open = unlocked(c, id), on = this.jobPick === id, lv = levelIn(c, id);
      ui.g.fillStyle = on ? 'rgba(240,197,106,0.28)' : z.hot ? 'rgba(240,197,106,0.14)' : open ? 'rgba(120,150,220,0.12)' : 'rgba(255,255,255,0.03)'; ui.round(q, 4); ui.g.fill();
      ui.g.lineWidth = 1; ui.g.strokeStyle = c.job === id ? INK.gold : open ? 'rgba(180,138,72,0.5)' : 'rgba(120,110,100,0.25)'; ui.g.stroke();
      ui.text(job(id).name, q.x + 10, q.y + ch * 0.42, { size: 15.5, weight: 700, color: open ? (c.job === id ? INK.gold : INK.text) : INK.faint, max: q.w - 16 });
      const total = c.jpTotal[id] ?? 0;
      if (open) { ui.text(total || id === c.job ? `Level ${lv}` : 'New', q.x + 10, q.y + ch * 0.76, { size: 12.5, color: total ? INK.dim : '#bfe3ff' }); const lo = JOB_LEVELS[lv - 1], hi = JOB_LEVELS[lv]; if (hi) ui.bar(q.x + q.w - 58, q.y + ch * 0.66, 48, 4, (total - lo) / (hi - lo), '#7fb0ea'); } else ui.text('Locked', q.x + 10, q.y + ch * 0.76, { size: 12.5, color: INK.faint });
      if (z.click) { this.jobPick = id; this.app.sound.play('ok'); }
    });
    const j = job(this.jobPick || c.job), y = r.y + r.h - 110, open = unlocked(c, j.id);
    ui.rule(r.x, y - 4, r.w);
    ui.text(j.name, r.x, y + 20, { size: 20, font: 'title', color: INK.gold });
    const ex = r.w - 170;
    let yy = ui.para(j.desc, r.x, y + 40, ex, { size: 15 });
    const miss = missing(c, j.id);
    if (!open) ui.para(`Needs ${miss.map(([k, n]) => `${job(k === 'recruit' && c.base ? c.base : k).name} level ${n} (now ${levelIn(c, k === 'recruit' ? (c.base ?? k) : k)})`).join(', ')}.`, r.x, yy + 1, ex, { size: 14, color: INK.bad });
    else { const w0 = j.weapons.map((q) => ({ fist: 'bare hands', knife: 'knives', sword: 'swords', great: 'greatswords', axe: 'axes', spear: 'spears', bow: 'bows', crossbow: 'crossbows', staff: 'staffs', rod: 'rods', claw: '' }[q])); ui.para(`Uses ${w0.join(', ')}${j.shield ? ', and a shield' : ''}. Wears ${j.armor.map((a) => ({ heavy: 'heavy armour', light: 'light armour', robe: 'robes' }[a])).join(' or ')}.`, r.x, yy + 1, ex, { size: 14, color: INK.dim }); }
    if (ui.button('j-go', { x: r.x + r.w - 156, y: y + 40, w: 156, h: 36 }, c.job === j.id ? 'Current job' : 'Take up this job', { primary: open && c.job !== j.id, off: !open || c.job === j.id, size: 16, sound: 'win_small' })) { setJob(this.s, c, j.id); dress(this.s, c); this.learnJob = j.id; this.redress(); }
  }
}
/** Is there something in the current job they could learn this minute? */
const canLearn = (c: Char): boolean => { const j = job(c.job), jp = c.jp[c.job] ?? 0; return [...j.abilities, ...j.passives].some((a) => !c.known.includes(a) && costOf(a) <= jp); };
void JOBS;
