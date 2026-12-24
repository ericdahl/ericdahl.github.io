// The fight on screen. The sums are in rules.js; here is the staging, the timing and the menus.
import { plan, drawRoom, lightAt } from '../world/room.js';
import { ARENAS } from '../world/arenas.js';
import { PROPS } from '../art/props.js';
import { col } from '../core/gfx.js';
import { mix } from '../core/raster.js';
import { person, beast, mover } from '../art/figures.js';
import { HEROES, SKILLS, ITEMS, FOE, STATUS } from './data.js';
import * as R from './rules.js';
import { wait, all, tween, until } from '../core/co.js';
import { Talk } from './talk.js';
import { BOSS } from './bosses.js';
import { DUETS, duetsFor, closer, namesOf } from './duets.js';
import { backdrop } from '../world/backdrop.js';

const { sin, cos, PI, max, min, abs, floor, random, hypot } = Math;
const HW = 26, UPWARD = -PI / 2, DOWNWARD = PI / 2;
const arenas = new Map();
export function arena(name) {
  let a = arenas.get(name); if (a) return a;
  const def = ARENAS[name], p = plan(def), props = [];
  def.map.forEach((row, y) => [...row].forEach((c, x) => { const k = def.key[c]; if (k?.[2]) props.push({ kind: k[2], x: x + 0.5, y: y + 0.5, z: k[0], o: { seed: (x * 5 + y * 3) % 9, ...k[3] } }); }));
  for (const [kind, x, y, o = {}] of def.props ?? []) { const { z = 0, ...rest } = o; if (!PROPS[kind]) throw new Error('no prop ' + kind); props.push({ kind, x, y, z, o: rest }); }
  a = { def, name, pic: drawRoom(def, p, props, HW) }; arenas.set(name, a); if (arenas.size > 3) arenas.delete(arenas.keys().next().value); return a;
}
const SPOTS = { 1: [[5.6, 8.4]], 2: [[4.6, 8.3], [6.6, 8.9]], 3: [[3.9, 8.1], [5.6, 9.0], [7.3, 9.0]] };
const LINES = { 1: [[6.4, 3.6]], 2: [[5.2, 3.2], [7.6, 4.0]], 3: [[4.6, 2.9], [6.5, 3.8], [8.4, 4.4]], 4: [[4.2, 2.6], [5.9, 4.2], [7.4, 3.0], [8.9, 4.8]] };
/** What the band plays when it is nobody important. */
const TUNE = { trench: 'battle2', shore: 'battle2', wreck: 'battle2', sea: 'battle2', castle: 'battle2', roof: 'battle2', card: 'battle2', hall: 'battle3', closed: 'battle3', quilts: 'battle3', landing: 'battle3', under: 'battle3' };
const WORDS = { atk: [['Late', 0xb8a8c0], ['On time!', 0xffe08a], ['ON THE DOT!', 0xff8a5a]], def: [['', 0], ['Held!', 0x9ad8d0], ['REFUSED!', 0x8affc0]] };

export class Battle {
  constructor(g, kinds, o = {}) {
    this.g = g; this.o = o; this.a = arena(o.arena && ARENAS[o.arena] ? o.arena : 'stacks'); this.t = 0; this.fx = []; this.cues = []; this.jobs = []; this.streak = 0; this.shake = 0; this.stop = 0; this.black = 0; this.menu = null; this.banner = null; this.done = null; this.lamp = null; this.turnNo = 0; this.items = {}; this.tally = [0, 0, 0]; this.pressed = null; this.taken = 0;
    const f = R.fighters(g.s, kinds, o.up ?? 0); this.team = f.team; this.foes = f.foes; this.boss = o.boss ? BOSS[o.boss] : BOSS[kinds.find(k => BOSS[k])] ?? null; this.mem = {};
    this.team.forEach((c, i) => this.stand(c, SPOTS[this.team.length][i], UPWARD)); this.foes.forEach((c, i) => this.stand(c, (this.boss?.spots ?? LINES[min(4, this.foes.length)])[i], DOWNWARD));
    if (o.again) for (const c of this.foes) { const k = max(0.5, 1 - o.again * 0.14); c.st = { ...c.st, pow: c.st.pow * k }; c.max = c.hp = c.shown = Math.round(c.max * max(0.7, 1 - o.again * 0.07)); }
    if (o.first) for (const c of this.foes) c.clock += 4; for (const c of this.team) if (c.hp <= 0) this.pose(c, 'ko');
    for (const c of this.foes) g.s.met[c.kind] ??= 0;
    this.co = this.run(); if (o.reread) this.mem.read = 1; g.audio.play(o.tune ?? (this.boss || o.boss ? this.boss?.tune ?? 'boss' : TUNE[this.a.name] ?? 'battle'));
  }
  stand(c, [x, y], ang) { c.home = [x, y]; Object.assign(c, { x, y, z: 0, ang, pn: 'idle', ps: random(), pt: 0, act: 0, flash: 0, alpha: 1, sh: 0, sq: 0, size: c.kind ? FOE[c.kind].size ?? 1 : 1, x2: null, mood: 'ok', shown: c.hp }); }
  get all() { return [...this.team, ...this.foes]; }
  alive(side) { return (side ? this.foes : this.team).filter(c => c.hp > 0); }
  pose(c, n, mood) { c.pn = n; c.ps = 0; if (mood) c.mood = mood; }
  job(co) { this.jobs.push(co); }

  // ---------------------------------------------------------------- a frame
  update(dt) {
    const inp = this.g.input; inp.mode = 'battle'; this.t += dt;
    for (const c of this.all) { c.pt += dt; c.ps += dt; c.flash = max(0, c.flash - dt * 5); c.sh = max(0, c.sh - dt * 4); c.shown += (c.hp - c.shown) * min(1, dt * 7); }
    this.shake = max(0, this.shake - dt * 4); this.fx = this.fx.filter(p => (p.t += dt) < p.life); for (const p of this.fx) if (p.v) { p.x += p.v[0] * dt; p.y += p.v[1] * dt; p.z += p.v[2] * dt; p.v[2] -= (p.g ?? 0) * dt; }
    if (this.stop > 0) { this.stop -= dt; return; }
    if (this.talk) { this.talk.update(dt, inp); inp.hit = {}; inp.any = false; inp.tap = null; }
    if (this.menu) this.menu.update(inp);
    this.clock = (this.clock ?? 0) + dt; this.timing(inp);
    this.jobs = this.jobs.filter(j => !j.next().done);
    if (this.co && this.co.next().done) this.co = null;
  }

  // ---------------------------------------------------------------- timing
  /** Ask for a press at a moment from now. Returns the cue; cue.q is set once it is settled. */
  cue(after, at, o = {}) { const c = { t: this.clock + after, at, q: undefined, ...o }; this.cues.push(c); return c; }
  timing(inp) {
    if (!this.cues.length) return; const now = this.clock, [pf, gd] = this.win ?? [0.055, 0.14];
    if (inp.any) { const c = this.cues.filter(q => q.q === undefined && now > q.t - 0.42).sort((a, b) => a.t - b.t)[0]; if (c) { const d = abs(now - c.t); c.q = d <= pf ? 2 : d <= gd ? 1 : 0; c.early = now < c.t; c.off = now - c.t; c.when = now; c.sure = true; this.g.audio.tick(c.q, this.streak); } }
    const help = this.g.s.opts.help; for (const c of this.cues) { if (c.q === undefined && help === 3 && now >= c.t) { c.q = random() < 0.4 ? 2 : 1; c.sure = true; this.g.audio.tick(c.q, this.streak); } if (c.q === undefined && now > c.t + gd) c.q = 0; }
    this.cues = this.cues.filter(c => now < c.t + 0.5);
  }
  /** Wait for the moment itself, and for the press if it is late. */
  *moment(c) { while (this.clock < c.t || c.q === undefined) yield; this.pressed = c; return c.q; }
  /** Say how the timing went, count the streak, fill the gauge. */
  judge(q, c, side) {
    const s = this.g.s, w = WORDS[side ? 'def' : 'atk'][q]; if (q === 2) this.streak++; else if (q === 0) this.streak = 0;
    this.tally[q]++; const e = this.pressed, soon = e?.sure && e.early; this.pressed = null; if (e?.sure) this.nudge = { off: e.off, q, t: this.t };
    const text = q === 0 && !side ? (soon ? 'Early' : 'Late') : q === 0 && side && e?.sure ? (soon ? 'Too soon' : 'Too late') : w[0], c0 = q === 0 && side ? 0xb8a8c0 : w[1];
    s.gauge = min(100, s.gauge + (side ? [2, 5, 9] : [0, 5, 9])[q]); if (text && !(q === 0 && s.opts.help === 3)) { this.word(text + (q === 2 && this.streak > 1 ? ` x${this.streak}` : ''), c, c0, q === 2 ? 2 : 1); }
    if (q === 2) { this.stop = 0.05; this.burst(c, 0xffe08a, 9); this.g.audio.sfx('perfect'); }
  }
  spotOf(c, up = 0.7) { return () => this.scr ? this.scr.at(c.x, c.y, c.z + up * this.tall(c)) : [0, 0]; }
  big(c) { return !!FOE[c.kind]?.boss; }
  tall(c) { return c.kind ? (FOE[c.kind].boss ? 1.6 : 1) : 1.1; }

  // ---------------------------------------------------------------- show
  word(text, c, colr, k = 1) { for (const p of this.fx) if (p.kind === 'word' && p.t < 0.45 && hypot(p.x - c.x, p.y - c.y) < 1.2) p.lift = (p.lift ?? 0) + (k > 1 ? 17 : 11); this.fx.push({ kind: 'word', text, x: c.x, y: c.y, z: c.z + this.tall(c) * 1.35, t: 0, life: 0.85, c: colr, k }); }
  num(n, c, colr = 0xffffff) { this.fx.push({ kind: 'num', text: String(n), x: c.x + (random() - 0.5) * 0.4, y: c.y, z: c.z + this.tall(c) * 0.8, v: [0, 0, 2.6], g: 7, t: 0, life: 0.9, c: colr, k: n >= 60 ? 2 : 1 }); }
  burst(c, colr, n = 8, up = 0.6) { for (let i = 0; i < n; i++) { const a = random() * 6.28, v = 1.5 + random() * 2.5; this.fx.push({ kind: 'dot', x: c.x, y: c.y, z: c.z + up * this.tall(c), v: [cos(a) * v, sin(a) * v, random() * 4], g: 9, t: 0, life: 0.5, c: colr, r: 2 }); } }
  *move(c, x, y, s, z = 0, e = k => k * k * (3 - 2 * k), arc = 0) { const a = c.x, b = c.y, d = c.z; yield* tween(s, k => { const q = e(k); c.x = a + (x - a) * q; c.y = b + (y - b) * q; c.z = d + (z - d) * q + sin(k * PI) * arc; }); }
  *back(c) { if (c.hp <= 0) return; if (!c.kind) this.pose(c, 'walk'); yield* this.move(c, ...c.home, 0.26, 0, undefined, 0.35); c.z = 0; if (c.hp > 0) this.pose(c, 'idle'); c.act = 0; }
  *shot(kind, a, b, s, arc = 1.6) { const p = { kind: 'shot', shot: kind, x: a.x, y: a.y, z: a.z + 0.7 * this.tall(a), t: 0, life: s + 0.05 }; this.fx.push(p); const [x, y, z] = [p.x, p.y, p.z], tz = b.z + 0.55; yield* tween(s, k => { p.x = x + (b.x - x) * k; p.y = y + (b.y - y) * k; p.z = z + (tz - z) * k + sin(k * PI) * arc; }); }
  say(text) { this.banner = { text, t: this.t }; }
  *talkOver(lines, choices) { const t = this.talk = new Talk(this.g, lines, null, choices); this.menu = null; while (!t.done) yield; this.talk = null; return t.answer; }

  // ---------------------------------------------------------------- hurting
  hit(a, d, p, q, kind = 'phys', o = {}) {
    if (d.hp <= 0) return 0; if (d.on.alibi && a.side !== d.side) { if (--d.on.alibi <= 0) delete d.on.alibi; this.word('Elsewhere', d, 0xb8b0d8); return 0; }
    const boost = a.side === 0 ? 1 + min(5, this.streak) * 0.04 : 1; let n = R.hurt(a, d, p * boost, q, kind, random()); n = this.boss?.damage?.(this, a, d, n, q, kind) ?? n;
    if (n <= 0) { this.g.audio.sfx('refuse'); if (a.side && q === 2) { d.sh = 0.3; const w = this.g.s.gear[d.who]?.includes('clip'); if (w && a.hp > 0) this.job(this.later(0.12, () => this.hit(d, a, 0.45, 1))); } return 0; }
    this.sting(d, n, o.c ?? (a.side ? 0xff8a7a : q === 2 ? 0xffe08a : 0xffffff), q); if (!a.side && d.on.fee && !o.keep) { const f = R.fee(d); this.job(this.later(0.22, () => { this.word('Fee collected', d, 0xffb0a0); this.sting(d, f, 0xffb0a0, 1); this.g.audio.sfx('till'); })); }
    if (!a.side && q > 0 && !a.inked) { a.inked = true; this.g.s.ink = min(R.inkMax(this.g.s), this.g.s.ink + (q === 2 ? 1 + a.st.inky : 0)); } if (a.side) this.g.s.gauge = min(100, this.g.s.gauge + 3);
    return n;
  }
  sting(d, n, c, q = 1) {
    if (d.hp <= 0) return; d.hp = max(0, d.hp - n); if (d.side === 0) this.taken += n; this.num(n, d, c); d.flash = 0.8; d.sh = 0.35; this.shake = max(this.shake, d.side ? 0.12 + q * 0.12 : 0.4 - q * 0.1); this.burst(d, d.side ? 0xfff0c0 : 0xffb0a0, 4 + q * 2); this.g.audio.sfx(q === 2 ? 'hit2' : 'hit'); if (!d.kind) { this.pose(d, 'hurt'); } else d.act = 0;
    if (d.hp <= 0 && d.side === 0 && d.st.luck && !d.lucky) { d.lucky = true; d.hp = 1; this.word('Lucky!', d, 0x9af0a0); }
    this.boss?.onHit?.(this, d, n, q); if (d.hp <= 0) this.fall(d);
  }
  fall(d) { d.on = {}; this.g.audio.sfx('down'); if (d.side === 0) { this.fell = true; this.pose(d, 'ko', 'shut'); return; } const b = this; this.job((function* () { yield* tween(0.45, k => { d.alpha = 1 - k; d.z = k * 0.5; d.ang += 0.25; }); for (let i = 0; i < 12; i++) b.fx.push({ kind: 'shot', shot: 'paper', x: d.x, y: d.y, z: 0.6, v: [(random() - 0.5) * 3, (random() - 0.5) * 3, 2 + random() * 2], g: 4, t: 0, life: 0.8 }); d.gone = true; })()); }
  heal(d, n) { if (d.hp <= 0) return; d.hp = min(d.max, d.hp + n); this.num(n, d, 0x8af09a); this.burst(d, 0x9af0a0, 7); this.g.audio.sfx('heal'); }
  lay(d, what, turns) { if (d.hp <= 0) return; if (R.put(d, what, turns)) { this.job(this.later(0.25, () => { if (d.hp > 0) this.word(STATUS[what].name, d, STATUS[what].good ? 0x9af0c0 : 0xd8b0f0); })); if (what === 'shush') d.clock = d.clock + 0; } }
  *later(s, fn) { yield* wait(s); fn(); }

  // ---------------------------------------------------------------- the round
  *run() {
    const g = this.g, s = g.s; yield* tween(0.4, k => { this.black = 1 - k; });
    if (this.o.first) { this.say('You caught them reading. You go first!'); } if (this.boss?.intro) yield* this.boss.intro(this); if (this.o.intro) yield* this.o.intro(this);
    while (true) {
      if (!this.alive(1).length) { if (this.boss?.last && (yield* this.boss.last(this))) continue; return yield* this.won(); }
      if (!this.alive(0).length) return yield* this.lost();
      const c = R.next(this.all), t0 = c.clock; for (const q of this.all) q.clock -= t0; this.turnNo++; c.guard = false; c.inked = false;
      if (c.on.shush) { delete c.on.shush; this.word('…', c, 0xb0c0ff, 2); g.audio.sfx('shush'); c.sh = 0.3; yield* wait(0.7); }
      else if (c.side === 0) { const r = yield* this.hero(c); if (r === 'ran') return yield* this.ran(); }
      else yield* this.enemy(c);
      if (c.hp > 0) { const d = R.tick(c); if (d) { this.num(abs(d), c, d < 0 ? 0xffa060 : 0x8af09a); if (d < 0) c.flash = 0.4; yield* wait(0.25); } if (c.st.glow && c.hp < c.max) { const n = Math.ceil(c.max * c.st.glow); c.hp = min(c.max, c.hp + n); this.num(n, c, 0xffe8a0); } } c.clock = R.pace(c); yield* until(() => !this.jobs.length); yield* wait(0.1);
    }
  }
  *ran() { this.say('You leave quietly.'); for (const c of this.alive(0)) { c.ang = DOWNWARD; this.pose(c, 'walk'); } this.g.audio.sfx('run'); yield* tween(0.7, k => { for (const c of this.alive(0)) c.y += 0.09; this.black = k; }); this.finish('fled'); }
  finish(r) { if (r === 'win') this.o.ended?.(this); const s = this.g.s; for (const c of this.team) s.hp[c.who] = max(r === 'win' || r === 'fled' ? 1 : 0, c.hp); this.done = r; }
  *won() {
    const g = this.g, s = g.s; yield* until(() => !this.jobs.length); this.menu = null; yield* wait(0.35); if (this.o.quiet) { this.finish('win'); yield* tween(0.4, k => { this.black = k; }); return; } g.audio.jingle('win'); for (const c of this.alive(0)) this.pose(c, 'win', 'happy');
    let xp = 0, p = 0; for (const f of this.foes) { xp += f.st.xp; p += f.st.pennies; s.met[f.kind] = (s.met[f.kind] ?? 0) + 1; } const rich = max(0, ...this.team.map(c => c.st.rich)); p = Math.round(p * (1 + rich)); s.pennies += p; let drop = null;
    for (const f of this.foes) if (!drop && !FOE[f.kind].boss && random() < 0.2) drop = ['tea', 'tea', 'blotter', 'inkwell', s.lv > 6 ? 'builders' : 'tea', s.lv > 5 ? 'limerick' : 'tea', 'salts'][floor(random() * 7)]; if (drop) R.give(s, drop);
    const from = s.xp, lv0 = s.lv; for (const c of this.team) s.hp[c.who] = max(1, c.hp); const n = R.gain(s, xp); const learnt = closer(s, this.alive(0).map(c => c.who)), clean = !this.taken && this.tally[1] + this.tally[2] > 2; if (clean) { const e = Math.round(p * 0.5); s.pennies += e; p += e; } this.result = { xp, p, drop, from, lv0, t: this.t, learnt, clean, tally: this.tally }; yield* wait(0.5); yield* until(() => g.input.any); g.audio.sfx('ok');
    if (n) { this.result = null; yield* g.levelUp(this, lv0); for (const c of this.team) { const st = R.stats(s, c.who); c.hp = min(st.hp, c.hp + 0); } } for (const c of this.team) c.hp = s.hp[c.who]; this.result = null; yield* tween(0.35, k => { this.black = k; }); this.finish('win');
  }
  *lost() { this.menu = null; this.g.audio.play(null); this.g.audio.jingle('lose'); yield* wait(0.8); yield* tween(0.8, k => { this.black = k * 0.75; }); this.finish('lost'); }

  // ---------------------------------------------------------------- the party's turn
  *hero(c) {
    const g = this.g, s = g.s; this.pose(c, 'idle'); this.boss?.before?.(this, c); if (c.st.drip) s.ink = min(R.inkMax(s), s.ink + c.st.drip); g.audio.sfx('turn'); this.actor = c; yield* this.move(c, c.home[0], c.home[1] - 0.45, 0.14);
    this.win = R.windows(s, c.st.ease); let act;
    while (!act) act = yield* this.choose(c);
    this.menu = null; this.boss?.chose?.(this, c, act);
    if (act.do === 'run') { if (this.o.noflee || this.boss) { this.word('Not now', c, 0xffb0a0); yield* wait(0.5); } else return 'ran'; }
    if (act.do === 'guard') { c.guard = true; c.on.hard = 2; s.gauge = min(100, s.gauge + 8); this.pose(c, 'block'); this.word('Braced', c, 0x9ad8d0); g.audio.sfx('guard'); yield* wait(0.5); this.actor = null; yield* this.back(c); this.pose(c, 'block'); return; }
    if (act.do === 'hit') yield* this.strike(c, act.at); if (act.do === 'skill') { s.ink -= SKILLS[act.id].ink; yield* this.skill(c, act.id, act.at); } if (act.do === 'item') { R.take(s, act.id); yield* this.item(c, act.id, act.at); } if (act.do === 'final') yield* this.final(c); if (act.do === 'duet') yield* this.duet(c, act.key, act.with, act.at);
    this.lamp = null; this.actor = null; yield* wait(0.12); yield* this.back(c);
  }
  *choose(c) {
    const s = this.g.s, full = s.gauge >= 100, cut = this.boss?.cut?.(this) ?? null;
    const L = [{ t: { wren: 'Stamp', nibs: 'Flap', crumb: 'Roll', marrow: 'Bonk', tilda: 'Anchor' }[c.who], k: 'hit', tip: 'A plain hit. Free, and good for ink.' }, { t: 'Skill', k: 'skill', tip: `Uses ink. You have ${s.ink}.` }, ...this.offers(c), { t: 'Item', k: 'item', off: !Object.keys(s.items).length, tip: 'Something from the satchel.' }, { t: 'Brace', k: 'guard', tip: 'Take less until your next turn.' }];
    if (full) L.unshift({ t: 'FINAL NOTICE', k: 'final', hot: 1, tip: 'Everybody at once, in time to the music.' }); if (!this.boss && !this.o.noflee) L.push({ t: 'Leave', k: 'run', tip: 'Walk away. No shame in it.' }); for (const q of L) if (q.k === cut) { q.off = true; q.cross = 1; }
    const m = this.menu = new Pick(this, L, { who: c, start: L.findIndex(q => q.k === (c.last ?? 'hit') && !q.off) }); const k = yield* m.wait(); this.menu = null; if (k < 0) return null; const a = L[k].k; c.last = a;
    if (a === 'hit') { const at = yield* this.aim(1, c); return at && { do: 'hit', at }; }
    if (a === 'guard' || a === 'run' || a === 'final') return { do: a };
    if (a === 'duet') { const D = duetsFor(this, c), q = this.menu = new Pick(this, D.map(e => ({ t: DUETS[e.key].name, r: String(this.duetInk(e.key)), off: this.duetInk(e.key) > s.ink, tip: `With ${HEROES[e.with.who].name}. ${DUETS[e.key].text}` })), { who: c, title: 'Duet', start: max(0, D.findIndex(e => e.key === c.lastDuet)) }), i = yield* q.wait(); this.menu = null; if (i < 0) return null; c.lastDuet = D[i].key; const at = yield* this.pickFor(DUETS[D[i].key].to, c); return at && { do: 'duet', ...D[i], at }; }
    if (a === 'skill') { const ids = R.skillsOf(s, c.who), l = ids.map(id => ({ t: SKILLS[id].name, r: String(SKILLS[id].ink), off: SKILLS[id].ink > s.ink, tip: SKILLS[id].text })), q = this.menu = new Pick(this, l, { who: c, title: 'Skill', start: max(0, ids.indexOf(c.lastSkill)) }), i = yield* q.wait(); this.menu = null; if (i < 0) return null; const id = ids[i]; c.lastSkill = id; const at = yield* this.pickFor(SKILLS[id].to, c, SKILLS[id].kind === 'raise'); return at && { do: 'skill', id, at }; }
    const ids = Object.keys(s.items).filter(i => ITEMS[i]), q = this.menu = new Pick(this, ids.map(i => ({ t: ITEMS[i].name, r: 'x' + s.items[i], tip: ITEMS[i].text })), { who: c, title: 'Item' }), i = yield* q.wait(); this.menu = null; if (i < 0) return null; const at = yield* this.pickFor(ITEMS[ids[i]].to, c, !!ITEMS[ids[i]].raise); return at && { do: 'item', id: ids[i], at };
  }
  /** The duet line of the menu, once there is a friend to do one with. */
  offers(c) { const D = duetsFor(this, c); return D.length ? [{ t: 'Duet', k: 'duet', off: D.every(e => this.duetInk(e.key) > this.g.s.ink), tip: `Something for two. Your friend's next turn comes a bit later for it. You have ${this.g.s.ink} ink.` }] : []; }
  duetInk(key) { return max(1, DUETS[key].ink - max(0, ...key.split('+').map(w => this.team.find(q => q.who === w)?.st.pal ?? 0))); }
  *duet(c, key, p, at) {
    const D = DUETS[key], [a, z] = key.split('+').map(w => this.team.find(q => q.who === w)); this.g.s.ink -= this.duetInk(key); this.say(D.name); this.g.audio.jingle('duet'); this.duo = [a, z]; for (const q of [a, z]) { this.pose(q, 'cast', 'happy'); this.burst(q, HEROES[q.who].c, 8); } yield* tween(0.42, k => { this.dimmed = k * 0.3; }); this.pose(a, 'idle', 'ok'); this.pose(z, 'idle', 'ok');
    this.win = R.windows(this.g.s, max(a.st.ease, z.st.ease)); yield* D.run(this, a, z, at); this.duo = null; p.clock += R.pace(p) * 0.6; this.g.s.gauge = min(100, this.g.s.gauge + 6); this.job(tween(0.3, k => { this.dimmed = 0.3 * (1 - k); })); this.job(this.back(p));
  }
  *pickFor(to, c, down) { if (to === 'foes') return this.alive(1); if (to === 'allies') return this.alive(0); if (to === 'self') return [c]; return yield* this.aim(to === 'foe' ? 1 : 0, c, down); }
  *aim(side, c, down) {
    let L = side ? this.alive(1) : this.team.filter(q => down ? q.hp <= 0 : q.hp > 0); if (side && this.boss?.shield) L = this.boss.shield(this, L); if (!L.length) { this.g.audio.sfx('no'); return null; } let i = side ? max(0, L.indexOf(this.lastFoe)) : max(0, L.indexOf(down ? L[0] : c)); const inp = this.g.input; yield;
    while (true) {
      this.target = L[i]; this.targets = L; if (inp.hit.left || inp.hit.up) { i = (i + L.length - 1) % L.length; this.g.audio.sfx('move'); } if (inp.hit.right || inp.hit.down) { i = (i + 1) % L.length; this.g.audio.sfx('move'); } if (inp.hit.back) { this.target = null; this.g.audio.sfx('back'); return null; }
      if (inp.tap) { let b = -1, bd = 34; L.forEach((q, j) => { const [X, Y] = this.spotOf(q)(), d = hypot(X - inp.tap[0], Y - inp.tap[1]); if (d < bd) { bd = d; b = j; } }); if (b < 0) { this.target = null; this.g.audio.sfx('back'); return null; } i = b; } if (inp.hit.ok || inp.tap) { this.target = null; if (side) this.lastFoe = L[i]; this.g.audio.sfx('ok'); return [L[i]]; } yield;
    }
  }
  /** The plain attacks: each hero has their own beat. */
  *strike(c, [d]) {
    const g = this.g, near = [d.x - 0.2, d.y + 1.05 * d.size + (FOE[d.kind]?.boss ? 0.45 : 0)], q1 = this.spotOf(d); this.pose(c, 'walk');
    if (c.who === 'nibs') { yield* this.move(c, near[0], near[1] + 0.5, 0.34); this.pose(c, 'windup'); const a = this.cue(0.42, q1), b = this.cue(0.78, q1); yield* this.moment(a); this.judge(a.q, d, 0); this.pose(c, 'strike'); this.job(this.move(c, near[0], near[1], 0.08)); this.hit(c, d, 0.55, a.q, 'phys', { keep: 1 }); yield* wait(0.1); this.pose(c, 'windup'); yield* this.moment(b); this.judge(b.q, d, 0); this.pose(c, 'strike'); this.hit(c, d, 0.6, b.q); }
    else if (c.who === 'crumb') { yield* this.move(c, ...near, 0.42); this.say('Hold… and let go on the mark'); const q = yield* this.holdFor(c, 0.95); this.judge(q, d, 0); this.pose(c, 'strike'); this.hit(c, d, 1.12, q); }
    else if (c.who === 'marrow') { this.pose(c, 'windup'); const a = this.cue(0.62, q1); yield* until(() => this.clock > a.t - 0.3); this.pose(c, 'strike'); this.job(this.shot('bone', c, d, 0.3, 0.7)); yield* this.moment(a); this.judge(a.q, d, 0); this.hit(c, d, 0.7, a.q, 'phys', { keep: a.q > 0 }); if (a.q > 0 && d.hp > 0) { const b = this.cue(0.4, this.spotOf(c)); this.job(this.shot('bone', d, c, 0.4, 1.2)); yield* this.moment(b); this.judge(b.q, c, 0); if (b.q > 0) { this.pose(c, 'strike'); yield* this.shot('bone', c, d, 0.18, 0.3); this.hit(c, d, 0.45, b.q); } } else if (d.hp > 0) { /* it bounces off */ } }
    else if (c.who === 'tilda') { yield* this.move(c, ...near, 0.5); this.pose(c, 'windup'); const a = this.cue(0.85, q1); yield* this.moment(a); this.judge(a.q, d, 0); this.pose(c, 'strike'); this.shake = 0.5; this.hit(c, d, 1.12, a.q); }
    else { yield* this.move(c, ...near, 0.34); this.pose(c, 'windup'); const a = this.cue(0.5, q1); yield* until(() => this.clock > a.t - 0.1); this.pose(c, 'strike'); yield* this.moment(a); this.judge(a.q, d, 0); this.mark(d, a.q === 2 ? 'PAID' : 'DUE'); this.hit(c, d, a.q ? 0.72 : 1, a.q); if (a.q && d.hp > 0) { yield* wait(0.08); this.pose(c, 'windup'); const b = this.cue(0.4, q1); yield* until(() => this.clock > b.t - 0.1); this.pose(c, 'strike'); yield* this.moment(b); this.judge(b.q, d, 0); this.mark(d, b.q === 2 ? 'PAID' : 'DUE'); this.hit(c, d, 0.5, b.q); } } void g; yield* wait(0.22);
  }
  mark(d, text) { this.g.audio.sfx('stamp'); this.fx.push({ kind: 'mark', text, x: d.x, y: d.y, z: d.z + this.tall(d) * 0.6, t: 0, life: 0.6 }); }
  /** Hold a button and let go when the bar meets the mark. */
  *holdFor(c, s) {
    const inp = this.g.input, H = this.bar = { f: 0, mark: 0.78, c, t: 0 }; this.pose(c, 'windup'); let on = false, q = 0; const [pf, gd] = this.win; const auto = this.g.s.opts.help === 3;
    while (true) { H.t += 1 / 60; if (!on) { if (inp.held || auto) on = true; else if (H.t > 2.6) break; } else { H.f += 1 / 60 / s; c.sh = H.f > 0.4 ? 0.1 : 0; if (auto ? H.f >= H.mark : !inp.held) { const d = abs(H.f - H.mark) * s; q = d <= pf * 1.15 ? 2 : d <= gd * 1.1 ? 1 : 0; break; } if (H.f >= 1.08) break; } H.on = on; yield; }
    this.g.audio.tick(q, this.streak); this.bar = null; return q;
  }
  *mash(s, label) { const inp = this.g.input; this.masher = { n: 0, t: 0, s, label, need: 14 }; while (this.masher.t < s) { this.masher.t += 1 / 60; if (inp.any || (this.g.s.opts.help === 3 && random() < 0.12)) { this.masher.n++; this.g.audio.sfx('tap', 0.6); this.shake = max(this.shake, 0.1); } yield; } const f = min(1, this.masher.n / this.masher.need); this.masher = null; return f; }

  *skill(c, id, at) {
    const k = SKILLS[id], g = this.g, foe = at[0]?.side === 1; this.say(k.name); this.pose(c, 'cast'); g.audio.sfx('cast'); yield* wait(0.25); const mid = { x: at.reduce((a, q) => a + q.x, 0) / at.length, y: at.reduce((a, q) => a + q.y, 0) / at.length, z: 0, kind: 'mite', size: 1 };
    const land = (d, q, p = k.p) => { if (k.kind === 'heal') { if (!k.quietHeal) this.heal(d, R.mend(c, p, q)); } else if (k.kind === 'raise') { d.hp = Math.round(d.max * [0.3, 0.6, 1][q]); d.clock = R.pace(d) * 0.5; this.pose(d, 'idle', 'ok'); this.num(d.hp, d, 0x8af09a); this.burst(d, 0x9af0a0, 12); g.audio.sfx('raise'); } else if (k.kind !== 'buff') { if (k.perbad) p *= 1 + k.perbad * Object.keys(d.on).filter(o => !STATUS[o].good).length; this.hit(c, d, p, q, k.kind, { keep: id === 'notice' }); } if (k.put && (q > 0 || STATUS[k.put].good || id === 'notice' || id === 'clue')) this.lay(d, k.put, q === 2 ? 4 : 3); if (k.scan && d.kind) d.seen = true; };
    const start = t => this.flourish(k.fx, c, at, t);
    if (k.time === 'tap') { if (foe && k.kind === 'phys') { this.pose(c, 'walk'); yield* this.move(c, at[0].x - 0.2, at[0].y + 1.2 + (FOE[at[0].kind].boss ? 0.4 : 0), 0.3); this.pose(c, 'windup'); } const a = this.cue(0.75, this.spotOf(foe ? at[0] : at.length > 1 ? c : at[0])); start(0.75); yield* until(() => this.clock > a.t - 0.1); if (k.kind === 'phys') this.pose(c, 'strike'); yield* this.moment(a); this.judge(a.q, foe ? at[0] : c, 0); if (k.fx === 'stamp') this.mark(at[0], 'OVERDUE'); if (k.steal && a.q) { g.s.ink = min(R.inkMax(g.s), g.s.ink + k.steal * a.q / 2 + 0.5 | 0); g.audio.sfx('gulp'); } for (const d of at) land(d, a.q); }
    else if (k.time === 'beats') {
      const one = k.hits; if (one) { this.pose(c, 'walk'); yield* this.move(c, at[0].x - 0.2, at[0].y + 1.2 + (FOE[at[0].kind].boss ? 0.4 : 0), 0.3); } const cs = k.beats.map((b, i) => this.cue(b, this.spotOf(one ? at[0] : foe ? mid : at[i % at.length] ?? c))); start(k.beats[0]); let tot = 0;
      for (let i = 0; i < cs.length; i++) { if (one) { this.pose(c, 'windup'); yield* until(() => this.clock > cs[i].t - 0.09); this.pose(c, 'strike'); } yield* this.moment(cs[i]); this.judge(cs[i].q, one ? at[0] : foe ? mid : at[i % at.length] ?? c, 0); tot += cs[i].q; if (one) { if (k.fx === 'letters') this.mark(at[0], ['DEAR', 'SIR', 'HOW', 'VERY', 'DARE', 'YOU'][i]); land(at[0], cs[i].q); if (at[0].hp <= 0) break; } else { this.flourish(k.fx + '+', c, at, i); g.audio.sfx(foe ? 'whoosh' : 'chime'); } }
      if (!one) { const q = tot >= cs.length * 2 - 0.5 ? 2 : tot >= cs.length * 0.6 ? 1 : 0, f = 0.8 + 0.2 * (tot / (cs.length * 2)); for (const d of at) land(d, q, k.p ? k.p * f : k.p); } }
    else if (k.time === 'hold') { this.say(k.name + ': hold, let go on the mark'); start(1); const q = yield* this.holdFor(c, 1.15); this.judge(q, foe ? (at.length > 1 ? mid : at[0]) : at[0], 0); this.pose(c, 'strike'); yield* this.release(k.fx, c, at); for (const d of at) land(d, q); }
    else if (k.time === 'mash') { start(2.2); const f = yield* this.mash(2.2, k.name), q = f > 0.95 ? 2 : f > 0.45 ? 1 : 0; this.judge(q, c, 0); for (const d of at) land(d, q, k.p * (0.7 + 0.3 * f)); }
    else if (k.time === 'sweep') { const T = at.map((d, i) => this.cue(0.8 + i * 0.42, this.spotOf(d))); this.lamp = { from: c, at, t0: this.clock, T, fx: k.fx }; for (let i = 0; i < at.length; i++) { yield* this.moment(T[i]); this.judge(T[i].q, at[i], 0); land(at[i], T[i].q); } yield* wait(0.25); this.lamp = null; }
    else if (k.time === 'chain') { let gap = 0.62, n = 0; const d = at[0]; this.pose(c, 'strike'); this.job(this.shot('bone', c, d, 0.32, 0.8)); yield* wait(0.32); this.hit(c, d, k.p, 1, 'phys', { keep: 1 }); while (d.hp > 0 && n < 20) { const a = this.cue(gap, this.spotOf(c)); this.job(this.shot('bone', d, c, gap, 1.3)); yield* this.moment(a); this.judge(a.q, c, 0); if (!a.q) break; n++; this.pose(c, 'strike'); const o = max(0.13, 0.3 - n * 0.02); this.job(this.shot('bone', c, d, o, 0.6)); yield* wait(o); this.hit(c, d, k.p * (1 - min(0.5, n * 0.035)), a.q, 'phys', { keep: 1 }); gap = max(0.3, gap * 0.93); } if (n > 2) this.word(n + ' in a row!', c, 0xffe08a, 2); }
    yield* wait(0.3);
  }
  /** Pictures that go with a skill. */
  flourish(fx, c, at, t) {
    const S = (shot, a, b, s, arc) => this.job(this.shot(shot, a, b, s, arc)), up = d => ({ ...d, z: 3.4, kind: 'mite' });
    if (fx === 'pages' || fx === 'shield' || fx === 'flutter') for (const d of at) for (let i = 0; i < 5; i++) this.job(this.later(i * 0.12, () => this.fx.push({ kind: 'shot', shot: 'paper', x: d.x + cos(i * 1.3) * 0.5, y: d.y + sin(i * 1.3) * 0.5, z: 0.1, v: [0, 0, 2.2], t: 0, life: 0.7 })));
    if (fx === 'slice') S('slice', { ...c, z: 0.6 }, at[0], t, 2.2); if (fx === 'shush') this.fx.push({ kind: 'word', text: 'Shhhh', x: c.x, y: c.y, z: 1.8, t: 0, life: t, c: 0xd0e0ff, k: 2 });
    if (fx === 'bite') { S('letter', at[0], c, t, 0.9); } if (fx === 'dust+' || fx === 'dust') for (const d of at) for (let i = 0; i < 8; i++) this.fx.push({ kind: 'dot', x: d.x + (random() - 0.5) * 1.4, y: d.y + (random() - 0.5) * 1.4, z: 1.8 + random(), v: [0, 0, -0.6], t: 0, life: 0.9, c: 0xe8dcc0, r: 2 });
    if (fx === 'moths') for (let i = 0; i < 26; i++) this.job(this.later(i * 0.08, () => S('moth', { x: c.x - 3 + random() * 3, y: c.y + 1, z: random() * 2 }, at[i % at.length], 0.7, 1.2)));
    if (fx === 'rattle') c.sh = 2; if (fx === 'wave+') this.fx.push({ kind: 'wave', t: 0, life: 0.6, k: t }); if (fx === 'stamp' && at[0]) S('stamp', up(at[0]), at[0], t, 0); if (fx === 'reveal') this.fx.push({ kind: 'word', text: 'It was…', x: c.x, y: c.y, z: 2, t: 0, life: 1, c: 0xfff0d0, k: 1 });
  }
  *release(fx, c, at) { this.shake = 0.5; if (fx === 'fire') { this.g.audio.sfx('fire'); yield* this.shot('bigfire', c, at[0], 0.32, 0.9); } else if (fx === 'beam') { this.g.audio.sfx('beam'); this.fx.push({ kind: 'beam', a: c, b: at[0], t: 0, life: 0.5 }); yield* wait(0.3); } else if (fx === 'horn') { this.g.audio.sfx('horn'); this.fx.push({ kind: 'rings', x: at[0].x, y: at[0].y, z: 0.6, t: 0, life: 0.7 }); yield* wait(0.35); } else if (fx === 'trolley') { this.g.audio.sfx('run'); for (const d of at) this.job(this.shot('stack', { ...c, z: 0 }, d, 0.35, 0.3)); yield* wait(0.35); } else if (fx === 'smash') { yield* this.move(c, at[0].x - 0.2, at[0].y + 1.1, 0.16, 0, k => k * k, 0.8); this.g.audio.sfx('crack'); } }

  *item(c, id, at) { const i = ITEMS[id], g = this.g; this.say(i.name); this.pose(c, 'cast'); g.audio.sfx('item'); yield* wait(0.45); if (i.slap) { g.audio.sfx('horn'); this.word('Coming! Sorry!', at[0], 0xd8c0ff, 1); yield* wait(0.7); for (const d of at) this.fx.push({ kind: 'slap', x: d.x, y: d.y - 0.3, z: 0, t: 0, life: 0.75 }); yield* wait(0.3); this.shake = 1; g.audio.sfx('rumble'); } if (i.ink) { g.s.ink = min(R.inkMax(g.s), g.s.ink + i.ink); this.num('+' + i.ink, c, 0x9ab8ff); } for (const d of at) { if (i.heal) this.heal(d, min(i.heal, d.max)); if (i.raise && d.hp <= 0) { d.hp = Math.round(d.max * i.raise); d.clock = R.pace(d) * 0.6; this.pose(d, 'idle', 'ok'); this.num(d.hp, d, 0x8af09a); g.audio.sfx('raise'); } if (i.cure) { for (const k of Object.keys(d.on)) if (!STATUS[k].good) delete d.on[k]; this.word('Blotted', d, 0x9af0c0); } if (i.dmg) this.sting(d, Math.round(i.dmg * (0.9 + random() * 0.2)), 0xffffff, 1); if (i.put) this.lay(d, i.put, 4); } yield* wait(0.45); }

  /** Everybody together, eight beats. */
  *final() {
    const g = this.g, s = g.s; s.gauge = 0; this.say('FINAL NOTICE'); g.audio.jingle('final'); this.dimmed = 0; const team = this.alive(0); for (const c of team) this.pose(c, 'cast', 'happy'); yield* tween(0.5, k => { this.dimmed = k * 0.45; });
    const beat = [0.9, 1.3, 1.7, 2.1, 2.3, 2.7, 3.1, 3.7], cs = beat.map(b => this.cue(b, () => [this.scr.w / 2, this.scr.h * 0.36], { big: 1 })); let tot = 0; this.train = cs;
    for (let i = 0; i < cs.length; i++) { const c = team[i % team.length]; yield* until(() => this.clock > cs[i].t - 0.12); this.pose(c, 'strike'); yield* this.moment(cs[i]); const L = this.alive(1); if (!L.length) break; this.judge(cs[i].q, L[floor(L.length / 2)], 0); tot += cs[i].q; for (const d of L) { this.hit(c, d, i === cs.length - 1 ? 0.8 : 0.42, cs[i].q, 'phys', { keep: 1 }); if (i === cs.length - 1) this.mark(d, 'FINAL'); } this.shake = 0.6; }
    this.train = null; if (tot >= 14) { this.say('Filed, stamped and settled!'); g.audio.sfx('perfect'); } yield* wait(0.5); for (const c of team) if (c.hp > 0) this.pose(c, 'idle', 'ok'); yield* tween(0.3, k => { this.dimmed = 0.45 * (1 - k); }); this.dimmed = 0;
  }

  // ---------------------------------------------------------------- the foes' turn
  *enemy(c) {
    c.turn++; let m = this.boss?.turn ? yield* this.boss.turn(this, c) : undefined; if (m === null || !this.alive(0).length || c.hp <= 0) return; m ??= c.moves[floor(random() * c.moves.length)]; if (m.kind === 'cast' && c.lastCast === c.turn - 1) m = c.moves.find(q => q.kind !== 'cast') ?? m; if (m.kind === 'cast') c.lastCast = c.turn; yield* this.foeMove(c, m); }
  *foeMove(c, m) {
    const L = this.alive(0), d = L[floor(random() * L.length)], g = this.g; if (!d) return; this.say(m.name); g.audio.sfx('foe'); const ease = L.reduce((a, q) => max(a, q.st.ease), 0); this.win = R.windows(g.s, d.st.ease || ease * 0.5);
    const quick = this.boss?.haste?.(this) ?? 1, lead = m.lead * quick, beats = (m.beats ?? [0]).map(b => b * quick), brace = q => { if (q.pn !== 'block' && q.hp > 0) this.pose(q, 'block'); };
    const land = (e, q) => { this.judge(q, e, 1); const n = this.hit(c, e, m.p, q); if (q === 2) this.pose(e, 'block'); if (n > 0 && m.put && (q === 0 || random() < 0.35)) this.lay(e, m.put, 3); }, jab = () => { c.act = 0; c.sq = 1; };
    yield* wait(0.18);
    if (m.kind === 'cast') { yield* tween(lead, k => { c.act = k; }); g.audio.sfx('cast'); if (m.put) for (const e of m.to === 'foes' ? this.alive(1) : [c]) this.lay(e, m.put, 3); if (m.drain) { const n = min(g.s.ink, m.drain); g.s.ink -= n; this.word(`${n} ink swallowed`, c, 0xb0a0ff); } c.act = 0; yield* wait(0.4); return; }
    if (m.kind === 'wave') { brace(d); const cs = L.map((e, i) => this.cue(lead + i * 0.36 * quick, this.spotOf(e))); this.job(tween(lead - 0.1, k => { c.act = k; })); for (const e of L) brace(e); yield* until(() => this.clock > cs[0].t - 0.42); this.wash = { c, L, t0: this.clock, cs }; g.audio.sfx('whoosh'); for (let i = 0; i < L.length; i++) { yield* this.moment(cs[i]); c.act = 0; land(L[i], cs[i].q); } this.wash = null; }
    else if (m.kind === 'throw') { brace(d); const cs = beats.map(b => this.cue(lead + b, this.spotOf(d))); let i = 0; const b = this; this.job((function* () { for (const q of cs) { yield* until(() => b.clock > q.t - 0.5); b.job(b.shot(m.shot ?? 'letter', c, d, 0.5, 1.5)); jab(); g.audio.sfx('throw'); yield* tween(0.1, k => { c.act = k; }); } c.act = 0; })()); yield* tween(max(0.05, lead - 0.55), k => { c.act = k; }); for (; i < cs.length; i++) { yield* this.moment(cs[i]); if (d.hp > 0) land(d, cs[i].q); } c.act = 0; }
    else {
      const R0 = 1.0 * c.size + (FOE[c.kind].boss ? 0.45 : 0), nx = d.x + 0.1, ny = d.y - R0; brace(d);
      if (m.kind === 'leap') { let first = true; for (const b of beats) { const q = this.cue(first ? lead : 0.62 * quick, this.spotOf(d)); if (first) { yield* tween(max(0.1, lead - 0.55), k => { c.act = k; }); } g.audio.sfx('jump'); const a = c.x, e = c.y, z0 = c.z, tt = max(0.2, q.t - this.clock); yield* tween(tt, k => { c.x = a + (d.x - a) * k; c.y = e + (d.y - 0.35 - e) * k; c.z = z0 + (0.6 - z0) * k + sin(k * PI) * (first ? 2.4 : 1.2); }); yield* this.moment(q); c.act = 0; if (d.hp > 0) land(d, q.q); first = false; void b; if (d.hp <= 0) break; } }
      else {
        yield* this.move(c, nx, ny, 0.32); let extra = 0;
        if (m.kind === 'feint') { yield* tween(lead * 0.38, k => { c.act = k; }); g.audio.sfx('throw'); yield* this.move(c, nx, ny + 0.3, 0.07); c.act = 0; this.word('?', c, 0xffffff, 2); yield* this.move(c, nx, ny, 0.12); }
        if (m.kind === 'delay') { yield* tween(lead * 0.5, k => { c.act = k; }); extra = [0.15, 0.55, 1.0][floor(random() * 3)] * quick; const z0 = this.clock; while (this.clock - z0 < extra) { c.z = 0.25 + sin(this.clock * 9) * 0.05; yield; } c.flash = 0.6; g.audio.sfx('spot'); }
        const rest = m.kind === 'feint' ? lead * 0.5 : m.kind === 'delay' ? 0.42 : lead, cs = beats.map(b => this.cue(rest + b, this.spotOf(d))); let from = this.clock;
        for (let i = 0; i < cs.length; i++) { const z0 = c.z; while (this.clock < cs[i].t - 0.07) { c.act = min(1, (this.clock - from) / max(0.05, cs[i].t - from - 0.07)); c.y = ny - c.act * 0.25; c.z = z0 * (1 - c.act); yield; } this.job(this.move(c, nx, ny + 0.32, 0.07)); yield* this.moment(cs[i]); jab(); if (d.hp > 0) land(d, cs[i].q); from = this.clock; if (d.hp <= 0) break; }
      }
    }
    yield* wait(0.3); this.boss?.after?.(this, c, m); if (c.hp > 0) yield* this.back(c); for (const e of L) if (e.hp > 0 && !e.guard) this.pose(e, 'idle', 'ok');
  }

  // ---------------------------------------------------------------- the picture
  draw(scr) {
    this.scr = scr; const a = this.a, g = this.g, s = g.s, r = a.pic, sh = s.opts.shake ? this.shake * 7 : 0, tall = scr.h > scr.w * 1.1; const cy = r.oy + 11.6 * HW / 2 + (tall ? 40 : this.boss ? 18 : 4);
    const sky = a.def.sky, S = k => col(mix(sky[0], sky[1], floor(k * 30) / 30)); scr.room(r, r.ox + (random() - 0.5) * sh, cy + (random() - 0.5) * sh, this.t, S); backdrop(scr, a.name, 0, 0, this.t); if (this.dimmed) scr.dim(this.dimmed, 0x2a1030); if (this.boss?.under) this.boss.under(this, scr);
    const lit = (x, y) => a.def.amb || a.def.lamps ? lightAt(a.def, x, y, 0.7, [0, 0, 0]) : null;
    if (this.lamp) this.beam(scr); for (const p of this.fx) if (p.kind === 'slap') { const k = p.t / 0.3; scr.figure(beast('tentacle', { t: this.t, act: min(1, k), x: null }, DOWNWARD, HW, 1.2), p.x, p.y, k < 1 ? 5 * (1 - k * k) : 0, { front: 1, alpha: min(1, (p.life - p.t) * 5) }); }
    if (this.wash) { const w = this.wash, k = (this.clock - w.t0) / 0.42; const t0 = w.cs[0].t - 0.42; let p = (this.clock - t0) / 0.42; void k; const y0 = w.c.y + 0.6; for (let i = 0; i < w.L.length; i++) { p = (this.clock - (w.cs[i].t - 0.42)) / 0.42; if (p < 0 || p > 1.2) continue; const x = w.c.x + (w.L[i].x - w.c.x) * p, y = y0 + (w.L[i].y - y0) * p; for (let j = -3; j < 4; j++) scr.figure(mover('scrap', this.t * 0.6 + j * 0.2, null, 0, HW, 12), x + j * 0.16, y - abs(j) * 0.08, 0.3 + abs(sin(j + this.t * 9)) * 0.5, { front: 1 }); scr.ring(x, y, 0, 0.55, 0xffffff, 0.6, 2); } }
    for (const c of this.all) {
      if (c.gone) continue; const m = lit(c.x, c.y), j = c.sh > 0 ? sin(this.t * 70) * 0.06 : 0; scr.shadow(c.x, c.y, 0, c.kind ? (FOE[c.kind].boss ? 0.7 : 0.36) * c.size : 0.3, 0.4 * c.alpha);
      if (c.kind) { const x = this.boss?.look?.(this, c) ?? null; scr.figure(beast(c.art, { t: c.pt * 0.6, act: c.act, x }, c.ang, HW, c.size), c.x + j, c.y - j, c.z, { mul: m, flash: c.flash, alpha: c.alpha }); }
      else { const len = { windup: 0.4, strike: 0.3, hurt: 0.45, cast: 1.2 }[c.pn], loop = c.pn === 'walk' ? c.ps * 2.4 : c.pn === 'win' ? c.ps * 1.1 : c.ps * 0.5; if (c.pn === 'hurt' && c.ps > 0.45 && c.hp > 0) this.pose(c, c.guard ? 'block' : 'idle'); scr.figure(person(c.who, c.pn, len ? min(1, c.ps / len) : loop, c.pn === 'win' ? PI * 0.3 : c.ang, HW, c.hp <= 0 ? 'shut' : c.pn === 'hurt' ? 'shock' : c.mood), c.x + j, c.y - j, c.z, { mul: m, flash: c.flash, to: 0xff9080 }); }
    }
    this.boss?.gloom?.(this, scr);
    for (const c of this.all) { if (c.gone || c.hp <= 0) continue; const [X, Y] = scr.at(c.x, c.y, c.z + this.tall(c) * 1.45); let i = 0; const on = Object.keys(c.on); for (const k of on) { const q = STATUS[k], x = X - on.length * 6 + i++ * 12; scr.rect(x, Y - 4, 11, 11, 0x241a30); scr.rect(x + 1, Y - 3, 9, 9, q.c); scr.mid(q.mark, x + 6, Y - 2, 0xffffff); } if (c.side && (c.seen || this.team.some(t => t.st.see)) && !FOE[c.kind].boss) { scr.bar(X - 16, Y + 9, 32, 5, c.shown / c.max, 0xe05a4a); } }
    if (this.target) { const c = this.target, [X, Y] = scr.at(c.x, c.y, c.z + this.tall(c) * 1.5), b = sin(this.t * 7) * 2; for (let i = 0; i < 6; i++) scr.rect(X - 6 + i, Y - 14 + b + i, 12 - i * 2, 1, i ? 0xffe060 : 0x241a30); scr.ring(c.x, c.y, 0, 0.6 * c.size, 0xffe060, 0.9); const n = c.name ?? HEROES[c.who].name; scr.mid(n, X, max(38, Y - 25 + b), 0xffffff, { edge: 0x241a30 }); }
    this.show(scr); if (s.opts.rings) for (const c of this.cues) { const d = c.t - this.clock; if (c.hide && s.opts.help !== 0 && !c.sure) continue; if (d > (c.big ? 0.8 : 0.62) || (c.q !== undefined && c.sure && this.clock > c.when + 0.12)) continue; const [X, Y] = c.at(), R1 = c.big ? 20 : 13; if (d > 0 && !c.sure) { scr.hoop(X, Y, R1, R1, 0xffffff, 0.75, 2); scr.hoop(X, Y, R1 + d * 62, R1 + d * 62, d < 0.12 ? 0xffe060 : 0xc8443a, 0.95, 2.4); } else if (c.sure && c.q) scr.disc(X, Y, R1 - 2, c.q === 2 ? 0xffe060 : 0xffffff, 0.5); }
    if (this.train) for (const c of this.train) { const d = c.t - this.clock, X = scr.w / 2 + d * 90, Y = scr.h * 0.36 + 34; if (d > -0.3 && d < 2.2) { scr.disc(X, Y, 6, c.q === undefined ? 0xc8443a : c.q ? 0xffe060 : 0x5a5068); scr.disc(X, Y, 3, 0xfff6e4); } } if (this.train) { scr.hoop(scr.w / 2, scr.h * 0.36 + 34, 9, 9, 0xffffff, 1, 2); }
    if (this.bar) { const h = this.bar, [X, Y] = this.spotOf(h.c)(), x = X - 34, y = Y - 44; scr.card(x - 3, y - 3, 74, 14); scr.rect(x, y, 68, 8, 0x3a3048); scr.rect(x, y, min(68, 68 * h.f), 8, h.f > 0.7 && h.f < 0.86 ? 0xffe060 : 0xc8443a); scr.rect(x + 68 * h.mark - 4, y - 2, 8, 12, 0xffffff, 0.35); scr.rect(x + 68 * h.mark - 1, y - 4, 2, 16, 0xffffff); if (!h.on) scr.mid('Hold', X, y - 14, 0xffffff, { edge: 0x241a30, wave: this.t }); }
    if (this.masher) { const m = this.masher, X = scr.w / 2, y = scr.h * 0.3; scr.mid('Press! Press! Press!', X, y - 16, 0xffe060, { edge: 0x241a30, wave: this.t * 2 }); scr.bar(X - 60, y, 120, 10, m.n / m.need, 0xffb040); scr.bar(X - 60, y + 11, 120, 4, 1 - m.t / m.s, 0x9ab8ff); }
    this.panel(scr); if (this.menu) this.menu.draw(scr); if (this.result) this.spoils(scr); this.boss?.over?.(this, scr); if (this.black > 0) scr.dim(min(1, this.black)); if (this.talk) this.talk.draw(scr); if (this.extra) this.extra(scr);
  }
  beam(scr) { const l = this.lamp, now = this.clock; let i = 0; while (i < l.T.length && l.T[i].t < now) i++; const a = i ? l.at[i - 1] : { x: l.from.x - 2, y: l.from.y - 3 }, b = l.at[i] ?? { x: a.x + 2, y: a.y }, t0 = i ? l.T[i - 1].t : l.t0, t1 = l.T[i]?.t ?? t0 + 0.4, k = min(1, (now - t0) / (t1 - t0)), x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k; if (l.fx === 'butter') { scr.figure(mover('slab', 0, { w: 0.25, d: 0.25, kind: 'butter', c: 0xffe27a }, 0, HW, 1), x, y, 0.2); return; } const [X, Y] = scr.at(l.from.x, l.from.y, 1.6), [P, Q] = scr.at(x, y, 0.3); for (let j = -7; j <= 7; j++) scr.line(X, Y, P + j * 3, Q + abs(j) * 0.5, 0xfff0a0, 0.1, 2); scr.ring(x, y, 0, 0.7, 0xfff0a0, 0.9, 3); }
  show(scr) {
    for (const p of this.fx) {
      if (p.kind === 'beam') { const [X, Y] = scr.at(p.a.x, p.a.y, 1.6), [P, Q] = scr.at(p.b.x, p.b.y, 0.8); for (let j = -8; j <= 8; j++) scr.line(X, Y + j * 0.5, P, Q + j * 1.6, j % 3 ? 0xfff0a0 : 0xffffff, 0.35 * (1 - p.t / p.life), 2); continue; } if (p.kind === 'wave') { const k = p.t / p.life; for (let j = 0; j < 9; j++) scr.ring(2.5 + j * 0.9, 8 - k * 7, 0, 0.7 + p.k * 0.2, 0x9ad8f0, 0.8 * (1 - k), 3 + p.k * 2); continue; }
      if (p.kind === 'slap') continue; const [X, Y] = scr.at(p.x, p.y, p.z);
      if (p.kind === 'shade') { const q = person('nibs', 'cast', (this.t * 1.4) % 1, PI / 2, 20), z = max(1, p.k), a = min(0.55, (p.life - p.t) * 1.2); scr.shade(q, X - q.w * z / 2, Y - q.h * z * 0.75, z, a); continue; }
      if (p.kind === 'rings') { for (let i = 0; i < 4; i++) { const r = (p.t * 90 - i * 12); if (r > 0) scr.hoop(X, Y, r, r * 0.6, 0xd0e8ff, 1 - p.t / p.life, 2); } }
      if (p.kind === 'dot') scr.rect(X - 1, Y - 1, p.r, p.r, p.c, min(1, (p.life - p.t) * 5)); if (p.kind === 'num') scr.mid(p.text, X, max(72, Y), p.c, { k: p.k, edge: 0x241a30, a: min(1, (p.life - p.t) * 5) }); if (p.kind === 'word') { const u = min(1, p.t * 9), k = p.k, half = p.text.length * 3 * k + 4; scr.mid(p.text, max(half, min(scr.w - half, X)), max(52, Y - 10 - u * 8 - (p.up = (p.up ?? 0) + ((p.lift ?? 0) - (p.up ?? 0)) * 0.3)), p.c, { k, edge: 0x241a30, a: min(1, (p.life - p.t) * 6) }); }
      if (p.kind === 'mark') { const w = p.text.length * 6 + 8, u = max(0, 1 - p.t * 10) * 10; scr.hoop(X, Y, w / 2 + 6 + u, 10 + u, 0xc8443a, min(1, (p.life - p.t) * 5), 2); scr.mid(p.text, X, Y - 3, 0xc8443a, { edge: 0xfff6e4, a: min(1, (p.life - p.t) * 5) }); }
      if (p.kind === 'shot') this.missile(scr, p);
    }
  }
  missile(scr, p) {
    const t = this.t + p.x, k = p.shot, F = s => scr.figure(s, p.x, p.y, p.z, { front: 1 }), dot = (c, d, r) => { const [X, Y] = scr.at(p.x, p.y, p.z); for (let i = 3; i > 0; i--) scr.disc(X + sin(t * 9 + i) * 2, Y + i * 2, r - i, d, 0.3); scr.disc(X, Y, r, c); scr.disc(X - r / 3, Y - r / 3, r / 3, 0xffffff, 0.7); };
    if (k === 'note') { const [X, Y] = scr.at(p.x, p.y, p.z), b = sin(t * 12) * 2; scr.disc(X, Y + b, 5, 0x241a30); scr.disc(X, Y + b, 4, 0xffd060); scr.rect(X + 3, Y - 13 + b, 2, 13, 0x241a30); scr.rect(X + 3, Y - 13 + b, 7, 3, 0x241a30); } else if (k === 'paper') F(mover('scrap', t * 0.5, null, 0, HW, 12)); else if (k === 'bone') F(thrown('bone', t * 2.4)); else if (k === 'letter') { const [X, Y] = scr.at(p.x, p.y, p.z); scr.mid('AEGQRS&%?!'[floor(abs(p.x * 7 + p.life * 31)) % 10], X, Y - 6, 0x2a2438, { k: 2, edge: 0xfff6e4 }); } else if (k === 'fire') dot(0xffb040, 0xff6020, 5); else if (k === 'bigfire') dot(0xffd060, 0xff5020, 10); else if (k === 'ink') dot(0x3a3070, 0x2a2050, 6); else if (k === 'cream') dot(0xfff6e4, 0xe8d8c0, 6); else if (k === 'stack') F(thrown('stack', 0)); else F(thrown(k, t * 1.6));
  }
  panel(scr) {
    const s = this.g.s, n = this.team.length, w = min(104, (scr.w - 10) / 3), y = scr.h - 33; this.team.forEach((c, i) => { const x = 5 + i * (w + 1), h = HEROES[c.who]; scr.card(x, y, w - 2, 28, { top: h.c, c: this.actor === c ? 0xfff6d8 : 0xf2e6cc }); scr.text(h.name, x + 5, y + 7, 0x2a2438); scr.right(`${max(0, Math.round(c.shown))}`, x + w - 7, y + 7, c.hp / c.max < 0.3 ? 0xc8443a : 0x2a2438); scr.bar(x + 5, y + 18, w - 12, 6, c.shown / c.max, c.hp / c.max < 0.3 ? 0xd84a3a : 0x5aa860); }); void n;
    const X = scr.w - 6, top = 6; scr.card(X - 86, top, 86, 27); scr.text('Ink', X - 80, top + 5, 0x3a4a8a); scr.right(`${s.ink}/${R.inkMax(s)}`, X - 6, top + 5, 0x2a2438); scr.bar(X - 80, top + 16, 74, 6, s.gauge / 100, s.gauge >= 100 ? (floor(this.t * 8) % 2 ? 0xffe060 : 0xc8443a) : 0xc8443a);
    const o = R.order(this.all, scr.w > 340 ? 8 : 5); o.forEach((c, i) => { const x = 6 + i * 19, big = i === 0 ? 2 : 0; scr.card(x, 6 - big / 2, 17, 17 + big, { c: c.side ? 0xf0c8b8 : 0xc8e4d8 }); const p = c.kind ? beast(c.art, { t: 0, act: 0, x: null }, PI / 4, 8, FOE[c.kind].boss ? 0.55 : 0.85) : person(c.who, 'idle', 0, PI / 4, 8); scr.pic(p, x + 8 - p.w / 2, 8 - big / 2 + 7 - p.h / 2, { clip: [x + 1, 7 - big / 2, x + 16, 22] }); });
    if (this.banner && this.t - this.banner.t < 1.7 && !this.talk) { const b = this.banner, w2 = b.text.length * 5.6 + 24, k = min(1, (this.t - b.t) * 8, (1.7 - this.t + b.t) * 6), by = (scr.w > 380 ? 18 : 36) + k * 14; scr.card(scr.w / 2 - w2 / 2, by, w2, 17); scr.mid(b.text, scr.w / 2, by + 5, 0x2a2438); }
    const B = this.foes.find(f => FOE[f.kind].boss && f.hp > 0); if (B) { const wide = scr.w > 380, x = wide ? 166 : 6, w3 = wide ? scr.w - 92 - 8 - x : scr.w - 100, yy = wide ? 6 : 27; scr.text(B.name, x + 2, yy + 1, 0xffffff, { edge: 0x241a30 }); scr.bar(x, yy + 12, w3, 7, B.shown / B.max, 0xd8503e); }
  }
  spoils(scr) {
    const r = this.result, s = this.g.s, k = min(1, (this.t - r.t) * 4), w = 212, x = scr.w / 2 - w / 2, u = min(1, max(0, this.t - r.t - 0.3)), more = [], n = r.tally[0] + r.tally[1] + r.tally[2];
    if (r.clean) more.push(['Not a mark on anybody: half as much again', 0xa8702a]); if (r.drop) more.push([`Found: ${ITEMS[r.drop].name}`, 0x2f6f78]); for (const q of r.learnt) { more.push([`${namesOf(q)} have a Duet:`, 0x7a4a8a]); more.push([`   ${DUETS[q].name}`, 0xc8443a]); }
    const h = 78 + more.length * 12, y = 40 * k; scr.card(x, y, w, h, { top: 0xe0a13a }); scr.mid('All stamped and settled', scr.w / 2, y + 10, 0xc8443a); scr.text(`Experience  +${Math.round(r.xp * u)}`, x + 14, y + 26, 0x2a2438); scr.text(`Pennies  +${Math.round(r.p * u)}`, x + 14, y + 38, 0x2a2438); scr.right(`Lv ${s.lv > r.lv0 && u >= 1 ? s.lv : r.lv0}`, x + w - 14, y + 26, 0x2f6f78); if (n) scr.right(`On the dot ${r.tally[2]} of ${n}`, x + w - 14, y + 38, 0xa8702a);
    more.forEach((q, i) => scr.text(q[0], x + 14, y + 50 + i * 12, q[1])); scr.bar(x + 14, y + h - 14, w - 28, 7, s.lv > r.lv0 ? u : (r.from + (s.xp - r.from) * u) / R.need(s.lv), 0x4a90b0);
  }
}
import { thrown } from './thrown.js';

/** A list to choose from, for thumbs, mice and keys alike. */
export class Pick {
  constructor(b, list, o = {}) { this.b = b; this.list = list; this.o = o; this.i = max(0, o.start ?? 0); if (list[this.i]?.off) this.i = max(0, list.findIndex(q => !q.off)); this.top = 0; this.t = 0; this.res = null; }
  *wait() { yield; while (this.res === null) yield; return this.res; }
  update(inp) {
    this.t += 1 / 60; const n = this.list.length, A = this.b.g.audio; if (this.res !== null) return; const go = d => { this.i = (this.i + d + n) % n; A.sfx('move'); }; if (inp.hit.up) go(-1); if (inp.hit.down) go(1); if (inp.hit.back || (inp.hit.left && this.o.title)) { if (this.o.title) { A.sfx('back'); this.res = -1; } return; }
    if (inp.tap && this.zones) { const z = this.zones.find(q => inp.tap[0] >= q[0] && inp.tap[0] < q[0] + q[2] && inp.tap[1] >= q[1] && inp.tap[1] < q[1] + q[3]); if (z) { if (z[4] === 'back') { A.sfx('back'); this.res = -1; return; } if (z[4] === this.i || !this.o.title) { this.i = z[4]; this.take(A); } else { this.i = z[4]; A.sfx('move'); } } return; } if (inp.hit.ok) this.take(A);
  }
  take(A) { if (this.list[this.i].off) { A.sfx('no'); return; } A.sfx('ok'); this.res = this.i; }
  draw(scr) {
    const L = this.list, small = !this.o.title, rh = 17, show = min(L.length, small ? 7 : 6), w = small ? 92 : 140, h = show * rh + (small ? 6 : 24), [hx, hy] = this.b.spotOf(this.o.who)(); if (this.i < this.top) this.top = this.i; if (this.i >= this.top + show) this.top = this.i - show + 1;
    const x = small ? min(scr.w - w - 6, max(6, hx + 26)) : max(6, min(scr.w - w - 6, hx - 10)), y = max(30, min(scr.h - 58 - h, hy - h / 2)); scr.card(x, y, w, h, { top: HEROES[this.o.who.who].c }); if (!small) scr.text(this.o.title, x + 8, y + 7, 0xc8443a); this.zones = [];
    for (let j = 0; j < show; j++) { const i = j + this.top, q = L[i], Y = y + (small ? 4 : 20) + j * rh; if (i === this.i) { scr.rect(x + 3, Y, w - 6, rh - 1, q.hot ? 0xffb040 : 0xf0c878); scr.text('>', x + 6 + Math.round(sin(this.t * 7)), Y + 5, 0xc8443a); } scr.text(q.t, x + 15, Y + 5, q.off ? 0xb0a090 : q.hot ? 0xc8443a : 0x2a2438); if (q.r) scr.right(q.r, x + w - 8, Y + 5, q.off ? 0xb0a090 : 0x3a4a8a); if (q.cross) scr.rect(x + 13, Y + 8, 60, 2, 0xc8443a); this.zones.push([x, Y, w, rh, i]); }
    if (L.length > show) { scr.right(`${this.i + 1}/${L.length}`, x + w - 8, y + 7, 0x9a8a7a); } if (!small) { scr.card(x + w - 34, y - 13, 32, 14, { c: 0xe8d8bc }); scr.mid('Back', x + w - 18, y - 9, 0x6a5a6a); this.zones.unshift([x + w - 38, y - 18, 40, 19, 'back']); }
    const tip = L[this.i]?.tip; if (tip) { const tw = min(scr.w - 12, 330); scr.card(scr.w / 2 - tw / 2, scr.h - 60, tw, 25, { c: 0xfffaf0 }); scr.para(tip, scr.w / 2 - tw / 2 + 7, scr.h - 57, tw - 14, 0x4a4058); }
  }
}
