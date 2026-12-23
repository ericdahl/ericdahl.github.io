import { House, roomAt, type Room, type RoomId } from './house';
import { World, solid, type Body, type Solid } from './world';
import { clamp, damp, dist, rng, turn, wrap, type Rng } from './util';
import { FIRSTS, MILES, PIECE, RECIPES, TRADES, growth, type Cost, type MileId, type PieceId, type Res, type ToolId } from './data';
import { CHAT, STEPS, TALK, type Who } from './story';
import { stepFoes, stepCat, stepGus, newCat, newGus, type Cat, type Foe, type Gus } from './beasts';
import { pieceSolids, stepFort } from './fort';
import { layNotes, oldOne, startSeek, stepExtra, heed, wishText, goal, task, type Lull, type Wish } from './extra';

export interface Built { n: number; id: PieceId; x: number; y: number; z: number; rot: number; hp: number; t: number; full?: number }
export interface Save {
  v: 1; mode: 'cozy' | 'explorer'; day: number; time: number; x: number; y: number; z: number; yaw: number;
  calm: number; tummy: number; inv: Record<Res, number>; yarn: number; tools: ToolId[]; miles: Partial<Record<MileId, number>>;
  grow: number; lvl: number; pts: number; step: number; n: number; flags: Record<string, number>; built: Built[]; socks: number[]; firsts: Record<string, number>;
  outfit: string; hair: number; skin: number; rooms: RoomId[]; played: number; bonks: number; next: number; toss: 'pom' | 'yarn';
  wishes: Wish[]; wished: number; stamps: number; found: number; notes: number[]; best: { gus?: number };
}
export interface Input { x: number; z: number; jump: boolean; jumpHeld: boolean; act: boolean; actHeld: boolean; roll: boolean; peek: boolean; giggle: boolean; toss: boolean; scoot: boolean; eat: boolean }
export const NOTHING: Input = { x: 0, z: 0, jump: false, jumpHeld: false, act: false, actHeld: false, roll: false, peek: false, giggle: false, toss: false, scoot: false, eat: false };
export interface Loose { n: number; k: Res | 'sock' | 'star' | 'bundle' | 'note'; x: number; y: number; z: number; vx: number; vy: number; vz: number; rest: boolean; age: number; amount: number; sock?: number; cost?: Cost; pull?: boolean }
export type NodeKind = 'tuft' | 'crayon' | 'stack' | 'mound' | 'clump';
export interface Node { n: number; k: NodeKind; x: number; y: number; z: number; yaw: number; hp: number; size: number; hit: number; gone: boolean; solid?: Solid; col: number }
export interface Shot { k: 'pom' | 'yarn'; x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; mine: boolean; hit?: boolean }
export type Pose = 'crawl' | 'air' | 'climb' | 'roll' | 'peek' | 'ride' | 'tug' | 'nap' | 'cry' | 'glide' | 'cheer';
export interface Player extends Body { yaw: number; vx: number; vz: number; pose: Pose; energy: number; tired: boolean; rollT: number; swing: number; swingN: number; giggleT: number; safe: { x: number; y: number; z: number }; inv: number; since: number; climb: Solid | null; spring: number; boing: boolean; hops: number; t: number; tug: number; regen: number; moved: number; noise: number; air: number }
export interface Ev { t: string; x?: number; y?: number; z?: number; n?: number; s?: string; sub?: string }
export interface Hint { verb: string; what: string; run: () => void; x: number; y: number; z: number; hold?: boolean }

const HOUR = 25; // seconds in one hour of the day
export const NIGHT = 20.5, DAWN = 6;
export const newSave = (mode: Save['mode'] = 'explorer'): Save => ({
  v: 1, mode, day: 1, time: 8, x: 36, y: 0, z: 33, yaw: 0.5, calm: 8, tummy: 80, inv: { fluff: 0, strand: 0, block: 0, stick: 0, button: 0, crumb: 0, spark: 0, loop: 2 }, yarn: 0, tools: [], miles: {},
  grow: 0, lvl: 1, pts: 0, step: 0, n: 0, flags: {}, built: [], socks: [], firsts: {}, outfit: 'sleep', hair: 1, skin: 1, rooms: [], played: 0, bonks: 0, next: 1, toss: 'pom',
  wishes: [], wished: 0, stamps: 0, found: 0, notes: [], best: {},
});

export class Game {
  h: House; w: World; s: Save; p: Player; room: Room;
  ev: Ev[] = []; rnd: Rng;
  loose: Loose[] = []; nodes: Node[] = []; shots: Shot[] = []; foes: Foe[] = [];
  cat: Cat; gus: Gus; duck = { x: 172, y: 0, z: 86, yaw: 0, v: 0, on: false, stuck: 0 };
  solids = new Map<number, Solid[]>();
  talk: { who: Who; lines: [Who, string][]; i: number; then?: () => void } | null = null;
  menu: string | null = null; // the game asks the interface to open something
  hint: Hint | null = null;
  ghostStep = 0;
  id = 1; t = 0;
  star5: Loose | null = null; bubble = true;
  hold: { t: number; charge: number; spawn: number; old: number; cavalry: number } | null = null;
  ending = 0;
  cryT = 0; napT = 0;
  cookie = { x: 0, y: 0, z: 0, push: 0, st: 0, t: 0 }; // 0 on the table, 1 falling, 2 carried off
  raided = 0; raidT = 4; helpT = 0;
  seek: { x: number; y: number; z: number; clue: string; t: number } | null = null;
  race: { i: number; t: number; armed: boolean } | null = null;
  lull: Lull | null = null; elder: { x: number; y: number; z: number } | null = null;
  nudgeT = 0; nudgeFor = -1; nudges = 0;

  constructor(s: Save, festive = false) {
    for (const [k, v] of Object.entries(newSave())) (s as unknown as Record<string, unknown>)[k] ??= v; // saves from before these were added
    this.s = s; this.h = new House(festive); this.w = this.h.world; this.rnd = rng(s.day * 977 + 5);
    this.p = { x: s.x, y: s.y, z: s.z, r: 0.75, h: 1.5, vy: 0, grounded: true, on: null, yaw: s.yaw, vx: 0, vz: 0, pose: 'crawl', energy: 100, tired: false, rollT: 0, swing: 0, swingN: 0, giggleT: 0, safe: { x: s.x, y: s.y, z: s.z }, inv: 0, since: 99, climb: null, spring: 0, boing: false, hops: 0, t: 0, tug: 0, regen: 0, moved: 0, noise: 0, air: 0 };
    this.room = roomAt(s.x, s.z); this.cat = newCat(this); this.gus = newGus(this);
    for (const b of s.built) this.setSolids(b);
    if (s.step > 18) this.h.lint.off = true;
    this.bubble = s.step <= 17; if (s.step > 13) this.cookie.st = 2;
    const c = this.h.spots.cookie; this.cookie.x = c.x; this.cookie.y = c.y; this.cookie.z = c.z;
    this.scatter();
    if (s.step === 6 || s.step < 6) this.starAt('star1');
    if (s.step === 17 && !this.bubble) this.starAt('bubble');
    if (s.step === 20) this.dropStar5(280, 60);
    if (s.step === 23) s.step = 22; // the long night starts over
    if (s.step === 8) this.firstRound(); // so does Gus
    if (s.step > 23) this.settle(); if (s.step > 24) layNotes(this);
    this.w.waterAt(s.x, s.z) && this.place(this.home());
  }

  // ---- small helpers
  emit(t: string, x = this.p.x, y = this.p.y, z = this.p.z, n?: number, s?: string): void { const e: Ev = { t, x, y, z, n, s }; this.ev.push(e); if (this.s.wishes.length) heed(this, e); }
  /** A line on the screen, and a sound to go with it. */
  toast(s: string, sub?: string, sound?: string): void { this.ev.push({ t: 'toast', s, sub }); if (sound) this.ev.push({ t: 'sound', s: sound }); }
  /** What the card says, and where the light stands. */
  task(): string { return task(this); }
  goal(): { x: number; y: number; z: number } | null { return goal(this); }
  mile(id: MileId): number { return this.s.miles[id] ?? 0; }
  has(t: ToolId): boolean { return this.s.tools.includes(t); }
  get maxCalm(): number { return 8 + this.mile('heart') * 2 + this.cozy().tier * 2; }
  get night(): boolean { return this.s.time >= NIGHT || this.s.time < DAWN; }
  /** 1 in full day, 0 in full night. */
  get daylight(): number { const t = this.s.time; return clamp(Math.min((t - 5.5) / 1.8, (21 - t) / 2.2), 0, 1); }
  can(what: 'roll' | 'peek' | 'climb' | 'giggle'): boolean { return this.s.step > { roll: 6, peek: 10, climb: 11, giggle: 14 }[what]; }
  first(id: string): void { if (this.s.firsts[id] === undefined && FIRSTS[id]) { this.s.firsts[id] = this.s.day; this.emit('first', 0, 0, 0, 0, FIRSTS[id]); this.gain(12); } }
  gain(n: number): void { this.s.grow += n; while (this.s.grow >= growth(this.s.lvl)) { this.s.grow -= growth(this.s.lvl); this.s.lvl++; this.s.pts++; this.emit('level', this.p.x, this.p.y, this.p.z, this.s.lvl); } }
  afford(c: Cost): boolean { return Object.entries(c).every(([k, v]) => this.s.inv[k as Res] >= v!); }
  pay(c: Cost): void { for (const [k, v] of Object.entries(c)) this.s.inv[k as Res] -= v!; }
  give(c: Cost): void { for (const [k, v] of Object.entries(c)) { this.s.inv[k as Res] += v!; this.emit('got', this.p.x, this.p.y + 1, this.p.z, v!, k); } }
  pieceCost(id: PieceId): Cost { const c = PIECE[id].cost; if (!this.mile('pat')) return c; return Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Math.max(1, Math.ceil(v! * 0.67))])); }
  nest(): Built | null { for (let i = this.s.built.length - 1; i >= 0; i--) if (this.s.built[i].id === 'nest') return this.s.built[i]; return null; }
  nestAt(): Built | null { return this.nest(); }
  standAt(): Built | null { return this.s.built.find((b) => b.id === 'stand') ?? null; }
  home(): { x: number; y: number; z: number } { const n = this.nest(); return n ? { x: n.x, y: n.y + 0.9, z: n.z } : { ...this.h.spots.start }; }
  place(o: { x: number; y: number; z: number }): void { const p = this.p; p.x = o.x; p.y = o.y; p.z = o.z; p.vx = p.vy = p.vz = 0; p.climb = null; p.grounded = false; p.safe = { x: o.x, y: o.y, z: o.z }; }
  nearFoe(): Foe | null { let b: Foe | null = null, bd = 1e9; for (const f of this.foes) { const d = dist(f.x, f.z, this.p.x, this.p.z); if (d < bd && !f.pet && !f.calm && f.st !== 'dizzy') { bd = d; b = f; } } return b; }
  cozy(): { score: number; tier: number; name: string } {
    const n = this.nest(); if (!n) return { score: 0, tier: 0, name: 'No fort yet' };
    if (this.cozyFor === this.s.built.length + this.s.next * 1000) return this.cozyMemo;
    const by = new Map<PieceId, number>(); for (const b of this.s.built) if (dist(b.x, b.z, n.x, n.z) < 28) by.set(b.id, (by.get(b.id) ?? 0) + 1);
    let score = 0; for (const [id, k] of by) score += PIECE[id].cozy * Math.min(k, 4) * (id === 'nest' ? 1 / Math.min(k, 4) : 1);
    const tier = [14, 28, 44, 64].filter((q) => score >= q).length;
    this.cozyFor = this.s.built.length + this.s.next * 1000;
    if (tier === 4) this.first('legend');
    return (this.cozyMemo = { score: Math.round(score), tier, name: ['Bare fort', 'Snug fort', 'Cozy fort', 'Grand fort', 'Legendary fort'][tier] });
  }
  private cozyFor = -1; private cozyMemo = { score: 0, tier: 0, name: 'Bare fort' };
  /** Under a roof of any kind: the cat cannot reach. */
  covered(x = this.p.x, y = this.p.y, z = this.p.z): boolean { return this.w.roof(x, z, 0.3, y + 1.2) - y < 6.5; }

  // ---- story
  say(key: string, then?: () => void, who: Who = 'moss'): void {
    const l = TALK[key]; const lines = l.map((q) => (typeof q === 'string' ? [who, q] : q) as [Who, string]);
    if (this.talk) { this.talk.lines.push(...lines); const old = this.talk.then; this.talk.then = () => { old?.(); then?.(); }; return; }
    this.talk = { who: lines[0][0], lines, i: 0, then }; this.emit('talk', 0, 0, 0, 0, lines[0][0]);
  }
  nextLine(): void { const t = this.talk; if (!t) return; if (++t.i >= t.lines.length) { this.talk = null; t.then?.(); } else { t.who = t.lines[t.i][0]; this.emit('talk', 0, 0, 0, 0, t.who); } }
  advance(): void {
    const s = this.s; this.gain(STEPS[s.step].grow); s.step++; s.n = 0; this.emit('step', 0, 0, 0, s.step);
    const k = s.step;
    for (const r of RECIPES) if (r.from === k) this.emit('unlock', 0, 0, 0, 0, r.name); for (const q of Object.values(PIECE)) if (q.from === k && k > 5) this.emit('unlock', 0, 0, 0, 1, q.name);
    if (k === 2) this.say('gathered');
    if (k === 3) { this.say('rattle'); this.firstBunnies(); }
    if (k === 4) this.say('bonked');
    if (k === 5) { this.say('nest'); this.first('nest'); }
    if (k === 7) { this.say('star1'); this.first('star'); }
    if (k === 8) { this.say('hall', () => this.firstRound()); this.first('gus'); }
    if (k === 9) this.say('gusgone');
    if (k === 10) { this.say('flopstart'); for (let i = 0; i < 3; i++) this.foe('bunny', 80 + i * 6, 268 + (i % 2) * 6).guard = 1; }
    if (k === 12) this.say('star2');
    if (k === 14) this.say('cookie');
    if (k === 16) this.say('flinger');
    if (k === 18) this.say('star4');
    if (k === 19) this.say('lint');
    if (k === 20) this.say('gusoff');
    if (k === 21) this.say('star5');
    if (k === 22) this.say('stand');
    if (k === 24) this.settle();
    if (k === 25 || k === 26 || k === 27 || k === 28) layNotes(this);
    if (k === 26) this.say('notes');
    if (k === 28) { this.say('lullend'); this.first('lullaby'); this.give({ spark: 5, loop: 5, button: 10 }); this.emit('sunrise', this.p.x, 3, this.p.z); }
    this.emit('save');
  }
  /** Three bunnies to practise on. */
  private firstBunnies(): void { while (this.foes.filter((f) => !f.pet && dist(f.x, f.z, 58, 58) < 50).length < 3) this.foe('bunny', 62 + this.rnd() * 14, 44 + this.rnd() * 30); }
  /** Gus sets off down the hall for the first time. */
  private firstRound(): void { this.gus.st = 'patrol'; this.gus.i = 0; this.gus.scripted = true; this.emit('rumble'); }
  /** Grandfather Dust finds a corner of the laundry to be soft in. */
  private settle(): void {
    if (this.elder || !this.s.flags.clean) return; const q = this.freeNear(296, 88, 5.5) ?? { x: 296, y: 0, z: 88 }; this.elder = q; this.w.add(solid('cyl', q.x, 0, q.z, 8, 7, 8, 0, { bounce: 21 }));
    const f = this.foe('dust', q.x, q.z); f.calm = true; f.white = true; f.yaw = Math.PI;
  }
  chat(who: Who): void {
    const k = this.s.step;
    if (who === 'moss' && k === 24) return this.say('lull', () => this.advance());
    if (who === 'dust') return k === 26 ? this.say('dusthello', () => this.advance(), who) : this.say('dustchat', undefined, who);
    if (who === 'flop' && k > 11 && this.nest() && !this.hold) return this.say(this.s.found % 2 ? 'seek2' : 'seek1', () => startSeek(this), who);
    if (who === 'moss' && k > 0) {
      const tip = STEPS[k].tip, L = CHAT.moss, w = this.s.wishes.filter((q) => !q.done), lines: [Who, string][] = []; if (tip) lines.push([who, tip]);
      if (w.length) lines.push([who, `If you have a moment today, ${w.length > 1 ? 'I have some small wishes' : 'there is one small wish left'}. ${w.map((q) => wishText(q)).join('. ')}.`]); else if (this.s.wishes.length) lines.push([who, 'Every wish granted, and it is not even bedtime. More tomorrow.']);
      lines.push([who, L[Math.floor(this.rnd() * L.length)]]); this.talk = { who, lines, i: 0 }; this.emit('talk', 0, 0, 0, 0, who); return;
    }
    if (who === 'moss' && k === 0) return this.say('hello', () => this.advance());
    if (who === 'flop' && k === 10) { if (this.foes.some((f) => f.guard && f.st !== 'dizzy')) { this.talk = { who, lines: [[who, 'Bunnies first! Chat after!']], i: 0 }; return; } return this.say('flop', () => this.advance(), who); }
    if (who === 'six' && k === 12) return this.say('six', () => this.advance(), who);
    if (who === 'six' && k === 14) return this.say('star3', () => { this.emit('star'); this.advance(); }, who);
    if (who === 'six' && k > 14) { this.menu = 'trade'; return; }
    if (who === 'squeak' && k === 16) return this.say('squeak', () => this.advance(), who);
    const l = CHAT[who]; this.talk = { who, lines: [[who, l[Math.floor(this.rnd() * l.length)]]], i: 0 }; this.emit('talk', 0, 0, 0, 0, who);
  }
  /** Where each friend is just now, or null if you have not met them there. */
  friend(who: Who): { x: number; y: number; z: number; yaw: number } | null {
    const sp = this.h.spots, n = this.nest(), k = this.s.step;
    const by = (dx: number, dz: number) => { const g = this.w.ground(n!.x + dx, n!.z + dz, 0.5, n!.y + 1.2); return { x: n!.x + dx, y: g.y, z: n!.z + dz, yaw: Math.atan2(-dx, -dz) }; };
    if (who === 'moss') return n && k > 6 ? by(-3.6, 2.6) : { ...sp.moss, yaw: Math.atan2(sp.start.x - sp.moss.x, sp.start.z - sp.moss.z) };
    if (who === 'flop' && this.seek) return { ...this.seek, yaw: 0 };
    if (who === 'dust') { const o = oldOne(this); return o ? { ...o, yaw: Math.PI } : null; }
    if (who === 'flop') return n && k > 11 ? by(3.6, 2.4) : { ...sp.flop, yaw: Math.PI };
    if (who === 'six') return { ...sp.six, yaw: -1.6 };
    if (who === 'squeak') return { x: this.duck.x, y: -0.5, z: this.duck.z, yaw: this.duck.yaw };
    return null;
  }

  // ---- things lying about
  put(k: Loose['k'], x: number, y: number, z: number, amount = 1, pop = 0): Loose {
    const a = this.rnd() * 6.28, l: Loose = { n: this.id++, k, x, y, z, vx: Math.cos(a) * pop, vy: pop ? 5 + this.rnd() * 3 : 0, vz: Math.sin(a) * pop, rest: !pop, age: pop ? 0 : 9, amount };
    this.loose.push(l); return l;
  }
  starAt(spot: string): void { const q = this.h.spots[spot]; this.put('star', q.x, q.y + 0.2, q.z); }
  dropStar5(x: number, z: number): void { const q = this.freeNear(clamp(x, 226, 324), clamp(z, 30, 102), 1.5); this.star5 = this.put('star', q?.x ?? x, 0.2, q?.z ?? z); }
  private scatterIn(id: RoomId, r: Rng): void {
    const R = this.h.rugs, room = roomFor(id), W = room.x1 - room.x0, D = room.z1 - room.z0;
    const spot = (rad: number, m = 5): { x: number; z: number } | null => { for (let i = 0; i < 30; i++) { const x = room.x0 + m + r() * (W - 2 * m), z = room.z0 + m + r() * (D - 2 * m); if (this.h.free(x, z, rad) && dist(x, z, this.h.spots.moss.x, this.h.spots.moss.z) > 6 && dist(x, z, 34, 30) > 11 && !this.s.built.some((b) => dist(b.x, b.z, x, z) < 5)) return { x, z }; } return null; };
    const lay = (k: Res, n: number, bunch = 1) => { for (let i = 0; i < n; i++) { const q = spot(1); if (!q) continue; for (let j = 0; j < bunch; j++) { const x = q.x + (r() - 0.5) * 4, z = q.z + (r() - 0.5) * 4; if (this.h.free(x, z, 0.6)) this.put(k, x, 0, z); } } };
    const node = (k: NodeKind, n: number, rug?: number) => {
      for (let i = 0; i < n; i++) {
        let q: { x: number; z: number } | null = null;
        if (rug !== undefined) { const g = R[rug]; for (let j = 0; j < 20 && !q; j++) { const a = r() * 6.28, m = Math.sqrt(r()) * 0.94; const x = g.round ? g.x + Math.cos(a) * m * g.hx : g.x + (r() * 2 - 1) * g.hx * 0.96, z = g.round ? g.z + Math.sin(a) * m * g.hz : g.z + (r() * 2 - 1) * g.hz * 0.96; if (this.h.free(x, z, 1)) q = { x, z }; } } else q = spot(1.6);
        if (q) this.node(k, q.x, q.z, r);
      }
    };
    if (id === 'nursery') { lay('stick', 10); lay('button', 8); lay('block', 7, 2); lay('strand', 6, 2); lay('fluff', 5); lay('loop', 3); node('clump', 8); node('tuft', 16, 0); node('stack', 4); node('crayon', 4); node('mound', 3); }
    if (id === 'hall') { lay('button', 10); lay('stick', 9); lay('strand', 5, 2); lay('crumb', 4, 3); lay('loop', 3); node('clump', 9); node('tuft', 10, 1); node('mound', 5); node('crayon', 2); }
    if (id === 'living') { lay('button', 9); lay('stick', 9); lay('crumb', 5, 3); lay('block', 5, 2); lay('loop', 4); node('clump', 10); node('tuft', 46, 3); node('stack', 4); node('crayon', 5); node('mound', 5); }
    if (id === 'kitchen') { lay('loop', 6, 2); lay('crumb', 14, 3); lay('button', 8); lay('stick', 12); node('clump', 5); node('mound', 8); node('stack', 2); for (let i = 0; i < 12; i++) { const x = 292 + r() * 18, z = 178 + r() * 12; if (this.h.free(x, z, 0.6)) this.put('loop', x, 0, z); } }
    if (id === 'laundry') { lay('fluff', 14, 2); lay('button', 14); lay('strand', 6, 2); lay('spark', 5); node('clump', 12); node('mound', 5); }
    if (id === 'bath') { for (const [x, z] of [[150, 99], [190, 98], [160, 101]]) this.put('button', x, 0, z); this.put('stick', 184, 0, 100); }
  }
  node(k: NodeKind, x: number, z: number, r: Rng): Node {
    const n: Node = { n: this.id++, k, x, y: 0, z, yaw: r() * 6.28, hp: { tuft: 2, crayon: 3, stack: 2, mound: 2, clump: 1 }[k], size: 0.8 + r() * 0.5, hit: 0, gone: false, col: Math.floor(r() * 7) };
    if (k === 'crayon') n.solid = this.w.add(solid('box', x, 0, z, 1.3, 1.2, 6, n.yaw));
    if (k === 'stack') n.solid = this.w.add(solid('box', x, 0, z, 2.2, 3.2, 2.2, n.yaw));
    this.nodes.push(n); return n;
  }
  scatter(): void {
    for (const n of this.nodes) if (n.solid) this.w.remove(n.solid);
    this.nodes = []; this.loose = this.loose.filter((l) => l.k === 'star' || l.k === 'bundle' || l.k === 'note');
    const r = rng(this.s.day * 7919 + 11);
    for (const id of ['nursery', 'hall', 'living', 'kitchen', 'laundry', 'bath'] as RoomId[]) this.scatterIn(id, r);
    this.h.socks.forEach((q, i) => { if (!this.s.socks.includes(i)) this.put('sock', q.x, q.y, q.z).sock = i; });
    for (const b of this.s.built) if (b.id === 'bowl') b.full = 3;
    // Dust bunnies at home
    this.foes = this.foes.filter((f) => f.pet || f.calm);
    if (this.s.flags.pet && !this.foes.some((f) => f.pet)) this.foe('bunny', this.p.x + 2, this.p.z + 2).pet = true;
    if (this.s.step >= 4) this.populate(); else if (this.s.step === 3) this.firstBunnies();
  }
  populate(): void {
    const L: [number, number, Foe['k']][] = [[70, 80, 'bunny'], [90, 40, 'bunny'], [28, 128, 'bunny'], [180, 126, 'bunny'], [240, 128, 'bunny'], [140, 200, 'bunny'], [40, 200, 'bunny'], [90, 246, 'bunny'], [100, 205, 'fizz'], [60, 238, 'fizz'], [112, 236, 'fizz'], [215, 240, 'bunny'], [300, 200, 'bunny'], [290, 255, 'lop'], [150, 185, 'lop'], [240, 66, 'lop'], [310, 80, 'bunny'], [300, 60, 'fizz']];
    for (const [x, z, k] of L) if (z > 111 || x < 120 ? true : this.s.step > 20) this.foe(k, x, z);
  }
  foe(k: Foe['k'], x: number, z: number, y = 0): Foe {
    const big = k === 'lop' ? 1.7 : k === 'dust' ? 5 : 1;
    const f: Foe = { n: this.id++, k, x, y, z, r: 0.8 * big, h: 1.5 * big, vy: 0, vx: 0, vz: 0, grounded: true, on: null, yaw: this.rnd() * 6.28, hp: { bunny: 3, lop: 8, fizz: 2, dust: 60 }[k], st: 'idle', t: this.rnd() * 2, hx: x, hz: z, squash: 0, loot: 0, size: big, white: !!this.s.flags.clean };
    this.foes.push(f); return f;
  }

  // ---- making things
  craft(id: string): boolean {
    const r = RECIPES.find((q) => q.id === id); if (!r || this.s.step < r.from || (r.once && this.has(id as ToolId)) || !this.afford(r.cost)) return false;
    this.pay(r.cost); if (r.once) this.s.tools.push(id as ToolId); if (r.give) this.give(r.give); if (r.yarn) { this.s.yarn += r.yarn; this.s.toss = 'yarn'; } if (id === 'flinger') this.s.toss = 'pom';
    this.emit('craft', this.p.x, this.p.y, this.p.z, 0, r.name); this.first('craft'); this.gain(8); return true;
  }
  learn(id: MileId): boolean { const m = MILES.find((q) => q.id === id)!; if (this.s.pts < 1 || this.mile(id) >= m.max || this.s.lvl < m.lvl) return false; this.s.pts--; this.s.miles[id] = this.mile(id) + 1; this.emit('learn', 0, 0, 0, 0, m.name); return true; }
  trade(i: number): boolean { const t = TRADES[i]; if (this.s.inv.crumb < t.pay) return false; this.s.inv.crumb -= t.pay; this.give(t.give); this.emit('buy'); return true; }
  setSolids(b: Built): void { for (const s of this.solids.get(b.n) ?? []) this.w.remove(s); const l = pieceSolids(b); for (const s of l) this.w.add(s); this.solids.set(b.n, l); }
  dropPiece(b: Built): void { for (const s of this.solids.get(b.n) ?? []) this.w.remove(s); this.solids.delete(b.n); this.s.built = this.s.built.filter((q) => q !== b); }

  // ---- trouble
  upset(n: number, fx = this.p.x, fz = this.p.z, kick = 9): void {
    const p = this.p; if (p.inv > 0 || p.pose === 'cry' || p.pose === 'nap' || this.talk) return;
    p.inv = 1.4; p.since = 0; p.tug = 0; p.climb = null;
    const d = dist(p.x, p.z, fx, fz) || 1; p.vx = ((p.x - fx) / d) * kick; p.vz = ((p.z - fz) / d) * kick; p.vy = 6; p.grounded = false; p.air = 0.35;
    if (this.s.mode === 'cozy') n = 0;
    this.s.calm = Math.max(0, this.s.calm - n); this.emit('ouch', p.x, p.y, p.z, n);
    if (this.s.calm <= 0) { p.pose = 'cry'; this.cryT = 3; this.emit('cry'); this.first('cry'); }
  }
  private endCry(): void {
    const s = this.s, c: Cost = {}; let any = false;
    for (const k of ['fluff', 'strand', 'crumb', 'block'] as Res[]) { const q = Math.floor(s.inv[k] / 3); if (q) { c[k] = q; s.inv[k] -= q; any = true; } }
    if (any) { this.loose = this.loose.filter((l) => l.k !== 'bundle'); const q = this.p.safe, b = this.put('bundle', q.x, q.y, q.z); b.cost = c; }
    this.place(this.home()); s.calm = this.maxCalm; s.tummy = Math.max(s.tummy, 40); this.p.pose = 'crawl'; this.duck.on = false; this.gus.ride = false; this.p.inv = 3;
    if (this.gus.st !== 'off' && s.step === 19) { this.gus = newGus(this); this.gus.st = 'dock'; }
    this.emit('wake'); this.emit('save');
  }
  hearts(n: number): void { this.s.calm = Math.min(this.maxCalm, this.s.calm + n); }
  eat(): void { const s = this.s; if (s.inv.loop < 1 || (s.tummy > 92 && s.calm >= this.maxCalm)) return; s.inv.loop--; s.tummy = Math.min(100, s.tummy + 28); this.hearts(2); this.emit('eat'); }

  nap(): void { const p = this.p; if (this.hold) return; p.pose = 'nap'; this.napT = 3.2; this.emit('nap'); }
  private endNap(): void {
    const s = this.s, was = this.night || s.time > 17;
    s.calm = this.maxCalm; this.p.energy = 100; s.tummy = Math.max(15, s.tummy - 20);
    if (was) { if (s.time > 12) s.day++; s.time = 7; this.dawn(); this.first('night'); } else s.time = Math.min(20.4, s.time + 2);
    this.p.pose = 'crawl'; this.emit('wake'); this.emit('save');
  }
  private dawn(): void { this.raided = 0; this.scatter(); this.gus.done = 0; this.emit('dawn'); }

  // ---- one step of the world
  update(dt: number, i: Input): void {
    if (this.talk || this.ending) return;
    const s = this.s; this.t += dt; s.played += dt;
    this.clock(dt); this.alex(dt, i); this.things(dt); this.fetch(dt); this.fly(dt);
    stepFoes(this, dt); stepCat(this, dt); stepGus(this, dt, i); stepFort(this, dt); stepExtra(this, dt);
    if (this.hold) this.longNight(dt);
    const st = STEPS[s.step]; if (st.done?.(this) && !this.talk) this.advance();
    const rm = roomAt(this.p.x, this.p.z); if (rm !== this.room) { this.room = rm; this.emit('room', 0, 0, 0, s.rooms.includes(rm.id) ? 0 : 1, rm.name); } if (!s.rooms.includes(rm.id)) { s.rooms.push(rm.id); this.gain(20); }
    s.x = this.p.x; s.y = this.p.y; s.z = this.p.z; s.yaw = this.p.yaw;
  }

  private clock(dt: number): void {
    const s = this.s, before = s.time;
    if (this.hold) { s.time = 21 + (this.hold.charge / 100) * 8.6; if (s.time >= 24) s.time -= 24; } else if (s.step >= 3) s.time += dt / HOUR;
    if (s.time >= 24) { s.time -= 24; s.day++; }
    if (before < DAWN && s.time >= DAWN && !this.hold) { this.dawn(); if (this.raided > 0) this.first('raid'); }
    if (before < NIGHT && s.time >= NIGHT && !this.hold) { this.emit('dusk'); }
    s.tummy = Math.max(0, s.tummy - dt * 0.13 * (1 - 0.25 * this.mile('tummy')) * (s.mode === 'cozy' ? 0.6 : 1));
    if (s.tummy < 12 && s.inv.loop > 0) this.eat();
    this.p.since += dt;
    if (s.tummy > 25 && this.p.since > 6 && s.calm < this.maxCalm) { this.p.regen += dt; if (this.p.regen > 5) { this.p.regen = 0; this.hearts(1); } }
    if (s.calm > this.maxCalm) s.calm = this.maxCalm;
  }

  private alex(dt: number, i: Input): void {
    const p = this.p, s = this.s;
    p.t += dt; p.inv = Math.max(0, p.inv - dt); p.giggleT = Math.max(0, p.giggleT - dt); p.swing = Math.max(0, p.swing - dt); p.air = Math.max(0, p.air - dt); p.noise = 0;
    if (p.pose === 'cry') { p.vx = p.vz = 0; this.cryT -= dt; this.w.fall(p, dt, 26, 0.55); if (this.cryT <= 0) this.endCry(); return; }
    if (p.pose === 'nap') { this.napT -= dt; if (this.napT <= 0) this.endNap(); return; }
    if (i.eat) this.eat();
    this.hint = this.findHint();
    if (this.duck.on) return this.sail(dt, i);
    if (this.gus.ride) { p.pose = 'ride'; p.energy = Math.min(100, p.energy + 20 * dt); if (i.jump || i.act) { this.gus.ride = false; p.vy = 9; p.grounded = false; p.pose = 'air'; p.y += 0.4; } return; }

    const want = Math.min(1, Math.hypot(i.x, i.z)), wx = want ? i.x / Math.hypot(i.x, i.z) : 0, wz = want ? i.z / Math.hypot(i.x, i.z) : 0;
    let k = 0; // energy used

    // Tugging the collar
    if (this.hint?.hold && i.actHeld && p.grounded) { p.pose = 'tug'; p.vx = p.vz = 0; this.hint.run(); return; }
    p.tug = Math.max(0, p.tug - dt * 0.03);

    // Peekaboo
    if (i.peek && this.can('peek') && p.grounded && p.energy > 0 && !p.tired) { p.pose = 'peek'; p.vx = p.vz = 0; p.energy -= dt * (this.mile('peekable') ? 6 : 12); if (p.energy <= 0) p.tired = true; this.first('peek'); this.w.fall(p, dt, 26, 0.55); return; }

    // Climbing cloth
    if (p.climb) {
      const c = p.climb, dx = c.x - p.x, dz = c.z - p.z;
      let nx: number, nz: number;
      if (c.k === 'cyl') { const d = Math.hypot(dx, dz) || 1; nx = dx / d; nz = dz / d; } else { const lx = -(dx * c.c - dz * c.s), lz = -(dx * c.s + dz * c.c), ox = Math.abs(lx) - c.hx, oz = Math.abs(lz) - c.hz; const ex = ox > oz ? -Math.sign(lx) : 0, ez = ox > oz ? 0 : -Math.sign(lz); nx = ex * c.c + ez * c.s; nz = -ex * c.s + ez * c.c; }
      const into = wx * nx + wz * nz; p.yaw = turn(p.yaw, Math.atan2(nx, nz), dt * 12); p.pose = 'climb';
      const go = want ? (into > -0.35 ? Math.max(0.25, into) : into) : 0;
      if (i.jump || p.energy <= 0 || i.roll) { p.climb = null; p.vx = -nx * 6; p.vz = -nz * 6; p.vy = i.jump ? 8 : 0; p.y += 0.01; p.grounded = false; p.pose = 'air'; if (p.energy <= 0) p.tired = true; if (i.jump) this.emit('hop'); return; }
      const side = -wx * nz + wz * nx; const up = go * (6 + this.mile('knees') * 0.6) * dt;
      const head = this.w.roof(p.x - nx * 0.4, p.z - nz * 0.4, 0.2, p.y + p.h); p.y = Math.min(p.y + up, head - p.h); p.energy -= (want ? 7 : 2) * dt; p.moved += Math.abs(up) * 1.4;
      const b = { ...p }; this.w.slide(b, nx * 0.4 - nz * side * 4 * dt, nz * 0.4 + nx * side * 4 * dt, 0.05); const g = World.top(c, b.x, b.z, p.r + 0.35);
      if (g !== null) { p.x = b.x; p.z = b.z; }
      if (p.y >= c.y1 - 0.35) { p.y = c.y1 + 0.05; p.climb = null; p.vx = nx * 7; p.vz = nz * 7; p.vy = 3; p.grounded = false; p.air = 0.12; p.x += nx * 0.5; p.z += nz * 0.5; if (c.y1 > 9) this.first('climb'); this.emit('mantle'); return; }
      if (p.y < c.y0 - 0.9 || (up < 0 && p.y <= this.w.ground(p.x, p.z, 0.3, p.y + 0.4).y + 0.05)) { p.climb = null; p.pose = 'crawl'; }
      return;
    }

    // Rolling over
    if (i.roll && this.can('roll') && p.rollT <= 0 && p.energy > 12 && !p.tired && p.air <= 0) { p.rollT = 0.5; p.energy -= 14; const a = want ? Math.atan2(wx, wz) : p.yaw; p.yaw = a; p.vx = Math.sin(a) * 17; p.vz = Math.cos(a) * 17; p.inv = Math.max(p.inv, 0.45); this.emit('roll'); this.first('roll'); }
    if (p.rollT > 0) p.rollT -= dt;

    const scoot = i.scoot && want > 0.3 && !p.tired && p.energy > 0;
    let top = (scoot ? 13 : 7.6) * (1 + 0.08 * this.mile('knees')) * want;
    if (scoot && p.grounded) { k = 13; p.noise = 1; } else if (want > 0.7) p.noise = 0.35;
    if (p.grounded && this.onRug(p.x, p.z) && p.y < 0.1) top *= 0.93;
    const glide = !p.grounded && this.has('cape') && i.jumpHeld && p.vy < -1.5 && p.air <= 0;
    if (glide) { top = 13; p.vy = Math.max(p.vy, -3.2); this.first('glide'); }
    if (p.rollT <= 0 && p.air <= 0) {
      const a = p.grounded ? 12 : glide ? 3 : 6.5; p.vx = damp(p.vx, wx * top, a, dt); p.vz = damp(p.vz, wz * top, a, dt);
      if (want > 0.05) p.yaw = turn(p.yaw, Math.atan2(wx, wz), dt * (p.grounded ? 11 : 6));
    }
    // Hopping
    p.spring = i.jump ? 0.75 : Math.max(0, p.spring - dt);
    if (i.jump && p.air <= 0) {
      const v = 11.4 * (this.has('booties') ? 1.2 : 1);
      if (p.grounded || (p.t < 0.12 && p.hops === 0)) { p.vy = v; p.grounded = false; p.hops = 1; p.boing = false; this.emit('hop'); } else if (this.mile('bottom') && p.hops < 2) { p.vy = v * 0.92; p.hops = 2; p.boing = false; this.emit('hop'); }
    }
    if (!i.jumpHeld && !p.boing && p.vy > 5 && p.hops > 0 && p.vy < 14.5) p.vy -= 30 * dt;
    const ox = p.x, oz = p.z, hit = this.w.slide(p, p.vx * dt, p.vz * dt, p.grounded ? 0.55 : 0.3);
    if (hit) {
      if (hit.s.climb && this.can('climb') && want > 0.2 && wx * -hit.nx + wz * -hit.nz > 0.35 && !p.tired && hit.s.y1 > p.y + 0.8) { p.climb = hit.s; p.vx = p.vz = p.vy = 0; p.grounded = false; this.emit('grab'); return; }
      // Nearly there: scramble over the edge
      if (!p.grounded && p.vy < 5 && want > 0.3 && wx * -hit.nx + wz * -hit.nz > 0.3 && hit.s.k !== 'ramp') { const e = hit.s.y1 - p.y; if (e > 0 && e < 1 && this.w.roof(p.x - hit.nx, p.z - hit.nz, 0.3, hit.s.y1) > hit.s.y1 + p.h && this.w.ground(p.x - hit.nx * 0.9, p.z - hit.nz * 0.9, 0.2, hit.s.y1 + 0.1).y >= hit.s.y1 - 0.01) { p.y = hit.s.y1 + 0.02; p.vy = 0; p.x -= hit.nx * 0.45; p.z -= hit.nz * 0.45; p.vx = -hit.nx * 6; p.vz = -hit.nz * 6; this.emit('mantle'); } }
      const d = p.vx * hit.nx + p.vz * hit.nz; if (d < 0) { p.vx -= hit.nx * d; p.vz -= hit.nz * d; }
    }
    // Falling and landing
    const vy = p.vy, land = this.w.fall(p, dt, glide ? 6 : 26, 0.55);
    if (p.grounded) {
      p.t = 0; p.hops = 0;
      if (land > 0) { const b = p.on?.bounce ?? 0; if (b && land > 4) { p.vy = b * (i.jumpHeld || p.spring > 0 ? 1.35 : 1) * (this.has('booties') ? 1.1 : 1); p.grounded = false; p.hops = 1; p.boing = true; this.emit('boing', p.x, p.y, p.z, b); } else this.emit('land', p.x, p.y, p.z, land); if (land > 30) { p.air = 0.2; this.emit('thud'); } }
      if (!p.on?.bounce && p.on?.piece === undefined && !this.w.waterAt(p.x, p.z)) p.safe = { x: p.x, y: p.y, z: p.z };
    } else void vy;
    if (p.y > 33) this.first('high');
    // Splash
    const w = this.w.waterAt(p.x, p.z);
    if (w && p.y < w.y - 0.6) { this.emit('splash', p.x, w.y, p.z); this.first('splash'); const q = p.safe; this.place(q); p.inv = 0; if (this.s.calm > 1) { this.upset(1, q.x, q.z, 0); p.vy = 0; } }

    const went = dist(ox, oz, p.x, p.z); p.moved += went; if (p.grounded && went / dt > 1.5) { this.first('crawl'); }
    // Doing things
    if (i.act) { if (this.hint && !this.hint.hold && !this.menaced()) this.hint.run(); else if (p.swing <= 0.12) this.bonk(); }
    if (i.giggle && this.can('giggle') && p.giggleT <= 0) this.giggle();
    if (i.toss) this.toss();

    p.energy = clamp(p.energy + (k ? -k : p.grounded ? (s.tummy > 5 ? 20 : 11) : 6) * dt, 0, 100); if (p.energy <= 0) p.tired = true; if (p.tired && p.energy > 30) p.tired = false;
    p.pose = p.rollT > 0 ? 'roll' : glide ? 'glide' : p.grounded ? 'crawl' : 'air';
  }

  /** Someone cross is within reach: the button bonks before it chats. */
  private menaced(): boolean { return this.foes.some((f) => !f.pet && !f.calm && f.st !== 'dizzy' && f.st !== 'idle' && dist(f.x, f.z, this.p.x, this.p.z) < 3.4 + f.r && Math.abs(f.y - this.p.y) < 3); }

  onRug(x: number, z: number): boolean { return this.h.rugs.some((r) => (r.round ? ((x - r.x) / r.hx) ** 2 + ((z - r.z) / r.hz) ** 2 < 1 : Math.abs(x - r.x) < r.hx && Math.abs(z - r.z) < r.hz)); }

  /** What the action button would do here. */
  private findHint(): Hint | null {
    const p = this.p, s = this.s; let best: Hint | null = null, bd = 1e9;
    const at = (o: { x: number; y: number; z: number } | null, r: number, verb: string, what: string, run: () => void, hold = false) => { if (!o || Math.abs(o.y - p.y) > 3.5) return; const d = dist(o.x, o.z, p.x, p.z); if (d < r && d < bd) { bd = d; best = { verb, what, run, x: o.x, y: o.y, z: o.z, hold }; } };
    if (this.duck.on || this.gus.ride) return null;
    at(this.friend('dust'), 8, 'Talk to', 'Grandfather Dust', () => this.chat('dust'));
    for (const w of ['moss', 'flop', 'six'] as Who[]) if (!(w === 'flop' && this.seek)) at(this.friend(w), 3.6, w === 'six' && s.step > 14 ? 'Trade with' : w === 'flop' && s.step > 11 && this.nest() ? 'Play hide and seek with' : 'Talk to', { moss: 'Moss', flop: 'Flop', six: 'the Quartermaster' }[w as 'moss'], () => this.chat(w));
    at({ ...this.h.spots.snake }, 4, 'Listen to', 'the snake', () => (s.step === 7 && !s.flags.snake ? ((s.flags.snake = 1), this.say('snake')) : this.chat('snake')));
    const d = this.duck; if (s.step === 16) at({ x: d.x, y: 0, z: d.z }, 7.5, 'Talk to', 'the Commodore', () => this.chat('squeak')); else if (s.step > 16) at({ x: d.x, y: p.y, z: d.z }, 7.5, 'Climb on', 'the Commodore', () => { d.on = true; this.emit('quack'); this.first('boat'); });
    for (const b of s.built) {
      if (Math.abs(b.x - p.x) > 5 || Math.abs(b.z - p.z) > 5) continue;
      if (b.id === 'nest' && !this.hold && s.step > 4) at(b, 3, 'Nap in', this.night || s.time > 17 ? 'the nest until morning' : 'the nest', () => this.nap());
      if (b.id === 'bowl' && (b.full ?? 0) > 0) at(b, 3, 'Take', 'cereal loops', () => { this.give({ loop: b.full! }); b.full = 0; });
      if (b.id === 'stand' && s.step === 22) at(b, 4, 'Light', 'the Night Star', () => this.lightStar());
    }
    if (this.cat.st === 'sleep' || this.cat.st === 'stir') { const c = this.cat; if (s.step === 11) at({ x: c.x + Math.sin(c.yaw) * 5.5, y: p.y, z: c.z + Math.cos(c.yaw) * 5.5 }, 6.5, 'Hold to tug', 'the star point', () => this.tug(), true); else if (s.step > 11) at({ x: c.x, y: p.y, z: c.z }, 7, 'Tickle', 'Marble', () => { this.first('cat'); this.emit('purr', c.x, 3, c.z); this.hearts(2); }); }
    if (this.cookie.st === 0 && s.step === 13) at(this.cookie, 4.5, 'Hold to shove', 'the Great Cookie', () => this.shove(), true);
    if (s.step === 18) at({ ...this.h.spots.lint }, 14, 'Hold up', 'the star', () => { this.h.lint.off = true; this.emit('lint', 272, 8, 109); this.gus = newGus(this); this.gus.st = 'dock'; this.advance(); });
    const g = this.gus; if (s.flags.gus && g.st === 'parked' && !this.hold) at({ x: g.x, y: p.y, z: g.z }, 9.5, 'Ride', 'Gus', () => { g.ride = true; p.climb = null; this.emit('beep'); this.first('ride'); });
    for (const f of this.foes) if (f.st === 'dizzy' && !this.foes.some((q) => q.pet) && s.inv.crumb >= 3 && f.k === 'bunny' && !f.guard && s.step > 11) at(f, 3, 'Share 3 crumbs with', 'the dizzy bunny', () => { s.inv.crumb -= 3; f.pet = true; f.st = 'idle'; f.hp = 3; s.flags.pet = 1; this.emit('pet', f.x, f.y, f.z); this.first('pet'); this.gain(20); });
    return best;
  }

  private tug(): void {
    const c = this.cat, dt = 1 / 60, p = this.p; p.yaw = turn(p.yaw, Math.atan2(c.x - p.x, c.z - p.z), 0.1);
    p.tug += dt / 5;
    if (c.st === 'stir' && c.t < 1.3 && c.t > 0) { c.st = 'swat'; c.t = 1; this.emit('swat', c.x, 4, c.z); this.upset(2, c.x, c.z, 16); p.tug = Math.max(0, p.tug - 0.3); return; }
    if (p.tug >= 1) { p.tug = 0; this.emit('star'); this.first('cat'); this.advance(); }
  }
  private shove(): void { const c = this.cookie, p = this.p; c.push += 1 / 60; c.x += 0.03; p.x += 0.03; p.yaw = turn(p.yaw, Math.PI / 2, 0.15); p.moved += 0.05; if (c.x > 273.5) { c.st = 1; c.t = 0; this.emit('whoosh', c.x, c.y, c.z); } }

  dmg(): number { return (this.has('maraca') ? 4 : this.has('rattle') ? 2 : 1) + this.mile('arms'); }
  private bonk(): void {
    const p = this.p; p.swing = 0.38; p.swingN++; this.emit('swing');
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), reach = (o: { x: number; y: number; z: number }, r: number) => { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz); return Math.abs(o.y - p.y) < 3.4 + r && d < 2.9 + r && (d < 1.4 + r || (dx * fx + dz * fz) / d > 0.35); };
    for (const f of this.foes) if (!f.pet && reach(f, f.r)) this.hurtFoe(f, this.dmg(), p.x, p.z);
    let need = '';
    for (const n of this.nodes) {
      if (n.gone || !reach(n, 0.8)) continue;
      if (n.k === 'tuft' && !this.has('snips')) { need ||= 'snips'; continue; } if ((n.k === 'crayon' || n.k === 'stack') && !this.has('rattle')) { need ||= 'a rattle'; continue; } if (n.k === 'mound' && !this.has('scoop')) { need ||= 'a scoop'; continue; }
      n.hp -= this.has('maraca') ? 2 : 1; n.hit = 0.3; this.emit(n.k === 'tuft' ? 'snip' : n.k === 'crayon' ? 'knock' : n.k === 'stack' ? 'clack' : 'puff', n.x, n.y + 1, n.z); need = '-';
      if (n.hp <= 0) this.breakNode(n);
    }
    if (need && need !== '-') this.emit('need', p.x, p.y, p.z, 0, need);
  }
  private breakNode(n: Node): void {
    n.gone = true; if (n.solid) this.w.remove(n.solid); const m = this.mile('magpie') > 0 && this.rnd() < 0.4 ? 1 : 0; this.gain(2);
    const out = (k: Res, c: number) => { for (let i = 0; i < c; i++) this.put(k, n.x, n.y + 1, n.z, 1, 3 + this.rnd() * 2); };
    if (n.k === 'tuft') out('strand', 2 + m); if (n.k === 'crayon') out('stick', 3 + m); if (n.k === 'stack') out('block', 4 + m); if (n.k === 'clump') out('fluff', 2 + m);
    if (n.k === 'mound') { out('crumb', 3 + m); const r = this.rnd(); if (r < 0.45) out('button', 2); else if (r < 0.7) out('spark', 1); else if (r < 0.85) out('loop', 2); else out('crumb', 3); }
    this.emit('break', n.x, n.y + 1, n.z, n.col, n.k);
  }
  hurtFoe(f: Foe, d: number, x: number, z: number, kick = 9): void {
    if (f.st === 'gone') return; if (f.calm) { f.squash = 1; return; }
    const s = this.s;
    if (f.st === 'dizzy') { this.poof(f); return; }
    if (f.k === 'dust' && f.st !== 'puffed') d = Math.max(1, Math.floor(d / 3));
    f.hp -= d; f.squash = 1; f.cross = true; this.emit('bonk', f.x, f.y + f.h * 0.6, f.z, d);
    const q = dist(f.x, f.z, x, z) || 1; if (f.k !== 'dust') { f.vx = ((f.x - x) / q) * kick; f.vz = ((f.z - z) / q) * kick; f.vy = 4; f.grounded = false; f.st = 'stun'; f.t = 0.45; }
    if (f.loot) { for (let i = 0; i < f.loot; i++) this.put('fluff', f.x, f.y + 1, f.z, 1, 4); f.loot = 0; }
    if (f.hp <= 0) { if (f.k === 'dust') { this.poof(f); return; } f.st = 'dizzy'; f.t = f.k === 'bunny' ? 3 : 1; s.bonks++; this.emit('dizzy', f.x, f.y, f.z); if (s.step === 3) s.n++; if (f.raid) this.raided++; this.first('bonk'); this.gain({ bunny: 6, lop: 18, fizz: 9, dust: 100 }[f.k]); }
  }
  poof(f: Foe): void {
    if (f.st === 'gone') return; f.st = 'gone'; const many = f.k === 'lop' ? 7 : f.k === 'dust' ? 20 : 3;
    if (f.k === 'fizz') { this.put('spark', f.x, f.y + 1, f.z, 1, 4); if (this.rnd() < 0.4) this.put('spark', f.x, f.y + 1, f.z, 1, 4); } else for (let i = 0; i < many; i++) this.put('fluff', f.x, f.y + 1, f.z, 1, 4 + f.size); if (f.k === 'lop') this.put('button', f.x, f.y + 1, f.z, 1, 4);
    this.emit('poof', f.x, f.y + f.h / 2, f.z, f.size);
  }
  private giggle(): void {
    const p = this.p, R = 11 + this.mile('laugh') * 4; p.giggleT = 12 - this.mile('laugh') * 2.5; this.emit('giggle', p.x, p.y + 1, p.z, R); this.first('giggle'); p.noise = 1;
    for (const f of this.foes) if (!f.pet && !f.calm && dist(f.x, f.z, p.x, p.z) < R && Math.abs(f.y - p.y) < 6) { if (f.k === 'dust') { f.st = 'puffed'; f.t = 5; f.hp -= 3; } else { this.hurtFoe(f, 1 + this.mile('laugh'), p.x, p.z, 15); if (f.st === 'stun') f.t = 2.2; } }
    this.hearts(1);
  }
  toss(): void {
    const p = this.p, s = this.s; if (p.swing > 0.1) return;
    if (s.toss === 'yarn' && s.yarn < 1) s.toss = 'pom'; if (s.toss === 'pom' && !this.has('flinger') && s.yarn > 0) s.toss = 'yarn';
    const yarn = s.toss === 'yarn'; if (yarn ? s.yarn < 1 : !this.has('flinger')) return;
    const foam = this.room.id === 'bath'; // foam does as well as fluff
    if (!yarn && !foam && s.inv.fluff < 1) { this.emit('need', p.x, p.y, p.z, 0, 'fluff to fling'); return; }
    if (yarn) s.yarn--; else if (!foam) s.inv.fluff--;
    p.swing = 0.35; let dx = Math.sin(p.yaw), dz = Math.cos(p.yaw), dy = yarn ? 0.35 : 0.12; const v = yarn ? 17 : 34;
    if (!yarn) { // help the aim along
      let best = 0.72; const aim = (x: number, y: number, z: number, max: number, ease = 0) => { const ex = x - p.x, ez = z - p.z, d = Math.hypot(ex, ez); if (d > max || d < 0.5) return; const c = (ex / d) * Math.sin(p.yaw) + (ez / d) * Math.cos(p.yaw) + ease; if (c > best) { best = c; dx = ex / d; dz = ez / d; dy = (y - p.y - 1.3) / d + (9 * d) / (2 * v * v); } };
      for (const f of this.foes) if (!f.pet && !f.calm && f.st !== 'dizzy') aim(f.x, f.y + f.h * 0.5, f.z, 34); if (this.bubble && s.step === 17) { const b = this.h.spots.bubble; aim(b.x, b.y, b.z, 40, 0.5); }
    }
    this.shots.push({ k: yarn ? 'yarn' : 'pom', x: p.x + dx * 1.2, y: p.y + 1.3, z: p.z + dz * 1.2, vx: dx * v, vy: dy * v, vz: dz * v, age: 0, mine: true }); p.yaw = Math.atan2(dx, dz); this.emit('fling');
  }

  private fly(dt: number): void {
    for (const q of this.shots) {
      q.age += dt; q.vy -= (q.k === 'yarn' ? 24 : 9) * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.k === 'yarn') {
        const g = this.w.ground(q.x, q.z, 0.4, q.y + 0.6).y + 0.8; if (q.y < g) { q.y = g; q.vy = Math.abs(q.vy) > 3 ? -q.vy * 0.45 : 0; q.vx *= 0.97; q.vz *= 0.97; if (!q.hit) this.emit('thump', q.x, q.y, q.z); q.hit = true; }
        const b = { x: q.x, y: q.y - 0.6, z: q.z, r: 0.7, h: 1, vy: 0, grounded: false, on: null }, h = this.w.slide(b, 0, 0, 0.2); if (h) { q.x = b.x; q.z = b.z; const d = q.vx * h.nx + q.vz * h.nz; if (d < 0) { q.vx -= 1.5 * d * h.nx; q.vz -= 1.5 * d * h.nz; } }
        q.vx = damp(q.vx, 0, 0.5, dt); q.vz = damp(q.vz, 0, 0.5, dt); if (q.age > 26) q.hit = true; continue;
      }
      if (this.bubble && this.s.step === 17 && q.mine) { const b = this.h.spots.bubble; if (Math.hypot(q.x - b.x, q.y - b.y, q.z - b.z) < 4.2) { this.bubble = false; this.emit('pop', b.x, b.y, b.z); const l = this.put('star', b.x, b.y, b.z); l.rest = false; q.age = 99; } }
      for (const f of this.foes) if (!f.pet && f.st !== 'gone' && f.st !== 'dizzy' && q.age < 90 && Math.hypot(q.x - f.x, q.y - f.y - f.h / 2, q.z - f.z) < f.r + 0.9) { this.hurtFoe(f, q.mine ? 1 + this.mile('arms') : 1, q.x - q.vx, q.z - q.vz, 6); q.age = 99; }
      if (q.age < 90 && this.w.inside(q.x, q.y, q.z)) { this.emit('puff', q.x, q.y, q.z); q.age = 99; }
    }
    this.shots = this.shots.filter((q) => (q.k === 'yarn' ? q.age < 30 : q.age < 3 && q.y > -3));
  }

  private things(dt: number): void {
    const p = this.p, s = this.s, reach = 1.7 + this.mile('magpie') * 1.4 + (this.gus.ride ? 7 : 0), pet = this.foes.find((f) => f.pet);
    for (const n of this.nodes) if (n.hit > 0) n.hit -= dt;
    let taken = false;
    for (const l of this.loose) {
      l.age += dt;
      if (!l.rest) {
        l.vy -= 24 * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.z += l.vz * dt; const g = this.w.ground(l.x, l.z, 0.3, l.y + 0.8); if (l.y <= g.y) { l.y = g.y; if (l.vy < -5) { l.vy *= -0.4; l.vx *= 0.6; l.vz *= 0.6; } else { l.rest = true; l.vx = l.vz = l.vy = 0; } }
        const b = { x: l.x, y: l.y, z: l.z, r: 0.4, h: 0.6, vy: 0, grounded: false, on: null }; if (this.w.slide(b, 0, 0, 0.3)) { l.x = b.x; l.z = b.z; l.vx *= -0.3; l.vz *= -0.3; } const w = this.w.waterAt(l.x, l.z); if (w && l.y < w.y) { l.y = w.y; l.rest = true; }
      }
      if (l.pull || l.age < 0.45 || p.pose === 'cry' || p.pose === 'nap') continue;
      const dy = l.y - p.y; let d = Math.hypot(l.x - p.x, l.z - p.z); const R = l.k === 'star' || l.k === 'sock' || l.k === 'bundle' || l.k === 'note' ? 2.1 : reach;
      if (pet && l.k !== 'sock' && l.k !== 'note' && l.k !== 'star' && l.k !== 'bundle' && Math.abs(l.y - pet.y) < 2 && dist(l.x, l.z, pet.x, pet.z) < 4.5) d = 0;
      if (d < R && dy > -1.6 && dy < 3.2) {
        taken = true; l.amount = 0;
        if (l.k === 'sock') { s.socks.push(l.sock!); this.emit('sock', l.x, l.y, l.z, s.socks.length); this.first('sock'); this.gain(15); }
        else if (l.k === 'note') { s.notes.push(l.sock!); this.emit('chime', l.x, l.y + 1, l.z, l.sock); this.emit('chime', l.x, l.y + 1, l.z, 5); this.gain(20); if (s.notes.length < 6) this.toast(`Note ${s.notes.length} of 6`, 'It hums in your pocket'); this.emit('save'); }
        else if (l.k === 'star') this.takeStar();
        else if (l.k === 'bundle') { this.give(l.cost!); this.emit('bundle'); }
        else { s.inv[l.k]++; this.emit('pick', l.x, l.y, l.z, 1, l.k); this.gain(0.5); }
      }
    }
    if (taken) this.loose = this.loose.filter((l) => l.amount > 0);
    const c = this.cookie; if (c.st === 1) { c.t += dt; c.y = Math.max(0, 20.35 - 13 * c.t * c.t); c.x += dt * (c.y > 0 ? 6 : 0); if (c.y <= 0) { c.st = 2; c.t = 0; this.emit('crash', c.x, 0, c.z); if (s.step === 13) { this.first('cookie'); this.advance(); } } } else if (c.st === 2) { c.t += dt; const h = this.h.spots.anthole; if (c.t > 3) { const d = dist(c.x, c.z, h.x, h.z); if (d > 1) { const w = c.x > 240 ? { x: 290, z: 262 } : h, t = c.z < 258 ? { x: Math.max(c.x, 292), z: 262 } : c.x > 212 ? { x: 210, z: 262 } : h; void w; const e = dist(c.x, c.z, t.x, t.z) || 1; c.x += ((t.x - c.x) / e) * dt * 3; c.z += ((t.z - c.z) / e) * dt * 3; } else c.st = 3; } }
  }
  private takeStar(): void { this.emit('star'); if (this.s.step === 6 || this.s.step < 6) { this.s.step = 6; this.advance(); } else if (this.s.step === 17 || this.s.step === 20) { this.star5 = null; this.advance(); } }

  /** Left out at sea with Alex back on the tiles, the Commodore paddles home to fetch him. */
  private fetch(dt: number): void {
    const d = this.duck, p = this.p, q = this.h.spots.squeak, far = dist(d.x, d.z, q.x, q.z);
    if (d.on || far < 0.5 || !p.grounded || this.w.waterAt(p.x, p.z)) { if (!d.on) { d.v = damp(d.v, 0, 3, dt); d.stuck = 0; } return; }
    const want = Math.atan2(q.x - d.x, q.z - d.z); if (d.v < 1) this.emit('quack', d.x, 0, d.z);
    d.v = damp(d.v, Math.min(13, 2 + far * 1.5), 2, dt); d.yaw = turn(d.yaw, want, dt * 4);
    const step = Math.min(far, d.v * dt), dx = Math.sin(want) * step, dz = Math.cos(want) * step, b: Body = { x: d.x, y: -0.5, z: d.z, r: 3, h: 3, vy: 0, grounded: true, on: null };
    const hit = d.stuck < 0.8 ? this.w.slide(b, dx, dz, 0.1) : null; // nothing in the bath may keep him from coming
    if (hit) { d.stuck += dt; d.x = b.x; d.z = b.z; } else { d.x += dx; d.z += dz; }
  }

  private sail(dt: number, i: Input): void {
    const d = this.duck, p = this.p, w = this.w.water[0]; const want = Math.min(1, Math.hypot(i.x, i.z));
    if (want > 0.1) { d.yaw = turn(d.yaw, Math.atan2(i.x, i.z), dt * 2.2); } d.v = damp(d.v, want * (i.scoot ? 15 : 11), 1.6, dt);
    const b: Body = { x: d.x, y: -0.5, z: d.z, r: 3, h: 3, vy: 0, grounded: true, on: null }; const h = this.w.slide(b, Math.sin(d.yaw) * d.v * dt, Math.cos(d.yaw) * d.v * dt, 0.1); if (h) d.v *= 0.9;
    d.x = clamp(b.x, w.x0 + 3, w.x1 - 3); d.z = clamp(b.z, w.z0 + 3, w.z1 - 2.4); if (d.v > 6 && this.rnd() < dt * 6) this.emit('wake2', d.x - Math.sin(d.yaw) * 3, -0.4, d.z - Math.cos(d.yaw) * 3);
    p.x = d.x; p.z = d.z; p.y = 2.4 + Math.sin(this.t * 2) * 0.12; p.yaw = d.yaw; p.pose = 'ride'; p.energy = Math.min(100, p.energy + 20 * dt); p.vx = p.vz = 0;
    if (i.jump) { d.on = false; p.vy = 12.5; p.vx = Math.sin(d.yaw) * 9; p.vz = Math.cos(d.yaw) * 9; p.grounded = false; p.hops = 1; p.pose = 'air'; p.t = 1; this.emit('hop'); d.v = 0; }
  }

  // ---- the long night
  lightStar(): void { this.advance(); this.say('long'); this.hold = { t: 0, charge: 0, spawn: 2, old: 0, cavalry: 0 }; this.s.time = 21; this.foes = this.foes.filter((f) => f.pet || f.calm); this.emit('long'); }
  private longNight(dt: number): void {
    const h = this.hold!, st = this.standAt(); if (!st) return; h.t += dt;
    const near = dist(this.p.x, this.p.z, st.x, st.z) < 45; const boss = this.foes.find((f) => f.k === 'dust');
    if (near) h.charge = Math.min(100, h.charge + dt * (boss ? 0.35 : 0.72));
    if (boss) h.charge = Math.min(h.charge, 97);
    h.spawn -= dt; const cap = this.s.mode === 'cozy' ? 5 : 8 + Math.floor(h.charge / 14), live = this.foes.filter((f) => !f.pet && f.st !== 'gone').length;
    if (h.spawn <= 0 && live < cap && h.charge < 98) { h.spawn = Math.max(1.6, 4 - h.charge * 0.026); const n = 1 + Math.floor(h.charge / 45); for (let i = 0; i < n; i++) this.spawnRound(st, h.charge > 30 && this.rnd() < 0.16 ? 'lop' : h.charge > 20 && this.rnd() < 0.15 ? 'fizz' : 'bunny'); }
    if (!h.old && h.charge > 58) { h.old = 1; this.say('old'); const f = this.spawnRound(st, 'dust'); if (this.s.mode === 'cozy') f.hp = 30; this.emit('rumble'); }
    if (!h.cavalry && this.s.flags.gus && (h.charge > 72 || (boss && boss.hp < 34))) { h.cavalry = 1; this.say('cavalry'); this.gus.st = 'cavalry'; this.gus.t = 16; const a = this.rnd() * 6; const q = this.freeNear(st.x + Math.cos(a) * 16, st.z + Math.sin(a) * 16, 5) ?? st; this.gus.x = q.x; this.gus.z = q.z; }
    if (h.charge >= 100) { this.hold = null; this.s.flags.clean = 1; for (const f of this.foes) { f.white = true; f.st = 'idle'; f.raid = false; f.cross = false; } this.s.time = 6.6; this.s.day++; this.emit('sunrise', st.x, st.y + 5, st.z); this.advance(); this.say('dawn', () => { this.ending = 1; this.first('step'); this.emit('ending'); }); }
  }
  freeNear(x: number, z: number, r: number): { x: number; y: number; z: number } | null { for (let i = 0; i < 24; i++) { const a = i * 2.4, m = i * 0.8, qx = x + Math.cos(a) * m, qz = z + Math.sin(a) * m; if (qx > 4 && qz > 4 && qx < 336 && qz < 286 && this.h.free(qx, qz, r)) return { x: qx, y: 0, z: qz }; } return null; }
  spawnRound(c: { x: number; y: number; z: number }, k: Foe['k']): Foe {
    let q: { x: number; y: number; z: number } | null = null; const rm = roomAt(c.x, c.z);
    for (let i = 0; i < 20 && !q; i++) { const a = this.rnd() * 6.28, d = 24 + this.rnd() * 10, x = clamp(c.x + Math.cos(a) * d, rm.x0 + 4, rm.x1 - 4), z = clamp(c.z + Math.sin(a) * d, rm.z0 + 4, rm.z1 - 4); if (dist(x, z, c.x, c.z) > 12) q = this.freeNear(x, z, k === 'dust' ? 4 : 1.4); }
    const f = this.foe(k, q?.x ?? c.x + 14, q?.z ?? c.z); f.raid = true; f.white = false; f.st = 'raid'; this.emit('spawn', f.x, 1, f.z); return f;
  }
  finish(): void { this.ending = 0; this.place(this.home()); this.say('back'); this.emit('save'); }
}
const roomFor = (id: RoomId): Room => ROOM_BY[id];
import { ROOMS } from './house';
const ROOM_BY = Object.fromEntries(ROOMS.map((r) => [r.id, r])) as Record<RoomId, Room>;
export { wrap };
