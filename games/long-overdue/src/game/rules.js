// The sums. Nothing here draws or waits, so tests and the balance tool can use it alone.
import { HEROES, SKILLS, GEAR, FOE, ITEMS, STATUS } from './data.js';

export const START = () => ({
  v: 1, room: 'hall', mark: 'S', lv: 1, xp: 0, up: { hp: 0, pow: 0, ink: 0 }, team: ['wren'], hp: { wren: 32 }, ink: 10, pennies: 12, items: { tea: 3 },
  gear: { wren: ['stamp1', 'cov1', null] }, bag: [], flags: {}, met: {}, time: 0, gauge: 0, duo: {}, opts: { help: 1, rings: 1, music: 0.7, sound: 0.8, shake: 1, fast: 0 },
});
const FIRST = { wren: 'stamp1', nibs: 'dust1', crumb: 'pin1', marrow: 'bone1', tilda: 'hook1' };
export function join(s, who) {
  if (s.gear[who]) return;
  s.gear[who] = [FIRST[who], s.lv > 7 ? 'cov3' : s.lv > 4 ? 'cov2' : 'cov1', null]; s.team.push(who); s.hp[who] = stats(s, who).hp;
}
export const inkMax = s => 10 + Math.floor(s.lv * 1.5) + s.up.ink * 5;
export function stats(s, who) {
  const h = HEROES[who], L = s.lv - 1, o = { hp: h.hp[0] + 6 + h.hp[1] * L + s.up.hp * 7, pow: h.pow[0] + h.pow[1] * L + s.up.pow * 2, def: h.def[0] + h.def[1] * L, wit: h.wit[0] + h.wit[1] * L + s.up.pow * 2, spd: h.spd, ease: 0, see: 0, counter: 0, inky: 0, crit: 0, first: 0, rich: 0, calm: 0, luck: 0, glow: 0, pal: 0, drip: 0 };
  for (const g of s.gear[who] ?? []) if (g) for (const k in GEAR[g]) if (k in o) o[k] += GEAR[g][k];
  for (const k of ['hp', 'pow', 'def', 'wit']) o[k] = Math.round(o[k]);
  return o;
}
export const skillsOf = (s, who) => Object.keys(SKILLS).filter(k => SKILLS[k].who === who && SKILLS[k].lv <= s.lv);
export const need = lv => Math.round(16 * Math.pow(lv, 1.55) + 8);
export const TOP = 20;

export function foeStats(kind, up = 0) {
  const f = FOE[kind], l = f.lv + up;
  return { hp: Math.round((13 + 8.6 * l) * (f.hp ?? 1)), pow: Math.round((8 + 2.9 * l + Math.max(0, l - 6) * 0.35) * (f.pow ?? 1)), def: Math.round((2 + 1.6 * l) * (f.def ?? 1)), spd: f.spd, xp: Math.round((5 + 3.1 * l) * (f.xp ?? 1) * (f.hp > 2 ? 2 : 1)), pennies: Math.round((3 + 1.5 * l) * (f.boss ? 6 : 1)) };
}

/** Everyone in a fight. Allies come from the save, foes from their kind. */
export function fighters(s, kinds, up = 0) {
  const team = s.team.slice(0, 3).map((who, i) => { const st = stats(s, who); return { id: 'a' + i, who, side: 0, i, st, max: st.hp, hp: Math.max(0, Math.min(st.hp, s.hp[who] ?? st.hp)), on: {}, clock: st.first ? 0 : 60 / st.spd + i * 0.01 }; });
  const foes = kinds.map((k, i) => foe(k, i, up));
  return { team, foes };
}
export const foe = (kind, i, up = 0) => { const st = foeStats(kind, up); return { id: 'f' + i, kind, art: FOE[kind].art ?? kind, side: 1, i, st, max: st.hp, hp: st.hp, on: {}, clock: 80 / st.spd + i * 0.3, name: FOE[kind].name, moves: FOE[kind].moves, turn: 0 }; };

export const pace = c => 100 / (c.st.spd * (c.on.quick ? 1.45 : 1) * (c.on.slow ? 0.65 : 1));
export const next = all => all.filter(c => c.hp > 0).reduce((a, b) => b.clock < a.clock ? b : a);
/** Who acts next, some turns ahead. */
export function order(all, n) { const q = all.filter(c => c.hp > 0).map(c => ({ c, t: c.clock, p: pace(c) })), out = []; while (out.length < n && q.length) { const m = q.reduce((a, b) => b.t < a.t ? b : a); out.push(m.c); m.t += m.p; } return out; }

export const HIT = [1, 1.35, 1.7], BLOCK = [1, 0.5, 0];
/** What a hit does. q: 0 plain, 1 good, 2 perfect (for the one who presses). */
export function hurt(a, d, p, q, kind, roll = 0.5) {
  const from = a.side ? a.st.pow : kind === 'wit' ? a.st.wit * 1.05 : a.st.pow;
  let n = Math.max(from * p * 0.25, from * p - d.st.def * 0.62 * Math.min(1, p));
  if (a.on.smudge) n *= 0.72; if (a.on.brave) n *= 1.3; if (d.on.soggy) n *= 1.25; if (d.on.ear) n *= 1.25; if (d.on.hard) n *= 0.62;
  if (a.side === 0) n *= HIT[q] * (q === 2 ? 1 + a.st.crit : 1); else n *= BLOCK[q];
  n *= 0.94 + roll * 0.12;
  if (q === 2 && a.side) return 0;
  return Math.max(1, Math.round(n));
}
export const mend = (a, p, q) => Math.round((a.st.wit * p * 1.0 + 8) * [0.75, 1.1, 1.4][q]);
export function put(c, what, turns = 3) { if (c.side === 0 && c.st.calm && !STATUS[what].good) return false; if (what === 'shush' && FOE[c.kind]?.boss) { if (c.lastShush && c.turn - c.lastShush < 3) return false; c.lastShush = c.turn; } c.on[what] = what === 'fee' ? 1 : what === 'shush' ? 1 : what === 'alibi' ? 2 : turns; return true; }
/** Collect a grown fee. */
export const fee = c => { if (!c.on.fee) return 0; const n = Math.round((4 + c.st.def * 0.55) * c.on.fee * 1.15); delete c.on.fee; return n; };
/** The end of someone's turn: things wear off, burn and mend. Returns what happened to their health. */
export function tick(c) {
  let d = 0; c.turn = (c.turn ?? 0) + 1;
  if (c.on.burn) d -= Math.max(1, Math.round(c.max * (c.max > 200 ? 0.02 : 0.06))); if (c.on.mend) d += Math.round(c.max * 0.1);
  for (const k of Object.keys(c.on)) { if (k === 'fee') { c.on.fee = Math.min(6, c.on.fee + 1); continue; } if (k === 'alibi') continue; if (--c.on[k] <= 0) delete c.on[k]; }
  c.hp = Math.max(d < 0 ? 1 : 0, Math.min(c.max, c.hp + d));
  return d;
}
/** Add winnings. Returns how many levels were gained. */
export function gain(s, xp) { s.xp += xp; let n = 0; while (s.lv < TOP && s.xp >= need(s.lv)) { s.xp -= need(s.lv); s.lv++; n++; } return n; }
export const healAll = s => { for (const w of s.team) s.hp[w] = stats(s, w).hp; s.ink = inkMax(s); };
export const give = (s, id, n = 1) => { if (GEAR[id]) s.bag.push(id); else s.items[id] = Math.min(20, (s.items[id] ?? 0) + n); };
export const take = (s, id) => { if (!s.items[id]) return false; if (!--s.items[id]) delete s.items[id]; return true; };
export const fits = (id, who) => !GEAR[id].who || GEAR[id].who === who;
export function wear(s, who, id, slot) { const old = s.gear[who][slot]; if (id) s.bag.splice(s.bag.indexOf(id), 1); s.gear[who][slot] = id; if (old) s.bag.push(old); s.hp[who] = Math.min(s.hp[who], stats(s, who).hp); }
export const thing = id => GEAR[id] ?? ITEMS[id];
/** How forgiving the presses are: [perfect, good] in seconds either side. */
export const windows = (s, ease = 0) => { const k = [1.7, 1, 0.72][s.opts.help === 0 ? 0 : s.opts.help === 2 ? 2 : 1] * (1 + ease); return [0.055 * k, 0.14 * k]; };
