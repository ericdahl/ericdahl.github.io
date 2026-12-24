// Walking about: the room, everyone in it, and what a scene can ask of them.
import { plan, drawRoom, tile, lightAt, VOID, HW } from '../world/room.js';
import { ROOMS } from '../world/places.js';
import { isLiquid } from '../art/ground.js';
import { PROPS } from '../art/props.js';
import { col } from '../core/gfx.js';
import { mix } from '../core/raster.js';
import { person, beast, mover, critter } from '../art/figures.js';
import { FOE, GEAR, HEROES } from './data.js';
import { give, healAll, join, thing } from './rules.js';
import { wait, all, tween } from '../core/co.js';
import { Talk } from './talk.js';
import * as story from './story.js';
import { backdrop, inTheAir } from '../world/backdrop.js';
import { topicFor } from './chat.js';
import { closer, DUETS, namesOf } from './duets.js';

const { sin, cos, hypot, atan2, PI, max, min, abs, floor } = Math;
const G = 23, JUMP = 8.7, WALK = 4.1, STEP = 0.3, RAD = 0.24;
export const DIR = { e: 0, s: PI / 2, w: PI, n: -PI / 2, se: PI / 4, sw: PI * 0.75, ne: -PI / 4, nw: -PI * 0.75 };
const drawn = new Map();
/** Rooms already drawn, the last few kept. */
function picture(id, alt, make) { const k = id + alt; if (drawn.has(k)) { const r = drawn.get(k); drawn.delete(k); drawn.set(k, r); return r; } const r = make(); drawn.set(k, r); if (drawn.size > 6) drawn.delete(drawn.keys().next().value); return r; }

/** Some rooms change their light with the story. */
const settle = (def, s) => { const o = { ...def }; for (const k of ['sky', 'amb', 'dark']) if (typeof o[k] === 'function') o[k] = o[k](s); return o; };
/** Small lives with nothing to say: who, how many, and whether they leave by air. */
const WILD = { margin: ['sparrow', 6, 1], fen1: ['pea', 5], fen2: ['pea', 5], fen3: ['pea', 3], shore: ['gull', 5, 1], wreck: ['crab', 4], pools: ['crab', 5], point: ['gull', 4, 1], foyer: ['mouse', 2], dining: ['mouse', 3], gallery: ['mouse', 2], study: ['mouse', 2], stacks: ['mouse', 2], stair: ['mouse', 2], meadow: ['paperbird', 5, 1], gatehouse: ['paperbird', 3, 1], roof: ['paperbird', 3, 1] };
/** What feet sound like on it. */
const FEET = { step: 0 }; for (const [k, l] of Object.entries({ stepg: 'grass moss autumn dirt sand rice bluerug redrug greenrug crust quilt quiltred linen dusty', stepw: 'plank plankx dark deck deckx landing creak bedwood', stepc: 'card cardgreen cardblue cardred cardwhite cardgrey cardpink page pagered cut' })) for (const q of l.split(' ')) FEET[q] = k;

export class Field {
  constructor(g, id, mark, face) {
    this.g = g; if (!ROOMS[id]) throw new Error('no room ' + id); this.def = settle(ROOMS[id], g.s);
    this.id = id; this.t = 0; this.scene = null; this.talk = null; this.parts = []; this.decals = []; this.shake = 0; this.black = 1; this.lockCam = null; this.waters = 0; this.name = this.def.name && g.lastName !== this.def.name ? 3.2 : 0; g.lastName = this.def.name;
    const s = g.s, def = this.def;
    this.plans = [plan(def)]; if (def.alt) this.plans.push(plan({ ...def, map: def.alt }));
    this.alt = def.alt && !def.tide && s.flags[id + ':alt'] ? 1 : 0; this.fade = 0;
    const p = this.plans[0]; this.at = p.at;
    // Things that stand still come from the plan's letters and from the list.
    const props = []; this.solids = [];
    const set = (kind, x, y, z, o) => { const q = PROPS[kind]; if (!q) throw new Error('no prop ' + kind); props.push({ kind, x, y, z, o }); if (q.solid) { const b = o?.w ? [o.w, o.d ?? 1.2, 3] : q.solid, k = Array.isArray(b); this.solids.push({ x0: x - (k ? b[0] : b.r), x1: x + (k ? b[0] : b.r), y0: y - (k ? b[1] : b.r), y1: y + (k ? b[1] : b.r), z0: z, z1: z + (k ? b[2] : b.h), top: !!q.top }); } };
    def.map.forEach((row, y) => [...row].forEach((c, x) => { if (def.marks && c in def.marks) c = def.marks[c]; const k = def.key[c]; if (k?.[2]) set(k[2], x + 0.5, y + 0.5, k[0], { seed: (x * 7 + y * 13) % 11, ...k[3] }); }));
    for (const q of def.props ?? []) { const [kind, x, y, o = {}] = q, X = typeof x === 'string' ? this.spot(x)[0] : x, Y = typeof x === 'string' ? this.spot(x)[1] : y, O = typeof x === 'string' ? y ?? {} : o, { z, ...rest } = O; set(kind, X, Y, z ?? max(0, tile(p, X, Y)), rest); }
    this.props = props;
    this.paint();
    this.things = []; let n = 0;
    for (const q of def.things ?? []) { if (q.when && !q.when(s.flags, s)) { n++; continue; } this.add(q, n++); } this.tally = JSON.stringify(s.flags);
    let [x, y] = this.spot(mark ?? 'S'); { const a = face ?? def.exits?.find(e => e.at === mark)?.inward; if (a !== undefined) for (const d of [1, -1]) { let X = x, Y = y, i = 0; for (; i < 10 && this.exits(X, Y); i++) { X += cos(a) * 0.25 * d; Y += sin(a) * 0.25 * d; } if (tile(p, X, Y) > VOID && !this.exits(X, Y) && !isLiquid(p.mat[floor(Y) * p.W + floor(X)])) { x = X; y = Y; break; } } } const z = this.floor(x, y, 50);
    const m = def.face?.[mark]; this.hero = { who: 'wren', x, y, z, vx: 0, vy: 0, vz: 0, ang: face ?? DIR[m] ?? PI / 4, pose: 'idle', pt: 0, ground: true, swing: 0, safe: [x, y, z], hurt: 0 };
    this.trail = []; this.pals = []; this.muster(); this.cam = null; this.quiet = 0.6; this.stay = new Set(); if (this.exits(x, y)) this.stay.add('exit');
    this.co = (function* (f) { yield* tween(0.35, k => { f.black = 1 - k; }); })(this);
    g.audio.play(typeof def.tune === 'function' ? def.tune(s) : def.tune); g.audio.air?.(def.air ?? null);
    const e = def.enter?.(s); if (e) this.run(e(this.w, s));
  }
  /** Draw the room, or fetch it if it was drawn a moment ago. */
  paint() { const { def, props, id } = this, p = this.plans[0], key = typeof ROOMS[id].amb === 'function' ? '~' + def.amb.join() : ''; this.pic = picture(id + key, 0, () => drawRoom(def, p, props)); this.pic2 = def.alt ? picture(id, 1, () => drawRoom({ ...def, map: def.alt }, this.plans[1], props.map(q => ({ ...q, z: q.z === max(0, tile(p, q.x, q.y)) ? max(0, tile(this.plans[1], q.x, q.y)) : q.z })))) : null; }
  /** The light has changed: draw it all again. */
  repaint() { this.def = settle(ROOMS[this.id], this.g.s); this.paint(); }
  /** Let the small animals out. */
  release() {
    this.wild = []; const q = WILD[this.id]; if (!q) return; const p = this.plan, h = this.hero; for (let i = 0, n = 0; i < 200 && n < q[1]; i++) { const x = 1 + Math.random() * (p.W - 2), y = 1 + Math.random() * (p.H - 2), z = this.floor(x, y, 50, 0.2); if (z === VOID || z > 2.6 || isLiquid(this.mat(x, y)) || hypot(x - h.x, y - h.y) < 2.5 || this.solids.some(s => x > s.x0 - 0.3 && x < s.x1 + 0.3 && y > s.y0 - 0.3 && y < s.y1 + 0.3) || this.things.some(s => s.at !== undefined && hypot(s.x - x, s.y - y) < 0.8)) continue; n++; this.wild.push({ kind: q[0], air: q[2], x, y, z, ang: Math.random() * 6.28, t: Math.random(), wait: Math.random() * 3, act: 0 }); }
  }
  scamper(c, dt) {
    const h = this.hero, dx = c.x - h.x, dy = c.y - h.y, d = hypot(dx, dy); c.t += dt * (c.go ? 2 : 0.7); if (c.up) { c.up += dt; c.x += cos(c.ang) * dt * 3.4; c.y += sin(c.ang) * dt * 3.4; c.z += dt * (1.6 + c.up * 3); return; }
    if (d < (c.air ? 1.7 : 1.9) && abs(h.z - c.z) < 1.6) { if (c.air) { c.up = 0.01; c.go = 1; c.ang = atan2(dy, dx) + (Math.random() - 0.5); this.g.audio.sfx('flap', 0.5); for (const q of this.wild) if (!q.up && hypot(q.x - c.x, q.y - c.y) < 1.6) { q.up = 0.01; q.go = 1; q.ang = c.ang + (Math.random() - 0.5) * 0.8; } return; } c.go = 0.7; c.ang = atan2(dy, dx) + (c.turn ?? 0); c.v = 3.6; }
    if (c.go > 0) { c.go -= dt; const x = c.x + cos(c.ang) * c.v * dt, y = c.y + sin(c.ang) * c.v * dt, z = this.floor(x, y, c.z, 0.12); if (z === VOID || abs(z - c.z) > 0.3 || isLiquid(this.mat(x, y)) || this.solids.some(s => x > s.x0 - 0.15 && x < s.x1 + 0.15 && y > s.y0 - 0.15 && y < s.y1 + 0.15 && s.z1 > c.z + 0.2)) { c.turn = (Math.random() < 0.5 ? 1 : -1) * (0.8 + Math.random() * 1.2); c.ang += c.turn; } else { c.x = x; c.y = y; c.z = z; } if (c.go <= 0) { c.go = 0; c.turn = 0; } return; }
    c.act = max(0, c.act - dt * 3); if ((c.wait -= dt) < 0) { c.wait = 0.5 + Math.random() * 2.6; if (Math.random() < 0.6) c.act = 1; else { c.ang += (Math.random() - 0.5) * 2.4; c.go = 0.16 + Math.random() * 0.2; c.v = 1.5; } }
  }
  /** Is there something one of us wants to say? */
  gossip(dt) { if ((this.ask = (this.ask ?? 0.6) - dt) > 0) return; this.ask = 0.4; const c = this.pals.length ? topicFor(this.g, this.id, this.g.s.flags) : null; if (c && c !== this.topic) { this.topicAt = this.t; } this.topic = c; }
  chat() {
    const c = this.topic, f = this, g = this.g, s = g.s; if (!c) { g.audio.sfx('no'); return; } this.topic = null; this.run((function* () {
      const w = f.w; f.staged = true; const who = w.find(c.with[0]); if (who) { who.pose = 'idle'; w.face('wren', c.with[0]); for (const p of f.pals) w.face(p.who, 'wren'); } w.sfx('pop'); s.flags['c:' + c.id] = 1; if (c.run) yield* c.run(w, s); else yield* w.talk(c.text); w.free();
      const L = closer(s, ['wren', ...c.with]); for (const k of L) { g.audio.jingle('duet'); yield* w.talk(`| [${namesOf(k)}] have a Duet: [${DUETS[k].name}]!\n| ${DUETS[k].text}`); } })());
  }
  get plan() { return this.plans[this.alt]; }
  /** The middle of a marked place. */
  spot(m) { if (Array.isArray(m)) return m; if (this.def.spots?.[m]) return this.def.spots[m]; const a = this.at[m]; if (!a) throw new Error(`room ${this.id}: no mark ${m}`); let x = 0, y = 0; for (const q of a) { x += q[0] + 0.5; y += q[1] + 0.5; } return [x / a.length, y / a.length]; }
  add(q, n = 'x' + (this.extra = (this.extra ?? 0) + 1)) {
    const s = this.g.s, id = `${this.id}:${n}`, [x, y] = q.at !== undefined ? this.spot(q.at) : [0, 0];
    if ((q.t === 'box' || q.t === 'loose' || q.t === 'penny' || (q.t === 'crate' && q.once)) && s.flags[id] && q.t !== 'box') return null; if (q.t === 'loose' && story.PAGES.every((_, i) => s.flags['page' + i])) return null;
    const z = q.z ?? (q.at !== undefined ? this.floor(x, y, 50) : 0), o = { ...q, id, x, y, z, hx: x, hy: y, hz: z, ang: typeof q.dir === 'string' ? DIR[q.dir] : q.dir ?? PI / 4, pt: Math.random(), pose: q.pose ?? 'idle', mood: q.mood ?? 'ok', vz: 0 };
    if (q.t === 'box') o.open = !!s.flags[id];
    if (q.t === 'slab') { o.w = q.w ?? 1; o.d = q.d ?? 1; this.slab(o, 0); }
    if (q.t === 'foe') { o.state = 'roam'; o.wait = 1 + Math.random(); }
    this.things.push(o); return o;
  }
  /** After a scene, some have reason to be here now and some no longer do. */
  sync() {
    const s = this.g.s, k = JSON.stringify(s.flags); if (k === this.tally) return; this.tally = k;
    (this.def.things ?? []).forEach((q, i) => { if (!q.when) return; const id = `${this.id}:${i}`, o = this.things.find(t => t.id === id), on = q.when(s.flags, s); if (on && !o) { const t = this.add(q, i); if (t) this.puff(t.x, t.y, t.z, 8); } else if (!on && o && !o.gone && o.t !== 'trig') { o.gone = true; this.puff(o.x, o.y, o.z, 8); } });
  }
  muster() { this.pals = this.g.s.team.filter(w => w !== 'wren').slice(0, 2).map((who, i) => { const h = this.hero; return this.pals.find(p => p.who === who) ?? { who, x: h.x, y: h.y, z: h.z, ang: h.ang, pose: 'idle', pt: i * 0.4, i }; }); this.pals.forEach((p, i) => { p.i = i; }); }

  // ---------------------------------------------------------------- the ground
  /** The highest thing to stand on at or under a height. */
  floor(x, y, z, r = 0.16) {
    let h = VOID; const p = this.plan;
    for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { const q = tile(p, x + a, y + b); if (q <= z + STEP && q > h) h = q; }
    for (const s of this.solids) if (s.top && s.z1 <= z + STEP && s.z1 > h && x > s.x0 - r && x < s.x1 + r && y > s.y0 - r && y < s.y1 + r) h = s.z1;
    for (const s of this.things) if ((s.t === 'slab' || s.t === 'crate' || s.t === 'box' || s.t === 'jelly') && !s.gone) { const w = s.t === 'slab' ? s.w : s.t === 'jelly' ? 0.4 : 0.32, d = s.t === 'slab' ? s.d : w, top = s.z + (s.t === 'slab' ? 0 : s.t === 'crate' ? 0.72 : s.t === 'box' ? 0.86 : 0.5); if (top <= z + STEP && top > h && abs(x - s.x) < w + r && abs(y - s.y) < d + r) { h = top; this.on = s; } }
    return h;
  }
  blocked(x, y, z, air) {
    const p = this.plan, st = air ? 0.08 : STEP;
    for (const [a, b] of [[RAD, 0], [-RAD, 0], [0, RAD], [0, -RAD], [0.17, 0.17], [-0.17, 0.17], [0.17, -0.17], [-0.17, -0.17]]) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= p.W || Y >= p.H) { if (!this.def.open) return true; continue; } const q = tile(p, X, Y); if (q === VOID ? !air : q > z + st) return true; }
    for (const s of this.solids) if (s.z1 > z + st && s.z0 < z + 1.1 && x > s.x0 - RAD && x < s.x1 + RAD && y > s.y0 - RAD && y < s.y1 + RAD) return true;
    for (const s of this.things) {
      if (s.gone) continue;
      if (s.t === 'npc' && !s.thin && abs(s.z - z) < 1.2 && hypot(x - s.x, y - s.y) < (s.r ?? 0.3) + RAD) return true;
      if ((s.t === 'box' || s.t === 'crate') && s.z + (s.t === 'box' ? 0.86 : 0.72) > z + st && s.z < z + 1 && abs(x - s.x) < 0.3 + RAD && abs(y - s.y) < 0.3 + RAD) return true;
      if (s.t === 'slab' && s.z > z + st && s.z - 0.3 < z + 1.1 && abs(x - s.x) < s.w + RAD * 0.6 && abs(y - s.y) < s.d + RAD * 0.6) return true;
      if (s.t === 'chair' && s.z + 0.38 > z + st && s.z < z + 1 && abs(x - s.x) < 0.36 + RAD && abs(y - s.y) < 0.36 + RAD) return true;
      if (s.t === 'tab' && s.z + 0.24 > z + st && s.z < z + 1 && abs(x - s.x) < 0.2 + RAD && abs(y - s.y) < 0.3 + RAD) return true;
    }
    return false;
  }
  slab(o, dt) {
    const f = this.g.s.flags; let a, b, k;
    if (o.flag) { o.k = max(0, min(1, (o.k ?? (f[o.flag] ? 1 : 0)) + (f[o.flag] ? dt : -dt) / (o.time ?? 1))); [a, b] = [o.from, o.to]; k = o.k * o.k * (3 - 2 * o.k); }
    else { const n = o.path.length, u = ((this.t / (o.time ?? 4) + (o.phase ?? 0)) % 1) * n, i = floor(u), v = min(1, (u - i) * 1.35); a = o.path[i]; b = o.path[(i + 1) % n]; k = v * v * (3 - 2 * v); }
    const x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, z = a[2] + (b[2] - a[2]) * k; o.mx = x - (o.x ?? x); o.my = y - (o.y ?? y); o.mz = z - (o.z ?? z); o.x = x; o.y = y; o.z = z;
  }
  exits(x, y) { for (const q of this.def.exits ?? []) if (this.at[q.at]?.some(c => c[0] === floor(x) && c[1] === floor(y))) return q; return null; }

  // ---------------------------------------------------------------- a frame
  update(dt) {
    const g = this.g, inp = g.input; this.t += dt; if (this.name > 0) this.name -= dt; if (this.shake > 0) this.shake = max(0, this.shake - dt * 3);
    if (this.co?.next().done) this.co = null;
    if (this.def.tide && !this.scene) { const T = this.def.tide, k = (this.t % T) / T, on = k > 0.5 ? 1 : 0; if ((k > 0.42 && k < 0.5) || k > 0.92) { if (!this.belled) { this.belled = 1; g.audio.sfx('bell'); } } else this.belled = 0; if (on !== this.alt) this.turn(on); }
    if (this.fade > 0) this.fade = max(0, this.fade - dt * 2.2);
    if (!this.wild) this.release(); for (const c of this.wild) this.scamper(c, dt); this.wild = this.wild.filter(c => !(c.up > 2.2)); if (this.def.weather === 'rain' && (this.storm = (this.storm ?? 9) - dt) < 0) { this.storm = 14 + Math.random() * 16; this.bolt = 0.5; this.g.audio.sfx('thunder', 0.6); } if (this.bolt > 0) this.bolt -= dt;
    for (const s of this.things) this.live(s, dt);
    this.parts = this.parts.filter(p => (p.t += dt) < p.life); for (const p of this.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= (p.g ?? 9) * dt; }
    this.decals = this.decals.filter(d => (d.t += dt) < 6);
    if (this.talk) { this.talk.update(dt, inp); inp.mode = 'ui'; }
    if (this.scene) { inp.mode = 'ui'; if (this.scene.next().done) { this.scene = null; this.quiet = 0.25; this.sync(); } }
    else if (!this.gone) { inp.mode = 'field'; this.gossip(dt); inp.chatty = !!this.topic; this.walk(dt, inp); }
    this.follow(dt); this.look(dt);
  }
  live(s, dt) {
    s.pt += dt; if (s.t === 'slab') { const on = this.hero.ground && this.stand === s; this.slab(s, dt); if (on) { this.hero.x += s.mx; this.hero.y += s.my; this.hero.z = s.z; } }
    if (s.squash) s.squash = max(0, s.squash - dt * 3);
    if (s.t === 'foe' && !this.scene && !s.gone) this.prowl(s, dt);
    if (s.t === 'npc' && s.roam && !this.scene) { s.wait = (s.wait ?? 1) - dt; if (s.wait < 0) { s.wait = 1.5 + Math.random() * 3; s.goal = Math.random() < 0.6 ? [s.hx + (Math.random() - 0.5) * 2 * s.roam, s.hy + (Math.random() - 0.5) * 2 * s.roam] : null; } if (s.goal) { const dx = s.goal[0] - s.x, dy = s.goal[1] - s.y, l = hypot(dx, dy); if (l < 0.1) s.goal = null; else { const nx = s.x + dx / l * dt * 1.4, ny = s.y + dy / l * dt * 1.4, z = this.floor(nx, ny, s.z), h = this.hero; if (abs(z - s.z) < 0.1 && hypot(nx - h.x, ny - h.y) > 0.8 && !this.solids.some(q => nx > q.x0 - 0.3 && nx < q.x1 + 0.3 && ny > q.y0 - 0.3 && ny < q.y1 + 0.3 && q.z1 > s.z + 0.2)) { s.x = nx; s.y = ny; s.ang = atan2(dy, dx); s.pose = 'walk'; } else s.goal = null; } } if (!s.goal) s.pose = 'idle'; }
  }
  prowl(s, dt) {
    const h = this.hero, dx = h.x - s.x, dy = h.y - s.y, d = hypot(dx, dy);
    if (s.daze > 0) { s.daze -= dt; return; }
    const go = (ax, ay, v) => { const nx = s.x + ax * v * dt, ny = s.y + ay * v * dt, z = this.floor(nx, ny, s.z, 0.1); if (z === VOID || isLiquid(this.mat(nx, ny)) || abs(z - s.z) > 0.55 || tile(this.plan, nx, ny) > s.z + 0.6 || this.solids.some(q => nx > q.x0 - 0.25 && nx < q.x1 + 0.25 && ny > q.y0 - 0.25 && ny < q.y1 + 0.25 && q.z1 > s.z + 0.2) || hypot(nx - s.hx, ny - s.hy) > (s.range ?? 5)) return false; s.x = nx; s.y = ny; s.z += (z - s.z) * min(1, dt * 14); s.ang = atan2(ay, ax); return true; };
    if (s.state === 'roam') { s.wait -= dt; if (s.wait < 0) { s.wait = 0.8 + Math.random() * 1.6; const a = Math.random() * PI * 2; s.dirn = Math.random() < 0.65 ? [cos(a), sin(a)] : null; } if (s.dirn && !go(s.dirn[0], s.dirn[1], 1.1)) s.dirn = [-s.dirn[0], -s.dirn[1]]; if (d < 3.6 && abs(h.z - s.z) < 1.2 && this.quiet <= 0) { s.state = 'spot'; s.wait = 0.42; s.ang = atan2(dy, dx); this.g.audio.sfx('spot'); } }
    else if (s.state === 'spot') { s.wait -= dt; if (s.wait < 0) s.state = 'chase'; }
    else { if (d > 6 || hypot(s.x - s.hx, s.y - s.hy) > 6.5) { s.state = 'roam'; s.wait = 0; } else if (d > 0.1) go(dx / d, dy / d, s.fast ?? 2.9); }
    if (this.quiet > 0) return;
    if (d < 0.62 && abs(h.z - s.z) < 0.9) { const top = h.vz < 0 && h.z > s.z + 0.22; this.brawl(s, top); }
  }
  mat(x, y) { const p = this.plan; return x < 0 || y < 0 || x >= p.W || y >= p.H ? null : p.mat[floor(y) * p.W + floor(x)]; }
  brawl(s, first) {
    const f = this; s.state = 'roam';
    this.run((function* () { const r = yield* f.w.fight(s.group, { first, up: s.up ?? 0 }); if (r === 'win') s.gone = true; else s.daze = 3; f.quiet = 1.2; })());
  }
  walk(dt, inp) {
    const h = this.hero, g = this.g; if (this.quiet > 0) this.quiet -= dt;
    if (inp.hit.menu || (inp.hit.back && h.ground)) { g.audio.sfx('open'); g.menu(); return; }
    if (inp.hit.chat && h.ground) { this.chat(); return; }
    // The stick is screen directions; the floor runs at a slant to them.
    const sx = inp.dx, sy = inp.dy, l = hypot(sx, sy); let mx = (sx * 0.5 + sy) , my = (-sx * 0.5 + sy);
    { const q = hypot(mx, my); if (l > 0.05) { mx = mx / q * min(1, l); my = my / q * min(1, l); } else mx = my = 0; }
    if (inp.tap && !inp.touch) this.poke(inp.tap);
    if (this.goal && !l) { const dx = this.goal[0] - h.x, dy = this.goal[1] - h.y, d = hypot(dx, dy); const G2 = this.goal, who = G2[3]; if (who && !who.gone && h.ground && this.near() === who) { this.goal = null; this.use(who); return; } if (d < 0.12 || (G2[2] -= dt) < 0) this.goal = null; else { mx = dx / d; my = dy / d; } } else if (l) this.goal = null; const x0 = h.x, y0 = h.y;
    const slip = isLiquid(this.mat(h.x, h.y)); void slip;
    if (h.swing > 0) { h.swing -= dt; if (h.ground) mx = my = 0; }
    const moving = hypot(mx, my) > 0.05, v = WALK; if (moving) h.ang = atan2(my, mx);
    const tx = mx * v, ty = my * v, k = h.ground ? 1 : min(1, dt * 11); h.vx += (tx - h.vx) * k; h.vy += (ty - h.vy) * k;
    const nx = h.x + h.vx * dt, ny = h.y + h.vy * dt; if (!this.blocked(nx, h.y, h.z, !h.ground)) h.x = nx; else if (!h.vy && !this.blocked(h.x, h.y + 0.05, h.z)) { /* slide past corners */ } if (!this.blocked(h.x, ny, h.z, !h.ground)) h.y = ny;
    // Walking to a click: hop when something is in the way, and give up if hopping does not help.
    if (this.goal && h.ground) { if (hypot(h.x - x0, h.y - y0) < v * dt * 0.4) { h.stuck = (h.stuck ?? 0) + dt; if (h.stuck > 0.1) { h.stuck = 0; h.tries = (h.tries ?? 0) + 1; if (h.tries > 3) { this.goal = null; h.tries = 0; } else { h.want = 0.12; h.high = true; } } } else { h.stuck = 0; if (hypot(h.x - x0, h.y - y0) > v * dt * 0.9 && (h.easy = (h.easy ?? 0) + dt) > 0.4) h.tries = h.easy = 0; } }
    this.on = null; const f = this.floor(h.x, h.y, h.z, 0.16), on = this.on;
    if (h.ground) {
      if (f < h.z - 0.32) { h.ground = false; h.vz = 0; h.late = 0.09; } else { h.z = f > h.z ? min(f, h.z + dt * 7) : f; this.stand = on; if (!on && !isLiquid(this.mat(h.x, h.y)) && f > VOID && tile(this.plan, h.x + 0.3, h.y) >= f - 0.1 && tile(this.plan, h.x - 0.3, h.y) >= f - 0.1 && tile(this.plan, h.x, h.y + 0.3) >= f - 0.1 && tile(this.plan, h.x, h.y - 0.3) >= f - 0.1) h.safe = [h.x, h.y, f]; }
    }
    if (h.late > 0) h.late -= dt; if (inp.hit.b) h.want = 0.12; else if (h.want > 0) h.want -= dt;
    if (h.want > 0 && (h.ground || h.late > 0) && h.swing <= 0) { h.vz = JUMP; h.ground = false; h.want = h.late = 0; this.stand = null; g.audio.sfx('jump'); }
    if (!h.ground) {
      if (h.vz > 3 && !inp.down.b && !h.high) h.vz -= dt * 22; h.vz -= G * dt; const z = h.z + h.vz * dt;
      if (h.vz <= 0 && f > VOID && z <= f) {
        h.z = f; if (on?.t === 'jelly') { h.vz = on.power ?? 12.4; on.squash = 0.5; g.audio.sfx('boing'); } else { h.ground = true; h.high = false; h.vz = 0; this.stand = on; if (h.z < 90) { g.audio.sfx('land'); this.puff(h.x, h.y, h.z, 3); } if (!on && isLiquid(this.mat(h.x, h.y)) && abs(f - tile(this.plan, h.x, h.y)) < 0.05) this.dunk(); }
      } else h.z = z;
      if (h.z < -7) this.dunk(true);
    } else if (!this.stand && isLiquid(this.mat(h.x, h.y)) && h.z <= tile(this.plan, h.x, h.y) + 0.02) this.dunk();
    h.pt += dt; h.pose = h.swing > 0 ? (h.swing > 0.24 ? 'windup' : 'strike') : !h.ground ? (h.vz > 0 ? 'jump' : 'fall') : moving ? 'walk' : 'idle';
    if (h.pose === 'walk') { const b = floor(h.pt * 4.4); if (b !== h.step) { h.step = b; g.audio.sfx(FEET[this.mat(h.x, h.y)] || 'step', 0.5); } }
    if (inp.hit.a && h.swing <= 0) { const t = this.near(); if (t && h.ground) this.use(t); else if (h.ground) this.stamp(); }
    if (h.swing > 0 && h.swing < 0.22 && !h.hitDone) { h.hitDone = true; this.smack(); }
    // What you walk into.
    for (const s of this.things) {
      if (s.gone) continue; const d = hypot(s.x - h.x, s.y - h.y), dz = abs(s.z - h.z);
      if (s.t === 'penny' && d < 0.55 && dz < 1.1) { s.gone = true; g.s.flags[s.id] = 1; g.s.pennies += s.n ?? 1; g.audio.sfx('penny'); this.sparkle(s.x, s.y, s.z + 0.3, 0xf0c040); }
      if (s.t === 'loose' && d < 0.6 && dz < 1.1) { s.gone = true; g.s.flags[s.id] = 1; this.run(story.foundPage(this.w, g.s)); return; }
      if (s.t === 'trig' && !g.s.flags[s.id] && this.at[s.at].some(c => c[0] === floor(h.x) && c[1] === floor(h.y)) && (s.air || h.ground)) { if (s.once !== 0) g.s.flags[s.id] = 1; else if (this.stay.has(s.id)) continue; else this.stay.add(s.id); this.run(s.run(this.w, g.s)); return; }
      if (s.t === 'trig' && s.once === 0 && this.stay.has(s.id) && !this.at[s.at].some(c => c[0] === floor(h.x) && c[1] === floor(h.y))) this.stay.delete(s.id);
    }
    const e = this.exits(h.x, h.y); if (e && !this.stay.has('exit')) this.leave(e); else if (!e) this.stay.delete('exit');
  }
  leave(e) {
    if (e.ok) { const r = e.ok(this.g.s.flags, this.g.s); if (r !== true) { this.stay.add('exit'); this.run(r(this.w, this.g.s)); return; } }
    this.g.audio.sfx('door'); this.go(e.to, e.mark, e.face);
  }
  go(to, mark, face) { const f = this; this.gone = true; this.co = (function* () { yield* tween(0.28, k => { f.black = k; }); if (to === 'map') f.g.map(mark); else f.g.enter(to, mark, face); })(); }
  dunk(fell) {
    const h = this.hero, g = this.g; g.audio.sfx(fell ? 'fall' : 'splash'); if (!fell) for (let i = 0; i < 14; i++) this.parts.push({ x: h.x, y: h.y, z: h.z, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, vz: 3 + Math.random() * 3, t: 0, life: 0.6, c: 0xffffff, r: 2 });
    const f = this; this.run((function* () { h.hidden = true; yield* wait(0.35); [h.x, h.y, h.z] = h.safe; h.vx = h.vy = h.vz = 0; h.ground = true; f.stand = null; f.trail = []; for (const p of f.pals) { p.x = h.x; p.y = h.y; p.z = h.z; } h.hidden = false; h.hurt = 0.8; const s = g.s; s.hp.wren = max(1, s.hp.wren - 2); g.audio.sfx('hurt'); yield* wait(0.2); })());
  }
  near() {
    const h = this.hero; let best = null, bd = 9;
    for (const s of this.things) { if (s.gone || !(s.t === 'npc' && (s.say || s.shop) || s.t === 'sign' || s.t === 'chair' || (s.t === 'box' && !s.open) || s.t === 'look' || s.t === 'tab') || (s.if && !s.if(this.g.s.flags))) continue; const dx = s.x - h.x, dy = s.y - h.y, d = hypot(dx, dy) - (s.r ?? 0.3) + 0.3, dz = abs(s.z - h.z); if (dz > 1.3 || d > (s.reach ?? 1.25)) continue; const a = cos(atan2(dy, dx) - h.ang), e = d - a * 0.35; if ((a > 0.1 || d < 0.75) && e < bd) { bd = e; best = s; } }
    return best;
  }
  use(s) {
    const h = this.hero, g = this.g; h.ang = atan2(s.y - h.y, s.x - h.x); h.pose = 'idle'; h.vx = h.vy = 0;
    if (s.t === 'box') { this.open(s); return; }
    if (s.t === 'tab') { this.pull(s); return; }
    if (s.t === 'chair') { this.run(story.chair(this.w, g.s, s)); return; }
    if (s.t === 'sign' || s.t === 'look') { this.run(typeof s.say === 'string' ? this.w.talk(s.say) : s.say(this.w, g.s, s)); return; }
    const was = s.ang; if (s.turn !== 0) s.ang = atan2(h.y - s.y, h.x - s.x); s.goal = null; s.pose = s.keep ? s.pose : 'idle';
    const f = this; this.run((function* () { yield* s.shop && !s.say ? story.shop(f.w, g.s, s) : typeof s.say === 'string' ? f.w.talk(s.say) : s.say(f.w, g.s, s); if (s.turn !== 0 && !s.roam && !s.gone) s.ang = was; })());
  }
  open(s) { const g = this.g, f = this; s.open = true; s.squash = 0.4; g.s.flags[s.id] = 1; g.audio.sfx('box'); this.sparkle(s.x, s.y, s.z + 0.8, 0xffe08a, 10); this.run((function* () { yield* wait(0.25); if (s.pennies) { g.s.pennies += s.pennies; yield* f.w.got(null, s.pennies); } else yield* f.w.gift(s.give, s.n ?? 1); })()); }
  pull(s) { const g = this.g, f = this, k = s.flag ?? this.id + ':alt'; g.audio.sfx('tab'); g.s.flags[k] = g.s.flags[k] ? 0 : 1; if (!s.flag) this.run((function* () { yield* wait(0.2); f.turn(g.s.flags[k]); f.shake = 0.6; g.audio.sfx('fold'); yield* wait(0.55); })()); }
  /** Swap the room for its other self: the tide, or a page turning. */
  turn(on) {
    if (on === this.alt) return; this.alt = on; this.fade = 1; const up = q => { const z = tile(this.plan, q.x, q.y); if (z !== VOID && (q.z < z || (q.ground !== undefined && q.ground && !this.stand))) q.z = max(q.z, z); };
    const h = this.hero; if (tile(this.plan, h.x, h.y) > h.z) { h.z = tile(this.plan, h.x, h.y); h.ground = true; h.vz = 0; } for (const p of this.pals) up(p);
    for (const s of this.things) if (s.t !== 'slab' && s.at !== undefined && !s.fixed) { s.z = s.z === s.hz || abs(s.z - s.hz) < 0.6 ? this.floor(s.x, s.y, 50, 0) : s.z; if (s.t === 'box' || s.t === 'crate' || s.t === 'jelly') s.z = tile(this.plan, s.x, s.y); s.hz = s.z; }
  }
  stamp() { const h = this.hero; h.swing = 0.42; h.hitDone = false; this.g.audio.sfx('swing'); }
  smack() {
    const h = this.hero, x = h.x + cos(h.ang) * 0.7, y = h.y + sin(h.ang) * 0.7, g = this.g; let hit = false;
    for (const s of this.things) { if (s.gone || hypot(s.x - x, s.y - y) > 0.85 || abs(s.z - h.z) > 1) continue; if (s.t === 'foe' && this.quiet <= 0) { this.brawl(s, true); return; } if (s.t === 'crate') { s.gone = true; g.audio.sfx('crack'); for (let i = 0; i < 10; i++) this.parts.push({ x: s.x, y: s.y, z: s.z + 0.4, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, vz: 2 + Math.random() * 3, t: 0, life: 0.7, c: 0xb88850, r: 2 }); const n = 1 + floor(Math.random() * 3); if (s.once) g.s.flags[s.id] = 1; g.s.pennies += n; g.audio.sfx('penny'); this.float('+' + n + 'p', s.x, s.y, s.z + 0.8, 0xffe08a); hit = true; } if (s.t === 'box' && !s.open) { this.open(s); return; } if (s.t === 'tab') { this.pull(s); return; } if (s.t === 'npc' && s.say && !hit) { this.use(s); return; } }
    if (!hit) { const z = this.floor(x, y, h.z, 0); if (abs(z - h.z) < 0.1 && !isLiquid(this.mat(x, y))) { this.decals.push({ x, y, z, t: 0, a: h.ang }); if (this.decals.length > 8) this.decals.shift(); g.audio.sfx('stamp', 0.7); this.shake = max(this.shake, 0.15); } }
  }
  /** Click to walk, or to use a thing. */
  poke([X, Y]) {
    const p = this.pic, h = this.hero, v = this.view; if (!v) return; const u = (X - v.ox) / (HW * 2), w = (Y - v.oy + h.z * p.zs) / HW, x = (u * 2 + w) / 2, y = (w - u * 2) / 2;
    let best = null, bd = 0.9; for (const s of this.things) { if (s.gone || !['npc', 'box', 'chair', 'sign', 'look', 'tab'].includes(s.t)) continue; const a = v.at(s.x, s.y, s.z + 0.5), d = hypot(a[0] - X, a[1] - Y) / 26; if (d < bd) { bd = d; best = s; } }
    if (best && best === this.near()) { this.use(best); return; } h.tries = h.stuck = 0; this.goal = best ? [best.x, best.y, 6, best] : [x, y, 6];
  }

  // ---------------------------------------------------------------- followers and the eye
  follow(dt) {
    const h = this.hero; if (this.scene && this.staged) { for (const p of this.pals) p.pt += dt; return; }
    const l = this.trail[0]; if (!l || hypot(l.x - h.x, l.y - h.y) + abs(l.z - h.z) > 0.02) this.trail.unshift({ x: h.x, y: h.y, z: h.z, ang: h.ang, pose: h.pose === 'windup' || h.pose === 'strike' ? 'idle' : h.pose }); if (this.trail.length > 60) this.trail.length = 60;
    this.pals.forEach((p, i) => { p.pt += dt; const q = this.trail[min(this.trail.length - 1, 13 + i * 13)]; const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = hypot(dx, dy, dz); const k = d > 3 ? 1 : min(1, 0.16 / max(d, 0.001) + 0.1); p.x += dx * k; p.y += dy * k; p.z += dz * k; if (d > 0.03) { p.ang = atan2(dy, dx); p.pose = abs(dz) > 0.05 ? 'jump' : 'walk'; } else { p.pose = 'idle'; } });
  }
  look(dt) {
    const h = this.hero, p = this.pic, f = this.lockCam ?? h, X = p.ox + (f.x - f.y) * p.hw, Y = p.oy + (f.x + f.y) * p.hw / 2 - ((f === h ? (h.ground ? h.z : h.camz ?? h.z) : f.z ?? 0) + 0.7) * p.zs; if (h.ground) h.camz = h.z; else if (h.z < (h.camz ?? 0)) h.camz = h.z; const c = this.cam;
    if (!c) this.cam = [X, Y]; else { const k = 1 - Math.pow(this.lockCam ? 0.03 : 0.0009, dt); c[0] += (X - c[0]) * k; c[1] += (Y - c[1]) * k; }
  }
  puff(x, y, z, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; this.parts.push({ x: x + cos(a) * 0.15, y: y + sin(a) * 0.15, z: z + 0.05, vx: cos(a) * 0.9, vy: sin(a) * 0.9, vz: 0.6, g: 0.4, t: 0, life: 0.35, c: 0xf4ecdc, r: 2 }); } }
  sparkle(x, y, z, c, n = 6) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; this.parts.push({ x, y, z, vx: cos(a) * 1.2, vy: sin(a) * 1.2, vz: 1.5 + Math.random() * 2, g: 5, t: 0, life: 0.55, c, r: 1 }); } }
  float(text, x, y, z, c) { this.parts.push({ x, y, z, vx: 0, vy: 0, vz: 0.9, g: 0, t: 0, life: 0.9, c, text }); }

  draw(scr) {
    if (!this.cam) this.look(0); const g = this.g, def = this.def, sh = this.shake && g.s.opts.shake ? this.shake * 4 : 0, lift = this.talk && scr.h > scr.w ? 40 : this.talk ? 26 : 0; this.lift = (this.lift ?? 0) + (lift - (this.lift ?? 0)) * 0.12;
    const cx = this.cam[0] + (Math.random() - 0.5) * sh, cy = this.cam[1] + (Math.random() - 0.5) * sh + this.lift, main = this.alt ? this.pic2 : this.pic;
    const sky = def.sky ?? [0x1c1830, 0x120e1e], S = k => col(mix(sky[0], sky[1], Math.floor(k * 30) / 30));
    if (this.fade > 0 && this.pic2) { const o = this.alt ? this.pic : this.pic2; scr.room(o, cx, cy, this.t, S); const a = scr.px.slice(); scr.room(main, cx, cy, this.t, S); const line = scr.h * (1 - this.fade); for (let y = floor(line); y < scr.h; y++) scr.px.set(a.subarray(y * scr.w, (y + 1) * scr.w), y * scr.w); if (line < scr.h) scr.rect(0, line, scr.w, 2, 0xffffff, 0.6); }
    else scr.room(main, cx, cy, this.t, S);
    backdrop(scr, this.id, cx, cy, this.t, g.s.flags);
    this.view = { ox: main.ox - scr.x0, oy: main.oy - scr.y0, at: (x, y, z) => scr.at(x, y, z) };
    const lit = (x, y, z) => def.amb || def.lamps ? lightAt(def, x, y, z + 0.6, [0, 0, 0]) : null;
    if (def.weather === 'rain') this.rain(scr); if (def.weather === 'pages') this.drift(scr);
    for (const d of this.decals) { const [X, Y] = scr.at(d.x, d.y, d.z), a = min(1, (6 - d.t) / 2) * 0.8; scr.hoop(X, Y, 11, 6, 0xc8443a, a, 1.3); scr.mid('DUE', X, Y - 3, 0xc8443a, { a }); }
    const h = this.hero;
    for (const c of this.wild ?? []) { if (!c.up) scr.shadow(c.x, c.y, c.z, 0.1); scr.figure(critter(c.kind, { t: c.t, act: c.act, fly: c.go > 0 || !!c.up }, c.ang, HW), c.x, c.y, c.z, { mul: lit(c.x, c.y, c.z), alpha: c.up > 1.4 ? max(0, 1 - (c.up - 1.4) / 0.8) : 1 }); }
    for (const s of this.things) {
      if (s.gone) continue; const m = lit(s.x, s.y, s.z);
      if (s.t === 'npc') { if (s.bare) continue; if (s.foe) { scr.shadow(s.x, s.y, s.z, 0.5); scr.figure(beast(s.foe, { t: s.pt * 0.5, act: s.act ?? 0, x: s.x2 }, s.ang, HW, s.size ?? 1), s.x, s.y, s.z + (s.up ?? 0), { mul: m }); continue; } scr.shadow(s.x, s.y, s.z, s.who === 'vellum' ? 0.55 : 0.28); const talk = this.talk?.who === s.who && this.talk.busy; scr.figure(person(s.who, talk && s.pose === 'idle' ? 'talk' : s.pose, s.pose === 'walk' ? s.pt * 2.2 : talk ? s.pt * 1.5 : s.pt * 0.5, s.ang, HW, s.mood), s.x, s.y, s.z, { mul: m }); }
      else if (s.t === 'foe') { const up = s.state === 'spot' ? abs(sin(s.wait * 7.5)) * 0.35 : 0; scr.shadow(s.x, s.y, s.z, 0.3); scr.figure(beast(FOE[s.group[0]].art ?? s.group[0], { t: s.pt * (s.state === 'chase' ? 1.8 : 0.8), act: s.state === 'chase' ? 0.6 : 0 }, s.ang, HW, 1), s.x, s.y, s.z + up, { mul: m, alpha: s.daze > 0 && floor(s.pt * 10) % 2 ? 0.4 : 1 }); if (s.state === 'spot') { const [X, Y] = scr.at(s.x, s.y, s.z + 1.5); scr.mid('!', X, Y - 6, 0xffe060, { k: 2, edge: 0x2a1a30 }); } }
      else if (s.t === 'box') { scr.figure(mover('dropbox', 0, { open: s.open ? 1 : 0, c: s.c }, s.ang, HW), s.x, s.y, s.z + (s.squash ?? 0) * 0.4, { mul: m }); }
      else if (s.t === 'crate') scr.figure(mover('crate', 0, null, 0, HW), s.x, s.y, s.z, { mul: m });
      else if (s.t === 'loose' || s.show === 'loose') { scr.shadow(s.x, s.y, s.z, 0.16); scr.figure(mover('loose', s.pt * 0.35, null, 0, HW, 16), s.x, s.y, s.z); }
      else if (s.t === 'penny') { scr.shadow(s.x, s.y, s.z, 0.1); scr.figure(mover('penny', s.pt * 0.6, null, 0, HW, 12), s.x, s.y, s.z); }
      else if (s.t === 'jelly') scr.figure(mover('jelly', s.pt * 0.8, s.squash ? { squash: Math.round(s.squash * 6) / 6, c: s.c } : s.c ? { c: s.c } : null, 0, HW, 8), s.x, s.y, s.z, { mul: m });
      else if (s.t === 'slab') scr.figure(mover('slab', 0, { w: s.w, d: s.d, kind: s.kind, c: s.c }, 0, HW, 1), s.x, s.y, s.z, { mul: m });
      else if (s.t === 'tab') scr.figure(mover('tab', 0, { on: g.s.flags[s.flag ?? this.id + ':alt'] ? 1 : 0, c: s.c }, s.ang, HW, 1), s.x, s.y, s.z, { mul: m });
      else if (s.t === 'chair') { scr.figure(this.chairPic ??= mover0('chair', HW), s.x, s.y, s.z, { mul: m }); }
    }
    const men = [...this.pals.slice().reverse(), h];
    for (const p of men) {
      if (p.hidden) continue; if (p !== h && !this.staged && hypot(p.x - h.x, p.y - h.y) < 0.16 && abs(p.z - h.z) < 0.3) continue;
      const f = p === h && !h.ground ? this.floor(p.x, p.y, p.z, 0.1) : this.floor(p.x, p.y, p.z + 0.1, 0.05), t = p.pose === 'walk' ? p.pt * 2.2 : p.pose === 'windup' ? 1 - (h.swing - 0.24) / 0.18 : p.pose === 'strike' ? 1 - h.swing / 0.24 : p.pt * 0.5;
      if (f > VOID) scr.shadow(p.x, p.y, f, 0.28); const talk = this.talk?.who === p.who && this.talk.busy && p.pose === 'idle'; if (p.hurt > 0) p.hurt -= 1 / 60;
      scr.figure(person(p.who, talk ? 'talk' : p.pose, talk ? p.pt * 1.5 : t, p.ang, HW, p.mood ?? 'ok'), p.x, p.y, p.z, { ghost: 1, mul: lit(p.x, p.y, p.z), alpha: p.hurt > 0 && floor(p.hurt * 14) % 2 ? 0.35 : 1 });
    }
    if (this.bolt > 0 && g.s.opts.shake) scr.rect(0, 0, scr.w, scr.h, 0xd8e0ff, 0.22 * this.bolt * 2);
    if (def.dark) this.gloom(scr, def.dark, men);
    inTheAir(scr, this.id, this.plan, this.t, def);
    for (const p of this.parts) { const [X, Y] = scr.at(p.x, p.y, p.z); if (p.text) scr.mid(p.text, X, Y - 8, p.c, { edge: 0x241a30, a: min(1, (p.life - p.t) * 4) }); else scr.rect(X - p.r / 2, Y - p.r / 2, p.r, p.r, p.c, min(1, (p.life - p.t) * 5)); }
    for (const s of [...this.things, ...men]) if (s.emote && !s.gone) { const [X, Y] = scr.at(s.x, s.y, s.z + (s.tall ?? 1.75)); const w = s.emote.length > 1 ? 18 : 12; scr.card(X - w / 2, Y - 16, w, 14); scr.mid(s.emote, X, Y - 13, s.emote === '!' ? 0xc8443a : 0x2a2438); }
    if (!this.scene && !this.talk) { const n = this.near(); if (n && h.ground && h.swing <= 0) { const [X, Y] = scr.at(n.x, n.y, n.z + (n.t === 'npc' ? n.tall ?? 1.75 : n.t === 'box' || n.t === 'tab' ? 1.15 : 1.3)), b = sin(this.t * 5) * 1.5; const w = { npc: 'Talk', box: 'Open', tab: 'Pull', chair: 'Read', sign: 'Look', look: 'Look' }[n.t]; const q = w.length * 5 + 10; scr.card(X - q / 2, Y - 14 + b, q, 14); scr.mid(w, X, Y - 11 + b, 0x2a2438); } }
    if (!this.scene && !this.talk) {
      for (const s of this.things) if (s.want && !s.gone && s !== this.near() && s.want(g.s.flags, g.s)) { const [X, Y] = scr.at(s.x, s.y, s.z + (s.tall ?? (s.t === 'npc' ? 1.75 : 1.5))), b = Math.round(sin(this.t * 3) * 1.5); scr.card(X - 5, Y - 15 + b, 11, 13, { c: 0xfffaf0, top: 0xe0a13a }); scr.rect(X - 2, Y - 8 + b, 5, 1, 0xa89a88); scr.rect(X - 2, Y - 6 + b, 3, 1, 0xa89a88); }
      const c = this.topic, p = c && this.pals.find(q => q.who === c.with[0]); if (p) { const [X, Y] = scr.at(p.x, p.y, p.z + 1.8), k = min(1, (this.t - this.topicAt) * 4), n = floor(this.t * 3) % 4; if (k > 0) { scr.card(X - 9, Y - 13 * k, 19, 11, { c: 0xfffaf0 }); for (let i = 0; i < 3; i++) scr.rect(X - 5 + i * 4, Y - 13 * k + (n === i ? 4 : 5), 2, 2, 0x2f8f86); } }
    }
    if (this.name > 0 && !this.talk && def.name) { const k = min(1, (3.2 - this.name) * 4, this.name * 3), w = def.name.length * 7 + 30, dy = scr.w < 380 ? 36 : 0; scr.card(scr.w / 2 - w / 2, -26 + k * (36 + dy), w, 20, { top: def.ink ?? 0xc8443a }); scr.mid(def.name, scr.w / 2, -26 + k * (36 + dy) + 7, 0x2a2438); }
    if (!this.scene && !this.talk) this.hud(scr);
    if (this.black > 0) scr.dim(min(1, this.black)); if (this.talk) this.talk.draw(scr);
  }
  hud(scr) {
    const s = this.g.s, inp = this.g.input; scr.card(6, 6, 74, 17); scr.text('Wren', 11, 11, 0x2a2438); scr.bar(37, 11, 38, 7, s.hp.wren / this.g.hpMax('wren'), 0x5aa860);
    scr.card(6, 25, 50, 15); scr.text(s.pennies + 'p', 12, 29, 0xa8702a); if (this.pals.length || s.lv > 1) { scr.card(58, 25, 40, 15); scr.text('Lv ' + s.lv, 63, 29, 0x2f6f78); }
    if (inp.touch && !this.g.over) { const B = inp.buttons(), b = (k, t, c) => { const [x, y, r] = B[k], on = inp.down[k]; scr.disc(x, y, r, 0x241a30, 0.35); scr.disc(x, y, r - 2, c, on ? 0.85 : 0.5); scr.mid(t, x, y - 4, 0xffffff, { edge: 0x241a30 }); }; if (B.chat) b('chat', '…', 0x2f8f86); b('a', this.near() ? 'Do' : 'Stamp', 0xc8443a); b('b', 'Hop', 0x2f8f86); b('menu', '=', 0x6a5a7a); const q = inp.stick; if (q) { scr.hoop(q.x, q.y, 26, 26, 0xffffff, 0.35, 2); scr.disc(q.x + q.dx * 18, q.y + q.dy * 18, 9, 0xffffff, 0.4); } }
    else { scr.right('Menu: M', scr.w - 8, 9, 0xffffff, { edge: 0x241a30, a: 0.8 }); if (this.topic) scr.right('Chat: Q', scr.w - 8, 21, 0xbff0e0, { edge: 0x241a30, a: 0.9 }); }
  }
  /** Lamps in the dark: whoever is carrying one, and whatever is glowing by itself. */
  gloom(scr, k, men) { const L = [], worn = this.g.s.team.slice(0, 3).some(w => this.g.s.gear[w]?.includes('nightlight')); for (const p of men) { const r = p === this.hero ? 74 + (worn ? 34 : 0) : p.who === 'tilda' ? 120 : 40; const [X, Y] = scr.at(p.x, p.y, p.z + 0.7); L.push([X, Y, r + sin(this.t * 3 + p.x) * 2]); } for (const [x, y, z, r] of this.def.lights ?? []) { const [X, Y] = scr.at(x, y, z); L.push([X, Y, r * 40]); } for (const s of this.things) if (!s.gone && (s.t === 'foe' || s.t === 'chair' || (s.t === 'box' && !s.open))) { const [X, Y] = scr.at(s.x, s.y, s.z + 0.5); if (X > -40 && Y > -40 && X < scr.w + 40 && Y < scr.h + 40) L.push([X, Y, s.t === 'foe' ? 24 : 34]); } scr.night(L, k); }
  rain(scr) { const t = this.t; for (let i = 0; i < 70; i++) { const x = (i * 97 + t * -60 + i * i * 13) % (scr.w + 40), y = (i * 53 + t * 420 + i * 31) % (scr.h + 30); const X = ((x % (scr.w + 40)) + scr.w + 40) % (scr.w + 40) - 20; scr.line(X, y - 9, X - 2, y, 0xb8c8e8, 0.4); } }
  drift(scr) { const t = this.t; for (let i = 0; i < 9; i++) { const x = ((i * 131 + t * (14 + i * 2)) % (scr.w + 60)) - 30, y = ((i * 71 + t * (9 + i) + sin(t + i) * 12) % (scr.h + 40)) - 20, s = mover('scrap', t * 0.3 + i * 0.13, null, 0, 16, 12); scr.pic(s, x, y); } }

  // ---------------------------------------------------------------- what scenes may ask
  run(co) { this.hero.vx = this.hero.vy = 0; if (this.hero.ground) this.hero.pose = 'idle'; this.goal = null; this.scene = co; }
  get w() { return this._w ??= stage(this); }
}
function mover0(kind, hw) { const s = drawnProp(kind, hw); return s; }
import { propArt } from '../world/room.js';
const drawnProp = (kind, hw) => propArt(kind, { turn: PI / 4 * 0 }, hw).pic;

/** The words a scene is written in. */
function stage(f) {
  const g = f.g;
  const find = who => who === 'wren' ? f.hero : f.pals.find(p => p.who === who) ?? f.things.find(s => s.who === who && !s.gone) ?? f.things.find(s => s.name === who && !s.gone);
  const w = {
    f, g, find,
    *talk(lines) { const t = f.talk = new Talk(g, lines, f); while (!t.done) yield; f.talk = null; return t.answer; },
    *say(who, text, mood) { yield* w.talk(`${who}${mood ? '.' + mood : ''}| ${text}`); },
    *ask(line, choices) { const t = f.talk = new Talk(g, line, f, choices); while (!t.done) yield; f.talk = null; return t.answer; },
    wait,  all,
    *fade(on, s = 0.4) { const a = f.black; yield* tween(s, k => { f.black = a + (Number(on) - a) * k; }); },
    face(who, to) { const q = find(who); if (!q) return; if (typeof to === 'string' && DIR[to] !== undefined && !find(to)) q.ang = DIR[to]; else if (typeof to === 'number') q.ang = to; else { const p = find(to); if (p) q.ang = atan2(p.y - q.y, p.x - q.x); } },
    pose(who, p, mood) { const q = find(who); if (q) { q.pose = p; q.pt = 0; if (mood) q.mood = mood; } },
    mood(who, m) { const q = find(who); if (q) q.mood = m; },
    emote(who, e) { const q = find(who); if (q) q.emote = e; },
    *react(who, e = '!', s = 0.7) { const q = find(who); if (!q) return; q.emote = e; g.audio.sfx(e === '!' ? 'spot' : 'pop'); const z = q.z; if (e === '!') yield* tween(0.22, k => { q.z = z + sin(k * PI) * 0.3; }); yield* wait(s); q.emote = null; },
    /** Walk somebody to a mark or a spot. */
    *walk(who, to, v = 3.4) { const q = find(who); if (!q) return; const [x, y] = f.spot(to), dx = x - q.x, dy = y - q.y, d = hypot(dx, dy); if (d < 0.05) return; q.ang = atan2(dy, dx); q.pose = 'walk'; const sx = q.x, sy = q.y; yield* tween(d / v, k => { q.x = sx + dx * k; q.y = sy + dy * k; const z = f.floor(q.x, q.y, q.z + 0.5, 0.05); if (z > VOID) q.z += (z - q.z) * 0.35; }); const z = f.floor(q.x, q.y, q.z + 0.5, 0.05); if (z > VOID) q.z = z; q.pose = 'idle'; },
    *hop(who, h = 0.6, s = 0.32, to) { const q = find(who); if (!q) return; const z = q.z, x = q.x, y = q.y, [tx, ty] = to ? f.spot(to) : [x, y], tz = to ? f.floor(tx, ty, 50) : z; q.pose = 'jump'; g.audio.sfx('jump', 0.6); yield* tween(s, k => { q.x = x + (tx - x) * k; q.y = y + (ty - y) * k; q.z = z + (tz - z) * k + sin(k * PI) * h; }); q.z = tz; q.pose = 'idle'; },
    /** Line everyone up around a spot: [[who, dx, dy, dir], ...] from the mark. */
    *gather(at, list) { const [x, y] = f.spot(at); f.staged = true; yield* all(...list.map(([who, dx, dy, dir]) => (function* () { yield* w.walk(who, [x + dx, y + dy], 4.2); if (dir) w.face(who, dir); })())); },
    free() { f.staged = false; f.trail = []; f.lockCam = null; for (const q of [f.hero, ...f.pals]) { q.emote = null; q.mood = 'ok'; q.pose = 'idle'; } },
    cam(at, z = 0) { if (!at) f.lockCam = null; else { const p = typeof at === 'string' && find(at); if (p) f.lockCam = p; else { const [x, y] = f.spot(at); f.lockCam = { x, y, z }; } } },
    /** Put someone in the room. */
    place(o) { const q = f.add({ t: 'npc', ...o }); return q; },
    remove(who) { const q = find(who); if (q) q.gone = true; },
    shake(n = 1) { f.shake = n; g.audio.sfx('rumble'); }, sfx: (n, v) => g.audio.sfx(n, v), tune: n => g.audio.play(n),
    flag(k, v = 1) { g.s.flags[k] = v; }, has: k => !!g.s.flags[k],
    *got(id, n) { const t = id ? thing(id) : null; g.audio.sfx('item'); yield* w.talk(`| ${t ? `${GEAR[id] ? 'Got the' : n > 1 ? `Got ${n} of` : 'Got'} [${t.name}]! ${t.text}` : `Got [${n} pennies]! Somebody will have been looking for those.`}`); },
    *gift(id, n = 1) { give(g.s, id, n); yield* w.got(id, n); },
    *fight(kinds, o = {}) { const r = yield* g.fight(kinds, { arena: f.def.arena, ...o }); f.quiet = 1; if (r !== 'lost') f.g.audio.play(typeof f.def.tune === 'function' ? f.def.tune(g.s) : f.def.tune); return r; },
    *join(who) { join(g.s, who); f.things = f.things.filter(s => { if (s.who === who && s.t === 'npc') { f.pals.push({ who, x: s.x, y: s.y, z: s.z, ang: s.ang, pose: 'idle', pt: 0, i: f.pals.length }); return false; } return true; }); if (g.s.team.length > 3) { /* the newest gets a turn at once */ const t = g.s.team; t.splice(t.indexOf(who), 1); t.splice(2, 0, who); } f.muster(); g.audio.jingle('join'); yield* w.talk(`| [${HEROES[who].full}] joins the party!${g.s.team.length > 3 ? '\nChange who comes along from the menu.' : ''}`); },
    heal() { healAll(g.s); g.audio.sfx('heal'); }, go(to, mark, face) { f.go(to, mark, face); }, turn(on) { f.turn(on); },
  };
  return w;
}
