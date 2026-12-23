// Figures on demand: each pose from each side is drawn the first time it is needed, then kept.
import { Rig, sprite, U } from '../core/raster.js';
import { cast, pose, CAST } from './people.js';
import { FOES } from './foes.js';
import { MOVERS } from './props.js';
import { CRITTERS } from './night.js';
export { CAST };

const kept = new Map(); let area = 0;
function keep(key, make) {
  let s = kept.get(key);
  if (s) { kept.delete(key); kept.set(key, s); return s; }
  s = make(); kept.set(key, s); area += s.px.length;
  while (area > 7e6) { const [k, v] = kept.entries().next().value; kept.delete(k); area -= v.px.length; }
  return s;
}
export const made = () => kept.size;
const FRAMES = { idle: 8, walk: 10, windup: 7, strike: 7, cast: 8, hurt: 5, win: 8, talk: 8, sit: 6, read: 6, bow: 6 };
const LOOP = new Set(['idle', 'walk', 'win', 'talk', 'sit', 'read']);
const turnOf = (a, n) => ((Math.round(a / (Math.PI * 2) * n) % n) + n) % n;

/** Someone in a pose. t: 0..1 through it. */
export function person(who, name = 'idle', t = 0, ang = 0, hw = 20, mood = 'ok', sides = 16) {
  const n = who === 'nibs' ? Math.max(8, FRAMES[name] ?? 1) : FRAMES[name] ?? 1, f = LOOP.has(name) || who === 'nibs' ? Math.floor((((t % 1) + 1) % 1) * n) : Math.min(n - 1, Math.floor(t * n)), d = turnOf(ang, sides);
  return keep(`p${who}|${name}|${f}|${d}|${hw}|${mood}`, () => { const g = new Rig(), p = pose(name, n > 1 ? (LOOP.has(name) || who === 'nibs' ? f / n : f / (n - 1)) : 0); if (who === 'nibs') p.fly = f / n; g.at(0, 0, 0, 0, 0, d / sides * Math.PI * 2, () => cast(g, who, p, mood)); return sprite(g.p, hw); });
}
/** A foe. q: t, act and anything special it knows about. */
export function beast(kind, q, ang, hw, size = 1, sides = 16) {
  const f = Math.floor((((q.t % 1) + 1) % 1) * 8), a = Math.round((q.act ?? 0) * 5), d = turnOf(ang, sides), x = q.x ? JSON.stringify(q.x) : '';
  return keep(`f${kind}|${f}|${a}|${d}|${hw}|${size}|${x}`, () => { const g = new Rig(); g.at(0, 0, 0, 0, 0, d / sides * Math.PI * 2, () => FOES[kind](g, { ...q.x, t: f / 8, act: a / 5 }), size); return sprite(g.p, hw); });
}
export function critter(kind, q, ang, hw) {
  const f = Math.floor((((q.t % 1) + 1) % 1) * 8), a = Math.round((q.act ?? 0) * 3), d = turnOf(ang, 16);
  return keep(`c${kind}|${f}|${a}|${d}|${hw}|${q.fly ? 1 : 0}`, () => { const g = new Rig(); g.at(0, 0, 0, 0, 0, d / 16 * Math.PI * 2, () => CRITTERS[kind](g, { t: f / 8, act: a / 3, fly: q.fly })); return sprite(g.p, hw); });
}
export function mover(name, t, s, ang, hw, n = 12) {
  const f = Math.floor((((t % 1) + 1) % 1) * n), d = turnOf(ang ?? 0, 16);
  return keep(`m${name}|${f}|${d}|${hw}|${s ? JSON.stringify(s) : ''}`, () => { const g = new Rig(); g.at(0, 0, 0, 0, 0, d / 16 * Math.PI * 2, () => MOVERS[name](g, f / n, s ?? {})); return sprite(g.p, hw); });
}
const HEADS = { crumb: [0, 0.8, 0.52], nibs: [0, 1.13, 0.5], tilda: [0, 0.98, 0.62], colophon: [0.26, 1.72, 0.44], colo: [0.13, 0.86, 0.3], vellum: [0.8, 0.98, 0.5], abridger: [0.02, 1.82, 0.46], butler: [0, 1.32, 0.46], ladle: [0, 1.3, 0.56], king: [0, 1.12, 0.5], mayor: [0, 1.25, 0.5], marrow: [0, 1.2, 0.5] };
/** A close-up for talking. */
export function portrait(who, mood = 'ok', talk = 0, size = 44) {
  return keep(`h${who}|${mood}|${talk}|${size}`, () => {
    const g = new Rig(), a = Math.PI / 4 - 0.32, p = pose(talk ? 'talk' : 'idle', talk ? 0.3 : 0.1); p.fly = 0.1; if (talk) p.nod = 0.03; let h = HEADS[who];
    const foe = CAST.includes(who) ? null : FOES[who]; if (foe) h = { kraken: [0.2, 0.95, 0.85], souffle: [0, 1.0, 1.0], dragon: [0.8, 1.5, 0.6], volume: [0, 1.4, 1.15], redpen: [0, 1.25, 0.6], terms: [0, 1.95, 0.85], hours: [0.1, 1.68, 0.78], gribble: [0.1, 0.78, 0.62], goose: [0.28, 0.72, 0.42], sheep: [0.2, 0.48, 0.4], hour1: [0, 0.64, 0.36], hour2: [0, 0.64, 0.36], hour3: [0, 0.64, 0.36] }[who] ?? [0, 0.5, 0.6];
    g.at(0, 0, 0, 0, 0, a, () => foe ? foe(g, { t: 0.1, act: talk ? 0.5 : 0, sad: mood === 'sad' ? 1 : 0, read: mood === 'happy' ? 1 : 0, bold: mood === 'angry' ? 1 : 0, meek: mood === 'ok' ? 1 : 0, asleep: mood === 'shut' ? 1 : 0 }) : cast(g, who, p, mood)); h ??= [0, 1.17 * (/oriel|finch|potboy|page|dot/.test(who) ? 0.8 : 1), 0.5];
    const hw = size / 2 / h[2] / Math.SQRT2, u = Math.cos(a) * h[0] * Math.SQRT1_2 - Math.sin(a) * h[0] * Math.SQRT1_2, v = (Math.cos(a) + Math.sin(a)) * h[0] * U[0] + h[1] * U[2], r = h[2];
    return sprite(g.p, hw, { ss: 3, clip: [u - r, u + r, v - r, v + r] });
  });
}
