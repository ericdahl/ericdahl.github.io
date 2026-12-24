// The rules of a shift. No drawing, no sound, no clock: the page and the robot player both run this.
import { TOWERS, KINDS, STEP, POWERS } from '../data/towers.js';
import { FOES } from '../data/foes.js';
import { LEVELS, UNLOCK, TWISTS } from '../data/levels.js';
import { cable, spot, nearest, at } from './path.js';
import { roll, seedOf, plan, invent, tough, commonKinds, lanesOf, OPEN } from './waves.js';

export const DT = 1 / 30, W = 360, H = 480, REST = 13;
export const SHIFTS = {
  quiet: { name: 'Quiet shift', does: 'Weaker traffic. Good for a bus ride.', hp: 0.72 },
  normal: { name: 'Normal shift', does: 'As it was meant to be.', hp: 1 },
  storm: { name: 'Storm shift', does: 'Tougher traffic, for people who read the manual.', hp: 1.28 },
};
const maps = new Map();
export function mapOf(level) {
  if (!maps.has(level)) { const L = LEVELS[level]; maps.set(level, { cables: L.routes.map(r => cable(r)), pads: L.pads.map(at) }); }
  return maps.get(level);
}
const P = (S, k) => S.perks[k] || 0;

// mode: 'story', 'endless' or 'daily'
export function begin({ level = 0, mode = 'story', shift = 'normal', perks = {}, seed = 1, twists = [], open = null } = {}) {
  const L = LEVELS[level];
  const S = {
    v: 1, level, mode, shift, perks: { ...perks }, twists: [...twists], rng: seedOf(`${seed}/${level}/${mode}`), t: 0, phase: 'ready', wave: -1, waves: mode === 'story' ? L.waves.length : Infinity,
    cr: 0, up: 100, next: 0, queue: [], towers: [], foes: [], shots: [], suds: [], ids: 1, learn: 0, auto: 0, wait: { null: 0, auto: 0 }, cuts: 0,
    open: open || Object.keys(UNLOCK).filter(k => mode !== 'story' || UNLOCK[k] <= level),
    leaks: {}, sum: { dropped: 0, served: 0, cached: 0, lost: 0, built: 0, earned: 0, freed: 0, early: 0 }, ev: [],
  };
  S.cr = Math.round((twists.includes('thrift') ? 0.75 : 1) * L.start) + [0, 25, 50, 80][P(S, 'budget')];
  if (mode !== 'story') S.cr += 60;
  foresee(S);
  return S;
}
const strength = S => (S.mode === 'story' ? LEVELS[S.level] : { ...LEVELS[S.level], ...OPEN, users: 1.2 });
// Decide the next wave now, so it can be shown before it comes.
function foresee(S) {
  const w = S.wave + 1, L = strength(S); if (w >= S.waves) { S.plan = null; return; }
  const text = S.mode === 'story' ? L.waves[w] : invent(S, w, commonKinds.filter(k => S.open.includes('sniffer') || k !== 'trojan'));
  S.plan = plan(S, L, w, text); S.plan.lanes = lanesOf(L, w);
}
const say = (S, k, o) => { if (S.ev.length < 400) S.ev.push({ k, ...o }); };

// ---- Prices and numbers -------------------------------------------------------------------------------------------
export function price(S, k) {
  let c = TOWERS[k].cost; if ((k === 'limiter' || k === 'balancer') && P(S, k) >= 3) c *= 0.8;
  const same = S.towers.filter(t => t.k === k).length; // each copy costs more, so a mix is worth having
  return Math.round(c * (1 + 0.16 * same) * (S.twists.includes('cheap') ? 0.75 : 1) / 5) * 5;
}
export const upPrice = (S, t) => (t.br ? 0 : Math.round(TOWERS[t.k].cost * STEP[t.lv === 3 ? 3 : t.lv] * (S.twists.includes('cheap') ? 1.15 : 1) / 5) * 5);
export const worth = (S, t) => (S.t - t.born < 5 || S.phase === 'ready' ? t.spent : Math.floor(t.spent * 0.75));
export const base = t => (t.br ? TOWERS[t.k][t.br] : TOWERS[t.k].lv[t.lv - 1]);

export function numbers(S, t) {
  const b = base(t), p = P(S, t.k), n = { ...b }; let far = 1, haste = 1;
  if (n.dmg) n.dmg *= [1, 1.08, 1.16, 1.16][['firewall', 'scrubber', 'sniffer'].includes(t.k) ? p : 0];
  if (t.k === 'firewall' && p >= 3) far *= 1.1; if (t.k === 'limiter' && p >= 1) far *= 1.1; if (t.k === 'balancer' && p >= 1) far *= 1.1; if (t.k === 'cache' && p >= 3) far *= 1.15;
  if (t.k === 'limiter' && p >= 2) n.slow += 0.05; if (t.k === 'balancer' && p >= 2) n.haste += 0.06; if (t.k === 'cache') n.bonus += p; if (n.splash && p >= 3) n.splash *= 1.15;
  if (t.k === 'honeypot') { n.many += Math.min(2, p); if (p >= 3) n.every *= 0.85; }
  if (S.twists.includes('fog')) far *= 0.85;
  n.reach0 = n.range * far;
  if (t.k !== 'balancer') for (const o of S.towers) if (o.k === 'balancer' && !o.off) {
    const q = base(o), r = q.range * (P(S, 'balancer') >= 1 ? 1.1 : 1) * (S.twists.includes('fog') ? 0.85 : 1);
    if (Math.hypot(o.x - t.x, o.y - t.y) <= r) { haste = Math.max(haste, 1 + q.haste + (P(S, 'balancer') >= 2 ? 0.06 : 0)); if (q.guard) { n.guard = true; n.wide = q.reach; } }
  }
  n.range *= far * (1 + (n.wide || 0)); n.haste = t.k === 'balancer' ? n.haste : haste;
  if (S.auto > 0 && t.k !== 'balancer') n.haste *= 2;
  return n;
}
export const toughness = S => tough(strength(S), Math.max(0, S.wave)) * SHIFTS[S.shift].hp * (S.twists.includes('thick') ? 1.5 : 1);

// ---- What a player can do ------------------------------------------------------------------------------------------
export const padFree = (S, i) => !S.towers.some(t => t.pad === i);
export function build(S, pad, k) {
  const c = price(S, k); if (over(S) || !S.open.includes(k) || S.cr < c || !padFree(S, pad)) return null;
  const [x, y] = mapOf(S.level).pads[pad], t = { id: S.ids++, pad, k, x, y, lv: 1, br: '', cd: 0, spent: c, born: S.t, off: 0, aim: 'first', did: 0, a: -1.57 };
  S.cr -= c; S.towers.push(t); S.sum.built++; say(S, 'build', { t: t.id, x, y, kind: k }); return t;
}
export function upgrade(S, id, br = '') {
  const t = S.towers.find(o => o.id === id); if (!t || t.br || over(S)) return false;
  const c = upPrice(S, t); if (S.cr < c || (t.lv === 3) !== !!br) return false;
  S.cr -= c; t.spent += c; if (br) t.br = br; else t.lv++; t.born = -99; say(S, 'upgrade', { t: id, x: t.x, y: t.y, br }); return true;
}
export function sell(S, id) {
  const i = S.towers.findIndex(o => o.id === id); if (i < 0 || over(S)) return false;
  const t = S.towers[i], c = worth(S, t); S.cr += c; S.towers.splice(i, 1); say(S, 'sell', { x: t.x, y: t.y, n: c }); return true;
}
export function free(S, id) { const t = S.towers.find(o => o.id === id); if (!t || !t.off) return false; t.off = 0; S.sum.freed++; say(S, 'free', { x: t.x, y: t.y }); return true; }
export function aim(S, id, how) { const t = S.towers.find(o => o.id === id); if (t) t.aim = how; }
export const over = S => S.phase === 'won' || S.phase === 'lost';
export function call(S) {
  if (over(S) || !S.plan) return 0; let got = 0;
  if (S.phase === 'run') { if (S.queue.length) return 0; got = Math.round(Math.max(0, S.next) * 1.5); if (got) { earn(S, got); S.sum.early += got; } }
  send(S); say(S, 'early', { n: got }); return got || 1;
}
export const canCall = S => !over(S) && !!S.plan && (S.phase === 'ready' || !S.queue.length);
function send(S) {
  const p = S.plan; S.wave++; S.phase = 'run'; S.waveT = S.t; S.queue = p.list.map(q => ({ ...q, t: q.t + S.t })); S.tally = p.tally; S.next = REST;
  if ((LEVELS[S.level].cuts && S.mode === 'story') || S.twists.includes('cuts')) S.cuts = S.t + 5 + roll(S) * 6;
  say(S, 'wave', { n: S.wave }); foresee(S);
}
export function nullRoute(S, x, y) {
  if (S.phase !== 'run' || S.wait.null > 0 || !S.open.includes('null')) return false;
  const n = nearest(mapOf(S.level).cables, x, y); if (!n || n.far > 60) return false;
  S.wait.null = POWERS.null.wait * [1, 0.92, 0.84, 0.75][P(S, 'powers')]; S.hole = { x: n.x, y: n.y, t: 0.9 }; say(S, 'hole', { x: n.x, y: n.y }); return true;
}
export function autoscale(S) {
  if (S.phase !== 'run' || S.wait.auto > 0 || !S.open.includes('auto')) return false;
  S.wait.auto = POWERS.auto.wait * [1, 0.92, 0.84, 0.75][P(S, 'powers')]; S.auto = 7; say(S, 'auto'); return true;
}
const HOLE = 38;

// ---- Traffic --------------------------------------------------------------------------------------------------------
const earn = (S, n) => { S.cr += n; S.sum.earned += n; };
function arrive(S, k, r, d = 0, o = {}) {
  const F = FOES[k], m = F.good ? 1 : toughness(S), hp = F.hp * m * (o.hp || 1), f = { id: S.ids++, k, r, d, hp, max: hp, off: (roll(S) - 0.5) * (F.boss ? 0 : 9), slow: 0, x: 0, y: 0, a: 0, seen: 0, mark: 0, markT: 0, hold: 0, age: 0, cd: 0, ...o };
  f.hp = f.max = hp; if (F.shield) f.sh = F.shield * m; if (F.boss) f.cd = 3; place(S, f); S.foes.push(f); return f;
}
const tmp = {};
function place(S, f) { const c = mapOf(S.level).cables[f.r]; spot(c, f.d, tmp); f.x = tmp.x - Math.sin(tmp.a) * f.off; f.y = tmp.y + Math.cos(tmp.a) * f.off; f.a = tmp.a; }
export const hiddenNow = f => (FOES[f.k].hidden || f.veil > 0) && f.seen <= 0;
const left = (S, f) => mapOf(S.level).cables[f.r].len - f.d;

function hit(S, t, f, dmg, o = {}) {
  if (f.dead) return; const F = FOES[f.k]; let n = dmg;
  if (F.armour && !o.pierce) n = Math.max(n * 0.2, n - F.armour * Math.sqrt(toughness(S)));
  if (f.k === 'zero') { n *= 0.2 + 0.8 * Math.min(1, S.learn); const was = S.learn; S.learn += (t && t.k === 'sniffer' ? 0.12 : 0.012); if (was < 1 && S.learn >= 1) say(S, 'learned', { x: f.x, y: f.y }); }
  if (f.markT > 0) n *= 1 + f.mark; if (f.hold > 0 && f.vuln) n *= 1 + f.vuln;
  f.hurt = 0.12; if (F.shield) f.calm = 0;
  if (f.sh > 0) { const s = Math.min(f.sh, n); f.sh -= s; n -= s; if (f.sh <= 0) say(S, 'crack', { x: f.x, y: f.y }); }
  f.hp -= n; if (t) t.did += n; if (f.hp <= 0) drop(S, f);
}
function drop(S, f, swallowed) {
  f.dead = true; const F = FOES[f.k];
  let pay = F.boss ? 60 : F.part ? 1 : F.cost * 4 * (f.copy || f.again ? 0.25 : 1); if (f.vuln > 0.9 && f.hold > 0) pay *= 2;
  f.purse = pay; const whole = Math.max(1, Math.round(pay)); earn(S, whole); S.sum.dropped++; say(S, 'drop', { x: f.x, y: f.y, kind: f.k, n: whole, swallowed });
  if (swallowed) return;
  if (f.k === 'frag') for (let i = 0; i < 3; i++) arrive(S, 'shard', f.r, Math.max(0, f.d - i * 9), {});
  if (f.k === 'retry' && !f.again) arrive(S, 'retry', f.r, Math.max(0, f.d - 130), { hp: 0.6, hold: 1.1, again: true });
}
const HURT = [1, 0.92, 0.84, 0.75];
function reach(S, f) {
  const F = FOES[f.k]; f.dead = true; if (F.good) { const n = 6; earn(S, n); S.sum.served++; say(S, 'served', { x: f.x, y: f.y, n }); return; }
  const n = Math.max(1, F.hurt * (f.k === 'amp' ? 0.4 + 0.6 * grown(f) / 4 : 1) * HURT[P(S, 'uptime')]); S.up = Math.max(0, S.up - n); S.leaks[f.k] = (S.leaks[f.k] || 0) + 1; say(S, 'leak', { x: f.x, y: f.y, kind: f.k, n });
}
export const grown = f => 1 + 3 * Math.min(1, f.d / 620);
function lock(S, t, long, why) { if (t.off > 0 || numbers(S, t).guard) return false; t.off = long; t.why = why; say(S, 'lock', { x: t.x, y: t.y, t: t.id, why }); return true; }

function mind(S, f) { // what each kind does besides walk
  const F = FOES[f.k]; f.age += DT;
  if (f.k === 'worm' && !(f.gen >= 2) && f.age > 4.2) { f.age = 0; f.gen = (f.gen || 0) + 1; const c = arrive(S, 'worm', f.r, Math.max(0, f.d - 16), { copy: true, gen: f.gen }); c.max = f.max * 0.7; c.hp = Math.min(c.max, f.hp * 0.7); say(S, 'copy', { x: f.x, y: f.y }); }
  if (f.k === 'tls') { f.calm = (f.calm || 0) + DT; if (f.calm > 2.2) f.sh = Math.min(F.shield * toughness(S), f.sh + 30 * toughness(S) * DT); }
  if (f.k === 'amp') { const m = grown(f), k = m / (f.big || 1); f.big = m; f.hp *= k; f.max *= k; }
  if (f.k === 'ransom') { f.cd -= DT; if (f.cd <= 0) { const t = close(S, f, 54); if (t && lock(S, t, 8, 'ransom')) f.cd = 7; } }
  if (!F.boss) return;
  f.cd -= DT; const third = f.hp / f.max;
  if (f.k === 'botnet' && f.cd <= 0) { f.cd = 4.6; for (let i = 0; i < 3; i++) arrive(S, 'ping', f.r, f.d + 14 - i * 14, { copy: true, hp: 0.8 }); say(S, 'summon', { x: f.x, y: f.y }); }
  if (f.k === 'smith' && f.cd <= 0) { f.cd = 6.5; const near = S.towers.filter(t => !t.off).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y)); let n = 0; for (const t of near) { if (Math.hypot(t.x - f.x, t.y - f.y) < 150 && lock(S, t, 9, 'ransom')) n++; if (n === 2) break; } }
  if (f.k === 'herd') { if (f.cd <= 0) { f.cd = 6.5; f.rush = 2.4; say(S, 'snort', { x: f.x, y: f.y }); } if (f.rush > 0) f.rush -= DT; }
  if (f.k === 'dns') {
    if (f.veil > 0) f.veil -= DT;
    const part = third > 0.66 ? 0 : third > 0.33 ? 1 : 2; if (part !== f.part) { if (f.part !== undefined) say(S, 'form', { x: f.x, y: f.y, part }); f.part = part; f.cd = Math.min(f.cd, 1.5); }
    if (f.cd <= 0) {
      if (part === 0) { f.cd = 6; f.veil = 2.6; f.seen = 0; say(S, 'vanish', { x: f.x, y: f.y }); }
      if (part === 1) { f.cd = 5; for (let i = 0; i < 3; i++) arrive(S, 'amp', f.r, Math.max(0, f.d - 10 - i * 16), { copy: true, hp: 0.6, big: 1 }); say(S, 'summon', { x: f.x, y: f.y }); }
      if (part === 2) { f.cd = 5; f.rush = 1.2; for (const t of S.towers.filter(t => !t.off && Math.hypot(t.x - f.x, t.y - f.y) < 130).slice(0, 2)) lock(S, t, 8, 'ransom'); }
    }
  }
}
const close = (S, f, r) => { let b = null, bd = r; for (const t of S.towers) { const d = Math.hypot(t.x - f.x, t.y - f.y); if (d < bd && !t.off) { b = t; bd = d; } } return b; };

// ---- Towers ---------------------------------------------------------------------------------------------------------
function targets(S, t, range) { const out = []; for (const f of S.foes) if (!f.dead && !FOES[f.k].good && f.d > 6 && Math.hypot(f.x - t.x, f.y - t.y) <= range + FOES[f.k].size * 0.5) out.push(f); return out; }
function choose(S, t, list) {
  let best = null, bv = -Infinity; for (const f of list) { const v = t.aim === 'strong' ? f.hp + (f.sh || 0) - left(S, f) * 0.01 : t.aim === 'near' ? -Math.hypot(f.x - t.x, f.y - t.y) : -left(S, f); if (v > bv) { bv = v; best = f; } } return best;
}
function work(S, t) {
  if (t.off > 0) { t.off -= DT; if (t.off <= 0) { t.off = 0; say(S, 'free', { x: t.x, y: t.y, self: true }); } return; }
  const n = numbers(S, t); t.cd -= DT * (t.k === 'balancer' ? 1 : n.haste); if (t.k === 'balancer') return;
  if (t.k === 'limiter') {
    for (const f of S.foes) if (!f.dead && Math.hypot(f.x - t.x, f.y - t.y) <= n.range) {
      const F = FOES[f.k]; f.slow = Math.max(f.slow, F.boss ? n.slow * 0.5 : n.slow); f.slowT = 0.15;
      if (n.dot && !F.good && !hiddenNow(f)) { const was = f.hurt; hit(S, t, f, n.dot * n.haste * DT, { pierce: true }); if (!f.dead) f.hurt = was; }
    }
    if (n.push && t.cd <= 0) { const list = targets(S, t, n.range); if (list.length) { t.cd = n.every; for (const f of list) f.shove = (f.shove || 0) + n.push * (FOES[f.k].boss ? 0.25 : 1); say(S, 'push', { x: t.x, y: t.y, r: n.range }); } }
    return;
  }
  if (t.k === 'cache') for (const f of S.foes) if (f.k === 'user' && !f.dead && (f.tried || 0) !== t.id && !(f.trieds || '').includes(`,${t.id},`) && Math.hypot(f.x - t.x, f.y - t.y) <= n.range) {
    f.trieds = (f.trieds || ',') + t.id + ','; if (roll(S) < n.hit) { f.dead = true; const c = 6 + n.bonus; earn(S, c); S.sum.served++; S.sum.cached++; t.did += c; say(S, 'cached', { x: f.x, y: f.y, tx: t.x, ty: t.y, n: c, t: t.id }); }
  }
  if (t.k === 'honeypot') {
    if (t.cd <= 0) { const list = targets(S, t, n.range).filter(f => !(f.hold > 0) && !(f.wise > 0)).sort((a, b) => left(S, a) - left(S, b)).slice(0, n.many); if (list.length) { t.cd = n.every; for (const f of list) { const b = FOES[f.k].boss; f.hold = n.hold * (b ? 0.4 : 1); f.wise = f.hold + 2.5; f.vuln = n.vuln || 0; t.did++; } say(S, 'lure', { x: t.x, y: t.y, r: n.range, t: t.id }); } }
    return;
  }
  if (!n.dmg) return;
  const all = targets(S, t, n.range); if (n.sees) for (const f of all) if (FOES[f.k].hidden || f.veil > 0) { if (f.seen <= 0) say(S, 'found', { x: f.x, y: f.y }); f.seen = 0.6; }
  if (t.cd > 0) return; const list = all.filter(f => !hiddenNow(f)); const f = choose(S, t, list); if (!f) { t.cd = Math.max(t.cd, -0.05); return; }
  t.cd = 1 / n.rate + Math.min(0, t.cd); t.a = Math.atan2(f.y - t.y, f.x - t.x);
  const far = Math.hypot(f.x - t.x, f.y - t.y);
  if (t.k === 'scrubber') {
    const aims = [f]; if (n.many) for (const g of list.slice().sort((a, b) => left(S, a) - left(S, b))) { if (aims.length >= n.many) break; if (aims.every(h => Math.hypot(h.x - g.x, h.y - g.y) > n.splash)) aims.push(g); }
    while (n.many && aims.length < n.many) aims.push(f);
    aims.forEach((g, i) => { const dur = 0.42 + Math.hypot(g.x - t.x, g.y - t.y) / 420, v = g.hold > 0 ? 0 : FOES[g.k].speed * (1 - g.slow) * (S.twists.includes('gale') ? 1.2 : 1), c = mapOf(S.level).cables[g.r]; spot(c, Math.min(c.len, g.d + v * dur), tmp); S.shots.push({ k: 'suds', x: t.x, y: t.y, tx: tmp.x + (i ? (roll(S) - 0.5) * 14 : 0), ty: tmp.y + (i ? (roll(S) - 0.5) * 14 : 0), t: 0, dur, dmg: n.dmg, splash: n.splash, slick: n.suds || 0, from: t.id }); });
    say(S, 'lob', { x: t.x, y: t.y, t: t.id }); return;
  }
  if (t.k === 'sniffer') {
    const long = P(S, 'sniffer') >= 3 ? 7 : 3.5; for (const g of S.foes) if (!g.dead && !FOES[g.k].good && (g === f || (n.spread && Math.hypot(g.x - f.x, g.y - f.y) <= n.spread))) { g.mark = Math.max(g.markT > 0 ? g.mark : 0, n.mark); g.markT = long; }
    say(S, 'bite', { x: t.x, y: t.y, tx: f.x, ty: f.y, t: t.id, big: n.dmg > 250 }); hit(S, t, f, n.dmg); return;
  }
  let dmg = n.dmg; if (n.stack) { if (t.on === f.id) t.heat = Math.min(10, (t.heat || 0) + 1); else { t.on = f.id; t.heat = 0; } dmg *= 1 + n.stack * t.heat; }
  S.shots.push({ k: t.k === 'cache' ? 'acorn' : n.pierce ? 'bolt' : 'spark', x: t.x, y: t.y, tx: f.x, ty: f.y, t: 0, dur: Math.max(0.05, far / 520), dmg, at: f.id, pierce: n.pierce, from: t.id });
  say(S, 'shot', { x: t.x, y: t.y, t: t.id, kind: t.k, big: n.pierce });
}
function fly(S) {
  const who = new Map(); for (const f of S.foes) who.set(f.id, f); const back = new Map(); for (const t of S.towers) back.set(t.id, t);
  S.shots = S.shots.filter(s => {
    s.t += DT; if (s.at) { const f = who.get(s.at); if (f && !f.dead) { s.tx = f.x; s.ty = f.y; } }
    if (s.t < s.dur) return true;
    if (s.k === 'suds') {
      for (const f of S.foes) if (!f.dead && !FOES[f.k].good && Math.hypot(f.x - s.tx, f.y - s.ty) <= s.splash + FOES[f.k].size * 0.4) hit(S, back.get(s.from), f, s.dmg * (hiddenNow(f) ? 0.35 : 1));
      if (s.slick) S.suds.push({ x: s.tx, y: s.ty, r: s.splash * 0.9, t: 2.2, slow: s.slick }); say(S, 'splash', { x: s.tx, y: s.ty, r: s.splash });
    } else { const f = who.get(s.at); if (f && !f.dead) { hit(S, back.get(s.from), f, s.dmg, { pierce: s.pierce }); say(S, 'tick', { x: f.x, y: f.y, kind: s.k }); } }
    return false;
  });
}

// ---- One thirtieth of a second --------------------------------------------------------------------------------------
export function tick(S) {
  if (S.phase !== 'run') return; S.t += DT;
  while (S.queue.length && S.queue[0].t <= S.t) { const q = S.queue.shift(); arrive(S, q.k, q.r); if (FOES[q.k].boss) say(S, 'boss', { kind: q.k }); }
  if (!S.queue.length && S.plan) { const bad = S.foes.some(f => !FOES[f.k].good); S.next -= DT; if (!bad && S.next > 6) S.next = Math.max(6, S.next - DT * 2); if (S.next <= 0) send(S); }
  for (const k of ['null', 'auto']) if (S.wait[k] > 0) S.wait[k] = Math.max(0, S.wait[k] - DT); if (S.auto > 0) S.auto -= DT;
  if (S.cuts && S.t > S.cuts) { S.cuts = 0; const up = S.towers.filter(t => !t.off); const n = 1 + (S.towers.length > 5 ? 1 : 0); for (let i = 0; i < n && up.length; i++) lock(S, up.splice((roll(S) * up.length) | 0, 1)[0], 9, 'cut'); }
  if (S.hole) { S.hole.t -= DT; for (const f of S.foes) if (!f.dead && Math.hypot(f.x - S.hole.x, f.y - S.hole.y) < HOLE) { const F = FOES[f.k]; if (F.good) { f.dead = true; S.sum.lost++; say(S, 'lost', { x: f.x, y: f.y }); } else if (F.boss) hit(S, null, f, f.max * 0.1 * DT / 0.9, { pierce: true }); else drop(S, f, true); } if (S.hole.t <= 0) S.hole = null; }
  for (const s of S.suds) { s.t -= DT; for (const f of S.foes) if (!f.dead && !FOES[f.k].good && Math.hypot(f.x - s.x, f.y - s.y) < s.r) { f.slow = Math.max(f.slow, s.slow * (FOES[f.k].boss ? 0.5 : 1)); f.slowT = 0.15; } }
  if (S.suds.length) S.suds = S.suds.filter(s => s.t > 0);
  for (const t of S.towers) work(S, t);
  fly(S);
  const wind = S.twists.includes('gale') ? 1.2 : 1;
  for (const f of S.foes.slice()) {
    if (f.dead) continue; const F = FOES[f.k]; if (!F.good) mind(S, f);
    if (f.hurt > 0) f.hurt -= DT; if (f.markT > 0) f.markT -= DT; if (f.seen > 0) f.seen -= DT; if (f.wise > 0) f.wise -= DT;
    if (f.slowT > 0) f.slowT -= DT; else f.slow = 0;
    if (f.shove > 0) { const p = Math.min(f.shove, 170 * DT); f.shove -= p; f.d = Math.max(0, f.d - p); }
    else if (f.hold > 0) f.hold -= DT;
    else f.d += F.speed * wind * DT * (1 - (f.rush > 0 ? 0 : f.slow)) * (f.rush > 0 ? 3.4 : f.k === 'herd' && f.cd < 0.9 ? 0.1 : 1);
    if (left(S, f) <= 4) reach(S, f); else place(S, f);
  }
  S.foes = S.foes.filter(f => !f.dead);
  if (S.up <= 0) { S.phase = 'lost'; say(S, 'lost-shift'); }
  else if (!S.plan && !S.queue.length && !S.foes.some(f => !FOES[f.k].good)) { S.phase = 'won'; for (const f of S.foes) { earn(S, 6); S.sum.served++; } say(S, 'won-shift'); }
}
export const starsOf = S => (S.phase !== 'won' ? 0 : S.up >= 90 ? 3 : S.up >= 60 ? 2 : 1);
// Uptime as engineers brag about it.
export const nines = up => (up >= 99.95 ? '99.999%' : up >= 90 ? '99.9%' : up >= 60 ? '99%' : up > 0 ? '90%' : '0%');
export const keep = S => JSON.stringify({ ...S, ev: [], waves: S.waves === Infinity ? -1 : S.waves });
export function open(text) { const S = JSON.parse(text); if (S.v !== 1 || !LEVELS[S.level] || !SHIFTS[S.shift] || !S.towers.every(t => TOWERS[t.k])) throw new Error('not a shift I know'); if (S.waves === -1) S.waves = Infinity; S.ev = []; return S; }
export { KINDS, TWISTS };
