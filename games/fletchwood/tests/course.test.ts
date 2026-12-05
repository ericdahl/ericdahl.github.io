import { describe, expect, it } from 'vitest';
import { STATION_COUNT, TREE_SHAPES, buildCourse } from '../src/sim/course';
import { Game, NO_INPUT, solveAim, type GameEvent } from '../src/sim/game';
import { targetCenter } from '../src/sim/targets';
import { CELL, HALF, Terrain } from '../src/sim/terrain';

describe('terrain', () => {
  it('interpolates exactly through the grid points and is continuous across cells', () => {
    const t = new Terrain((x, z) => Math.sin(x * 0.1) * 3 + Math.cos(z * 0.07) * 2);
    expect(t.height(-HALF + 10 * CELL, -HALF + 7 * CELL)).toBeCloseTo(t.vertex(10, 7), 6);
    for (let i = 0; i < 200; i++) {
      const x = -100 + i * 0.731;
      const z = 20 + i * 0.377;
      expect(Math.abs(t.height(x, z) - t.height(x + 1e-4, z + 1e-4))).toBeLessThan(0.01);
    }
  });
});

describe('course', () => {
  const course = buildCourse(7);
  it('has eight stations with targets, spaced along a trail', () => {
    expect(course.stations).toHaveLength(STATION_COUNT);
    expect(course.targets.length).toBeGreaterThanOrEqual(24);
    for (let i = 1; i < course.stations.length; i++) {
      const a = course.stations[i - 1].pos;
      const b = course.stations[i].pos;
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(25);
    }
  });
  it('is the same every time for a seed, and different for another seed', () => {
    const again = buildCourse(7);
    expect(again.trees.length).toBe(course.trees.length);
    expect(again.targets[5].anchor).toEqual(course.targets[5].anchor);
    expect(buildCourse(8).targets[5].anchor).not.toEqual(course.targets[5].anchor);
  });
  it('is a forest', () => {
    expect(course.trees.length).toBeGreaterThan(800);
    expect(new Set(course.trees.map((t) => t.kind)).size).toBe(3);
  });
  it('keeps trees off the trail and out of the station clearings', () => {
    for (const s of course.stations) {
      for (const t of course.trees) expect(Math.hypot(t.x - s.pos.x, t.z - s.pos.z)).toBeGreaterThan(8);
    }
  });
  it('levels the ground at each station', () => {
    for (const s of course.stations) expect(course.terrain.slope(s.pos.x, s.pos.z)).toBeLessThan(0.2);
  });
});

/** Stands at each station in turn and shoots every target with a perfect aim. */
function perfectRun(seed: number) {
  const g = new Game({ seed, noCountdown: true, freeze: true });
  const events: GameEvent[] = [];
  const results: string[] = [];
  for (const s of g.course.stations) {
    g.player.pos = { ...s.pos };
    for (const t of s.targets) {
      // Draw fully, aim, loose, and let the arrow fly.
      for (let i = 0; i < 130; i++) g.step({ ...NO_INPUT, draw: true });
      const a = solveAim(g, t);
      // Undo the bow's sway so the arrow goes exactly where aimed.
      const sw = g.aim();
      g.player.yaw = a.yaw - (sw.yaw - g.player.yaw);
      g.player.pitch = a.pitch - (sw.pitch - g.player.pitch);
      g.step(NO_INPUT);
      for (let i = 0; i < 360 && g.arrows.length; i++) g.step(NO_INPUT);
      const e = g.drain();
      events.push(...e);
      const hit = e.find((x) => x.type === 'arrowHit');
      results.push(`${s.index}/${t.id} ${t.kind}: ${hit && hit.type === 'arrowHit' ? hit.surface : 'none'}`);
      for (let i = 0; i < 70; i++) g.step(NO_INPUT); // nock the next arrow
    }
  }
  return { g, events, results };
}

describe('every target can be hit from its station', () => {
  for (const seed of [7, 1, 2, 3]) {
    it(`seed ${seed}`, () => {
      const { g, results } = perfectRun(seed);
      const misses = results.filter((r) => !/: (target|bell)$/.test(r));
      expect(misses).toEqual([]);
      expect(g.finished).toBe(true);
      expect(g.stats.stations).toBe(STATION_COUNT);
    });
  }
});

describe('nothing hides a target', () => {
  it('no tree trunk or canopy blocks the straight line from a station to its targets', () => {
    const course = buildCourse(7);
    for (const s of course.stations) {
      for (const t of s.targets) {
        const c = targetCenter(t, 0);
        for (const tree of course.trees) {
          const shape = TREE_SHAPES[tree.kind];
          const r = Math.max(...shape.canopy.map((k) => k.r)) * tree.scale;
          // Distance from tree axis to the station-target line, in plan.
          const dx = c.x - s.pos.x;
          const dz = c.z - s.pos.z;
          const l2 = dx * dx + dz * dz;
          const u = Math.max(0, Math.min(1, ((tree.x - s.pos.x) * dx + (tree.z - s.pos.z) * dz) / l2));
          const d = Math.hypot(tree.x - s.pos.x - dx * u, tree.z - s.pos.z - dz * u);
          expect(d).toBeGreaterThan(r);
        }
      }
    }
  });
});
