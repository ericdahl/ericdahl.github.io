// A player made of arithmetic: finds its way, hops, talks and fights by pressing the same buttons a person would.
import { step, tap } from './driver.js';
import { VOID, tile } from '../src/world/room.js';
import { isLiquid } from '../src/art/ground.js';
import { SKILLS, ITEMS } from '../src/game/data.js';
import { skillsOf, stats } from '../src/game/rules.js';
const { hypot, abs, floor, min, max } = Math;

export class Bot {
  constructor(g, o = {}) { this.g = g; this.skill = o.skill ?? 0.8; this.pick = o.pick ?? {}; this.rng = o.seed ?? 5; this.log = o.log ?? (() => {}); this.on = o.on ?? (() => {}); this.stats = { fights: 0, lost: 0, turns: 0 }; }
  rnd() { this.rng = (this.rng * 1103515245 + 12345) & 0x7fffffff; return this.rng / 0x7fffffff; }
  aim(mx, my) { const l = hypot(mx, my); this.g.input.stick = l < 0.01 ? null : { id: -1, x: 0, y: 0, dx: (mx - my) / 1.42 / l, dy: (mx + my) / 2 / 1.42 / l * 1.42 }; if (this.g.input.stick) { const s = this.g.input.stick, sx = mx - my, sy = (mx + my) / 2, q = hypot(sx, sy); s.dx = sx / q; s.dy = sy / q; } }
  get f() { return this.g.field; }

  // ------------------------------------------------------------ scenes and fights
  /** Get through whatever is on screen until we may walk again. */
  settle(limit = 60 * 60 * 8) {
    const g = this.g; this.g.input.stick = null; let n = 0, calm = 0;
    while (n++ < limit) {
      if (g.battle && !g.battle.done) { calm = 0; this.fight(); continue; } if (g.over) { calm = 0; this.screen(); continue; } const f = g.field; if (!f) return;
      if (f.talk) { calm = 0; const t = f.talk; if (t.choices && t.last && t.n >= t.total) { const want = Object.entries(this.pick).find(([k]) => t.lines[t.i].text.includes(k)); t.sel = want ? (typeof want[1] === 'function' ? want[1](t) : want[1]) : 0; } if (n % 4 === 0) tap(g, 'a'); else step(g); continue; }
      if (f.scene || f.gone || f.co) { calm = 0; step(g); continue; } if (calm++ > 12) return; step(g);
    } throw new Error('stuck in a scene in ' + this.f?.id);
  }
  screen() { const g = this.g, o = g.over, k = o.constructor.name; if (k === 'Shop') { this.buy(o); return; } if (k === 'CountSheep') { const F = o.fence ?? 270, n = o.flock.filter(q => q.over === undefined && !q.oops && q.x < F + 30).sort((a, c) => c.x - a.x)[0]; if (o.over) { step(g, 60); tap(g, 'a'); } else if (n && !n.wolf && Math.abs(n.x + n.v / 60 - F) < n.v * (this.sheepEase ?? 0.05)) tap(g, 'a'); else step(g); return; } if (k === 'Shelving') { const b = o.books.filter(q => !q.in).sort((a, c) => c.x - a.x)[0]; if (o.over) { step(g, 50); tap(g, 'a'); return; } if (b && b.x + b.v / 60 >= (o.gap ?? 250) && this.rnd() < 0.93) tap(g, 'a'); else step(g); return; } if (k === 'Lost') { this.stats.lost++; step(g, 30); tap(g, 'a'); if (this.stats.lost > 60) throw new Error('losing for ever'); return; } if (k === 'Atlas') throw new Error('on the map'); step(g); if (o.t > 1 && k !== 'Credits') tap(g, 'a'); }
  buy(o) { const g = this.g, s = g.s; for (const [id, n] of [['stamp4', 1], ['stamp3', 1], ['stamp2', 1], ['cov4', 3], ['cov3', 3], ['cov2', 3], ['pin3', 1], ['pin2', 1], ['tea', 6], ['salts', 3], ['builders', 4]]) { const i = o.list.indexOf(id); if (i < 0) continue; const have = () => (s.items[id] ?? 0) + s.bag.filter(q => q === id).length + Object.values(s.gear).filter(q => q.includes(id)).length; for (let k = 0; k < n && have() < n; k++) { const before = s.pennies; o.i = i; tap(g, 'a'); if (s.pennies === before) break; } } this.dress(); tap(g, 'back'); step(g, 3); }
  dress() { const s = this.g.s; const D = this.gear ??= null; void D; for (const w of s.team) for (const slot of [0, 1, 2]) { const val = id => { if (!id) return 0; const q = GEAR[id]; return (q.pow ?? 0) + (q.wit ?? 0) * 0.7 + (q.def ?? 0) + (q.hp ?? 0) / 4 + (slot === 2 ? 3 : 0); }; const best = s.bag.filter(id => GEAR[id].slot === slot && (!GEAR[id].who || GEAR[id].who === w)).sort((a, b) => val(b) - val(a))[0]; if (best && val(best) > val(s.gear[w][slot])) wear(s, w, best, slot); } }
  fight() {
    const g = this.g, b = g.battle; this.stats.fights++; const names = b.foes.map(f => f.kind).join('+'); let n = 0, turns = 0; const plans = new WeakMap(); this.on('fight', b);
    while (g.battle === b && !b.done) {
      if (n++ > 60 * 60 * 25) throw new Error('endless fight: ' + names + ' ' + b.foes.map(f => f.hp) + ' ' + b.team.map(f => f.hp)); if (n % 240 === 60) this.on('mid', b);
      if (b.talk) { const t = b.talk; if (t.choices && t.last) { const w = Object.entries(this.pick).find(([k]) => t.lines[t.i].text.includes(k)); t.sel = w ? (typeof w[1] === 'function' ? w[1](t) : w[1]) : 0; } if (n % 4 === 0) tap(g, 'a'); else step(g); continue; }
      if (b.extra) { step(g, 24); const o = b; void o; tap(g, 'a'); continue; } if (b.result) { step(g, 30); tap(g, 'a'); continue; }
      if (b.bar) { const h = b.bar; if (h.stop === undefined) { const r = this.rnd(); h.stop = h.mark + (r < this.skill * 0.6 ? 0 : r < this.skill ? 0.07 : 0.2); } if (!h.on || h.f < h.stop) g.input.down.a = 1; else g.input.down.a = 0; step(g); continue; } g.input.down.a = 0;
      if (b.masher) { if (this.rnd() < 0.05 + this.skill * 0.12) tap(g, 'a'); else step(g); continue; }
      if (b.menu) { const m = b.menu; turns++; this.menu(b, m); continue; } if (b.target) { if (b.targets.some(t => t.side === 0)) { const w = b.targets.reduce((a, c) => c.hp / c.max < a.hp / a.max ? c : a); let k = 0; while (b.target && b.target !== w && k++ < 5) tap(g, 'right'); } else if (b.want) { let k = 0; const w = b.targets.includes(b.want) ? b.want : b.targets[0]; while (b.target && b.target !== w && k++ < 6) tap(g, 'right'); } tap(g, 'a'); continue; }
      const c = b.cues.find(q => q.q === undefined); if (c) { let p = plans.get(c); if (p === undefined) { const r = this.rnd(); p = r < this.skill * 0.55 ? 0 : r < this.skill ? (this.rnd() < 0.5 ? -0.09 : 0.09) : 9; plans.set(c, p); } if (p < 5 && b.clock + 1 / 60 >= c.t + p) { tap(g, 'a'); continue; } } step(g);
    }
    this.stats.turns += turns; this.log(`  fight ${names}: ${b.done}, ${turns} choices, ${Math.round(n / 60)} s, level ${g.s.lv}, health ${b.team.map(c => c.who + ' ' + Math.max(0, c.hp) + '/' + c.max).join(', ')}`); let k = 0; while (g.battle === b && b.done !== 'lost' && k++ < 200) step(g); this.on('after', b);
  }
  menu(b, m) {
    const g = this.g, s = g.s, L = m.list, c = m.o.who, low = b.alive(0).filter(q => q.hp / q.max < 0.42), down = b.team.filter(q => q.hp <= 0), foes = b.alive(1); step(g, 2); if (b.menu !== m) return; b.want = foes.find(f => f.kind === 'butler') ?? foes.reduce((a, q) => q.hp < a.hp ? q : a); if (b.boss && foes.length > 1 && foes[0].kind === 'kraken') b.want = foes[1];
    const top = !m.o.title; let i = 0; const at = k => L.findIndex(q => (q.k ?? q.t) === k && !q.off);
    if (top) {
      const sk = skillsOf(s, c.who).filter(k => SKILLS[k].ink <= s.ink), heal = sk.find(k => SKILLS[k].kind === 'heal'), it = down.length && s.items.salts ? 'salts' : low.length && ['fudge', 'builders', 'tea', 'pot'].find(k => s.items[k]); c.plan = null;
      if (at('final') >= 0 && foes.length) i = at('final'); else if (down.length && s.items.salts && at('item') >= 0) { i = at('item'); c.plan = 'salts'; } else if (low.length && heal && at('skill') >= 0) { i = at('skill'); c.plan = heal; } else if (low.length && it && at('item') >= 0) { i = at('item'); c.plan = it; }
      else { const atk = sk.filter(k => ['phys', 'wit'].includes(SKILLS[k].kind) && (SKILLS[k].to === 'foe' || foes.length > 1) && !(k === 'notice' && b.want.on.fee) && !(k === 'clue' && b.want.on.ear)); if (atk.length && this.rnd() < 0.55 && at('skill') >= 0) { i = at('skill'); c.plan = atk[floor(this.rnd() * atk.length)]; } else if (at('duet') >= 0 && this.rnd() < 0.6) { i = at('duet'); c.plan = '*'; } else i = at('hit') >= 0 ? at('hit') : at('skill') >= 0 && atk.length ? at('skill') : at('guard') >= 0 ? at('guard') : 0; if (L[i].k === 'skill' && !c.plan) c.plan = atk[0]; }
    } else { const name = SKILLS[c.plan]?.name ?? ITEMS[c.plan]?.name; i = c.plan === '*' ? (o => o.length ? o[floor(this.rnd() * o.length)] : -1)(L.map((q, j) => j).filter(j => !L[j].off)) : L.findIndex(q => q.t === name && !q.off); if (c.plan === '*') this.duets = (this.duets ?? new Set()).add(L[max(0, i)].t); if (i < 0) { tap(g, 'back'); step(g, 2); return; } }
    m.i = max(0, i); tap(g, 'a'); step(g, 2);
  }

  // ------------------------------------------------------------ getting about
  /** Spots we could stand on: tile middles, and anything flat on top of them. */
  graph() {
    const f = this.f, p = f.plan, key = f.id + f.alt + f.solids.length + f.things.filter(t => !t.gone && ['crate', 'box', 'npc'].includes(t.t)).length + JSON.stringify(f.things.filter(t => t.flag).map(t => f.g.s.flags[t.flag])); if (this.gkey === key) return this.G; this.gkey = key; const N = [], at = new Map(); const hide = f.things.filter(t => t.t === 'npc' || t.t === 'slab'); const slabs = hide.filter(t => t.t === 'slab'); f.things = f.things.filter(t => t.t !== 'slab');
    for (let y = 0; y < p.H * 2; y++) for (let x = 0; x < p.W * 2; x++) { const X = x / 2 + 0.25, Y = y / 2 + 0.25; let z = f.floor(X, Y, 50, 0.1); const t = tile(p, X, Y); const zs = [z]; if (t !== VOID && t !== z) zs.push(t); for (const q of zs) { if (q === VOID || (isLiquid(f.mat(X, Y)) && q <= t + 0.01)) continue; if (f.blocked(X, Y, q)) continue; const n = { x: X, y: Y, z: q, e: [], i: N.length }; N.push(n); const k = x + ',' + y; (at.get(k) ?? at.set(k, []).get(k)).push(n); } }
    f.things = [...f.things, ...slabs]; const S = slabs.map(s => ({ slab: s, e: [], i: 0 })); for (const s of S) { s.i = N.length; N.push(s); s.pts = []; const o = s.slab, t0 = f.t, keep = { ...o }; for (let k = 0; k < 24; k++) { f.t = k / 24 * (o.time ?? 4); if (o.flag) { s.pts.push([o.x, o.y, o.z]); break; } f.slab(o, 0); s.pts.push([o.x, o.y, o.z]); } f.t = t0; Object.assign(o, keep); }
    const clear = (a, b) => { const d = hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / 0.2), top = max(a.z, b.z); for (let i = 1; i < n; i++) { const k = i / n, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, z = max(a.z, b.z) + min(1.0, 1.5 - max(0, b.z - a.z)) * 0.6; if (f.blocked(x, y, z, true)) return false; } void top; return true; };
    for (const a of N) { if (a.slab) continue; const gx = floor(a.x * 2), gy = floor(a.y * 2); for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { if (!dx && !dy) continue; for (const b of at.get(`${gx + dx},${gy + dy}`) ?? []) { const d = hypot(b.x - a.x, b.y - a.y), up = b.z - a.z; if (abs(dx) <= 1 && abs(dy) <= 1 && up <= 0.3 && up > -0.35) { if (dx && dy) { if (f.blocked(a.x + dx / 2, a.y, a.z) || f.blocked(a.x, a.y + dy / 2, a.z)) continue; const q = f.floor(a.x + dx / 2, a.y, a.z, 0.05), r = f.floor(a.x, a.y + dy / 2, a.z, 0.05); if (abs(q - a.z) > 0.35 || abs(r - a.z) > 0.35) continue; } a.e.push([b, d, 0]); } else if (up <= 1.42 && up > -4 && d <= (up > 0.9 ? 1.6 : up > 0.3 ? 2.15 : 2.5) && clear(a, b)) a.e.push([b, d + 1.6 + (d > 2 ? 2 : 0), 1]); } } for (const s of S) if (s.pts.some(q => { const d = hypot(q[0] - a.x, q[1] - a.y) - min(s.slab.w, s.slab.d) * 0.5; return d < 1.9 && q[2] - a.z < 1.35 && q[2] - a.z > -3; })) { a.e.push([s, 5, 2]); } }
    for (const s of S) { for (const b of N) { if (b === s) continue; if (b.slab) { if (s.pts.some(q => b.pts.some(r => hypot(q[0] - r[0], q[1] - r[1]) < 2.3 && abs(r[2] - q[2]) < 1.2))) s.e.push([b, 7, 2]); continue; } if (s.pts.some(q => { const d = hypot(q[0] - b.x, q[1] - b.y); return d < 2.2 + s.slab.w * 0.4 && b.z - q[2] < 1.35 && b.z - q[2] > -4; })) s.e.push([b, 5, 3]); } }
    this.at = at; return this.G = N;
  }
  nearest(x, y, z) { let b = null, bd = 9; for (const n of this.graph()) { if (n.slab) continue; const d = hypot(n.x - x, n.y - y) + abs(n.z - z) * 1.5; if (d < bd) { bd = d; b = n; } } return b; }
  path(ok, from) {
    const N = this.graph(), h = this.f.hero, s = from ?? (this.f.stand?.t === 'slab' ? N.find(n => n.slab === this.f.stand) : this.nearest(h.x, h.y, h.z)); if (!s) return null; const D = new Float64Array(N.length).fill(1e9), P = new Array(N.length), open = [[0, s]]; D[s.i] = 0;
    while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i; const [d, n] = open[k]; open[k] = open[open.length - 1]; open.pop(); if (d > D[n.i]) continue; if (ok(n)) { const out = []; let q = n; while (P[q.i]) { out.unshift({ to: q, how: P[q.i][1], from: P[q.i][0] }); q = P[q.i][0]; } return out; } for (const [m, c, how] of n.e) if (d + c < D[m.i] - 1e-9) { if (this.bad?.has(n.i + '>' + m.i)) continue; if (!m.slab && !ok(m) && this.f.exits(m.x, m.y)) continue; D[m.i] = d + c; P[m.i] = [n, how]; open.push([D[m.i], m]); } } return null;
  }
  reach() { const s = this.nearest(this.f.hero.x, this.f.hero.y, this.f.hero.z), seen = new Set([s.i]), q = [s]; while (q.length) { const n = q.pop(); for (const [m] of n.e) if (!seen.has(m.i)) { seen.add(m.i); q.push(m); } } return seen; }
  /** Walk until done() says so. ok picks the node to head for. */
  go(ok, done, what) {
    const g = this.g; this.bad = new Set(); const room = this.f.id; let tries = 0;
    while (true) {
      if (g.battle || g.over || this.f?.scene || this.f?.talk || this.f?.gone) { if (g.over?.constructor.name === 'Atlas') return true; this.settleMaybe(); if (g.over?.constructor.name === 'Atlas') return true; if (!this.f || this.f.id !== room) return true; }
      if (done?.()) return true; if (tries++ > 90) { const h = this.f.hero; throw new Error(`cannot get to ${what} in ${room}, at ${h.x.toFixed(1)},${h.y.toFixed(1)},${h.z.toFixed(1)}`); }
      let p = this.path(ok); if (!p) { this.bad.clear(); p = this.path(ok); if (!p) { const h = this.f.hero; throw new Error(`no way to ${what} in ${room} from ${h.x.toFixed(1)},${h.y.toFixed(1)},${h.z.toFixed(1)}`); } } if (!p.length) { this.g.input.stick = null; step(g, 2); if (done && !done()) { step(g, 5); if (done()) return true; return false; } return true; }
      for (const s of p) { const r = this.hop(s); if (r === 'break') break; if (r === 'fail') { this.bad.add(s.from.i + '>' + s.to.i); break; } if (done?.()) return true; }
    }
  }
  settleMaybe() { const g = this.g; g.input.stick = null; if (this.f?.gone || this.f?.co) { let n = 0; while (this.f && (this.f.gone || this.f.co) && !g.over && n++ < 200) step(g); if (g.over?.constructor.name === 'Atlas') return; } this.settle(); }
  busy() { const g = this.g; return g.battle || g.over || !g.field || g.field.scene || g.field.talk || g.field.gone; }
  hop(s) {
    const g = this.g, f = this.f, h = f.hero, T = s.to; const pos = () => T.slab ? [T.slab.x, T.slab.y, T.slab.z] : [T.x, T.y, T.z]; let n = 0;
    if (s.how === 0) { while (n++ < 70) { if (this.busy() || this.f !== f) return 'break'; const dx = T.x - h.x, dy = T.y - h.y, d = hypot(dx, dy); if (d < 0.14) return 'ok'; this.aim(dx, dy); if (d < 0.3 && this.g.input.stick) { /* ease in */ } step(g); if (!h.ground && n > 3 && h.z < T.z - 0.5) return 'break'; } return 'fail'; }
    // A hop: wait for the moment if something moves, then hold the way there.
    if (s.how >= 2) { let w = 0; const S = T.slab ?? s.from.slab; while (w++ < 60 * 14) { if (this.busy() || this.f !== f) return 'break'; const [x, y, z] = pos(), from = s.from.slab ? 0 : 0; void from; const d = hypot(x - h.x, y - h.y) - (T.slab ? min(S.w, S.d) * 0.45 : 0), up = z - h.z; const vx = S.mx * 60, vy = S.my * 60, ahead = T.slab ? hypot(x + vx * 0.5 - h.x, y + vy * 0.5 - h.y) - min(S.w, S.d) * 0.45 : d; if (max(d, ahead) < (up > 0.8 ? 1.35 : up > 0.2 ? 1.75 : 2.0) && up < 1.3) break; if (s.from.slab) { const e = s.from.slab, ex = Math.max(-e.w * 0.5, min(e.w * 0.5, x - e.x)), ey = Math.max(-e.d * 0.5, min(e.d * 0.5, y - e.y)), ax = e.x + ex - h.x, ay = e.y + ey - h.y; if (hypot(ax, ay) > 0.12) this.aim(ax, ay); else g.input.stick = null; if (f.stand !== e && h.ground) return 'break'; } else g.input.stick = null; step(g); } if (w >= 60 * 14) return 'fail'; }
    if (!h.ground) { g.input.stick = null; for (let i = 0; i < 90 && !h.ground && !this.busy(); i++) step(g); return 'break'; } const [x0, y0] = pos(); this.aim(x0 - h.x, y0 - h.y); g.input.press('b'); step(g); n = 0;
    while (n++ < 110) { if (this.busy() || this.f !== f) { g.input.lift('b'); return 'break'; } const [x, y] = pos(), dx = x - h.x, dy = y - h.y, d = hypot(dx, dy); if (d > 0.12) this.aim(dx, dy); else g.input.stick = null; step(g); if (h.ground && n > 4) break; } g.input.lift('b'); g.input.stick = null; const [x, y, z] = pos(); return T.slab ? (f.stand === T.slab ? 'ok' : 'fail') : hypot(x - h.x, y - h.y) < 0.6 && abs(z - h.z) < 0.4 ? 'ok' : 'fail';
  }
  /** Go through a way out. */
  exit(to) { const f = this.f, e = f.def.exits.find(q => q.to === to); if (!e) throw new Error(`${f.id} has no way to ${to}`); const C = f.at[e.at]; let n = 0; while (this.f === f && n++ < 12) { this.go(q => !q.slab && C.some(c => floor(q.x) === c[0] && floor(q.y) === c[1]), () => this.f !== f, 'the way to ' + to); if (this.g.over?.constructor.name === 'Atlas') return; if (this.f === f) { step(this.g, 3); this.settleOr(); if (this.f === f && !this.busy()) { const h = f.hero, c = C[0]; this.aim(c[0] + 0.5 - h.x, c[1] + 0.5 - h.y); step(this.g, 14); this.g.input.stick = null; if (this.g.over?.constructor.name === 'Atlas') return; this.settleOr(); } } if (this.g.over?.constructor.name === 'Atlas') return; } if (this.f === f) throw new Error('would not leave ' + f.id + ' for ' + to); if (this.g.over?.constructor.name !== 'Atlas') this.settle(); this.log(this.f.id); }
  settleOr() { if (this.busy() || this.f?.co) this.settleMaybe(); }
  find(fn) { return this.f.things.find(t => !t.gone && fn(t)); }
  /** Walk up to something and press the button. */
  use(fn, what = 'it') { const t = typeof fn === 'function' ? this.find(fn) : fn; if (!t) throw new Error(`no ${what} in ${this.f.id}`); const g = this.g, f = this.f, h = f.hero; const R = (t.reach ?? 1.25) - 0.1 + max(0, (t.r ?? 0.3) - 0.3); let n = 0, acted = 0; while (n++ < 14) { this.go(q => !q.slab && hypot(q.x - t.x, q.y - t.y) < R - 0.1 && abs(q.z - t.z) < 1.25, () => f.near() === t && h.ground, what); if (this.f !== f || t.gone || t.open) break; this.aim(t.x - h.x, t.y - h.y); step(g, 2); g.input.stick = null; step(g, 3); if (this.busy()) { acted = 1; this.settleMaybe(); continue; } if (f.near() === t) { tap(g, 'a'); step(g, 2); if (this.busy() || t.open || t.t === 'tab') { this.settleOr(); return true; } } } if (n > 14 && !acted && this.f?.things.includes(t)) throw new Error(`could not use ${what} in ${this.f?.id}`); return t.open; }
  grab(t) { const f = this.f; this.go(q => q.slab ? false : hypot(q.x - t.x, q.y - t.y) < 0.45 && abs(q.z - t.z) < 0.9, () => t.gone || this.f !== f, t.t); this.settleOr(); return t.gone; }
}
import { GEAR } from '../src/game/data.js';
import { wear } from '../src/game/rules.js';
void stats;
