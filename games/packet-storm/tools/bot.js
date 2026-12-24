// A robot player. It only does what a thumb can do: build, upgrade, free towers, use powers, send early.
import * as sim from '../src/sim/sim.js';
import { TOWERS } from '../src/data/towers.js';
import { FOES } from '../src/data/foes.js';
import { spot } from '../src/sim/path.js';

const cover = new Map();
// How much cable a tower on this pad could reach.
export function reachOf(level, pad, range) {
  const key = `${level}/${pad}/${range | 0}`; if (cover.has(key)) return cover.get(key);
  const m = sim.mapOf(level), [x, y] = m.pads[pad], p = {}; let n = 0;
  for (const c of m.cables) for (let d = 10; d < c.len; d += 6) { spot(c, d, p); if (Math.hypot(p.x - x, p.y - y) <= range) n += 6; }
  n /= m.cables.length; cover.set(key, n); return n;
}
// Worth of the helpers, in the same coin as a shooter: damage a second times cable in reach.
const strikes = o => { const b = base(o); return b.dmg ? b.dmg * b.rate * (b.stack ? 1.5 : 1) * (b.many || 1) * (o.k === 'scrubber' ? 1.6 : 1) : 0; };
function shared(level, pad, r, o) { const key = `s${level}/${pad}/${r | 0}/${o.pad}/${base(o).range | 0}`; if (cover.has(key)) return cover.get(key); const m = sim.mapOf(level), [x, y] = m.pads[pad], R = base(o).range, p = {}; let n = 0; for (const c of m.cables) for (let d = 10; d < c.len; d += 6) { spot(c, d, p); if (Math.hypot(p.x - x, p.y - y) <= r && Math.hypot(p.x - o.x, p.y - o.y) <= R) n += 6; } n /= m.cables.length; cover.set(key, n); return n; }
const HELP = {
  limiter: (b, p, all) => (b ? all.reduce((a, o) => a + strikes(o) * shared(o.level, p, b.range, o), 0) * (1 / (1 - b.slow) - 1) / (1 + all.filter(o => o.k === 'limiter').length * 0.5) + (b.dot || 0) * 160 : 0),
  honeypot: (b, p, all) => (b ? all.reduce((a, o) => a + strikes(o) * shared(o.level, p, b.range, o), 0) * (b.hold / b.every) * (1 + b.vuln) * 0.9 : 0),
  balancer: (b, p, all) => (b ? all.filter(o => o.k !== 'balancer').reduce((a, o) => { const m = sim.mapOf(o.level).pads[p]; return a + (Math.hypot(o.x - m[0], o.y - m[1]) <= b.range ? strikes(o) * reachOf(o.level, o.pad, base(o).range) : 0); }, 0) * b.haste / (1 + all.filter(o => o.k === 'balancer').length * 0.6) : 0),
};
let chance = 1; const rnd = () => (chance = (chance * 16807) % 2147483647) / 2147483647;
// skill 0..1: how well it chooses, how fast it reacts, whether it uses powers. only: which towers it may build. pads: which places.
export function shift({ level, skill = 0.6, perks = {}, shift: kind = 'normal', only = null, pads = null, mode = 'story', twists = [], seed = 1, max = 60 * 30, watch = null, naive = false, fond = {} }) {
  chance = 7 + seed * 131 + level * 17; const S = sim.begin({ level, mode, shift: kind, perks, seed, twists }); let think = 0; const m = sim.mapOf(level); let secs = 0;
  const allowed = S.open.filter(k => TOWERS[k] && (!only || only.includes(k))), places = pads || m.pads.map((_, i) => i);
  while (!sim.over(S) && S.t < max) {
    if (think <= 0) { think = (1.6 - 1.3 * skill) * 30; act(); }
    think--; if (S.phase === 'ready') { sim.call(S); } sim.tick(S); if (watch) watch(S); S.ev.length = 0; secs++;
  }
  return S;
  function act() {
    for (const t of S.towers) if (t.off > 0 && rnd() < 0.15 + skill * 0.8) sim.free(S, t.id);
    if (skill > 0.3 && S.phase === 'run') {
      const bad = S.foes.filter(f => !FOES[f.k].good), danger = bad.filter(f => m.cables[f.r].len - f.d < 220);
      if (S.wait.null <= 0 && S.open.includes('null')) { let best = null, bn = 0; for (const f of danger) { const n = bad.filter(g => Math.hypot(g.x - f.x, g.y - f.y) < 36).reduce((a, g) => a + FOES[g.k].hurt, 0); if (n > bn) { bn = n; best = f; } } if (bn >= 10) sim.nullRoute(S, best.x, best.y); }
      if (S.wait.auto <= 0 && S.open.includes('auto') && (bad.length > 9 || danger.length > 2 || bad.some(f => FOES[f.k].boss))) sim.autoscale(S);
      if (skill > 0.85 && sim.canCall(S) && !bad.length && S.next > 2 && S.up > 95) sim.call(S);
    }
    for (let i = 0; i < 6; i++) if (!spend()) break;
  }
  // Credits a cache would still bring in, valued like damage: early money becomes towers.
  function cash(b, p) { const left = Math.min(S.waves, S.wave + 8) - S.wave - 1; return Math.max(0, b.hit * b.bonus * 7 * left - 40) * 11 * (S.towers.some(t => t.k === 'cache' && t.pad !== p) ? 0.25 : 1); }
  function spend() {
    for (const t of S.towers) t.level = level; const mine = S.towers, count = k => mine.filter(t => t.k === k).length, coming = S.plan ? S.plan.tally : {}, all = { ...coming, ...(S.tally || {}) }, options = [];
    const need = k => Object.keys(all).some(q => q === k), noise = () => 1 + (rnd() - 0.5) * 2 * (1 - skill), shooters = mine.filter(t => base(t).dmg).length;
    for (const p of places) if (sim.padFree(S, p)) for (const k of allowed) {
      const c = sim.price(S, k), b = TOWERS[k].lv[0], r = reachOf(level, p, b.range); let v = 0;
      if (k === 'firewall') v = b.dmg * b.rate * r * (need('jumbo') ? 0.7 : 1);
      if (k === 'scrubber') v = b.dmg * b.rate * r * (need('syn') || need('worm') || need('frag') ? 1.9 : 1.3);
      if (k === 'sniffer') v = b.dmg * b.rate * r * 0.55 * (need('trojan') || need('zero') || need('dns') ? (count('sniffer') ? 1.1 : 4) : need('jumbo') ? 1.2 : 0.9);
      if (HELP[k]) v = shooters < 2 ? 0 : HELP[k](b, p, mine) - HELP[k](null, p, mine);
      if (k === 'cache') v = cash(b, p);
      v *= fond[k] || 1; if (only) v = v || r; if (naive) v = 100 + rnd() * 100;
      options.push({ v: v / c * noise(), c, go: () => sim.build(S, p, k) });
    }
    for (const t of mine) if (!t.br) {
      const c = sim.upPrice(S, t), b = base(t), r = reachOf(level, t.pad, b.range), br = t.lv === 3 ? better(t, need) : '', n = t.lv === 3 ? TOWERS[t.k][br] : TOWERS[t.k].lv[t.lv]; let v = 40 * r;
      if (n.dmg && b.dmg) v = (n.dmg * n.rate * reachOf(level, t.pad, n.range) * (n.many || 1) * (n.stack ? 1.5 : 1) - b.dmg * b.rate * r) * (t.k === 'sniffer' ? 0.7 : t.k === 'scrubber' ? 1.5 : 1);
      if (HELP[t.k]) v = HELP[t.k](n, t.pad, mine.filter(o => o !== t)) - HELP[t.k](b, t.pad, mine.filter(o => o !== t));
      if (t.k === 'cache') v = cash(n, t.pad) - cash(b, t.pad) + (n.dmg ? n.dmg * n.rate * r : 0);
      v *= fond[t.k] || 1; if (naive) v = 60 + rnd() * 100;
      options.push({ v: v / c * noise(), c, go: () => sim.upgrade(S, t.id, br) });
    }
    options.sort((a, b) => b.v - a.v); const best = options[0]; if (!best || best.v <= 0) return false;
    if (best.c <= S.cr) return best.go(); // otherwise save up, unless something nearly as good can be had now
    const now = options.find(o => o.c <= S.cr && o.v > best.v * (0.55 + 0.35 * skill)); return now ? now.go() : false;
  }
}
// Which speciality: a sensible habit, not a calculation.
const better = (t, need) => { const r = rnd() < 0.3; const a = { firewall: need('jumbo') || need('trojan') || need('zero'), limiter: true, scrubber: !need('worm'), cache: true, sniffer: need('zero') || need('syn'), balancer: !need('ransom'), honeypot: need('syn') }[t.k]; return a !== r ? 'a' : 'b'; };
const base = t => (t.br ? TOWERS[t.k][t.br] : TOWERS[t.k].lv[t.lv - 1]);
// Stars a player has by each level if they earn about this many a shift, spent evenly.
export function perksFor(stars) { const order = ['firewall', 'budget', 'scrubber', 'uptime', 'limiter', 'sniffer', 'powers', 'cache', 'balancer', 'honeypot'], p = {}; for (let r = 1; r <= 3; r++) for (const k of order) if (stars >= r) { stars -= r; p[k] = r; } return p; }
// The free pad where this tower would do most.
export function bestPad(S, level, k, lv, br) { const m = sim.mapOf(level), b = br ? TOWERS[k][br] : TOWERS[k].lv[lv - 1]; let best = -1, bv = -1; for (const t of S.towers) t.level = level; m.pads.forEach((_, p) => { if (!sim.padFree(S, p)) return; const v = HELP[k] ? HELP[k](b, p, S.towers) : reachOf(level, p, b.range); if (v > bv) { bv = v; best = p; } }); return best; }
