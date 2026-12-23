// Plays the real game in Node, by pressing its buttons and tapping its people.
import { load, makeCanvas, save } from './env.mjs';
export const A = await load('tools/shots/entry.ts'); A.setCanvasMaker(makeCanvas);
const mem = new Map(); A.setStore({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) });
export { mem, makeCanvas, save };
export const flush = () => new Promise((r) => setImmediate(r));
export class Play {
  constructor(w = 1440, h = 810) { this.app = new A.App(makeCanvas(w, h)); this.app.resize(w, h); this.game = new A.Game(this.app); this.picks = {}; this.log = []; this.fights = []; this.frames = 0; this.said = []; this.lastTalk = null; this.watch = null; this.catches = []; }
  get g() { return this.game.field; } get f() { return this.g.st.f; } get top() { return this.app.top; }
  async tick(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) { if (this.watch) await this.watch(); this.app.update(dt); this.frames++; if (this.g?.err) throw new Error('story: ' + this.g.err); await flush(); } }
  press(k) { this.app.inp.hit.add(k); }
  async shot(name, k = 1) { this.app.draw(); return save(name, this.app.screen, k); }
  kind() { return this.top?.constructor.name.replace(/^_/, '').replace(/\d+$/, ''); }
  /** Let everything that is happening finish, answering as told. */
  async settle(max = 60000) {
    let quiet = 0;
    for (let i = 0; i < max; i++) {
      const s = this.top, k = this.kind();
      if (k === 'Talk') { if (!s.lines) this.app.draw(); const say = s.s; if (this.lastTalk !== s) { this.lastTalk = s; this.said.push([say.who ?? '', say.text]); } if (say.ask && s.list) { const t = Object.entries(this.picks).find(([q]) => say.text.includes(q) || say.ask.some((o) => o.includes(q))); s.list.i = t ? (typeof t[1] === 'number' ? t[1] : say.ask.findIndex((o) => o.includes(t[1]))) : say.ask.length - 1; if (s.list.i < 0) s.list.i = 0; } this.press('ok'); }
      else if (k === 'Battle') { if (!s.auto) { s.auto = true; this.fights.push({ group: s.cfg.group, lv: s.st.lv, n: 0, lost: 0, at: this.g.p.id }); } const F = this.fights.at(-1); if (s.mode !== 'none' && s.who?.hero && !s.asking) { s.choice = A.autoPlay(s.f, s.who, s.st.items); F.n++; } if (s.asking) { F.lost++; if (F.lost > 6) throw new Error('cannot win ' + F.group); s.asking(0); } if (s.ring && s.ring.at - this.app.t < 0.05 && !s.ring.done && (this.clean ?? 0.6) > Math.random()) s.press?.(); this.press('ok'); this.app.inp.held.add('fast'); F.left = s.f.units.filter((u) => !u.side).map((u) => Math.round(u.hp / u.s.hp * 100)); }
      else if (k === 'Wake' || k === 'Reel') { if (this.onScene) await this.onScene(k, s); this.press('ok'); }
      else if (k === 'Shop') this.press('back');
      else if (k === 'Pick') { const n = s.rows.findIndex((r) => r.id === this.leaving); s.list.i = Math.max(0, n); if (n < 0) this.press('back'); else this.press('ok'); }
      else if (k === 'Fishing') { const c = s.c, I = this.app.inp; if (s.after > 0) { if (c.phase === 'caught' && !s.told) { s.told = true; this.catches.push(c.fish.id); } this.press('ok'); } else if (!s.told && (this.casts ?? 0) <= 0) s.done = null; else { I.held.delete('ok'); if (c.phase === 'sink') { if (s.t > 0.5 && Math.abs(c.deep - (this.depth ?? 0.5)) < 0.12) { this.press('ok'); this.casts--; } } else if (c.phase === 'bite') this.press('ok'); else if (c.phase === 'play' && !c.run && c.pull < 0.75) I.held.add('ok'); } }
      else if (k === 'River') { if (this.dest) { const want = this.dest; s.i = s.list.indexOf(want); if (s.i < 0) throw new Error('no such stop ' + want + ' in ' + s.list); this.dest = null; } if (!s.todo.length) this.press('ok'); }
      else if (k === 'Field') { if (!s.busy && !s.leaving && !s.path.length && this.app.dark === 0) { if (++quiet > 6) { this.app.inp.held.clear(); return; } } else quiet = 0; }
      else if (k === 'Title') return;
      await this.tick(1, k === 'Battle' ? 1 / 20 : 1 / 30);
    }
    throw new Error('stuck in ' + this.kind() + ' at ' + this.g?.p.id);
  }
  async walkTo(x, y) { const g = this.g; for (let tries = 0; tries < 12; tries++) { const p = g.p.id, r = g.route(x, y); g.path = r; await this.settle(); if (this.g.p.id !== p) return; const m = g.me; if (Math.floor(m.x / 16) === x && Math.floor((m.y - 4) / 16) === y) return; } throw new Error(`could not walk to ${x},${y} in ${this.g.p.id}, stood at ${this.g.me.x / 16 | 0},${this.g.me.y / 16 | 0}`); }
  /** Leave by the way that goes to `to`. */
  async leave(to) {
    const g = this.g, e = g.p.exits.find((q) => q.to === to); if (!e) throw new Error(`no way from ${g.p.id} to ${to}: ${g.p.exits.map((q) => q.to)}`); const from = g.p.id;
    let best = null; for (let i = e.x; i < e.x + e.w; i++) for (let j = e.y; j < e.y + e.h; j++) { const x = Math.max(0, Math.min(g.p.w - 1, i)), y = Math.max(0, Math.min(g.p.h - 1, j)); if (!g.p.walkable(x, y)) continue; const r = g.route(x, y), l = r.at(-1); if (l && l[0] === x && l[1] === y && (!best || r.length < best.r.length)) best = { r, x, y }; if (!r.length && Math.floor(g.me.x / 16) === x) best = { r, x, y }; }
    if (!best) throw new Error(`cannot reach ${to} from ${from}, at ${g.me.x / 16 | 0},${g.me.y / 16 | 0}`);
    const seenLoop = g.st.f.tally; const moved = () => this.g !== g || g.p.id !== from || (from === 'reed:barrow' && g.st.f.tally !== seenLoop);
    for (let t = 0; t < 10 && !moved(); t++) { g.path = g.route(best.x, best.y); await this.settle(); if (moved()) break; const k = e.x < 0 ? 'left' : e.x >= g.p.w ? 'right' : e.y < 0 || e.dir === 3 ? 'up' : 'down'; for (let i = 0; i < 40 && !moved() && !g.busy; i++) { this.app.inp.held.add(k); await this.tick(1); } this.app.inp.held.clear(); await this.settle(); }
    if (!moved()) throw new Error(`stuck leaving ${from} for ${to}`);
  }
  async use(id) {
    const g = this.g, n = g.npcs.find((q) => q.id === id), s = g.p.spots.find((q) => q.id === id); if (!n && !s) throw new Error(`no ${id} in ${g.p.id}: ${g.npcs.map((q) => q.id)} / ${g.p.spots.map((q) => q.id)}`);
    const before = this.said.length; for (let t = 0; t < 6; t++) {
      const cells = n ? [[Math.floor(n.x / 16), Math.floor((n.y - 4) / 16)]] : Array.from({ length: s.w * s.h }, (_, i) => [s.x + i % s.w, s.y + Math.floor(i / s.w)]); let r = null; for (const [x, y] of cells) { const q = g.route(x, y, true); const near = Math.abs(Math.floor(g.me.x / 16) - x) + Math.abs(Math.floor((g.me.y - 4) / 16) - y) <= 1; if ((q.length || near) && (!r || q.length < r.length)) r = q; } if (!r) throw new Error(`cannot reach ${id} in ${g.p.id} from ${g.me.x / 16 | 0},${g.me.y / 16 | 0}`);
      const chests = g.st.chests.length, busy0 = this.frames; g.path = r; g.aimAt = n ? `npc:${id}` : id; if (!r.length) g.reach(); await this.settle(); void busy0; if (this.said.length > before || g.st.chests.length > chests || this.g.p !== g.p || !n) return;
    } throw new Error(`nobody answered: ${id}`);
  }
  async row(to) { this.dest = to; await this.use('ferry'); }
  async fightAll() { const g = this.g; for (let i = 0; i < 12 && g.foes.length; i++) { const p = g.p.id, f = g.foes.map((q) => [q, g.route(Math.floor(q.x / 16), Math.floor((q.y - 4) / 16))]).filter(([q, r]) => r.length && !q.foe.boss && Math.abs(r.at(-1)[0] - Math.floor(q.x / 16)) + Math.abs(r.at(-1)[1] - Math.floor((q.y - 4) / 16)) <= 1).sort((a, b) => a[1].length - b[1].length)[0]; if (!f) return; const n = g.foes.length; g.grace = 0; g.path = f[1]; await this.settle(); if (g.p.id !== p) return; if (g.foes.length === n) { const q = f[0]; g.me.x = q.x + 10; g.me.y = q.y; g.grace = 0; await this.tick(20); await this.settle(); } } }
  /** Pick up from a kept state. */
  async resume(st) { void this.game.start(); await this.tick(4); this.top.pick = { kind: 'load', s: structuredClone(st) }; for (let i = 0; i < 400 && !this.g; i++) await this.tick(1, 1 / 30); await this.tick(30); await this.settle(); }
  state() { const s = this.g.st; return `${this.g.p.id} lv${s.lv} ${s.party.map((id) => `${id[0]}${Math.round(s.heroes[id].hp / A.statOf(s, id).hp * 100)}`).join(' ')} ${s.coins}p`; }
  async start(diff = 1) { void this.game.start(); await this.tick(4); this.top.pick = { kind: 'new', diff }; for (let i = 0; i < 20000 && !(this.g && !this.g.busy && this.g.p.id === 'mill:ferryhouse'); i++) { if (this.kind() === 'Reel') { if (this.onScene) await this.onScene('Reel', this.top); this.press('ok'); } await this.tick(1, 1 / 30); } await this.settle(); }
}
