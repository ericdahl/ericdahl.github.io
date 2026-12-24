import { describe, expect, it } from 'vitest';
import { Fight, simulate, type HeroIn } from '../src/game/fight';
import { FOES, GROUPS, JOINED, SKILLS, type HeroId } from '../src/game/rules';
import { TUNES, parse } from '../src/audio/tunes';

const kit = (t: number, ...ids: HeroId[]): HeroIn[] => ids.map((id) => ({ id, hp: 9999, br: 9999, worn: { tool: `${id}-t${t}`, coat: `coat${t}` } }));
describe('battles', () => {
  it('every group is made of real foes', () => { for (const g of Object.values(GROUPS)) for (const f of g) expect(FOES[f]).toBeTruthy(); });
  it('pushing a foe upstream makes it wait, and breaks a wind-up', () => { const f = new Fight(kit(1, 'teal', 'hild'), ['ringer'], 5, 1, 3), u = f.units.find((q) => q.side)!, t = u.t; u.wind = u.def!.moves.find((m) => m.wind); f.push(u, 70, []); expect(u.t).toBeGreaterThan(t); expect(u.wind).toBeUndefined(); });
  it('two friends side by side can act as one, and a foe between them stops it', () => { const f = new Fight(kit(1, 'teal', 'hild'), ['rat'], 5, 1, 3), [a, b, r] = f.units as [typeof f.units[0], typeof f.units[0], typeof f.units[0]]; a.t = 0; b.t = 10; r.t = 20; expect(f.partner(a)?.act.id).toBe('steam'); r.t = 5; expect(f.partner(a)).toBeNull(); });
  it('Second Thought puts back what was lost since the last turn', () => { const f = new Fight(kit(3, 'teal', 'hild'), ['rat'], 12, 1, 3), [a, b] = f.units as [typeof f.units[0], typeof f.units[0]]; b.lastHp = b.s.hp; b.hp = 3; f.do(a, SKILLS.teal.find((s) => s.id === 'second')!, undefined); expect(b.hp).toBe(b.s.hp); });
  it('there is a joint act for every pair', () => { expect(Object.keys(JOINED)).toHaveLength(6); });
  const L: [string, number, number, HeroId[]][] = [['ringer', 5, 1, ['teal', 'hild']], ['ninth', 8, 2, ['teal', 'hild', 'oru']], ['nobody', 11, 2, ['teal', 'hild', 'oru', 'ambrose']], ['engine', 12, 3, ['teal', 'hild', 'oru', 'ambrose']], ['weirkeeper', 14, 3, ['teal', 'hild', 'oru', 'ambrose']], ['flood', 14, 4, ['teal', 'hild', 'oru', 'ambrose']]];
  it.each(L)('%s is a fight, but a fair one', (g, lv, t, who) => { const rate = (d: number, k: number) => { let w = 0; for (let i = 0; i < 60; i++) if (simulate(kit(t, ...who), GROUPS[g]!, lv, d, i * 91 + 5, { pie: 3, salts: 2 }, k).f.over === 'won') w++; return w / 60; }; expect(rate(0, 1)).toBeGreaterThan(0.9); expect(rate(1, 1.12)).toBeGreaterThan(0.6); });
});
describe('music', () => { it.each(Object.entries(TUNES))('%s: the parts come out the same length', (_n, t) => { const l = t.parts.map((p) => parse(p.n, t.mode).len); expect(new Set(l).size, l.join(' ')).toBe(1); }); });
