import { describe, expect, it } from 'vitest';
import { ABILITIES } from '../src/data/abilities';
import { JOBS, PASSIVES } from '../src/data/jobs';
import { buildMap, MAPS } from '../src/data/maps';
import { makeFoe } from '../src/data/people';
import { autoplay } from '../src/sim/auto';
import { createBattle, assess, round, walkable, moveTiles, useAbility, moveUnit, undoMove } from '../src/sim/battle';
import type { Unit } from '../src/sim/types';

const map = (id: string) => buildMap(MAPS[id]);
function skirmish(seed: number, jobs: string[][], id = 'ford', level = 3) {
  const m = map(id);
  const us: Unit[] = [];
  const spots: [number, number][][] = [[[5, 12], [7, 12], [4, 10], [8, 10], [6, 9]], [[5, 1], [6, 2], [3, 2], [8, 3], [4, 0]]];
  jobs.forEach((side, t) => side.forEach((j, i) => {
    const [x, y] = spots[t][i];
    us.push({ ...makeFoe({ id: `${t}-${i}`, job: j, x, y, dir: t ? 0 : 2, f: t ? 'brigand' : 'penny', team: t as 0 | 1 }, level, 1 + Math.floor(level / 6), seed), jpGain: 0 });
  }));
  return createBattle({ map: m, units: us, goal: { t: 'rout' }, protect: [], seed, bag: { salve: 5, salts: 2 }, marks: 100 });
}

describe('data', () => {
  it('jobs point at real skills and passives', () => {
    for (const j of Object.values(JOBS)) {
      for (const a of j.abilities) expect(ABILITIES[a], `${j.id}: ${a}`).toBeTruthy();
      for (const p of [...j.passives, ...(j.innate ?? [])]) expect(PASSIVES[p], `${j.id}: ${p}`).toBeTruthy();
    }
  });
  it('maps parse', () => { for (const id of Object.keys(MAPS)) expect(map(id).height.length).toBeGreaterThan(50); });
});

describe('battle', () => {
  it('plays out to an end on many seeds, with both sides winning some', () => {
    let won = 0, rounds = 0; const n = 30;
    for (let s = 1; s <= n; s++) {
      const b = skirmish(s, [['captain', 'vanguard', 'ranger', 'apothecary', 'kindler'], ['recruit', 'vanguard', 'ranger', 'lampwright', 'kindler']]);
      autoplay(b);
      expect(b.over).toBeTruthy();
      rounds += round(b);
      if (b.over === 'won') won++;
      for (const u of b.units) { expect(u.hp).toBeGreaterThanOrEqual(0); expect(u.hp).toBeLessThanOrEqual(u.base.hp); if (!u.gone) expect(walkable(b.map, u.x, u.y, u)).toBe(true); }
    }
    expect(won).toBeGreaterThan(2);
    expect(won).toBeLessThan(28);
  });
  it('gives the same battle for the same seed', () => {
    const a = skirmish(7, [['captain', 'ranger'], ['recruit', 'recruit']]), b = skirmish(7, [['captain', 'ranger'], ['recruit', 'recruit']]);
    expect(JSON.stringify(autoplay(a))).toBe(JSON.stringify(autoplay(b)));
  });
  it('survives a round trip through JSON', () => {
    const a = skirmish(9, [['captain', 'kindler'], ['recruit', 'lancer']]);
    autoplay(a, 6);
    const b = JSON.parse(JSON.stringify(a));
    autoplay(a); autoplay(b);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
  it('every job can fight without falling over', () => {
    const all = Object.keys(JOBS).filter((j) => j !== 'beast' && j !== 'keeper');
    for (let i = 0; i < all.length; i++) {
      const b = skirmish(100 + i, [[all[i], all[(i + 5) % all.length], all[(i + 9) % all.length]], [all[(i + 1) % all.length], all[(i + 13) % all.length], all[(i + 3) % all.length]]], 'mill', 18);
      autoplay(b);
      expect(b.over, all[i]).toBeTruthy();
    }
  });
  it('rewards the back and the high ground', () => {
    const b = skirmish(3, [['recruit'], ['recruit']]);
    const [u, t] = b.units;
    t.x = 5; t.y = 9; t.dir = 0; u.x = 5; u.y = 10;
    const front = assess(b, u, ABILITIES.attack, t);
    u.y = 8;
    const back = assess(b, u, ABILITIES.attack, t);
    expect(back.dmg).toBeGreaterThan(front.dmg);
    expect(back.hit).toBeGreaterThan(front.hit);
  });
  it('takes a move back until something is done', () => {
    const b = skirmish(3, [['recruit'], ['recruit']]);
    const u = b.units[0];
    b.active = u.id;
    const x0 = u.x, y0 = u.y;
    const i = moveTiles(b, u).tiles.find((k) => k !== y0 * b.map.w + x0)!;
    moveUnit(b, u, i % b.map.w, Math.floor(i / b.map.w));
    expect([u.x, u.y]).not.toEqual([x0, y0]);
    undoMove(u);
    expect([u.x, u.y]).toEqual([x0, y0]);
    useAbility(b, u, 'attack', u.x, u.y);
    expect(u.acted).toBeFalsy();
  });
});
