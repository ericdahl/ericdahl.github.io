// Duets: what two friends do together once they have fought side by side a few times.
// Each is a little scene for the fight: `b` is the battle, `a` and `z` the pair in the order of the key, `at` who it is for.
import { wait, tween, until } from '../core/co.js';
import { STATUS, HEROES } from './data.js';
import { mend, inkMax } from './rules.js';

const { min, max, sin, cos, PI, random } = Math;
/** Wins together before a pair has worked something out. */
export const TOGETHER = 3;
export const pairKey = (p, q) => [p, q].sort().join('+');

const by = (b, d, dx = -0.2, gap = 1.15) => [d.x + dx, d.y + gap * (d.size ?? 1) + (b.big(d) ? 0.45 : 0)];
const middle = at => ({ x: at.reduce((s, q) => s + q.x, 0) / at.length, y: at.reduce((s, q) => s + q.y, 0) / at.length, z: 0, kind: 'mite', size: 1 });
const both = q => q[0] + q[1] >= 3 ? 2 : q[0] + q[1] >= 1 ? 1 : 0;
/** Two people going somewhere at once. */
function* pairTo(b, a, p, z, q, s = 0.34) { b.pose(a, 'walk'); b.pose(z, 'walk'); b.job(b.move(a, p[0], p[1], s)); yield* b.move(z, q[0], q[1], s); }
/** Everybody on one side, beat by beat. */
function* beats(b, times, at, each) { const cs = times.map(t => b.cue(t, at)), got = []; for (let i = 0; i < cs.length; i++) { yield* until(() => b.clock > cs[i].t - 0.1); each.ready?.(i); yield* b.moment(cs[i]); b.judge(cs[i].q, each.on(i), 0); got.push(cs[i].q); each.land(i, cs[i].q); } return got.reduce((s, q) => s + q, 0) / (cs.length * 2); }

export const DUETS = {
  'nibs+wren': {
    name: 'Airmail', ink: 5, to: 'foe', text: 'Nibs lifts, Wren stamps. Hold to climb, let go on the mark, then press as she lands.',
    *run(b, n, w, [d]) {
      const [x, y] = [5.6, 6.6]; yield* pairTo(b, n, [x, y + 0.2], w, [x, y]); b.pose(w, 'cast', 'happy'); let up = true;
      b.job((function* () { while (up) { const k = b.bar ? min(1, b.bar.f) : 0; w.z += (0.2 + k * 2.2 - w.z) * 0.2; n.z = w.z + 0.75; n.x = w.x; n.y = w.y + 0.12; yield; } })());
      b.say('Hold to climb, let go on the mark'); const q1 = yield* b.holdFor(n, 1.1); b.judge(q1, n, 0); up = false; b.pose(w, 'windup'); const z0 = w.z, c = b.cue(0.72, b.spotOf(d)), [tx, ty] = by(b, d, -0.1, 0.5); b.g.audio.sfx('whoosh');
      b.job(tween(0.42, k => { n.x = x + (tx - x) * k; n.y = y + (ty - y) * k; n.z = z0 + 0.75 + sin(k * PI) * 0.4; w.x = n.x; w.y = n.y; w.z = n.z - 0.75; }));
      yield* until(() => b.clock > c.t - 0.24); b.pose(w, 'strike'); const from = w.z; b.job(tween(0.22, k => { w.z = from + (0.7 - from) * k * k; })); yield* b.moment(c); b.judge(c.q, d, 0); b.mark(d, 'AIRMAIL'); b.shake = 0.8;
      b.hit(w, d, 2.0, both([q1, c.q])); yield* wait(0.12); b.hit(n, d, 1.2, c.q, 'wit'); yield* tween(0.2, k => { w.z = 0.7 * (1 - k); }); w.z = 0; yield* tween(0.2, k => { n.z *= 1 - k; });
    },
  },
  'crumb+wren': {
    name: 'Rolling Stamp', ink: 5, to: 'foes', text: 'The stamp goes on the rolling pin and the pin goes over everybody. Press as it rolls past each foe.',
    *run(b, c, w, at) {
      yield* pairTo(b, c, by(b, at[0], -1.3, 1.1), w, [5.0, 7.0]); b.pose(w, 'point'); b.pose(c, 'windup'); const cs = at.map((d, i) => b.cue(0.62 + i * 0.44, b.spotOf(d)));
      for (let i = 0; i < at.length; i++) { const d = at[i], [x, y] = by(b, d, 0.1, 0.95), x0 = c.x, y0 = c.y, t0 = b.clock, T = max(0.1, cs[i].t - b.clock); b.pose(c, 'strike'); b.job(tween(T, k => { c.x = x0 + (x - x0) * k; c.y = y0 + (y - y0) * k; })); void t0; b.g.audio.sfx('run'); yield* b.moment(cs[i]); b.judge(cs[i].q, d, 0); b.mark(d, 'DUE'); b.shake = 0.4; b.hit(c, d, 0.95, cs[i].q); b.hit(w, d, 0.6, cs[i].q); if (cs[i].q === 2) b.lay(d, 'fee'); }
      yield* wait(0.25);
    },
  },
  'marrow+wren': {
    name: 'Cold Case', ink: 4, to: 'foe', text: 'He points. She stamps it CLOSED. One press for the finger, one for the stamp.',
    *run(b, m, w, [d]) {
      yield* pairTo(b, m, by(b, d, -1.3, 1.5), w, by(b, d, 1.0, 1.7)); b.pose(m, 'point'); b.fx.push({ kind: 'word', text: 'It was…', x: m.x, y: m.y, z: 2, t: 0, life: 0.8, c: 0xfff0d0, k: 1 }); const p = b.cue(0.85, b.spotOf(d)); yield* b.moment(p); b.judge(p.q, d, 0); if (p.q) { b.word('YOU!', d, 0xffe08a, 2); b.lay(d, 'ear', 4); d.seen = true; } b.hit(m, d, 0.8, p.q, 'phys', { keep: 1 });
      b.pose(w, 'windup'); const c = b.cue(0.62, b.spotOf(d)); yield* until(() => b.clock > c.t - 0.26); b.job(b.move(w, ...by(b, d, 0.1, 0.95), 0.24, 0, k => k, 1.3)); yield* until(() => b.clock > c.t - 0.08); b.pose(w, 'strike'); yield* b.moment(c); b.judge(c.q, d, 0); b.mark(d, 'CLOSED'); b.shake = 0.7; b.hit(w, d, 2.2, c.q); yield* wait(0.2);
    },
  },
  'tilda+wren': {
    name: 'Due North', ink: 6, to: 'foes', text: 'Her light, off the shiny end of the stamp, and into everybody’s eyes. Three flashes, three presses.',
    *run(b, l, w, at) {
      yield* pairTo(b, l, [4.6, 7.8], w, [6.2, 7.0]); b.pose(w, 'cast'); b.pose(l, 'cast'); const mid = middle(at);
      yield* beats(b, [0.8, 1.25, 1.7], b.spotOf(w), { on: () => mid, land: (i, q) => { b.g.audio.sfx('beam'); b.fx.push({ kind: 'beam', a: { ...l }, b: { ...w, z: 0.6 }, t: 0, life: 0.35 }); for (const d of at) { if (d.hp > 0) b.fx.push({ kind: 'beam', a: { ...w, z: -0.3 }, b: { ...d }, t: 0, life: 0.35 }); b.hit(l, d, i === 2 ? 0.8 : 0.5, q, 'wit', { keep: i < 2 }); } b.shake = 0.3; } }); yield* wait(0.25);
    },
  },
  'crumb+nibs': {
    name: 'Elevenses', ink: 5, to: 'allies', text: 'Crumb slices, Nibs hands it round. Heals everyone, mops up anything bad, and finds a little ink. Four beats.',
    *run(b, c, n, at) {
      yield* pairTo(b, c, [5.6, 6.9], n, [6.7, 6.5]); b.pose(c, 'cast', 'happy'); const f = yield* beats(b, [0.7, 1.1, 1.5, 1.9], b.spotOf(c), { on: () => c, land: (i, q) => { const d = at[i % at.length]; b.job(b.shot('slice', { ...n, z: 0.4 }, d, 0.3, 1.2)); b.g.audio.sfx(q ? 'chime' : 'late'); } });
      yield* wait(0.3); const q = f > 0.9 ? 2 : f > 0.45 ? 1 : 0; for (const d of b.alive(0)) { b.heal(d, mend(c, 2.0, q)); if (q) for (const k of Object.keys(d.on)) if (!STATUS[k].good) delete d.on[k]; } const s = b.g.s; s.ink = min(inkMax(s), s.ink + 2 + q); yield* wait(0.3);
    },
  },
  'marrow+nibs': {
    name: 'Scattered Showers', ink: 6, to: 'foes', text: 'Nibs flies him over and gives him a good shake. Press as fast as you can. He gets most of them back.',
    *run(b, m, n, at) {
      const mid = middle(at); yield* pairTo(b, m, [5.6, 6.6], n, [5.6, 6.8]); b.g.audio.sfx('whoosh'); yield* tween(0.5, k => { m.x = 5.6 + (mid.x - 5.6) * k; m.y = 6.6 + (mid.y - 6.6) * k; m.z = 2.0 * k; n.x = m.x; n.y = m.y + 0.1; n.z = m.z + 0.8; }); b.pose(m, 'hurt', 'shock'); let on = true;
      b.job((function* () { let i = 0; while (on) { if (i++ % 7 === 0) { const d = at[i % at.length]; b.job(b.shot('bone', { ...m, z: m.z }, { x: d.x + random() - 0.5, y: d.y + random() - 0.5, z: -0.4 }, 0.35, 0.1)); } m.sh = 0.3; yield; } })());
      const f = yield* b.mash(2.0, 'Shake!'); on = false; const q = f > 0.95 ? 2 : f > 0.45 ? 1 : 0; b.judge(q, mid, 0); b.shake = 0.8; for (const d of at) { b.hit(m, d, 1.1 * (0.7 + 0.3 * f), q, 'phys', { keep: 1 }); b.hit(n, d, 0.7 * (0.7 + 0.3 * f), q, 'wit'); } b.pose(m, 'fall', 'ok'); yield* tween(0.35, k => { m.z = 2 * (1 - k); n.z = m.z + 0.8; }); m.z = 0; yield* tween(0.15, k => { n.z = 0.8 * (1 - k); });
    },
  },
  'nibs+tilda': {
    name: 'Shadow Play', ink: 6, to: 'foes', text: 'A small moth, a big light and a bigger shadow. Hold, and let go on the mark. Everybody it falls on loses their nerve.',
    *run(b, n, l, at) {
      yield* pairTo(b, n, [5.9, 6.6], l, [4.8, 7.9]); b.pose(l, 'cast'); b.pose(n, 'cast', 'angry'); b.say('Hold, let go on the mark'); const shade = { kind: 'shade', x: 6.4, y: 3.2, z: 0.4, t: 0, life: 9, k: 1 }; b.fx.push(shade); b.job((function* () { while (b.bar) { shade.k = 1 + min(1, b.bar.f) * 3; yield; } })());
      const q = yield* b.holdFor(l, 1.2); shade.k = 5; shade.t = shade.life - 0.7; b.judge(q, middle(at), 0); b.g.audio.sfx('rumble'); b.shake = 0.7; for (const d of at) { b.hit(n, d, 1.15, q, 'wit', { keep: 1 }); b.hit(l, d, 0.7, q, 'wit'); if (q) b.lay(d, 'smudge', 3); } yield* wait(0.4);
    },
  },
  'crumb+marrow': {
    name: 'Rest in Bread', ink: 5, to: 'foe', text: 'One lands from the left, one lands from the right, and then both land. Leaves a foe soft in the middle.',
    *run(b, c, m, [d]) {
      yield* pairTo(b, c, by(b, d, -1.4, 1.2), m, by(b, d, 1.4, 1.4)); const f = yield* beats(b, [0.6, 1.05, 1.75], b.spotOf(d), {
        ready: i => { if (i === 0) { b.pose(c, 'strike'); b.job(b.move(c, d.x - 0.7, d.y + 0.6, 0.1)); } if (i === 1) { b.pose(m, 'strike'); b.job(b.move(m, d.x + 0.7, d.y + 0.8, 0.1)); } }, on: () => d,
        land: (i, q) => { b.hit(i === 1 ? m : c, d, i === 2 ? 1.5 : 0.7, q, 'phys', { keep: i < 2 }); if (i === 1) { b.pose(c, 'jump'); b.pose(m, 'jump'); b.job(tween(0.68, k => { c.z = m.z = sin(k * PI) * 1.9; c.x = d.x - 0.7 + 0.5 * k; m.x = d.x + 0.7 - 0.5 * k; })); } if (i === 2) { b.hit(m, d, 1.0, q); b.shake = 1; b.mark(d, 'R.I.B.'); if (q) b.lay(d, 'soggy', 3); b.pose(c, 'strike'); b.pose(m, 'strike'); } } }); void f; c.z = m.z = 0; yield* wait(0.25);
    },
  },
  'crumb+tilda': {
    name: 'The T Word', ink: 5, to: 'allies', text: 'She turns the lamp on him until he is golden. We do not speak of it. The whole party hits harder and shrugs more off.',
    *run(b, c, l, at) {
      yield* pairTo(b, c, [6.2, 6.9], l, [5.0, 7.7]); b.pose(c, 'block', 'shock'); b.pose(l, 'cast', 'happy'); let on = true; b.job((function* () { while (on) { if (b.bar) { c.flash = min(0.55, b.bar.f * 0.6); b.fx.push({ kind: 'dot', x: c.x + random() * 0.4 - 0.2, y: c.y, z: 1.1, v: [0, 0, 1.2], t: 0, life: 0.5, c: 0xf4ecdc, r: 2 }); } yield; yield; } })()); b.job(tween(0.4, k => { void k; }));
      b.say('Hold until golden, not a moment more'); const q = yield* b.holdFor(l, 1.2); on = false; b.judge(q, c, 0); b.g.audio.sfx('fire'); b.word(['Pale', 'Toasty', 'GOLDEN'][q], c, 0xffd070, 2); b.pose(c, 'win', q ? 'happy' : 'sad'); for (const d of at) { b.lay(d, 'brave', 3 + q); b.lay(d, 'hard', 3 + q); if (q === 2) b.lay(d, 'mend', 3); } yield* wait(0.6); b.pose(c, 'idle', 'ok');
    },
  },
  'marrow+tilda': {
    name: 'Wake-Up Call', ink: 6, to: 'foes', text: 'Her foghorn, his bones, three blasts. Slows everybody, and startles the easily startled out of a turn.',
    *run(b, m, l, at) {
      yield* pairTo(b, m, [6.5, 7.0], l, [5.0, 7.3]); b.pose(l, 'cast'); b.pose(m, 'cast'); const mid = middle(at); let good = 0;
      yield* beats(b, [0.8, 1.4, 2.0], b.spotOf(l), { on: () => mid, land: (i, q) => { b.g.audio.sfx('horn'); m.sh = 1; b.fx.push({ kind: 'rings', x: mid.x, y: mid.y, z: 0.6, t: 0, life: 0.6 }); b.shake = 0.6; good += q; for (const d of at) b.hit(i === 1 ? m : l, d, i === 2 ? 0.8 : 0.5, q, 'wit', { keep: i < 2 }); } }); for (const d of at) if (good > 1) { b.lay(d, 'slow', 3); if (good === 6 && !b.big(d)) b.lay(d, 'shush'); } yield* wait(0.25);
    },
  },
};
export const duetOf = (p, q) => DUETS[pairKey(p, q)];
/** The duets somebody could start now, with the friend each one needs. */
export function duetsFor(b, c) { const s = b.g.s; return b.team.filter(q => q !== c && q.hp > 0 && !q.on.shush && (s.duo?.[pairKey(c.who, q.who)] ?? 0) >= TOGETHER).map(q => ({ key: pairKey(c.who, q.who), with: q })); }
/** After a win: everyone still standing knows everyone else a little better. Returns what was worked out. */
export function closer(s, who, n = 1) { const out = []; s.duo ??= {}; for (let i = 0; i < who.length; i++) for (let j = i + 1; j < who.length; j++) { const k = pairKey(who[i], who[j]), a = s.duo[k] ?? 0; s.duo[k] = Math.min(99, a + n); if (a < TOGETHER && a + n >= TOGETHER) out.push(k); } return out; }
export const namesOf = key => key.split('+').map(w => HEROES[w].name).join(' and ');
void cos;
