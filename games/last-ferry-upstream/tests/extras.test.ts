import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { build } from '../src/world/places';
import { Cast, FISH, fishAt } from '../src/game/fish';
import { KEEPS, ORDER, RESULTS, becomes, keepText, kept } from '../src/game/hollow';
import { CHARM_IDS, FOES, GEAR, ITEMS } from '../src/game/rules';
import { Fight } from '../src/game/fight';
import { goal, letters } from '../src/game/story';
import { POST, delivered } from '../src/game/deeds';
import { stops } from '../src/game/river';
import { load, newState, save, setStore, type State } from '../src/game/state';
import type { EraId } from '../src/world/map';

const kept22 = (n: string) => readFileSync(new URL(`./saves/live-dec22-${n}.json`, import.meta.url), 'utf8');
function shelf() { const m = new Map<string, string>(); setStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }); return m; }
afterEach(() => setStore(null));

describe('saves from the first version that went live', () => {
  it.each(['early', 'middle', 'ended'])('%s: loads, and nothing in it is lost', (n) => {
    const m = shelf(), raw = JSON.parse(kept22(n)) as State; expect((raw as Partial<State>).book).toBeUndefined(); m.set('last-ferry.save.auto', JSON.stringify(raw));
    const s = load('auto')!; expect(s).toBeTruthy(); for (const k of Object.keys(raw) as (keyof State)[]) expect(s[k], k).toEqual(raw[k]);
    expect(s.book).toEqual({ fish: {}, aged: [], seen: {} }); expect(goal(s)).toBeTruthy(); expect(build(s.place, s.f).walkable(s.x, s.y)).toBe(true); for (const i of [...Object.keys(s.items)]) expect(ITEMS[i], i).toBeTruthy(); for (const g of [...s.gear, ...s.charms]) expect(GEAR[g], g).toBeTruthy();
    save('auto', s); expect(load('auto')).toEqual(s);
  });
  it('an ended one can go straight to the sea, with its letters still counted', () => { const s = JSON.parse(kept22('ended')) as State; expect(stops(s)).toContain('sea'); expect(delivered(s.f)).toBeGreaterThan(4); expect(letters(s).filter((l) => !l.done).map((l) => l.id)).toEqual(expect.arrayContaining(['cat', 'read'])); });
  it('a broken save is no save, and does no harm', () => { const m = shelf(); m.set('last-ferry.save.auto', '{"v":1,"pla'); expect(load('auto')).toBeNull(); });
});
describe('the hollow under the boulder', () => {
  it('has something for every ordinary thing, after any time', () => { for (const [k, v] of Object.entries(KEEPS)) { expect(ITEMS[k], k).toBeTruthy(); for (const r of v) { expect(r === 'soup' || ITEMS[r] || GEAR[r], r).toBeTruthy(); expect(keepText(r), r).toBeTruthy(); } } expect(RESULTS.length).toBeGreaterThan(15); });
  it('is empty upstream of when you filled it', () => { const f = { hol: 'bread@mill' }; expect(kept(f, 'reed')!.steps).toBeLessThan(0); expect(kept(f, 'mill')!.steps).toBe(0); expect(kept(f, 'sea')!.steps).toBe(2); expect(kept({}, 'mill')).toBeNull(); });
  it('gives a better thing the longer it waits, and never the same keepsake twice', () => { expect(['bell', 'mill', 'quiet', 'sea'].map((e) => becomes('bread', ORDER.indexOf(e as EraId), []))).toEqual(['biscuit', 'brick', 'c-loaf', 'c-loaf']); expect(becomes('bread', 3, ['c-loaf'])).toBe('brick'); expect(becomes('broth', 3, [])).toBe('soup'); expect(becomes('broth', 3, ['c-ladle'])).toBe('potthing'); });
  it('things for throwing hurt', () => { const f = new Fight([{ id: 'teal', hp: 99, br: 9, worn: { tool: 'teal-t1', coat: 'coat1' } }], ['boar', 'boar'], 9, 1, 3), u = f.units[0]!, a = f.live(1).map((q) => q.hp); f.use(u, 'wrongpie', f.live(1)[0]!); f.live(1).forEach((q, i) => expect(q.hp).toBeLessThan(a[i]!)); });
});
describe('fishing', () => {
  const seeded = (n: number) => { const r = () => ((n = (n * 16807) % 2147483647) / 2147483647); r(); r(); r(); return r; };
  /** Somebody who presses a fifth of a second late and lets go when it runs. */
  const go = (era: EraId, f: object, seed: number, clumsy = false) => { const c = new Cast(era, f as never, seeded(seed)); let late = 0; for (let i = 0; i < 60 * 90 && c.phase !== 'caught' && c.phase !== 'lost'; i++) { let hit = false, hold = false; if (c.phase === 'sink') hit = i === 30 + (seed % 60); else if (c.phase === 'bite') { late++; hit = late === 12; } else late = 0; if (c.phase === 'play') hold = clumsy || (!c.run && c.pull < 0.8); c.step(1 / 60, hit, hold); } return c; };
  it('there is something to catch in every age, before and after', () => { for (const e of ORDER) for (const f of [{}, { dam: 1 }, { dam: 1, pike: 1, lamps: 1 }]) expect(fishAt(e, f).length, e).toBeGreaterThan(1); expect(new Set(FISH.map((q) => q.id)).size).toBe(FISH.length); });
  it('a careful person nearly always lands it; holding on for dear life does not work on a big one', () => { let ok = 0, big = 0, n = 0; for (let s = 1; s <= 200; s++) { if (go('bell', {}, s * 77).phase === 'caught') ok++; const c = go('mill', { dam: 1, pike: 1 }, s * 91, true); if (c.fish && c.fish.pull > 0.7) { n++; if (c.phase === 'caught') big++; } } expect(ok).toBeGreaterThan(180); expect(n).toBeGreaterThan(20); expect(big / n).toBeLessThan(0.3); });
  it('all twenty-one can be had by somebody who keeps at it', () => { const got = new Set<string>(); for (const e of ORDER) for (const f of [{}, { dam: 1, pike: 1, lamps: 1 }]) for (let s = 1; s < 260; s++) { const c = go(e, f, s * 313); if (c.phase === 'caught') got.add(c.fish!.id); } expect(FISH.map((q) => q.id).filter((k) => !got.has(k))).toEqual([]); });
  it('the little golden pike is only there until he is put back, and then he is old', () => { expect(fishAt('reed', {}).some((q) => q.id === 'gold')).toBe(true); expect(fishAt('reed', { pike: 1 }).some((q) => q.id === 'gold')).toBe(false); expect(fishAt('mill', { pike: 1, dam: 1 }).some((q) => q.id === 'old')).toBe(true); });
});
describe('letters and the sea', () => {
  it('nine letters, each in the bag once, and the ninth only once there is a sea', () => { const s = newState(); s.f.ambrose = 1; expect(letters(s)).toHaveLength(8); s.f.seaseen = 1; expect(letters(s).map((l) => l.id)).toEqual([...POST]); });
  it('the river only reaches the sea when the weir is gone', () => { const s = newState(); Object.assign(s.f, { still: 1, toReed: 1, toQuiet: 1, ambrose: 1 }); expect(stops(s)).not.toContain('sea'); s.f.dam = 1; expect(stops(s).at(-1)).toBe('sea'); });
  it('every foe has a name of its own, and every charm says what it is', () => { expect(new Set(Object.values(FOES).map((q) => q.name)).size).toBe(Object.keys(FOES).length); for (const c of CHARM_IDS) expect(GEAR[c]!.txt, c).toBeTruthy(); });
});
