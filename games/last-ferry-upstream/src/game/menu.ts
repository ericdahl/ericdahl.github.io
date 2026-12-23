// The bag, the people, the wake, and where to go next.
import { CAST, NAMES } from '../art/cast';
import { person } from '../art/people';
import { ERA_NAME } from '../world/places';
import { ERAS } from '../world/map';
import { DIM, GOLD, INK, List, TEAL, type App, type Pen, type Scene } from './app';
import { DEEDS, TREES, effText } from './deeds';
import { DIFFS, GEAR, ITEMS, SKILLS, xpFor, type HeroId } from './rules';
import { give, prefs, save, savePrefs, statOf, type State } from './state';
import { face } from './talk';

/** One step up out of five, and from the top back to nothing. */
const louder = (v: number) => { const n = Math.round(v * 5) + 1; return n > 5 ? 0 : n / 5; };
const TABS = ['People', 'Bag', 'The Wake', 'Post', 'Settings'] as const;
export interface Letter { id: string; to: string; from: string; txt: string; hint: string; done: boolean }
export class Menu implements Scene {
  over = true; tab = 0; closed = false; quit = false; private who = 0; private list: List | null = null; private mode: 'view' | 'gear' | 'use' = 'view'; private slot = 0; private ids: string[] = []; private using = ''; private scroll = 0; private msg = '';
  constructor(private a: App, private st: State, private goal: string, private letters: Letter[]) { this.build(); }
  private get id(): HeroId { return this.st.party[this.who]!; }
  private build() {
    const st = this.st; this.msg = '';
    if (this.tab === 0) { const w = st.heroes[this.id].worn; this.mode = 'view'; this.list = new List([{ label: 'Tool', right: GEAR[w.tool]!.name }, { label: 'Coat', right: GEAR[w.coat]!.name }, { label: 'Charm', right: w.charm ? GEAR[w.charm]!.name : 'none' }]); this.list.i = this.slot; }
    else if (this.tab === 1) { this.mode = 'view'; this.ids = Object.keys(st.items); this.list = new List(this.ids.map((i) => ({ label: ITEMS[i]!.name, right: ITEMS[i]!.key ? '' : `${st.items[i]}`, col: ITEMS[i]!.key ? TEAL : undefined, tip: ITEMS[i]!.txt })), 2, 8); }
    else if (this.tab === 4) this.settings(0); else this.list = null;
  }
  private settings(i: number) { const v = (n: number) => '■'.repeat(Math.round(n * 5)) + '□'.repeat(5 - Math.round(n * 5)); this.list = new List([{ label: 'Music', right: v(prefs.music) }, { label: 'Sounds', right: v(prefs.sound) }, { label: 'Foes', right: DIFFS[this.st.diff]!.name, tip: DIFFS[this.st.diff]!.txt }, { label: 'Clean hits', right: this.st.steady ? 'no timing needed' : 'press as the ring closes', tip: this.st.steady ? 'Every blow lands a little better, with nothing to press.' : 'Pressing in time hits harder and hurts less.' }, { label: 'Save in slot 1' }, { label: 'Save in slot 2' }, { label: 'Save in slot 3' }, { label: 'Back to the title' }]); this.list.i = i; }
  private go(d: number) { this.tab = (this.tab + d + TABS.length) % TABS.length; this.scroll = 0; this.a.snd.play('turn'); this.build(); }
  update() {
    const k = this.a.inp, W = this.a.W, tw = (W - 16) / TABS.length;
    if (k.tap && k.y < 26) { const i = Math.floor((k.x - 8) / tw); k.tap = false; if (i >= 0 && i < TABS.length && i !== this.tab) { this.go(i - this.tab); return; } }
    if (k.tap && k.y > this.a.H - 22 && k.x > W - 80) { k.tap = false; k.hit.add('back'); }
    if (k.hit.has('menu')) { this.closed = true; this.a.snd.play('back'); return; }
    if (k.hit.has('back')) { this.a.snd.play('back'); if (this.mode !== 'view') { this.build(); return; } this.closed = true; return; }
    if (this.mode === 'view' && (k.hit.has('prev') || k.hit.has('left')) && this.tab !== 1) { this.go(-1); return; } if (this.mode === 'view' && (k.hit.has('next') || (k.hit.has('right') && this.tab !== 1))) { this.go(1); return; } if (k.hit.has('prev')) { this.go(-1); return; }
    if (this.tab === 0 && this.mode === 'view') { if (k.tap && k.x < 96) { const i = Math.floor((k.y - 34) / 50); if (i >= 0 && i < this.st.party.length) { this.who = i; this.build(); k.tap = false; return; } } if (k.hit.has('up') && this.list!.i === 0) { this.who = (this.who + this.st.party.length - 1) % this.st.party.length; this.slot = 0; this.build(); this.list!.i = 2; this.a.snd.play('move'); return; } if (k.hit.has('down') && this.list!.i === 2) { this.who = (this.who + 1) % this.st.party.length; this.slot = 0; this.build(); this.a.snd.play('move'); return; } }
    if (this.tab === 2 || this.tab === 3) { if (k.hit.has('down')) this.scroll++; if (k.hit.has('up')) this.scroll--; if (k.tap) this.scroll += k.y > this.a.H / 2 ? 1 : -1; const n = this.tab === 2 ? DEEDS.filter((d) => this.st.f[d.id]).length - 4 : this.letters.length - 3; this.scroll = Math.max(0, Math.min(Math.max(0, n), this.scroll)); return; }
    const r = this.list?.update(this.a) ?? null; if (this.tab === 0 && this.mode === 'view' && this.list) this.slot = this.list.i; if (r === null) return;
    const st = this.st;
    if (this.tab === 0) {
      const h = st.heroes[this.id].worn;
      if (this.mode === 'view') { const slot = (['tool', 'coat', 'charm'] as const)[r]!; this.slot = r; this.ids = slot === 'charm' ? ['', ...st.charms] : [h[slot], ...st.gear.filter((g) => GEAR[g]!.slot === slot && (!GEAR[g]!.who || GEAR[g]!.who === this.id))]; this.mode = 'gear'; this.list = new List(this.ids.map((g) => ({ label: g ? GEAR[g]!.name : 'Nothing', tip: g ? this.tell(g) : '', right: g === (h[slot] ?? '') ? 'worn' : slot === 'charm' && g && st.party.some((q) => st.heroes[q].worn.charm === g) ? 'lent out' : '' })), 1, 6); }
      else { const slot = (['tool', 'coat', 'charm'] as const)[this.slot]!, g = this.ids[r]!; if (slot === 'charm') { for (const q of st.party) if (g && st.heroes[q].worn.charm === g) delete st.heroes[q].worn.charm; if (g) h.charm = g; else delete h.charm; } else if (g !== h[slot]) { st.gear.splice(st.gear.indexOf(g), 1); st.gear.push(h[slot]); h[slot] = g; } const s = statOf(st, this.id), q = st.heroes[this.id]; q.hp = Math.min(q.hp, s.hp); q.br = Math.min(q.br, s.br); this.a.snd.play('get'); this.build(); }
    } else if (this.tab === 1) {
      if (this.mode === 'view') { const id = this.ids[r]!, it = ITEMS[id]!; if (id === 'letterq') { this.msg = 'Dear Miss Teal, thank you for your letter. The kettle is on. You will be told that the river only goes one way. The river has been told this too. Yours, A. Quill, Postman, Osselby. P.S. Wear the scarf. It is colder than you would think.'; return; } if (it.key) return; if (it.tgt === 'allies') { for (const q of st.party) this.heal(q, id); give(st, id, -1); this.a.snd.play('heal'); this.build(); return; } this.using = id; this.mode = 'use'; this.list = new List(st.party.map((q) => ({ label: NAMES[q], right: `${st.heroes[q].hp} of ${statOf(st, q).hp}, breath ${st.heroes[q].br} of ${statOf(st, q).br}` }))); }
      else { this.heal(st.party[r]!, this.using); give(st, this.using, -1); this.a.snd.play('heal'); if (st.items[this.using]) this.list!.rows.forEach((q, i) => { const p = st.party[i]!; q.right = `${st.heroes[p].hp} of ${statOf(st, p).hp}, breath ${st.heroes[p].br} of ${statOf(st, p).br}`; }); else this.build(); }
    } else if (this.tab === 4) {
      if (r === 0) prefs.music = louder(prefs.music); if (r === 1) prefs.sound = louder(prefs.sound); if (r === 2) st.diff = (st.diff + 1) % DIFFS.length; if (r === 3) st.steady = !st.steady; savePrefs(); this.settings(r);
      if (r >= 4 && r <= 6) { this.list!.rows[r]!.right = save(`slot${r - 3}`, st) ? 'saved' : 'this browser would not let me'; this.a.snd.play('get'); } if (r === 7) { save('auto', st); this.quit = this.closed = true; }
    }
  }
  private heal(id: HeroId, item: string) { const it = ITEMS[item]!, h = this.st.heroes[id], s = statOf(this.st, id); h.hp = Math.min(s.hp, h.hp + (it.heal ?? 0)); h.br = Math.min(s.br, h.br + (it.breath ?? 0)); }
  private tell(g: string) { const q = GEAR[g]!; return [q.pow && `power ${q.pow}`, q.wit && `wit ${q.wit}`, q.grd && `guard ${q.grd}`, q.hp && `health ${q.hp}`, q.br && `breath ${q.br}`, q.spd && 'quicker turns'].filter(Boolean).join(', ') + (q.txt ? `. ${q.txt}` : ''); }
  draw() {}
  ui(p: Pen) {
    const { W, H } = p, st = this.st, tw = (W - 16) / TABS.length; p.box(0, 0, W, H + 1, '#050a14', 0.72);
    TABS.forEach((t, i) => { p.panel(8 + i * tw, 4, tw - 3, 20, { a: i === this.tab ? 1 : 0.7, col: i === this.tab ? '#2c6a6c' : undefined }); p.text(t, 8 + i * tw + tw / 2, 17.5, { size: 10, bold: i === this.tab, align: 'center', col: i === this.tab ? GOLD : DIM }); });
    const y0 = 28, h = H - y0 - 24; p.panel(8, y0, W - 16, h); { const L = p.wrap(this.goal, W - 92, 9); L.slice(0, 2).forEach((l, i) => p.text(l, 12, H - 9 - (L.length > 1 ? 5 : 0) + i * 9.6, { size: L.length > 1 ? 8 : 9, col: '#d6e2d8' })); } p.panel(W - 72, H - 21, 64, 17, { a: 0.8 }); p.text('Close', W - 40, H - 9.5, { size: 9, align: 'center', col: DIM });
    if (this.tab === 0) {
      st.party.forEach((id, i) => { const y = y0 + 6 + i * 50; if (y + 46 > y0 + h + 6) return; if (i === this.who) p.box(12, y - 1, 84, 47, '#7fe0d0', 0.18); p.box(14, y, 44, 45, '#0a1722'); p.g.save(); p.g.beginPath(); p.g.rect(14, y, 44, 45); p.g.clip(); p.img(face(id), 11, y - 2, 0.78); p.g.restore(); const s = statOf(st, id); p.text(NAMES[id], 62, y + 11, { size: 9, bold: true, col: i === this.who ? GOLD : INK }); p.bar(62, y + 18, 32, 4, st.heroes[id].hp / s.hp, '#58c878'); p.bar(62, y + 27, 32, 3, st.heroes[id].br / s.br, '#5fa8f0'); });
      const s = statOf(st, this.id), x = 108, y = y0 + 8, hr = st.heroes[this.id]; p.text(NAMES[this.id], x, y + 10, { size: 15, bold: true, col: GOLD }); p.text(`Level ${st.lv}`, x + 90, y + 9, { size: 10 }); p.text(`${st.xp} of ${xpFor(st.lv)} to the next`, W - 20, y + 9, { size: 9, align: 'right', col: DIM });
      const S: [string, string][] = [['Health', `${hr.hp}/${s.hp}`], ['Breath', `${hr.br}/${s.br}`], ['Power', `${s.pow}`], ['Wit', `${s.wit}`], ['Guard', `${s.grd}`], ['Speed', `${s.spd.toFixed(0)}`]]; S.forEach(([a, b], i) => { const cx = x + (i % 3) * ((W - x - 20) / 3), cy = y + 27 + Math.floor(i / 3) * 14; p.text(a, cx, cy, { size: 10, col: DIM }); p.text(b, cx + 42, cy, { size: 10 }); });
      if (this.mode === 'view') { this.list!.draw(p, x - 4, y + 50, W - x - 14, 15, 10); const sk = SKILLS[this.id].filter((q) => (q.lv ?? 1) <= st.lv), sy = y + 110; p.text('Skills', x, sy, { size: 10, col: GOLD, bold: true }); const cw = (W - x - 20) / 2; sk.forEach((q, i) => { p.text(q.name, x + (i % 2) * cw, sy + 14 + Math.floor(i / 2) * 13, { size: 10 }); p.text(`${q.cost}`, x + (i % 2) * cw + cw - 14, sy + 14 + Math.floor(i / 2) * 13, { size: 10, align: 'right', col: GOLD }); }); const nx = SKILLS[this.id].find((q) => (q.lv ?? 1) > st.lv); if (nx) p.text(`Next: ${nx.name} at level ${nx.lv}`, x, sy + 14 + Math.ceil(sk.length / 2) * 13 + 3, { size: 9, col: DIM }); }
      else { this.list!.draw(p, x - 4, y + 50, W - x - 14, 15, 10); const t = this.list!.rows[this.list!.i]?.tip; if (t) p.para(t, x, y + 156, W - x - 24, { size: 10, col: TEAL }); }
      if (h > 200 || st.party.length < 4) { const q = person(CAST[this.id], 0).canvas(); p.img(q, W - 50, y0 + h - 44, 1); }
    } else if (this.tab === 1) { p.text(`${st.coins} pence`, W - 20, y0 + 16, { size: 10, align: 'right', col: GOLD }); p.text('The bag', 18, y0 + 17, { size: 13, bold: true, col: GOLD }); if (this.list!.rows.length) this.list!.draw(p, 14, y0 + 26, W - 30, 16, 10); else p.text('Nothing but string.', 18, y0 + 40, { col: DIM }); const t = this.msg || this.list!.rows[this.list!.i]?.tip; if (t) p.para(t, 20, y0 + h - (this.msg ? 58 : 24), W - 44, { size: 10, col: TEAL }); }
    else if (this.tab === 2) this.wake(p, y0, h);
    else if (this.tab === 3) {
      if (!this.letters.length) { p.text('No post yet.', 20, y0 + 24, { size: 11, col: DIM }); return; } p.text('Letters that never arrived', 18, y0 + 17, { size: 13, bold: true, col: GOLD }); const n = Math.floor((h - 26) / 50);
      this.letters.slice(this.scroll, this.scroll + n).forEach((l, i) => { const y = y0 + 25 + i * 50; p.box(16, y, W - 32, 46, l.done ? '#2a4a48' : '#e9dfc6', l.done ? 0.6 : 0.95); const c = l.done ? '#9fc8b8' : '#3a2a40'; p.text(`To ${l.to}`, 24, y + 12, { size: 10, bold: true, col: c, shade: null }); p.text(l.done ? 'delivered' : `from ${l.from}`, W - 26, y + 12, { size: 9, align: 'right', col: l.done ? TEAL : '#7a5a5a', shade: null }); const L = p.wrap(l.done ? l.txt : `${l.txt} ${l.hint}`, W - 52, 9); L.slice(0, 3).forEach((s, j) => p.text(s, 24, y + 24 + j * 10, { size: 9, col: c, shade: null })); }); if (this.letters.length > n) p.text('▼ more', W - 22, y0 + 16, { size: 9, align: 'right', col: DIM });
    } else { p.text('Settings', 18, y0 + 17, { size: 13, bold: true, col: GOLD }); this.list!.draw(p, 14, y0 + 24, W - 30, 17, 11); const t = this.list!.rows[this.list!.i]?.tip; if (t) p.para(t, 20, y0 + h - 10, W - 44, { size: 10, col: TEAL }); }
  }
  /** Causes down the side, ages across, and the line that joins them. */
  private wake(p: Pen, y0: number, h: number) {
    const W = p.W, f = this.st.f, ds = DEEDS.filter((d) => f[d.id]); const cw = (W - 34) / 4; ERAS.forEach((e, i) => p.text(ERA_NAME[e], 18 + i * cw, y0 + 15, { size: 10, bold: true, col: GOLD })); p.box(14, y0 + 20, W - 28, 1, '#c9b27a', 0.6);
    if (!ds.length) { p.text('Nothing changed yet. Give it time.', 20, y0 + 40, { size: 11, col: DIM }); return; }
    const rows = Math.max(1, Math.floor((h - 26) / 42));
    ds.slice(this.scroll, this.scroll + rows).forEach((d, r) => {
      const y = y0 + 26 + r * 42, col = (e: string) => (ERAS as string[]).indexOf(e), i0 = col(d.era), last = Math.max(...d.eff.map((e) => col(e.era))); const g = p.g; g.strokeStyle = '#4fa8b8'; g.lineWidth = 2; g.beginPath(); for (let x = 18 + i0 * cw; x < 18 + (last + 1) * cw - 16; x += 4) g.lineTo(x, y + 2 + Math.sin(x * 0.12 - p.t * 3) * 1.4); g.stroke();
      p.para(d.id === 'tree' ? `You planted ${TREES[String(f.tree)]!.name.toLowerCase()}.` : d.line, 18 + i0 * cw, y + 13, cw - 8, { size: 8.5, col: TEAL }, 1.15);
      const seen = new Set([d.era]); for (const e of d.eff) { if (seen.has(e.era)) continue; seen.add(e.era); p.para(effText(d, e, f), 18 + col(e.era) * cw, y + 13, cw - 8, { size: 8.5 }, 1.15); }
    });
    if (ds.length > rows) p.text('▲▼', W - 20, y0 + 15, { size: 9, align: 'right', col: DIM });
  }
}
/** Buying things. */
export class Shop implements Scene {
  over = true; done = false; private list!: List;
  constructor(private a: App, private st: State, private name: string, private stock: string[], private who: Parameters<typeof face>[0]) { this.build(0); }
  private build(i: number) { this.list = new List(this.stock.map((s) => { const g = GEAR[s], it = ITEMS[s], price = g?.price ?? it!.price, own = g ? this.st.gear.includes(s) || this.st.party.some((q) => this.st.heroes[q].worn.tool === s) : false; return { label: g?.name ?? it!.name, right: own && g?.slot === 'tool' ? 'yours' : `${price}`, off: price > this.st.coins || (own && g?.slot === 'tool'), tip: g ? this.cmp(s) : `${it!.txt} You have ${this.st.items[s] ?? 0}.` }; }), 1, 8); this.list.i = i; }
  private cmp(id: string) { const g = GEAR[id]!; const say = (q: HeroId) => { const h = this.st.heroes[q], now = statOf(this.st, q), nx = statOf({ ...this.st, heroes: { ...this.st.heroes, [q]: { ...h, worn: { ...h.worn, [g.slot]: id } } } } as State, q); const d = [['power', nx.pow - now.pow], ['wit', nx.wit - now.wit], ['guard', nx.grd - now.grd], ['health', nx.hp - now.hp]].filter(([, v]) => v !== 0).map(([k, v]) => `${k} ${(v as number) > 0 ? '+' : ''}${v}`).join(', '); return `${NAMES[q]}: ${d || 'no better'}`; }; return (g.who ? [g.who] : this.st.party).filter((q) => this.st.party.includes(q)).map(say).join('.  ') || 'Nobody here could use it.'; }
  update() {
    const k = this.a.inp; if (k.hit.has('back') || k.hit.has('menu') || (k.tap && !k.over(this.a.W / 2 - 160, 20, 320, this.a.H - 40))) { this.a.snd.play('back'); this.done = true; return; }
    if (k.tap && k.y > this.a.H - 44 && k.x > this.a.W / 2 + 90) { this.done = true; return; }
    const r = this.list.update(this.a); if (r === null) return; const s = this.stock[r]!, g = GEAR[s]; this.st.coins -= g?.price ?? ITEMS[s]!.price; this.a.snd.play('coin');
    if (g) { // hand it straight to whoever gains by it
      const slot = g.slot as 'tool' | 'coat', to = (g.who ? [g.who] : this.st.party).filter((q) => this.st.party.includes(q)).find((q) => GEAR[this.st.heroes[q].worn[slot]]!.tier < g.tier); if (to) { this.st.gear.push(this.st.heroes[to].worn[slot]); this.st.heroes[to].worn[slot] = s; } else this.st.gear.push(s);
    } else give(this.st, s, 1); this.build(r);
  }
  draw() {}
  ui(p: Pen) { const w = 320, x = p.W / 2 - w / 2, h = p.H - 36; p.box(0, 0, p.W, p.H + 1, '#050a14', 0.6); p.panel(x, 18, w, h); p.g.save(); p.img(face(this.who, 'glad'), x + 8, 22, 0.7); p.g.restore(); p.text(this.name, x + 62, 40, { size: 13, bold: true, col: GOLD }); p.text(`You have ${this.st.coins} pence`, x + 62, 55, { size: 10, col: INK }); this.list.draw(p, x + 8, 70, w - 16, 16, 10.5); const t = this.list.rows[this.list.i]?.tip; if (t) p.para(t, x + 14, h - 14, w - 90, { size: 9, col: TEAL }); p.panel(x + w - 64, h - 6, 56, 18, { a: 0.9 }); p.text('Done', x + w - 36, h + 6.5, { size: 10, align: 'center', col: DIM }); }
}
