import { expect, test } from 'vitest';
import { Bot } from './bot';
import { Game, newSave } from '../src/sim/game';
import { build, ghost, unbuild } from '../src/sim/fort';
import { PIECES, RECIPES } from '../src/sim/data';
import { route, wayPoint } from '../src/sim/beasts';
import { ROOMS, roomAt } from '../src/sim/house';
import { TUNES } from '../src/audio/tunes';

const rich = (o = {}) => { const s = Object.assign(newSave(), o); for (const k in s.inv) s.inv[k as 'fluff'] = 99; return s; };

test('odd socks sit on something, inside the house', () => { const g = new Game(newSave()); expect(g.h.socks.length).toBe(24); for (const q of g.h.socks) { expect(roomAt(q.x, q.z)).toBeDefined(); expect(g.w.inside(q.x, q.y + 0.3, q.z)).toBeNull(); expect(g.w.waterAt(q.x, q.z) && q.y < 0).toBeFalsy(); } });
test('a day grows plenty to gather in every room but the bath', () => { for (const day of [1, 2, 9]) { const g = new Game(newSave()); g.s.day = day; g.scatter(); for (const r of ROOMS) if (r.id !== 'bath') expect(g.loose.filter((l) => roomAt(l.x, l.z).id === r.id).length, r.id).toBeGreaterThan(20); const n = g.loose.filter((l) => l.x < 120 && l.z < 110); expect(n.filter((l) => l.k === 'stick').length).toBeGreaterThan(4); expect(n.filter((l) => l.k === 'button').length).toBeGreaterThan(3); } });
test('making things costs what it says, and only once the story has taught them', () => { const g = new Game(rich({ step: 0 })); expect(g.craft('rattle')).toBe(false); g.s.step = 24; for (const r of RECIPES) { const b = { ...g.s.inv }; expect(g.craft(r.id), r.id).toBe(true); for (const [k, v] of Object.entries(r.cost)) if (!r.give) expect(b[k as 'fluff'] - g.s.inv[k as 'fluff']).toBe(v); if (r.once) expect(g.craft(r.id)).toBe(false); } });
test('fort: walls hold roofs, slots fill up, taking down gives it all back', () => {
  const g = new Game(rich({ step: 24 })); g.place({ x: 58, y: 0, z: 58 }); g.nodes.forEach((n) => { n.gone = true; if (n.solid) g.w.remove(n.solid); }); g.gus.body.off = true; g.gus.x = 300; const all = { ...g.s.inv };
  expect(ghost(g, 'roof', 0, 0).ok).toBe(false); expect(build(g, 'wall', 0, 0)).toBeTruthy(); expect(build(g, 'wall', 0, 0)).toBeNull(); expect(build(g, 'roof', 0, 0)).toBeTruthy(); expect(g.w.roof(58, 62, 0.3, 1)).toBeGreaterThan(3); g.p.yaw = 0; expect(unbuild(g)).toBe(true); expect(unbuild(g)).toBe(true); expect(g.s.built.length).toBe(0); expect(g.s.inv).toEqual(all); for (const p of PIECES) expect(ghost(g, p.id, 0, 0).why, p.id).not.toMatch(/way|wet|wobbly/);
});
test('cozy mode takes no calm; explorer does, and a good cry puts Alex back in his nest', () => {
  const a = new Bot({ mode: 'cozy' }); a.g.upset(4); expect(a.g.s.calm).toBe(8); const b = new Bot({ step: 7, built: [{ n: 1, id: 'nest', x: 58, y: 0, z: 70, rot: 0, hp: 9, t: 0 }], next: 2 }); b.g.s.inv.fluff = 30; b.g.place({ x: 100, y: 0, z: 60 }); b.g.upset(20); expect(b.g.p.pose).toBe('cry'); b.wait(4); expect(b.g.p.pose).toBe('crawl'); expect(Math.hypot(b.g.p.x - 58, b.g.p.z - 70)).toBeLessThan(3); expect(b.g.s.inv.fluff).toBe(20); expect(b.g.loose.some((l) => l.k === 'bundle')).toBe(true);
});
test('napping at night brings the morning', () => { const b = new Bot({ step: 7, time: 22, built: [{ n: 1, id: 'nest', x: 58, y: 0, z: 70, rot: 0, hp: 9, t: 0 }], next: 2 }); b.g.nap(); b.wait(4); expect(b.g.s.day).toBe(2); expect(b.g.s.time).toBeLessThan(8); });
test('raiders come at night and walls slow them', () => { const b = new Bot({ step: 13, day: 3, time: 21, tools: ['rattle'], built: [{ n: 1, id: 'nest', x: 58, y: 0, z: 70, rot: 0, hp: 9, t: 0 }], next: 2 }); b.g.s.inv.fluff = 20; b.g.place({ x: 58, y: 0, z: 40 }); b.wait(50); expect(b.seen.has('raid')).toBe(true); expect(b.g.s.inv.fluff).toBeLessThan(20); });
test('falling in the flood puts Alex back on dry floor', () => { const b = new Bot({ step: 17 }); b.g.place({ x: 172, y: 0, z: 96 }); b.wait(0.3); b.until(() => b.seen.has('splash'), 5, () => ({ z: -1 })); expect(b.seen.has('splash')).toBe(true); b.wait(1); expect(b.g.p.z).toBeGreaterThan(89); });
test('peekaboo hides Alex from a stalking cat', () => { const b = new Bot({ step: 13, time: 12 }); b.g.place({ x: 60, y: 0, z: 200 }); Object.assign(b.g.cat, { x: 80, z: 215, y: 0, st: 'stalk', t: 6 }); b.wait(3, { peek: true }); expect(b.ouch).toBe(0); expect(['sulk', 'walk', 'sit', 'play']).toContain(b.g.cat.st); });
test('the cat can get from anywhere to anywhere', () => { const g = new Game(newSave()); for (let a = 0; a < 18; a++) for (const e of [0, 3, 11, 14]) { const r = route(g, ...wayPoint(a), ...wayPoint(e)); expect(r[r.length - 1]).toBe(e); if (a !== e) expect(r.length, `${a} to ${e}`).toBeGreaterThan(1); } });
test('Gus does his rounds without running through the furniture', () => { const b = new Bot({ step: 13, time: 10.95 }); b.g.place({ x: 15, y: 0, z: 60 }); let bad = ''; b.until(() => b.g.gus.st === 'patrol', 5); expect(b.g.gus.st).toBe('patrol'); b.until(() => { const u = b.g.gus; for (const s of b.g.w.near(u.x, u.z, 5)) if (s !== u.body && s.y0 < 2 && s.y1 > 1.9 && !s.climb && u.z > 118 && b.g.w.inside(u.x, 1, u.z, 3.5) === s) bad = `${s.x},${s.z} at ${u.x.toFixed(0)},${u.z.toFixed(0)}`; return u.st === 'off'; }, 130); expect(b.g.gus.st).toBe('off'); expect(bad).toBe(''); });
test('a save survives being written down and read back', () => { const b = new Bot(rich({ step: 13 })); b.g.place({ x: 58, y: 0, z: 58 }); build(b.g, 'wall', 0, 0); b.wait(1); const s = JSON.parse(JSON.stringify(b.g.s)); const g = new Game(s); expect(g.s).toEqual(b.g.s); expect(g.w.inside(58, 1, 64)).not.toBeNull(); });
test('every tune adds up', () => { for (const t of Object.values(TUNES)) { expect(t.tune.length % t.chords.length, t.id).toBe(0); for (const b of t.tune) expect(b.length, t.id).toBe(t.beats); } });
