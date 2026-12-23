// Walking about: the places, who is in them, and what happens when you speak to somebody.
import { CAST, NAMES, type Who } from '../art/cast';
import { monster } from '../art/monsters';
import { person, stilled, type Dir, type Mood, type Pose } from '../art/people';
import { M, T, type FoeAt, type Npc, type Place, type Spot } from '../world/map';
import { build, nameOf } from '../world/places';
import { DIM, GOLD, INK, TEAL, type App, type Pen, type Scene } from './app';
import { Battle, type BattleIn } from './battle';
import { Life } from './life';
import { ITEMS, GEAR, type HeroId } from './rules';
import { give, healAll, prefs, save, takeGear, type State } from './state';
import { talk } from './talk';
import { View, type Actor } from './view';

interface Spr { c: HTMLCanvasElement; ox: number; oy: number }
const cache = new Map<string, Spr>();
/** Four of walking, one breathing out, one with the eyes shut. */
const STEP: Pose[] = [{}, { leg: 0.95, bob: 0.4 }, {}, { leg: -0.95, bob: 0.4 }, { bob: -0.6 }, { shut: true }];
/** What somebody standing about looks like just now. */
const idle = (t: number, id: string) => { const q = id.length * 1.7 + id.charCodeAt(0) * 0.37; return (t + q) % 3.9 < 0.13 ? 5 : (t * 0.75 + q) % 1 < 0.45 ? 4 : 0; };
function walkSpr(w: Who, d: Dir, f: number, still = false): Spr {
  const k = `${w}${d}${f}${still}`; let s = cache.get(k);
  if (!s) { const p = CAST[w], a = (still ? stilled : person)(d === 3 || !('tool' in p) || !still ? { ...p, tool: 'none' } : p, d, STEP[f]!); s = { c: a.canvas(), ox: a.ox, oy: a.oy }; cache.set(k, s); }
  return s;
}
function foeSpr(look: string, flip: boolean): Spr { const k = `f${look}${flip}`; let s = cache.get(k); if (!s) { const big = ['ringer', 'sunstone', 'nobody', 'engine', 'weirkeeper', 'flood', 'letgo'].includes(look), a = monster(look, big ? 0.62 : 0.56); s = { c: a.canvas(), ox: a.ox, oy: a.oy }; if (flip) { const c = monster(look, big ? 0.62 : 0.56); const d = new Uint8ClampedArray(c.d); c.flip(); s = { c: c.canvas(), ox: c.w - c.ox, oy: c.oy }; c.d.set(d); } cache.set(k, s); } return s; }

export interface Body { id: string; who?: Who; x: number; y: number; dir: Dir; step: number; walking: boolean; npc?: Npc; foe?: FoeAt; hx: number; hy: number; wait: number; vx: number; vy: number; gone?: boolean; lift: number; alpha: number; still?: boolean; sleep?: boolean; bub?: string; bubT?: number; pose?: 'lie' }
export interface StoryHooks {
  enter(g: Field): Promise<void> | void; talk(g: Field, id: string, who: Who): Promise<void> | void; spot(g: Field, id: string): Promise<void> | void; beat(g: Field, group: string): Promise<void> | void; exit(g: Field, to: string): Promise<boolean> | boolean; goal(s: State): string;
}
const px = (c: number) => c * T + 8;

export class Field implements Scene {
  p!: Place; view!: View; me: Body; crew: Body[] = []; npcs: Body[] = []; foes: Body[] = []; busy = 0; card = 0; private trail: [number, number, Dir, boolean][] = []; private path: [number, number][] = []; private aimAt: string | null = null; private hold = 0; cam = { x: 0, y: 0, to: null as { x: number; y: number } | null }; private inAuto = new Set<string>(); private gone = new Set<string>(); private grace = 0; wash = 0; washCol = '#fff'; grey = 0; toast: { s: string; t: number }[] = []; private near: { x: number; y: number; s: string; id: string } | null = null; private stepT = 0; private leaving = false; life!: Life; private rain = false; private nearT = 0;
  constructor(public a: App, public st: State, public story: StoryHooks) { this.me = this.mk('me', 'teal', 0, 0, 0); }
  mk(id: string, who: Who | undefined, x: number, y: number, dir: Dir): Body { return { id, who, x, y, dir, step: 0, walking: false, hx: x, hy: y, wait: 1, vx: 0, vy: 0, lift: 0, alpha: 1 }; }
  // ---- places
  async go(place: string, cx: number, cy: number, dir: Dir = 0, fade = true) {
    this.busy++; if (fade) await this.a.fade(1, 0.26, '#0f2a3a', true);
    this.load(place, cx, cy, dir); this.busy--;
    if (fade) void this.a.fade(0, 0.34, '#0f2a3a', true);
    await this.story.enter(this); this.keep();
  }
  /** Put a place up, with no fade and no story. */
  load(place: string, cx: number, cy: number, dir: Dir = 0) {
    const s = this.st, last = s.place, eraNew = place.split(':')[0] !== last.split(':')[0]; if (eraNew) this.gone.clear();
    s.place = place; s.x = cx; s.y = cy; s.dir = dir; this.p = build(place, s.f); if (eraNew) this.rain = Math.random() < 0.17; this.weather(); this.view = new View(this.p); this.life = new Life(this.p, s.f);
    this.me.x = px(cx); this.me.y = px(cy) + 4; this.me.dir = dir; this.path = []; this.aimAt = null; this.trail = []; this.inAuto.clear(); this.grace = 1.2; this.leaving = false; this.near = null;
    for (const q of this.p.spots) if (q.auto && this.inside(q)) this.inAuto.add(q.id);
    this.people(); this.cam.to = null; this.camera(1, true);
    if (this.p.name && (last !== place || !s.seen.includes(place))) this.card = 2.6; if (!s.seen.includes(place)) s.seen.push(place);
    this.a.snd.music(this.p.music); this.a.snd.air?.(this.sound()); this.nearT = 0;
    for (const c of s.chests) if (this.p.spots.some((q) => q.id === `chest:${c}`)) this.view.redo(`chest:${c}`, 'chest', { open: 1 });
  }
  /** Now and then it is a wet day. */
  private weather() { const p = this.p, m = p.mood; if (!this.rain || p.indoor || this.st.f.eve || this.st.f.night || !(p.era === 'bell' || p.era === 'mill' || (p.era === 'reed' && this.st.f.day) || (p.era === 'quiet' && this.st.f.dam)) || p.id.startsWith('weir')) return; m.air = 'rain'; m.clouds = 0.3; m.mul = p.theme === 'mill' ? '#a9a2a8' : '#c3cbdc'; }
  /** What this place sounds like when nobody is talking. */
  private sound() { const p = this.p, f = this.st.f; if (p.id.startsWith('weir')) return 'weir'; if (p.id === 'sea:light' || p.id === 'sea:lamp') return 'surf'; if (p.indoor) return p.id.startsWith('mill:') && p.wild ? (f.dam ? 'cave' : 'works') : p.wild ? 'cave' : 'room'; if (p.era === 'reed' && f.night) return 'storm'; if (p.mood.air === 'rain') return 'rain'; if (p.era === 'sea') return 'surf'; if (p.era === 'quiet') return f.dam ? 'birds' : 'wind'; if (p.era === 'mill') return f.eve ? 'evening' : f.dam ? 'birds' : 'works'; return p.era === 'bell' && !f.bell ? 'tolling' : 'birds'; }
  /** Something changed here: build the place again, where we stand. */
  refresh() { const m = this.me, gone = new Set(this.gone); this.load(this.st.place, Math.floor(m.x / T), Math.floor((m.y - 4) / T), m.dir); this.gone = gone; this.people(); this.card = 0; }
  private people() {
    this.crew = this.st.party.slice(1).map((id) => this.mk(id, id, this.me.x, this.me.y, this.me.dir));
    this.npcs = this.p.npcs.filter((n) => !n.hidden).map((n) => ({ ...this.mk(n.id, n.who, px(n.x), px(n.y) + 4, n.dir), npc: n, still: n.still }));
    this.foes = this.p.foes.filter((f) => !this.gone.has(`${this.p.id}/${f.id}`)).map((f) => ({ ...this.mk(f.id, undefined, px(f.x), px(f.y) + 4, 0), foe: f }));
  }
  keep() { const m = this.me; this.st.x = Math.floor(m.x / T); this.st.y = Math.floor((m.y - 4) / T); this.st.dir = m.dir; save('auto', this.st); }
  npc(id: string) { return this.npcs.find((n) => n.id === id); }
  has(f: string) { return !!this.st.f[f]; }

  // ---- things the story can ask for
  say(who: Who, text: string, mood: Mood = 'calm', name?: string) { const n = this.npcs.find((q) => q.who === who); if (n && !n.still) this.face(n, this.me.x, this.me.y); return talk(this.a, { who, text, mood, name: name ?? n?.npc?.name, still: n?.still }); }
  tell(text: string) { return talk(this.a, { text }); }
  ask(text: string, opts: string[], who?: Who, mood: Mood = 'calm') { return talk(this.a, { who, text, ask: opts, mood, name: who ? this.npcs.find((q) => q.who === who)?.npc?.name : undefined }); }
  note(s: string) { this.toast.push({ s, t: 3 }); }
  async give(id: string, n = 1, quiet = false) { const to = GEAR[id] ? takeGear(this.st, id) : (give(this.st, id, n), ''); this.a.snd.play('get'); this.note(`${GEAR[id]?.name ?? ITEMS[id]!.name}${n > 1 ? ` × ${n}` : ''}${to ? `, for ${NAMES[to]}` : ''}`); if (!quiet) await this.a.wait(0.35); }
  bubble(b: Body | undefined, s: string, t = 1.2) { if (b) { b.bub = s; b.bubT = t; } }
  face(b: Body, x: number, y: number) { const dx = x - b.x, dy = y - b.y; b.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0; }
  /** Walk somebody to a cell, in a straight line, whatever is in the way. */
  async walk(b: Body, cx: number, cy: number, speed = 60) { const tx = px(cx), ty = px(cy) + 4; await this.a.until(() => { const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy), q = speed / 60; if (d <= q) { b.x = tx; b.y = ty; b.walking = false; return true; } b.x += dx / d * q; b.y += dy / d * q; b.walking = true; b.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0; return false; }); }
  look(cx: number, cy: number) { this.cam.to = { x: px(cx), y: px(cy) }; }
  async fight(group: string, o: Partial<BattleIn> = {}): Promise<string> {
    this.busy++; const { a } = this; a.snd.play('meet'); this.wash = 1; this.washCol = '#ffffff'; await a.wait(0.25); await a.fade(1, 0.25);
    const b = new Battle(a, this.st, { theme: this.p.theme === 'weir' || this.p.id.startsWith('weir') ? 'weir' : this.p.theme, back: this.p.back, group, ...o }); a.push(b); void a.fade(0, 0.25);
    const r = await b.run(); await a.fade(1, 0.3); a.pop(b); this.busy--;
    if (r === 'load') { this.busy++; this.onLose(); return r; }
    a.snd.music(this.p.music); void a.fade(0, 0.3); this.grace = 2.5; return r;
  }
  onLose = () => {};
  async rest(txt = 'You sit a while. The fire does the rest.') { this.busy++; await this.a.fade(1, 0.5); healAll(this.st); this.a.snd.play('rest'); await this.a.wait(0.5); await this.a.fade(0, 0.5); this.busy--; this.note(txt); this.keep(); }

  // ---- moving
  private inside(q: Spot) { const x = this.me.x / T, y = (this.me.y - 4) / T; return x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h; }
  private free(b: Body, x: number, y: number) {
    const p = this.p, cx = Math.floor(b.x / T), cy = Math.floor((b.y - 2) / T);
    for (const [ox, oy] of [[-5, -5], [4, -5], [-5, 0], [4, 0]] as const) { const nx = Math.floor((x + ox) / T), ny = Math.floor((y + oy) / T); if ((nx !== cx || ny !== cy) && !p.step(cx, cy, nx, ny)) { if (!p.walkable(nx, ny)) return false; if (p.hat(nx, ny) !== p.hat(cx, cy) && p.at(nx, ny) !== M.stair && p.at(cx, cy) !== M.stair) return false; } }
    if (b === this.me) for (const n of this.npcs) if (Math.abs(n.x - x) < 11 && Math.abs(n.y - y) < 8 && Math.hypot(n.x - x, n.y - y) < Math.hypot(n.x - b.x, n.y - b.y)) return false;
    return true;
  }
  private slide(b: Body, dx: number, dy: number) { let ok = false; if (dx && this.free(b, b.x + dx, b.y)) { b.x += dx; ok = true; } if (dy && this.free(b, b.x, b.y + dy)) { b.y += dy; ok = true; }
    // round corners rather than catch on them
    if (!ok && b === this.me) { if (dx && !dy) for (const k of [1, -1]) if (this.free(b, b.x + dx * 2, b.y + k * 7) && this.free(b, b.x, b.y + k)) { b.y += k; return true; } if (dy && !dx) for (const k of [1, -1]) if (this.free(b, b.x + k * 7, b.y + dy * 2) && this.free(b, b.x + k, b.y)) { b.x += k; return true; } }
    return ok; }
  /** The shortest way over the cells. */
  route(tx: number, ty: number, close = false): [number, number][] {
    const p = this.p, sx = Math.floor(this.me.x / T), sy = Math.floor((this.me.y - 4) / T), W = p.w, from = new Int32Array(W * p.h).fill(-1), q = [sy * W + sx]; from[q[0]!] = q[0]!; const block = new Set(this.npcs.map((n) => Math.floor((n.y - 4) / T) * W + Math.floor(n.x / T))); for (const e of p.exits) for (let j = e.y; j < e.y + e.h; j++) for (let i = e.x; i < e.x + e.w; i++) if (tx < e.x || ty < e.y || tx >= e.x + e.w || ty >= e.y + e.h) block.add(j * W + i);
    const end = (i: number) => { const x = i % W, y = Math.floor(i / W); return close ? Math.abs(x - tx) + Math.abs(y - ty) <= 1 && (x !== tx || y !== ty || p.walkable(tx, ty)) : x === tx && y === ty; };
    let hit = -1, best = q[0]!, bd = 1e9;
    for (let h = 0; h < q.length; h++) { const i = q[h]!, x = i % W, y = Math.floor(i / W); if (end(i)) { hit = i; break; } const d = Math.abs(x - tx) + Math.abs(y - ty); if (d < bd) { bd = d; best = i; } for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const nx = x + ax, ny = y + ay, j = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= p.h || from[j] !== -1 || block.has(j) || !p.step(x, y, nx, ny)) continue; from[j] = i; q.push(j); } }
    if (hit < 0) { if (close) return []; hit = best; }
    const out: [number, number][] = []; while (hit !== from[hit]) { out.push([hit % W, Math.floor(hit / W)]); hit = from[hit]!; } return out.reverse();
  }

  update(dt: number) {
    const { a, me } = this, k = a.inp; this.st.time += dt; this.card = Math.max(0, this.card - dt); this.wash = Math.max(0, this.wash - dt * 1.5); this.grace -= dt;
    for (const t of this.toast) t.t -= dt; this.toast = this.toast.filter((t) => t.t > 0);
    const free = !this.busy && !this.leaving && a.top === this, dir0 = k.held.has('left') || k.held.has('right') || k.held.has('down'); me.walking = false;
    if (free) {
      if (k.hit.has('menu') || (k.tap && k.over(a.W - 30, 4, 26, 24))) { k.tap = false; this.onMenu(); return; }
      let dx = 0, dy = 0; const h = k.held; if (h.has('left')) dx--; if (h.has('right')) dx++; if (h.has('up')) dy--; if (h.has('down')) dy++;
      if (dx || dy) { this.path = []; this.aimAt = null; }
      else if (k.down && k.drag >= 9 || (k.down && (this.hold += dt) > 0.32)) { const wx = k.x + this.cam.x - me.x, wy = k.y + this.cam.y - me.y + 10, d = Math.hypot(wx, wy); if (d > 10) { dx = Math.abs(wx) > d * 0.38 ? Math.sign(wx) : 0; dy = Math.abs(wy) > d * 0.38 ? Math.sign(wy) : 0; this.path = []; this.aimAt = null; } }
      else if (k.tap) this.tapAt(k.x + this.cam.x, k.y + this.cam.y);
      if (!k.down) this.hold = 0;
      const fast = h.has('fast') || prefs.brisk || this.path.length > 12, sp = (fast ? 1.55 : 1) * 92 * dt; this.quick = fast;
      if (!dx && !dy && this.path.length) {
        const [cx, cy] = this.path[0]!, tx = px(cx), ty = px(cy) + 4, ex = tx - me.x, ey = ty - me.y, d = Math.hypot(ex, ey);
        if (d < sp) { me.x = tx; me.y = ty; this.path.shift(); if (!this.path.length && this.aimAt) this.reach(); } else { me.x += ex / d * sp; me.y += ey / d * sp; me.dir = Math.abs(ex) > Math.abs(ey) ? (ex < 0 ? 1 : 2) : ey < 0 ? 3 : 0; }
        me.walking = true;
      } else if (dx || dy) { const n = dx && dy ? 0.72 : 1; me.dir = dx && (!dy || me.dir === 1 || me.dir === 2) ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0; me.walking = this.slide(me, dx * sp * n, dy * sp * n) || true; }
      if (k.hit.has('ok')) { k.hit.delete('ok'); this.interact(); }
    }
    // footsteps and followers
    if (me.walking) { me.step += dt * 9; this.stepT -= dt; if (this.stepT <= 0) { this.stepT = this.quick ? 0.21 : 0.29; a.snd.play(this.footing(), 0.92 + Math.random() * 0.16); this.life.step(me.x, me.y, me.dir, this.quick); } this.trail.unshift([me.x, me.y, me.dir, true]); if (this.trail.length > 240) this.trail.length = 240; }
    if (!this.busy) this.crew.forEach((c, i) => { let want = 17 * (i + 1), px0 = me.x, py0 = me.y; c.walking = false; for (const q of this.trail) { const d = Math.hypot(q[0] - px0, q[1] - py0); want -= d; px0 = q[0]; py0 = q[1]; if (want <= 0) { c.walking = me.walking && Math.hypot(c.x - q[0], c.y - q[1]) > 0.1; c.x = q[0]; c.y = q[1]; c.dir = q[2]; break; } } if (c.walking) c.step += dt * 9; });
    else for (const c of this.crew) if (c.walking) c.step += dt * 9;
    for (const b of [...this.npcs, ...this.foes]) { if (b.bubT) b.bubT -= dt; this.live(b, dt, free); } if (me.bubT) me.bubT -= dt; if (this.said && (this.said.bubT! -= dt) <= 0) this.said = null; for (const c of this.crew) if (c.bubT) c.bubT -= dt;
    this.life.update(dt, me, (n, k) => a.snd.play(n, k)); if ((this.nearT -= dt) <= 0) { this.nearT = 0.3; a.snd.near?.(this.river()); }
    this.camera(dt); if (!free) { this.near = null; return; }
    this.near = this.nearest();
    for (const q of this.p.spots) if (q.auto) { const on = this.inside(q); if (on && !this.inAuto.has(q.id)) { this.inAuto.add(q.id); this.run(() => this.story.spot(this, q.id)); return; } if (!on) this.inAuto.delete(q.id); }
    const ex = Math.floor(me.x / T), ey = Math.floor((me.y - 4) / T);
    for (const e of this.p.exits) if (e.dir === 3 && e.y > 0 && me.dir !== 3 && (dir0 || this.path.length)) continue; else if (ex >= e.x && ex < e.x + e.w && ey >= e.y && ey < e.y + e.h || (ey >= e.y && ey < e.y + e.h && ((e.x < 0 && me.x < 9) || (e.x >= this.p.w && me.x > this.p.w * T - 9))) || (ex >= e.x && ex < e.x + e.w && ((e.y < 0 && me.y < 13) || (e.y >= this.p.h && me.y > this.p.h * T - 7)))) { this.leaving = true; this.run(async () => { if (await this.story.exit(this, e.to)) await this.go(e.to, e.tx, e.ty, e.dir); else { this.leaving = false; } }); return; }
  }
  onMenu = () => {}; private quick = false;
  private footing() { const m = this.p.at(Math.floor(this.me.x / T), Math.floor((this.me.y - 2) / T)); return m === M.plank || m === M.rug ? 'step-wood' : m === M.cobble || m === M.flag || m === M.brick || m === M.stair || m === M.grate ? 'step-stone' : m === M.snow ? 'step-snow' : m === M.shallow ? 'step-water' : 'step'; }
  /** How near the water is, 0 to 1. */
  private river() { const { p, me } = this, x = Math.floor(me.x / T), y = Math.floor(me.y / T); let d = 9; for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const m = p.at(x + i, y + j); if (m === M.water || m === M.shallow || m === M.fall) d = Math.min(d, Math.hypot(i, j) * (m === M.fall ? 0.4 : 1)); } return Math.max(0, 1 - d / 9); }
  /** Run a piece of story, with the controls held until it is over. */
  run(f: () => Promise<void> | void) { this.busy++; this.path = []; this.aimAt = null; void Promise.resolve(f()).catch((e) => { console.error(e); this.err = String(e?.stack ?? e); }).then(() => { this.busy--; }); }
  err = '';
  private live(b: Body, dt: number, free: boolean) {
    if (b.still || b.sleep) return; if (b.npc) { if (b.walking) b.step += dt * 8; if (!b.npc.wander || !free) { if (free) b.walking = false; return; } }
    if (!free && b.foe) { b.walking = false; return; }
    if (b.foe) {
      b.step += dt * 6; const dx = this.me.x - b.x, dy = this.me.y - b.y, d = Math.hypot(dx, dy);
      if (d < (b.foe.boss ? 34 : 15) && this.grace <= 0) { const f = b.foe; this.run(async () => { await this.meet(f, b); }); return; }
      if (b.foe.boss) return;
      if (d < 78 && this.grace <= 0) { if (!b.bubT && !b.gone) { b.bub = '!'; b.bubT = 0.7; b.gone = true; } const q = 47 * dt; b.vx = dx / d * q; b.vy = dy / d * q; this.slide(b, b.vx, b.vy); if (dx) b.dir = dx < 0 ? 1 : 2; return; } b.gone = false;
    }
    b.wait -= dt; if (b.wait <= 0) { const t = Math.floor(Math.random() * 6); [b.vx, b.vy] = t < 4 ? [[1, 0], [-1, 0], [0, 1], [0, -1]][t]! as [number, number] : [0, 0]; if (Math.hypot(b.x + b.vx * 30 - b.hx, b.y + b.vy * 30 - b.hy) > 46) { b.vx *= -1; b.vy *= -1; } b.wait = 0.5 + Math.random() * 1.6; }
    b.walking = !!(b.vx || b.vy); if (b.walking) { if (!this.slide(b, b.vx * 26 * dt, b.vy * 26 * dt)) b.wait = 0; b.dir = b.vx ? (b.vx < 0 ? 1 : 2) : b.vy < 0 ? 3 : 0; if (b.npc) b.step += dt * 2; if (b.npc && Math.hypot(b.x - this.me.x, b.y - this.me.y) < 26) { b.walking = false; b.vx = b.vy = 0; b.wait = 0.6; } }
  }
  private async meet(f: FoeAt, b: Body) {
    if (f.boss) { await this.story.beat(this, f.group); return; }
    const r = await this.fight(f.group); if (r === 'won') { this.gone.add(`${this.p.id}/${f.id}`); this.foes = this.foes.filter((q) => q !== b); this.keep(); } else this.grace = 3;
  }
  camSnap() { this.camera(1, true); }
  private camera(dt: number, snap = false) {
    const W = this.a.W, H = this.a.H, t = this.cam.to ?? this.me, pw = this.p.w * T, ph = this.p.h * T;
    const x = pw < W ? (pw - W) / 2 : Math.max(0, Math.min(pw - W, t.x - W / 2)), y = ph < H ? (ph - H) / 2 : Math.max(0, Math.min(ph - H, t.y - 14 - H / 2)), k = snap ? 1 : Math.min(1, dt * (this.cam.to ? 3 : 9));
    this.cam.x += (x - this.cam.x) * k; this.cam.y += (y - this.cam.y) * k;
  }
  // ---- reaching for things
  private nearest() {
    const m = this.me, fx = m.x + [0, -13, 13, 0][m.dir]!, fy = m.y - 4 + [11, 0, 0, -13][m.dir]!; let best = null as Field['near'], d = 19;
    for (const n of this.npcs) { const q = Math.hypot(n.x - fx, n.y - 4 - fy); if (q < d + 4) { d = q; best = { x: n.x, y: n.y - 32, s: n.still ? '…' : '', id: `npc:${n.id}` }; } }
    for (const q of this.p.spots) if (!q.auto) { const cx = Math.max(q.x * T, Math.min((q.x + q.w) * T, fx)), cy = Math.max(q.y * T, Math.min((q.y + q.h) * T, fy)), e = Math.hypot(cx - fx, cy - fy) + 3; if (q.id.startsWith('chest:') && this.st.chests.includes(q.id.slice(6))) continue; if (e < d) { d = e; best = { x: (q.x + q.w / 2) * T, y: q.y * T - 14, s: '', id: q.id }; } }
    return best;
  }
  private interact() { const n = this.near ?? this.nearest(); if (n) { this.use(n.id); return; } const c = this.life.puss(this.me.x, this.me.y); if (c) this.pet(c); }
  private pet(c: { x: number; y: number; wait: number; mode: string }) { c.mode = 'rest'; c.wait = 3; const b = this.mk('cat', undefined, c.x, c.y + 18, 0); b.bub = ['Prrp.', 'Mrow?', 'Prrrrrr.'][Math.floor(Math.random() * 3)]!; b.bubT = 1.4; this.said = b; this.a.snd.play('purr'); }
  private said: Body | null = null;
  private use(id: string) {
    if (id.startsWith('npc:')) { const n = this.npc(id.slice(4)); if (!n) return; if (!n.still) this.face(n, this.me.x, this.me.y); this.face(this.me, n.x, n.y); this.run(() => this.story.talk(this, n.id, n.who!)); return; }
    if (id.startsWith('chest:')) { this.run(async () => { const c = id.slice(6); if (this.st.chests.includes(c)) return; this.st.chests.push(c); this.view.redo(id, 'chest', { open: 1 }); this.a.snd.play('chest'); await this.a.wait(0.25); await this.story.spot(this, id); this.keep(); }); return; }
    this.run(() => this.story.spot(this, id));
  }
  private tapAt(wx: number, wy: number) {
    const n = this.npcs.find((q) => Math.abs(q.x - wx) < 13 && wy > q.y - 34 && wy < q.y + 8); this.aimAt = null; this.a.snd.play('move');
    const cx = Math.floor(wx / T), cy = Math.floor(wy / T), s = n ? null : this.p.spots.find((q) => !q.auto && wx >= q.x * T - 6 && wx <= (q.x + q.w) * T + 6 && wy >= q.y * T - 22 && wy <= (q.y + q.h) * T + 6);
    if (n) { this.path = this.route(Math.floor(n.x / T), Math.floor((n.y - 4) / T), true); this.aimAt = `npc:${n.id}`; }
    else if (s) { let best: [number, number][] | null = null; for (let i = s.x; i < s.x + s.w; i++) for (let j = s.y; j < s.y + s.h; j++) { const r = this.route(i, j, true); if ((r.length || Math.abs(this.me.x - px(i)) + Math.abs(this.me.y - px(j)) < 26) && (!best || r.length < best.length)) best = r; } this.path = best ?? this.route(cx, cy); this.aimAt = best ? s.id : null; }
    else this.path = this.route(Math.max(0, Math.min(this.p.w - 1, cx)), Math.max(0, Math.min(this.p.h - 1, cy)));
    if (this.aimAt && !this.path.length) this.reach();
  }
  private reach() { const id = this.aimAt!; this.aimAt = null; if (id.startsWith('npc:')) { const n = this.npc(id.slice(4)); if (n) this.face(this.me, n.x, n.y); } else { const q = this.p.spots.find((s) => s.id === id); if (q) this.face(this.me, (q.x + q.w / 2) * T, (q.y + q.h / 2) * T + 4); } this.use(id); }

  actors(): Actor[] {
    const out: Actor[] = [], add = (b: Body) => { if (b.alpha <= 0 || !b.who) return; const s = walkSpr(b.who, b.dir, b.walking ? Math.floor(b.step) % 4 : b.still ? 0 : idle(this.a.t, b.id), b.still || this.grey > 0.5 && b !== this.me && b.id !== 'marl' && !this.crew.includes(b)); out.push({ x: b.x, y: b.y, img: s.c, ox: s.ox, oy: s.oy, lift: b.lift, alpha: b.alpha < 1 ? b.alpha : undefined }); };
    for (let i = this.crew.length - 1; i >= 0; i--) add(this.crew[i]!); this.npcs.forEach(add); add(this.me);
    for (const b of this.foes) { const s = foeSpr(b.foe!.look, b.dir === 2), hop = b.foe!.boss ? Math.sin(this.a.t * 2) * 1 : Math.abs(Math.sin(b.step)) * 2.4; out.push({ x: b.x, y: b.y, img: s.c, ox: s.ox, oy: s.oy, lift: hop, shadow: s.c.width * 0.3 }); }
    out.push(...this.life.actors()); return out;
  }
  draw(g: CanvasRenderingContext2D, W: number, H: number) {
    const cx = Math.round(this.cam.x), cy = Math.round(this.cam.y); this.view.draw(g, cx, cy, W, H, this.a.t, this.actors(), true, () => this.life.under(g, cx, cy)); this.life.over(g, cx, cy);
    if (this.grey > 0) { g.globalCompositeOperation = 'saturation'; g.globalAlpha = this.grey; g.fillStyle = '#808080'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = this.grey * 0.25; g.fillStyle = '#9fb4d8'; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      // whoever is on the water keeps their colours
      for (const b of [...this.npcs.filter((n) => n.id === 'marl' && !n.still), this.me].sort((p, q) => p.y - q.y)) { const s = walkSpr(b.who!, b.dir, b.walking ? Math.floor(b.step) % 4 : 0); g.drawImage(s.c, Math.round(b.x - s.ox - Math.round(this.cam.x)), Math.round(b.y - s.oy - Math.round(this.cam.y))); } }
    if (this.wash > 0) { g.globalAlpha = Math.min(1, this.wash); g.fillStyle = this.washCol; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  }
  ui(p: Pen) {
    const x = (v: number) => v - Math.round(this.cam.x), y = (v: number) => v - Math.round(this.cam.y);
    for (const b of [this.me, ...this.crew, ...this.npcs, ...this.foes, ...(this.said ? [this.said] : [])]) if (b.bub && (b.bubT ?? 0) > 0) { const w = p.width(b.bub, 10, true) + 10, by = y(b.y) - 48; p.box(x(b.x) - w / 2, by, w, 14, '#f4efe0'); p.box(x(b.x) - 2, by + 14, 4, 3, '#f4efe0'); p.text(b.bub, x(b.x), by + 10.5, { size: 10, bold: true, col: '#2a2038', align: 'center', shade: null }); }
    if (this.near && !this.busy) { const q = this.near, o = Math.sin(p.t * 5) * 1.5; p.g.fillStyle = '#081019'; p.g.beginPath(); p.g.arc(x(q.x), y(q.y) + o, 6, 0, 7); p.g.fill(); p.g.fillStyle = GOLD; p.g.beginPath(); p.g.arc(x(q.x), y(q.y) + o, 4.6, 0, 7); p.g.fill(); p.text('…', x(q.x), y(q.y) + o + 1.4, { size: 9, bold: true, align: 'center', col: '#2a2038', shade: null }); }
    if (this.a.top !== this) return;
    if (!this.busy && !this.leaving) this.ways(p, x, y);
    if (this.card > 0) { const a = Math.min(1, this.card * 1.6, (2.6 - this.card) * 3), n = this.p.name, w = Math.max(p.width(n, 15, true) + 46, 150); p.g.globalAlpha = a; p.panel((p.W - w) / 2, 26, w, 26, { a: a * 0.9 }); p.text(n, p.W / 2, 44, { size: 15, bold: true, align: 'center', col: GOLD, a }); }
    if (!this.busy) {
      p.panel(p.W - 30, 4, 26, 22, { a: 0.75 }); for (let i = 0; i < 3; i++) p.box(p.W - 23, 10 + i * 4, 12, 2, INK);
      const goal = this.story.goal(this.st); if (goal && this.card <= 0) { const L = p.wrap(goal, 210, 9), w = Math.max(...L.map((l) => p.width(l, 9))) + 14; p.panel(4, 4, w, L.length * 11 + 7, { a: 0.6 }); L.forEach((l, i) => p.text(l, 11, 14 + i * 11, { size: 9, col: '#d6e2d8' })); }
    }
    this.toast.forEach((t, i) => { const w = p.width(t.s, 10) + 20; p.panel(p.W - w - 6, 32 + i * 20, w, 17, { a: Math.min(1, t.t * 2) * 0.92 }); p.text(t.s, p.W - w + 4, 43.5 + i * 20, { size: 10, col: TEAL, a: Math.min(1, t.t * 2) }); });
    void DIM; void NAMES;
  }
  /** Where each way out goes, when you are nearly there. */
  private ways(p: Pen, x: (v: number) => number, y: (v: number) => number) {
    const { me } = this; for (const e of this.p.exits) {
      const n = e.to.startsWith('loop:') ? '' : e.to === 'river' ? 'The boat' : nameOf(e.to, this.st.f); if (!n) continue; const ex = Math.max(8, Math.min(this.p.w * T - 8, (e.x + e.w / 2) * T)), ey = Math.max(8, Math.min(this.p.h * T - 8, (e.y + e.h / 2) * T)), inside = e.dir === 3 && e.y > 0, d = Math.hypot(me.x - ex, me.y - ey), far = inside ? 46 : 104; if (d > far) continue;
      const a = Math.min(1, (far - d) / 24), w = p.width(n, 9) + 22, side = e.x < 0 ? -1 : e.x >= this.p.w ? 1 : 0, px0 = Math.max(4, Math.min(p.W - w - 4, side < 0 ? x(ex) + 2 : side > 0 ? x(ex) - w - 2 : x(ex) - w / 2)), up = e.y < 0 || inside || (e.dir === 3 && !side), py = Math.max(28, Math.min(p.H - 20, side ? y(ey) - 34 : up ? y(ey) - (inside ? 46 : 2) : y(ey) - 16)), g = p.g;
      p.panel(px0, py, w, 15, { a: a * 0.85 }); p.text(n, px0 + (side < 0 ? 16 : 6), py + 10.8, { size: 9, a, col: GOLD }); g.globalAlpha = a; g.fillStyle = TEAL; g.beginPath(); const tx = side < 0 ? px0 + 9 : px0 + w - 9, ty = py + 7.5; if (side) { g.moveTo(tx + side * 3.4, ty); g.lineTo(tx - side * 2.4, ty - 3.4); g.lineTo(tx - side * 2.4, ty + 3.4); } else { const k = up ? -1 : 1; g.moveTo(tx, ty + k * 3.4); g.lineTo(tx - 3.4, ty - k * 2.4); g.lineTo(tx + 3.4, ty - k * 2.4); } g.fill(); g.globalAlpha = 1;
    }
  }
  party(): HeroId[] { return this.st.party; }
}
