import { describe, expect, it } from 'vitest';
import { build, allPlaces, type Flags } from '../src/world/places';
import { DEEDS } from '../src/game/deeds';
import { TIDE_ROOMS } from '../src/world/sea';
import type { Place } from '../src/world/map';

const early: Flags = { still: 1 }, mid: Flags = { still: 1, hild: 1, bridge: 1, bell: 1, oru: 1, day: 1, tree: 'willow', post: 1, ambrose: 1, ucgate: 1 };
const late: Flags = { ...mid, tree: 'oak', nobody: 1, quietseen: 1, drain: 1, dam: 1, fever: 1, charter: 1, heron: 1, book: 1, lamps: 1, orchard: 1, cat: 1, read: 1, pike: 1, cord: 1, light: 1, head: 1, sluice: 7, washed: 1, leak: 1 };
const SETS: Record<string, Flags> = { early, mid, late, apple: { ...late, tree: 'apple' }, dry: { ...mid, drain: 1 }, dark: { ...late, light: undefined, cord: undefined } };

function reach(p: Place, x: number, y: number) {
  const seen = new Set<number>([y * p.w + x]), q = [[x, y]];
  while (q.length) { const [a, b] = q.pop()!; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = a! + i!, ny = b! + j!, k = ny * p.w + nx; if (!seen.has(k) && p.step(a!, b!, nx, ny)) { seen.add(k); q.push([nx, ny]); } } }
  return seen;
}
/** Places that are meant to be in parts until something is done. */
const SPLIT = new Set(['bell:hill', 'bell:undercroft', 'quiet:damworks', 'weir:rooms', 'reed:barrow', 'bell:town', 'mill:town', 'mill:gorge', 'quiet:gorge']);

describe('places', () => {
  for (const [name, f] of Object.entries(SETS)) it(`every way out leads somewhere you can stand (${name})`, () => {
    const bad: string[] = [];
    for (const id of allPlaces()) { const p = build(id, f); for (const e of p.exits) { if (!e.to || e.to === 'river' || e.to.startsWith('loop') || (f.dam && id === 'quiet:damworks')) continue; const q = build(e.to, f); if (!q.walkable(e.tx, e.ty)) bad.push(`${id} -> ${e.to} at ${e.tx},${e.ty}`); } }
    expect(bad).toEqual([]);
  });
  for (const [name, f] of Object.entries(SETS)) it(`everybody and everything can be reached (${name})`, () => {
    const bad: string[] = [];
    for (const id of allPlaces()) {
      const p = build(id, f), from = allPlaces().flatMap((o) => build(o, f).exits.filter((e) => e.to === id)).map((e) => [e.tx, e.ty] as const);
      if (id.endsWith(':town')) from.push([32, 19]); if (id === 'weir:steps') from.push([19, 33]); if (id === 'reed:barrow') from.push([20, 30]); if (id === 'reed:heart') from.push([11, 24]);
      const all = from.map(([x, y]) => reach(p, x, y)), any = (x: number, y: number) => all.some((s) => s.has(y * p.w + x)), near = (x: number, y: number) => any(x, y) || any(x + 1, y) || any(x - 1, y) || any(x, y + 1) || any(x, y - 1);
      if (id === 'sea:light') continue;
      if ((SPLIT.has(id) || id === 'bell:nave') && name === 'early') continue;
      for (const n of p.npcs) if (!n.hidden && !id.startsWith('weir:hour') && !near(n.x, n.y)) bad.push(`${id} ${n.id}`);
      for (const n of p.foes) if (!any(n.x, n.y) && !(id === 'quiet:damworks' && !f.sluice)) bad.push(`${id} foe ${n.id} at ${n.x},${n.y}`);
      for (const s of p.spots) { let ok = false; for (let j = s.y; j < s.y + s.h; j++) for (let i = s.x; i < s.x + s.w; i++) ok ||= near(i, j); if (!ok && !(id === 'weir:rooms' || (id === 'quiet:damworks' && !f.sluice))) bad.push(`${id} ${s.id}`); }
      for (const e of p.exits) { let ok = false; for (let j = e.y - 1; j <= e.y + e.h; j++) for (let i = e.x - 1; i <= e.x + e.w; i++) ok ||= any(i, j); if (!ok && id !== 'weir:rooms' && !(id === 'quiet:damworks' && !f.sluice)) bad.push(`${id} way to ${e.to}`); }
    }
    expect(bad).toEqual([]);
  });
  it('the drowned light can be walked through, and nobody is ever shut in', () => {
    const start = `${TIDE_ROOMS.entry.join()},0`, seen = new Set([start]), q = [start], near = (r: Set<number>, w: number, x: number, y: number) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => r.has((y + j!) * w + x + i!)); const back = new Map<string, string[]>(), found = new Set<string>();
    while (q.length) { const s = q.pop()!, [x, y, t] = s.split(',').map(Number) as [number, number, number], p = build('sea:light', { ...late, light: undefined, tide: t }), r = reach(p, x, y);
      for (const o of p.spots) for (let i = o.x; i < o.x + o.w; i++) if (near(r, p.w, i, o.y)) found.add(o.id); for (const o of p.foes) if (r.has(o.y * p.w + o.x)) found.add(o.id); for (const e of p.exits) for (let i = e.x; i < e.x + e.w; i++) if (r.has(e.y * p.w + i)) found.add(e.to);
      for (const w of p.spots.filter((o) => o.id.startsWith('tidewheel') && near(r, p.w, o.x, o.y))) for (const [i, j] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (r.has((w.y + j!) * p.w + w.x + i!)) { const n = `${w.x + i!},${w.y + j!},${t ? 0 : 1}`; back.set(n, [...(back.get(n) ?? []), s]); if (!seen.has(n)) { seen.add(n); q.push(n); } } }
    const all = build('sea:light', late); expect([...all.spots.map((s) => s.id), ...all.foes.map((o) => o.id), 'sea:strand', 'sea:lamp'].filter((k) => !found.has(k))).toEqual([]);
    // from everywhere you can get to, you can get to the way out
    for (const s of seen) { const [x, y, t] = s.split(',').map(Number) as [number, number, number], go = new Set([s]), l = [s]; let out = false; void x; void y; void t; while (l.length && !out) { const c = l.pop()!, [a, b, u] = c.split(',').map(Number) as [number, number, number], p = build('sea:light', { ...late, light: undefined, tide: u }), r = reach(p, a, b); out = r.has(33 * p.w + 18); for (const w of p.spots.filter((o) => o.id.startsWith('tidewheel') && near(r, p.w, o.x, o.y))) { const e = [[0, 1], [1, 0], [-1, 0], [0, -1]].find(([i, j]) => r.has((w.y + j!) * p.w + w.x + i!))!, n = `${w.x + e[0]!},${w.y + e[1]!},${u ? 0 : 1}`; if (!go.has(n)) { go.add(n); l.push(n); } } } expect(out, s).toBe(true); }
  });
  it('every deed shows a real place', () => { for (const d of DEEDS) for (const e of d.eff) { const p = build(e.at[0], late); expect(e.at[1]).toBeLessThan(p.w); expect(e.at[2]).toBeLessThan(p.h); expect(e.at[0].startsWith(e.era)).toBe(true); } });
  it('every deed changes what it says it changes', () => {
    const look = (id: string, f: Flags) => { const p = build(id, f); return JSON.stringify([p.theme, p.mood, [...p.mat].join(''), p.props.map((q) => [q.kind, q.x, q.y, q.o]), p.npcs.map((n) => [n.id, n.hidden])]); };
    const base: Record<string, Flags> = { bridge: early, bell: { ...early, bridge: 1 }, day: { ...early, bridge: 1, bell: 1 } }; const same: string[] = [];
    for (const d of DEEDS) for (const e of d.eff) { const b: Flags = { ...(base[d.id] ?? { ...late, [d.id]: undefined }) }; if (e.at[0] === 'bell:nave') continue; const a = { ...b, [d.id]: d.id === 'tree' ? 'oak' : 1 }; if (look(e.at[0], b) === look(e.at[0], a)) same.push(`${d.id} in ${e.at[0]}`); }
    expect(same).toEqual([]);
  });
});
