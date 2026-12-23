import { expect, test } from 'vitest';
import { Game, newSave } from '../src/sim/game';
import { GATES, HIDES, MEDALS, NOTES, TUNE, WISHES, long, ring } from '../src/sim/extra';
import { STEPS } from '../src/sim/story';
import { Bot, reload } from './bot';

const NEST = [{ n: 1, id: 'nest' as const, x: 58, y: 0, z: 70, rot: 0, hp: 9, t: 0 }], ROOMS = ['nursery', 'hall', 'living', 'kitchen', 'bath', 'laundry'] as never, TOOLS = ['rattle', 'snips', 'scoop', 'flinger'] as never;
const after = (o = {}) => new Bot({ step: 24, time: 8, flags: { clean: 1, gus: 1 }, built: NEST, next: 2, rooms: ROOMS, tools: TOOLS, ...o });

test('Flop can be found in every one of his hiding places, on foot', () => {
  HIDES.forEach((h, i) => {
    const b = after({ step: 24, mode: 'cozy' }), g = b.g; g.foes = []; b.tick(); g.seek = { x: h.x, z: h.z, y: g.w.ground(h.x, h.z, 0.5, 1).y, clue: h.clue, t: 0 }; expect(g.w.inside(h.x, 1, h.z, 0.6), `${i} is clear`).toBeNull();
    g.place(h.room === 'laundry' ? { x: 272, y: 0, z: 125 } : h.room === 'nursery' ? { x: 58, y: 0, z: 58 } : { x: 60, y: 0, z: 130 }); b.wait(0.2);
    b.until(() => !g.seek, 0.01); expect(b.go(h.x, h.z, 4.4, 90) || !g.seek, `${i} at ${h.x},${h.z}, got to ${g.p.x.toFixed(0)},${g.p.z.toFixed(0)}`).toBe(true); b.wait(1); expect(g.s.found, `${i}`).toBe(1); expect(g.seek).toBeNull();
  });
});
test('asking Flop starts the game, and he gives up waiting in the end', () => { const b = after(), g = b.g, f = g.friend('flop')!; expect(b.talk(f.x, f.z)).toBe(true); b.tick(); expect(g.seek).not.toBeNull(); expect(g.task()).toMatch(/Flop says/); const q = g.friend('flop')!; expect(Math.hypot(q.x - f.x, q.z - f.z)).toBeGreaterThan(20); g.seek!.t = 299.9; b.wait(1); expect(g.seek).toBeNull(); });
test("Gus's grand tour can be driven, and the medals are fair", () => {
  const b = after(), g = b.g; g.foes = []; b.tick(); g.gus.x = 230; g.gus.z = 130; g.gus.ride = true; b.wait(0.2);
  const lap = (scoot: boolean) => { const was = b.t; let t0 = 0; expect(b.until(() => { if (g.race?.i && !t0) t0 = b.t; return b.seen.delete('sunrise'); }, 200, () => ({ ...b.dir(g.goal()!.x, g.goal()!.z), scoot })), `light ${g.race?.i} at ${g.gus.x.toFixed(0)},${g.gus.z.toFixed(0)}`).toBe(true); void was; return b.t - t0; };
  const slow = lap(false), first = g.s.best.gus!; b.wait(2, { x: 1 }); const fast = lap(true); expect(first).toBeCloseTo(slow, 0); expect(g.s.best.gus!).toBeLessThan(first); if (process.env.LAPS) throw new Error(`laps ${slow} ${fast}`); expect(fast).toBeLessThan(MEDALS[1].under); expect(fast).toBeGreaterThan(MEDALS[0].under * 0.75); expect(slow).toBeGreaterThan(MEDALS[0].under); expect(GATES.length).toBe(10);
});
test('three wishes come each day once there is a nest, and granting them pays', () => {
  const b = new Bot({ step: 5, built: NEST, next: 2, tools: ['rattle'] as never }), g = b.g; b.tick(); expect(g.s.wishes.length).toBe(3); g.s.wishes = [{ id: 'fluff', n: 11, done: false }, { id: 'eat', n: 0, done: false }, { id: 'nap', n: 0, done: false }]; const was = g.s.inv.button;
  g.put('fluff', g.p.x, g.p.y, g.p.z); b.tick(); expect(g.s.wishes[0].done).toBe(true); expect(g.s.stamps).toBe(1); g.s.inv.loop = 4; g.s.tummy = 20; b.tick({ eat: true }); g.s.tummy = 20; b.tick({ eat: true }); g.nap(); b.wait(4); expect(g.s.stamps).toBe(3); expect(g.s.inv.button).toBeGreaterThan(was + 2);
  g.s.day++; b.tick(); expect(g.s.wishes.length).toBe(3); expect(g.s.wishes.some((w) => w.done)).toBe(false); for (let d = 1; d < 40; d++) { const q = after({ day: d }); q.tick(); expect(new Set(q.g.s.wishes.map((w) => w.id)).size).toBe(3); for (const w of q.g.s.wishes) expect(WISHES.find((x) => x.id === w.id)!.ok(q.g)).toBe(true); }
});
test('the lost lullaby plays from Moss to the last note, reloads and wrong notes and all', () => {
  let b = after(); b.tick(); const m = b.g.friend('moss')!; expect(b.talk(m.x, m.z)).toBe(true); b.tick(); expect(b.g.s.step).toBe(25); NOTES.forEach((n, i) => { if (i === 3) b = reload(b); expect(b.g.goal()).not.toBeNull(); b.g.place({ x: n.x, y: n.y + 0.2, z: n.z }); b.wait(0.5); expect(b.g.s.notes, n.where).toContain(i); });
  expect(b.g.s.step).toBe(26); b = reload(b); b.g.foes = b.g.foes.filter((f) => f.calm); b.g.place({ x: 272, y: 0, z: 100 }); b.wait(0.3); const d = b.g.friend('dust')!; b.until(() => !!b.g.hint, 20, () => b.dir(d.x, d.z)); b.tick({ act: true }); expect(b.g.s.step).toBe(27); b = reload(b); const l = b.g.lull!; b.g.place({ x: l.x, y: 0, z: l.z });
  const touch = (i: number) => { const q = ring(b.g.lull ?? l, i); b.until(() => b.g.lull?.on === i, 5, () => b.dir(q.x, q.z)); b.until(() => Math.hypot(b.g.p.x - l.x, b.g.p.z - l.z) < 2, 5, () => b.dir(l.x, l.z)); }; const heard = () => b.until(() => !b.g.lull || b.g.lull.say === long(b.g, b.g.lull.round), 20);
  heard(); touch(TUNE[0] === 0 ? 1 : 0); expect(b.g.lull!.got).toBe(0); for (let r = 0; r < 3; r++) { heard(); expect(b.g.lull!.round).toBe(r); for (let k = 0; k < long(b.g, r); k++) touch(TUNE[k]); }
  expect(b.g.s.step).toBe(28); expect(b.g.s.step).toBe(STEPS.length - 1); expect(b.g.s.firsts.lullaby).toBeDefined(); const c = reload(b); c.wait(1); expect(c.g.friend('dust')).not.toBeNull(); expect(c.g.loose.some((q) => q.k === 'note')).toBe(false);
});
test('a save from before all this still opens, and finished games find the new chapter', () => { const s = JSON.parse(JSON.stringify({ ...newSave(), step: 24, flags: { clean: 1, gus: 1 }, built: NEST })); for (const k of ['wishes', 'wished', 'stamps', 'found', 'notes', 'best']) delete s[k]; const g = new Game(s), b = new Bot({}, g); b.wait(1); expect(g.s.notes).toEqual([]); expect(g.s.wishes.length).toBe(3); expect(g.task()).toMatch(/see Moss/); });
test('Moss speaks up when nothing has moved for a while', () => { const b = new Bot({ step: 5, built: NEST, next: 2 }); b.g.foes = []; b.wait(85); expect(b.seen.has('toast')).toBe(true); for (const [i, s] of STEPS.entries()) if (i < 23) expect(s.tip, `step ${i}`).toBeTruthy(); });
test('the note on the bathroom shelf can be reached from the boat', () => {
  const b = after({ step: 25, notes: [0, 1, 2, 3, 5] }), g = b.g, d = g.duck; g.place({ x: 172, y: 0, z: 91 }); b.wait(0.3); b.tick({ act: true }); expect(d.on).toBe(true);
  b.until(() => Math.hypot(d.x - 188, d.z - 70) < 2, 20, () => b.dir(188, 70)); b.wait(0.5, b.dir(195, 66)); b.tick({ ...b.dir(195, 66), jump: true, jumpHeld: true }); let on = false;
  expect(b.until(() => g.p.y > 29.8 && g.p.grounded, 20, () => ((on ||= !!g.p.climb) ? { x: 1 } : b.dir(195, 66))), `up the towel, at ${g.p.x.toFixed(0)},${g.p.y.toFixed(1)},${g.p.z.toFixed(0)}`).toBe(true); b.walk(207, 78); b.wait(0.5); expect(g.s.notes).toContain(4); expect(g.s.step).toBe(26);
});
