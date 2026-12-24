// Draws a shift: the ground, the cable, towers, traffic, weather and small explosions.
import { FOES } from '../data/foes.js'; import { TOWERS } from '../data/towers.js'; import { LEVELS } from '../data/levels.js';
import * as sim from '../sim/sim.js'; import { spot, nearest } from '../sim/path.js';
import { C, THEMES, tower, foe, server, cloud, star, acorn, coin, rr, box, ball, line, oval, TAU } from './art.js';

let mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const setMaker = f => { mk = f; }, maker = (w, h) => mk(w, h);
const rand = seed => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const WORD = '700 13px ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const themeOf = level => THEMES[(level / 4) | 0];
export const endOf = level => { const c = sim.mapOf(level).cables[0]; return [c.xs[c.xs.length - 1], Math.min(452, c.ys[c.ys.length - 1])]; };

// ---- The ground, drawn once -----------------------------------------------------------------------------------------
function trace(g, c) { g.beginPath(); g.moveTo(c.xs[0], c.ys[0]); for (let i = 1; i < c.xs.length; i++) g.lineTo(c.xs[i], c.ys[i]); }
export function ground(g, level, area) {
  const T = themeOf(level), m = sim.mapOf(level), r = rand(911 + level * 77), [x0, y0, x1, y1] = area, [ex, ey] = endOf(level);
  g.fillStyle = T.ground; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (let i = 0; i < 46; i++) { oval(g, x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), 30 + r() * 60, 16 + r() * 34, T.patch, 0); }
  const clear = (x, y, far) => nearest(m.cables, x, y).far > far && m.pads.every(p => Math.hypot(p[0] - x, p[1] - y) > far) && Math.hypot(x - ex, y - ey) > far + 22;
  const things = [], put = (n, far, apart, k) => { for (let i = 0, tries = 0; i < n && tries < n * 30; tries++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0); if (clear(x, y, far) && things.every(t => Math.hypot(t.x - x, t.y - y) > apart + t.apart)) { things.push({ x, y, k, apart, r: r(), q: r() }); i++; } } };
  put(16, 40, 15, 'house'); put(40, 27, 9, 'tree'); put(40, 19, 5, 'tuft'); put(14, 25, 9, 'pool');
  things.sort((a, b) => a.y - b.y); for (const t of things) if (t.k === 'pool') { oval(g, t.x, t.y, 9 + t.r * 9, 4 + t.r * 4, T.sky, 0); oval(g, t.x - 2, t.y - 1, 4, 1.4, 'rgba(255,255,255,.5)', 0); }
  // the cable in its trench
  g.lineCap = g.lineJoin = 'round';
  for (const [w, col, dy] of [[31, T.deep, 2.5], [25, T.edge, 0], [20.5, T.cable, 0]]) for (const c of m.cables) { g.save(); g.translate(0, dy); trace(g, c); g.globalAlpha = w === 31 ? 0.45 : 1; g.strokeStyle = col; g.lineWidth = w; g.stroke(); g.restore(); }
  for (const c of m.cables) { trace(g, c); g.setLineDash([1.5, 9]); g.strokeStyle = T.core; g.lineWidth = 13; g.lineCap = 'butt'; g.stroke(); g.setLineDash([]); g.save(); g.translate(-3, -4); trace(g, c); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2.4; g.stroke(); g.restore(); }
  for (const c of m.cables) for (let d = 70; d < c.len - 40; d += 118) { const p = spot(c, d); g.save(); g.translate(p.x, p.y); g.rotate(p.a); box(g, -4, -14.5, 8, 29, 2.5, T.pad, 1.8); ball(g, 0, -10.6, 1.4, T.edge, 0); ball(g, 0, 10.6, 1.4, T.edge, 0); g.restore(); }
  for (const t of things) if (t.k !== 'pool') scenery(g, t, T);
  for (const [x, y] of m.pads) { rr(g, x - 17, y - 10, 34, 31, 9); g.fillStyle = 'rgba(10,25,32,.22)'; g.fill(); box(g, x - 17, y - 14, 34, 32, 9, T.pad, 2); rr(g, x - 12.5, y - 9.5, 25, 23, 6); g.setLineDash([4, 4]); g.strokeStyle = 'rgba(23,42,51,.4)'; g.lineWidth = 1.6; g.stroke(); g.setLineDash([]); }
}
function scenery(g, t, T) {
  const { x, y, r, q } = t; g.save(); g.translate(x, y);
  if (t.k === 'tuft') { for (const s of [-2.5, 0, 2.5]) line(g, [[s, 3], [s * 1.7, -2 - r * 2]], T.deep, 1.5); if (q > 0.6) ball(g, 0, -4, 1.9, q > 0.8 ? C.coral : C.paper, 0); }
  if (t.k === 'tree') { const s = 7 + r * 5; oval(g, 1, s * 0.9, s, s * 0.35, 'rgba(10,25,32,.2)', 0); line(g, [[0, s * 0.8], [0, 0]], C.bark, 3.4); if (q > 0.45) { ball(g, 0, -s * 0.5, s * 0.92, T.tree, 1.7); ball(g, -s * 0.3, -s * 0.75, s * 0.32, 'rgba(255,255,255,.22)', 0); } else { for (const [w, h] of [[1, 0.3], [0.78, -0.45], [0.5, -1.1]]) { g.beginPath(); g.moveTo(-s * w, s * h); g.lineTo(0, s * (h - 1.05)); g.lineTo(s * w, s * h); g.closePath(); g.fillStyle = T.tree; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 1.7; g.lineJoin = 'round'; g.stroke(); } } }
  if (t.k === 'house') { const w = 12 + r * 6, h = 11 + q * 6; oval(g, 2, h * 0.75, w * 1.1, 5, 'rgba(10,25,32,.2)', 0); box(g, -w * 0.8, -h * 0.4, w * 1.6, h * 1.1, 2, T.wall, 1.9); const f = T.roof[(r * 29 | 0) % 3]; g.beginPath(); g.moveTo(-w, -h * 0.35); g.lineTo(-w * 0.55, -h * 1.15); g.lineTo(w * 0.55, -h * 1.15); g.lineTo(w, -h * 0.35); g.closePath(); g.fillStyle = f; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 1.9; g.lineJoin = 'round'; g.stroke(); box(g, w * 0.2, -h * 1.45, 4, h * 0.42, 1, T.wall, 1.5); box(g, -w * 0.5, -h * 0.02, w * 0.4, h * 0.34, 1, C.gold, 1.4); box(g, w * 0.12, h * 0.02, w * 0.38, h * 0.66, 1, f, 1.4); }
  g.restore();
}

// ---- Sprites, kept so a crowd is cheap --------------------------------------------------------------------------------
const kept = new Map(); let keptAt = 0;
function sprite(k, variant, scale) {
  if (keptAt !== scale) { kept.clear(); keptAt = scale; }
  const key = k + variant; let s = kept.get(key); if (s) return s;
  const size = FOES[k].size, half = size * 1.75 + 5, px = Math.ceil(half * 2 * scale), c = mk(px, px), g = c.getContext('2d'); g.scale(scale, scale); g.translate(half, half);
  foe(g, k, size, { t: 0, seed: +variant[1] || 0, veiled: variant[0] === 'v', learned: variant[0] === 'l', again: variant[0] === 'g' });
  const w = mk(px, px), h = w.getContext('2d'); h.drawImage(c, 0, 0); h.globalCompositeOperation = 'source-in'; h.fillStyle = '#fff'; h.fillRect(0, 0, px, px);
  s = { c, w, half }; kept.set(key, s); return s;
}
const LIVE = { worm: 1, botnet: 1, smith: 1, herd: 1, dns: 1 };

// ---- Small explosions ---------------------------------------------------------------------------------------------------
export class Sparks {
  constructor() { this.list = []; this.kicks = new Map(); this.shake = 0; this.flash = 0; this.bump = 0; this.lures = new Map(); }
  add(o) { if (this.list.length < 220) this.list.push({ t: 0, life: 0.5, vx: 0, vy: 0, g: 0, ...o }); }
  burst(x, y, n, col, sp = 60, r = 3) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (0.4 + Math.random() * 0.8); this.add({ k: 'dot', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, g: 130, r: r * (0.6 + Math.random() * 0.7), col, life: 0.35 + Math.random() * 0.3 }); } }
  word(x, y, text, col, size = 13) { this.add({ k: 'word', x: Math.max(24, Math.min(336, x)), y, vy: -26, text, col, size, life: 0.9 }); }
  take(e) {
    const drops = { ping: C.coral, syn: '#ffd23f', frag: C.plum, shard: '#a878d0', jumbo: C.steel, trojan: '#c68a4c', worm: C.pink, tls: '#d7e3ea', ransom: C.gold, retry: C.sky, amp: '#f08a2c', zero: '#ff4fa3' };
    switch (e.k) {
      case 'drop': { const big = FOES[e.kind].boss; this.burst(e.x, e.y, big ? 40 : FOES[e.kind].size > 10 ? 9 : 5, drops[e.kind] || C.gold, big ? 150 : 70, big ? 6 : 3); this.add({ k: 'ring', x: e.x, y: e.y, r: big ? 70 : 16, col: C.paper, life: 0.28 }); if (e.n > 3) this.word(e.x, e.y - 10, '+' + e.n, C.gold, big ? 20 : 12); if (big) { this.shake = 1; this.flash = 0.5; } break; }
      case 'served': this.word(e.x, e.y - 26, '+' + e.n, C.gold); this.bump = 1; this.add({ k: 'heart', x: e.x, y: e.y - 14, vy: -34, life: 0.7 }); break;
      case 'cached': this.word(e.tx, e.ty - 22, '+' + e.n, C.gold, 12); this.add({ k: 'acorn', x: e.tx, y: e.ty, tx: e.x, ty: e.y, life: 0.3 }); this.add({ k: 'heart', x: e.x, y: e.y - 8, vy: -34, life: 0.7 }); break;
      case 'leak': this.shake = Math.min(1, this.shake + 0.25 + e.n / 40); this.burst(e.x, e.y - 10, 10, C.coral, 90, 4); this.word(e.x, e.y - 34, '-' + Math.max(1, Math.round(e.n)) + '%', '#ff7a5c', 16); break;
      case 'lost': this.word(e.x, e.y - 10, 'oops', C.paper, 12); break;
      case 'shot': case 'lob': this.kicks.set(e.t, 1); break;
      case 'bite': this.kicks.set(e.t, 1); this.add({ k: 'bite', x: e.x, y: e.y, tx: e.tx, ty: e.ty, big: e.big, life: 0.24 }); break;
      case 'tick': if (Math.random() < 0.6) this.burst(e.x, e.y, 1, e.kind === 'acorn' ? '#c98a3c' : e.kind === 'bolt' ? '#8fd4ff' : C.gold, 40, 2); break;
      case 'splash': this.add({ k: 'foam', x: e.x, y: e.y, r: e.r, life: 0.4, a: Math.random() * 6 }); break;
      case 'lure': this.lures.set(e.t, 1); this.add({ k: 'ring', x: e.x, y: e.y, r: e.r, col: C.gold, life: 0.45, wide: 4 }); break;
      case 'push': this.add({ k: 'ring', x: e.x, y: e.y, r: e.r, col: C.coral, life: 0.45, wide: 4 }); break;
      case 'build': case 'free': this.add({ k: 'ring', x: e.x, y: e.y, r: 28, col: C.paper, life: 0.3 }); this.burst(e.x, e.y + 8, 6, '#d9cdb0', 50, 3); break;
      case 'upgrade': this.add({ k: 'ring', x: e.x, y: e.y, r: 34, col: C.gold, life: 0.4, wide: 4 }); for (let i = 0; i < (e.br ? 12 : 6); i++) this.add({ k: 'star', x: e.x + (Math.random() - 0.5) * 30, y: e.y + 6, vy: -40 - Math.random() * 40, vx: (Math.random() - 0.5) * 40, life: 0.6, r: 4 }); break;
      case 'sell': this.word(e.x, e.y - 10, '+' + e.n, C.gold); this.burst(e.x, e.y, 8, '#d9cdb0', 60, 3); break;
      case 'lock': this.burst(e.x, e.y - 6, 8, e.why === 'cut' ? '#ffe98a' : C.gold, 70, 3); if (e.why === 'cut') { this.add({ k: 'strike', x: e.x, y: e.y, life: 0.35, a: Math.random() }); this.flash = 0.35; this.shake = 0.5; } break;
      case 'found': this.word(e.x, e.y - 12, 'Found you', C.paper, 11); break;
      case 'learned': this.word(e.x, e.y - 14, 'Signature learned', '#9ff0df', 14); this.add({ k: 'ring', x: e.x, y: e.y, r: 90, col: C.teal, life: 0.6, wide: 5 }); break;
      case 'crack': this.burst(e.x, e.y, 6, '#c62f3e', 60, 3); break;
      case 'copy': this.word(e.x, e.y - 10, 'x2', C.pink, 11); break;
      case 'snort': this.word(e.x, e.y - 30, '!', C.coral, 24); this.burst(e.x, e.y, 8, C.paper, 60, 4); break;
      case 'vanish': this.burst(e.x, e.y, 16, C.sky, 80, 4); this.word(e.x, e.y - 30, 'NXDOMAIN', C.paper, 14); break;
      case 'form': this.shake = 0.7; this.word(e.x, e.y - 34, e.part === 1 ? 'It is not DNS' : 'It was DNS', C.gold, 16); break;
      case 'summon': this.add({ k: 'ring', x: e.x, y: e.y, r: 44, col: C.coral, life: 0.4 }); break;
      case 'hole': this.shake = 0.6; break;
      case 'auto': this.flash = 0.2; break;
      case 'boss': this.shake = 0.8; break;
    }
  }
  step(dt) {
    for (const p of this.list) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; } if (this.list.length) this.list = this.list.filter(p => p.t < p.life);
    for (const m of [this.kicks, this.lures]) for (const [k, v] of m) { const n = v - dt * (m === this.kicks ? 7 : 1.2); if (n <= 0) m.delete(k); else m.set(k, n); }
    this.shake = Math.max(0, this.shake - dt * 2.6); this.flash = Math.max(0, this.flash - dt * 1.6); this.bump = Math.max(0, this.bump - dt * 5);
  }
  draw(g) {
    for (const p of this.list) {
      const u = p.t / p.life, a = 1 - u; g.globalAlpha = Math.min(1, a * 1.6);
      if (p.k === 'dot') { g.beginPath(); g.arc(p.x, p.y, p.r * (0.4 + a * 0.6), 0, TAU); g.fillStyle = p.col; g.fill(); }
      else if (p.k === 'ring') { g.beginPath(); g.arc(p.x, p.y, p.r * (0.3 + 0.7 * (1 - a * a)), 0, TAU); g.strokeStyle = p.col; g.lineWidth = (p.wide || 2.5) * a + 0.5; g.stroke(); }
      else if (p.k === 'foam') { for (let i = 0; i < 9; i++) { const q = p.a + i * 0.7, r = p.r * (0.25 + (i % 3) * 0.3) * (0.7 + u * 0.4); ball(g, p.x + Math.cos(q) * r, p.y + Math.sin(q) * r * 0.85, p.r * 0.24 * (1 - u * 0.6), i % 2 ? '#eafaff' : '#bfe8f7', 0); } }
      else if (p.k === 'bite') { line(g, [[p.x, p.y], [p.tx, p.ty]], p.big ? '#ffe08a' : '#fff6df', (p.big ? 6 : 3) * a); for (const s of [-1, 1]) line(g, [[p.tx - 8, p.ty + s * (2 + 7 * a)], [p.tx - 3, p.ty + s * 7 * a], [p.tx, p.ty + s * (2 + 7 * a)], [p.tx + 4, p.ty + s * 7 * a], [p.tx + 8, p.ty + s * (2 + 7 * a)]], C.paper, 2.6); }
      else if (p.k === 'heart') { g.save(); g.translate(p.x, p.y); g.beginPath(); g.moveTo(0, 4); g.bezierCurveTo(-8, -1, -4, -7, 0, -2.4); g.bezierCurveTo(4, -7, 8, -1, 0, 4); g.fillStyle = C.coral; g.fill(); g.restore(); }
      else if (p.k === 'acorn') acorn(g, p.x + (p.tx - p.x) * u, p.y + (p.ty - p.y) * u - Math.sin(u * Math.PI) * 16, 4);
      else if (p.k === 'star') star(g, p.x, p.y, p.r, C.gold, 1.2);
      else if (p.k === 'strike') { const r = rand(1 + p.a * 9999 | 0), pts = [[p.x + 40, p.y - 520]]; for (let i = 1; i < 9; i++) pts.push([p.x + 40 * (1 - i / 9) + (r() - 0.5) * 40, p.y - 520 + i * 57]); pts.push([p.x, p.y]); line(g, pts, '#fff7c9', 6 * a); line(g, pts, '#fff', 2.4); }
      else if (p.k === 'word') { g.font = WORD.replace('13px', p.size + 'px').replace('700', '800'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = C.ink; g.lineWidth = 3.4; g.strokeText(p.text, p.x, p.y); g.fillStyle = p.col; g.fillText(p.text, p.x, p.y); }
    }
    g.globalAlpha = 1;
  }
}

// ---- A moment of a shift ----------------------------------------------------------------------------------------------
let cached = { key: '' };
// view: { x, y, k (screen pixels to one map unit), w, h (screen), dpr, t (seconds, always running), pick (pad or tower), ghost, calm }
export function draw(g, S, fx, view) {
  const T = themeOf(S.level), { x: ox, y: oy, k, w, h, dpr, t } = view, key = [S.level, ox, oy, k, w, h, dpr].join(), sc = k * dpr;
  const area = [-ox / k, -oy / k, (w - ox) / k, (h - oy) / k];
  if (cached.key !== key) { const c = mk(Math.round(w * dpr), Math.round(h * dpr)), q = c.getContext('2d'); q.scale(dpr, dpr); q.translate(ox, oy); q.scale(k, k); ground(q, S.level, area.map((v, i) => v + (i < 2 ? -6 : 6))); cached = { key, c }; }
  g.save(); const sh = view.calm ? 0 : fx.shake * 5; g.translate(sh * Math.sin(t * 71), sh * Math.cos(t * 83)); g.drawImage(cached.c, 0, 0, w, h); g.translate(ox, oy); g.scale(k, k);
  const m = sim.mapOf(S.level), L = LEVELS[S.level], next = S.plan && S.plan.lanes;
  // signals running along the cable, so the direction is plain
  m.cables.forEach((c, r) => { const live = S.phase === 'ready' ? next && next.includes(r) : true; if (!live) return; g.fillStyle = S.phase === 'ready' ? C.coral : T.deep; g.globalAlpha = S.phase === 'ready' ? 0.75 : 0.3; for (let d = (t * 46) % 46; d < c.len; d += 46) { const p = spot(c, d); g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.beginPath(); g.moveTo(-3.5, -4.5); g.lineTo(3.5, 0); g.lineTo(-3.5, 4.5); g.lineTo(-1.4, 0); g.closePath(); g.fill(); g.restore(); } g.globalAlpha = 1; });
  for (const s of S.suds) { g.globalAlpha = Math.min(1, s.t) * 0.75; oval(g, s.x, s.y, s.r, s.r * 0.8, '#cdeefa', 0); for (let i = 0; i < 6; i++) ball(g, s.x + Math.cos(i * 1.1 + s.x) * s.r * 0.7, s.y + Math.sin(i * 1.1 + s.x) * s.r * 0.55, 3 + (i % 3), '#f2fcff', 0); g.globalAlpha = 1; }
  // empty pads
  m.pads.forEach(([x, y], i) => { if (!sim.padFree(S, i)) return; const on = view.pick && view.pick.pad === i, can = S.cr >= 50, b = on ? 1 : can ? 0.55 + Math.sin(t * 4 + i) * 0.25 : 0.25; if (on) { rr(g, x - 20, y - 17, 40, 38, 11); g.strokeStyle = C.coral; g.lineWidth = 3.4; g.stroke(); } g.globalAlpha = b; line(g, [[x - 5.5, y + 2], [x + 5.5, y + 2]], on ? C.coral : C.ink, 3); line(g, [[x, y - 3.5], [x, y + 7.5]], on ? C.coral : C.ink, 3); g.globalAlpha = 1; });
  // reach of whatever is picked
  const ring = (x, y, r, col) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = col + '26'; g.fill(); g.setLineDash([7, 5]); g.lineDashOffset = -t * 14; g.strokeStyle = col; g.lineWidth = 2.2; g.stroke(); g.setLineDash([]); };
  let picked = null; if (view.pick && view.pick.id) { picked = S.towers.find(o => o.id === view.pick.id); if (picked) { const n = sim.numbers(S, picked); ring(picked.x, picked.y, n.range, T.dark ? '#ffffff' : '#172a33'); if (view.ghost) { const q = TOWERS[picked.k][view.ghost] || TOWERS[picked.k].lv[picked.lv]; if (q) ring(picked.x, picked.y, q.range * n.range / sim.base(picked).range, C.gold); } } }
  if (view.pick && view.pick.pad !== undefined && view.ghost) { const [x, y] = m.pads[view.pick.pad]; ring(x, y, sim.numbers(S, { k: view.ghost, lv: 1, br: '', x, y }).range, T.dark ? '#ffffff' : '#172a33'); g.globalAlpha = 0.75; g.save(); g.translate(x, y); tower(g, view.ghost, 1, '', { t }); g.restore(); g.globalAlpha = 1; }
  // who is where, back to front
  const cast = []; for (const o of S.towers) cast.push([o.y + 4, 0, o]); for (const f of S.foes) cast.push([f.y + (FOES[f.k].boss ? 8 : 0), 1, f]); cast.sort((a, b) => a[0] - b[0]);
  const [ex, ey] = endOf(S.level); let shown = false; const drawServer = () => { shown = true; g.save(); g.translate(ex, ey); server(g, S.phase === 'lost' ? 0 : S.up / 100, t, fx.bump); g.restore(); };
  for (const [y, what, o] of cast) { if (!shown && y > ey) drawServer(); if (what) drawFoe(g, S, o, t, sc); else drawTower(g, S, o, t, fx, picked === o); }
  if (!shown) drawServer();
  for (const s of S.shots) { const u = s.t / s.dur, x = s.x + (s.tx - s.x) * u, y = s.y - 14 + (s.ty - s.y + 14) * u;
    if (s.k === 'suds') { const z = Math.sin(u * Math.PI) * 34; oval(g, x, y + 4, 5, 2.4, 'rgba(10,25,32,.25)', 0); ball(g, x, y - z, 6.4, '#eafaff', 1.6); ball(g, x - 2, y - z - 2, 2, '#9fd9ef', 0); }
    else if (s.k === 'acorn') acorn(g, x, y, 4); else { const a = Math.atan2(s.ty - s.y + 14, s.tx - s.x), big = s.k === 'bolt'; line(g, [[x - Math.cos(a) * (big ? 16 : 8), y - Math.sin(a) * (big ? 16 : 8)], [x, y]], big ? '#3d8fe0' : C.coral, big ? 7 : 5); ball(g, x, y, big ? 3.6 : 2.4, big ? '#e4f7ff' : '#ffe38a', 0); } }
  if (S.hole) { const u = 1 - S.hole.t / 0.9, r = 38 * Math.min(1, u * 4) * (u > 0.8 ? (1 - u) * 5 : 1); g.save(); g.translate(S.hole.x, S.hole.y); g.rotate(t * 9); ball(g, 0, 0, Math.max(0, r), '#120b1e', 0); for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(0, 0, r * (0.4 + i * 0.15), i * 1.3, i * 1.3 + 2); g.strokeStyle = i % 2 ? C.plum : C.sky; g.lineWidth = 2.4; g.stroke(); } g.restore(); }
  if (view.aiming) { m.cables.forEach(c => { trace(g, c); g.strokeStyle = C.plum; g.globalAlpha = 0.35 + Math.sin(t * 6) * 0.15; g.lineWidth = 24; g.lineCap = 'round'; g.stroke(); g.globalAlpha = 1; }); }
  fx.draw(g);
  // where it comes in
  m.cables.forEach((c, r) => { const x = c.xs[0], y = Math.max(-21, area[1] + 14); cloud(g, x, y, 20, T.dark ? '#c9d3e6' : '#fff', C.ink); if (L.flap && next && next.includes(r) && !S.queue.length) { const b = Math.sin(t * 5) * 3; g.beginPath(); g.moveTo(x - 8, y + 24 + b); g.lineTo(x + 8, y + 24 + b); g.lineTo(x, y + 35 + b); g.closePath(); g.fillStyle = C.coral; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke(); } });
  g.restore();
  weather(g, w, h, t, T, view.calm); if (S.auto > 0) { g.strokeStyle = C.gold; g.globalAlpha = 0.5 + Math.sin(t * 10) * 0.2; g.lineWidth = 6; g.strokeRect(0, 0, w, h); g.globalAlpha = 1; }
  if (fx.flash > 0 && !view.calm) { g.globalAlpha = Math.min(0.4, fx.flash * 0.6); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
}
export function weather(g, w, h, t, T, calm) {
  if (T.dark) { g.fillStyle = `rgba(10,16,40,${T.dark})`; g.fillRect(0, 0, w, h); } const n = Math.round(T.rain * (calm ? 0.4 : 1) * Math.min(1.6, w * h / 260000)), slant = T.rain > 50 ? 0.32 : 0.12;
  g.beginPath(); for (let i = 0; i < n; i++) { const a = ((i * 73.13) % 1 + 1) % 1, b = (i * 0.61803) % 1, sp = 380 + (i % 7) * 40, y = ((b * h * 1.4 + t * sp) % (h * 1.2)) - h * 0.1, x = (((i * 0.7548776662) % 1) * w * 1.3 - y * slant + w * 0.1 + a) % (w * 1.2); g.moveTo(x, y); g.lineTo(x - 11 * slant, y + 11); } g.strokeStyle = T.dark ? 'rgba(220,235,255,.34)' : 'rgba(255,255,255,.5)'; g.lineWidth = 1.4; g.lineCap = 'round'; g.stroke();
}
function drawTower(g, S, o, t, fx, on) {
  g.save(); g.translate(o.x, o.y); const p = S.t - o.born, pop = p < 0.25 && p >= 0 ? 0.7 + p * 1.6 - Math.max(0, p - 0.15) * 1 : 1; g.scale(pop, pop); if (on) { rr(g, -20, -17, 40, 38, 11); g.strokeStyle = C.coral; g.lineWidth = 3.4; g.stroke(); }
  if (o.off > 0) g.globalAlpha = 0.45; tower(g, o.k, o.lv, o.br, { t: o.off > 0 ? 0 : t * (S.auto > 0 ? 2 : 1), a: o.a, kick: fx.kicks.get(o.id) || 0, lure: fx.lures.get(o.id) || 0 }); g.globalAlpha = 1;
  if (o.off > 0) { const b = 1 + Math.sin(t * 8) * 0.08; g.scale(b, b); ball(g, 0, 0, 13, o.why === 'cut' ? C.ink : C.gold, 2.2); if (o.why === 'cut') { g.beginPath(); g.moveTo(3, -9); g.lineTo(-5, 1.5); g.lineTo(-0.5, 1.5); g.lineTo(-3, 9); g.lineTo(5.5, -2); g.lineTo(1, -2); g.closePath(); g.fillStyle = '#ffe14d'; g.fill(); } else { box(g, -6, -1.5, 12, 9, 2, C.ink, 0); g.beginPath(); g.arc(0, -2, 4, Math.PI, 0); g.strokeStyle = C.ink; g.lineWidth = 2.6; g.stroke(); } g.beginPath(); g.arc(0, 0, 16.5, -1.57, -1.57 + TAU * o.off / 9); g.strokeStyle = C.coral; g.lineWidth = 3; g.stroke(); }
  g.restore();
}
function drawFoe(g, S, f, t, sc) {
  const F = FOES[f.k], hid = sim.hiddenNow(f), wob = f.hold > 0 ? 0 : Math.sin(t * F.speed * 0.22 + f.id), flip = Math.cos(f.a) < -0.3 ? -1 : 1, big = f.k === 'amp' ? 0.85 + (sim.grown(f) - 1) * 0.42 : f.k === 'worm' && f.copy ? 0.85 : 1, y = -Math.abs(wob) * (F.boss ? 3 : 2.4);
  g.save(); g.translate(f.x, f.y); oval(g, 0, F.size * big * 0.95, F.size * big * 0.9, F.size * big * 0.35, 'rgba(10,25,32,.22)', 0);
  if (F.good) { g.beginPath(); g.arc(0, 0, F.size + 5.5, 0, TAU); g.fillStyle = 'rgba(80,200,140,.34)'; g.fill(); }
  g.save(); g.translate(0, y); g.scale(flip * big * (1 + wob * 0.04), big * (1 - wob * 0.05)); if (f.k === 'dns' && f.veil > 0) g.globalAlpha = hid ? 0.16 : 0.6; if (f.rush > 0) g.rotate(-0.12);
  if (LIVE[f.k]) { foe(g, f.k, F.size, { t: t * (f.rush > 0 ? 2.4 : 1) }); if (f.hurt > 0) { g.globalAlpha = 0.35; ball(g, 0, 0, F.size * 0.8, '#fff', 0); } }
  else { const v = f.k === 'user' ? 'u' + (f.id % 4) : f.k === 'trojan' && hid ? 'v' + (f.id % 4) : f.k === 'zero' && S.learn >= 1 ? 'l' : f.again ? 'g' : '-', s = sprite(f.k, v, sc); g.drawImage(s.c, -s.half, -s.half, s.half * 2, s.half * 2); if (f.hurt > 0) { g.globalAlpha = 0.6; g.drawImage(s.w, -s.half, -s.half, s.half * 2, s.half * 2); g.globalAlpha = 1; } }
  g.restore(); if (F.good) { g.restore(); return; }
  const r = F.size * big;
  if (f.sh > 0) { g.beginPath(); g.arc(0, 0, r + 4.5, -1.57, -1.57 + TAU * f.sh / (F.shield * sim.toughness(S))); g.strokeStyle = '#ff6f7d'; g.lineWidth = 2.6; g.stroke(); }
  if (f.hold > 0 && !f.again) { g.globalAlpha = 0.8; oval(g, 0, r * 0.75, r * 1.15, r * 0.5, f.vuln > 0.9 ? '#9be0ff' : C.gold, 0); g.globalAlpha = 1; }
  if (f.slow > 0) { g.globalAlpha = 0.8; for (const s of [-1, 1]) ball(g, s * r * 0.75, r * 0.7 + ((t * 9 + s) % 5), 1.7, C.sky, 0); g.globalAlpha = 1; }
  if (f.markT > 0) { const q = r + 3.5; g.strokeStyle = C.coral; g.lineWidth = 2; for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.45 + t; g.beginPath(); g.arc(0, 0, q, a, a + 0.65); g.stroke(); } }
  if (!hid && f.hp < f.max * 0.995) { const w = F.boss ? 46 : Math.max(16, r * 1.9), hy = -r * (F.boss ? 1.55 : 1.2) - 7; rr(g, -w / 2 - 1.5, hy - 1.5, w + 3, F.boss ? 8 : 6, 3); g.fillStyle = C.ink; g.fill(); rr(g, -w / 2, hy, Math.max(2, w * f.hp / f.max), F.boss ? 5 : 3, 1.5); g.fillStyle = f.hp > f.max * 0.5 ? '#7fd86a' : f.hp > f.max * 0.25 ? C.gold : C.coral; g.fill(); }
  g.restore();
}
