import { describe, expect, it } from 'vitest';
import { AdaptiveCount, formatCount, GRANULE, initialCount, roundDown } from '../src/adaptive';
import { parseOptions } from '../src/options';

describe('initialCount', () => {
  const big = 1 << 22;
  it('starts at a million on a desktop GPU, fewer on phones, fewer again on WebGL2', () => {
    expect(initialCount({ renderer: 'webgpu', coarsePointer: false, software: false, maxParticles: big })).toBe(1 << 20);
    expect(initialCount({ renderer: 'webgpu', coarsePointer: true, software: false, maxParticles: big })).toBe(1 << 18);
    expect(initialCount({ renderer: 'webgl', coarsePointer: false, software: false, maxParticles: big })).toBe(1 << 18);
    expect(initialCount({ renderer: 'webgl', coarsePointer: true, software: false, maxParticles: big })).toBe(1 << 16);
  });
  it('starts small on a software rasteriser', () => {
    expect(initialCount({ renderer: 'webgpu', coarsePointer: false, software: true, maxParticles: big })).toBeLessThanOrEqual(1 << 14);
  });
  it('respects the GPU’s buffer limit', () => {
    expect(initialCount({ renderer: 'webgpu', coarsePointer: false, software: false, maxParticles: 300_000 })).toBe(roundDown(300_000));
    expect(roundDown(300_000) % GRANULE).toBe(0);
  });
});

describe('AdaptiveCount', () => {
  const feed = (a: AdaptiveCount, ms: number, n: number) => {
    let changes = 0;
    for (let i = 0; i < n; i++) if (a.sample(ms)) changes++;
    return changes;
  };

  it('leaves a smooth 60 fps alone', () => {
    const a = new AdaptiveCount(1 << 20);
    expect(feed(a, 16.7, 2000)).toBe(0);
    expect(a.count).toBe(1 << 20);
  });

  it('ignores the slow first frames while shaders compile', () => {
    const a = new AdaptiveCount(1 << 20, { warmupMs: 1500 });
    expect(feed(a, 400, 3)).toBe(0); // 1.2 s of stalls, inside the warm-up
    expect(feed(a, 16.7, 600)).toBe(0);
    expect(a.count).toBe(1 << 20);
  });

  it('steps down while frames are slow, then settles', () => {
    const a = new AdaptiveCount(1 << 20);
    feed(a, 40, 3000); // 25 fps for two minutes
    expect(a.count).toBeLessThan(1 << 20);
    expect(a.count).toBeGreaterThanOrEqual(a.minCount);
    expect(a.count % GRANULE).toBe(0);
    const settled = a.count;
    feed(a, 16.7, 2000);
    expect(a.count).toBe(settled); // never steps back up
  });

  it('cuts by between 20% and 50% each step, waiting for fresh timings in between', () => {
    const a = new AdaptiveCount(1 << 20);
    feed(a, 30, 200);
    const first = a.count;
    expect(first).toBeLessThanOrEqual((1 << 20) * 0.8);
    expect(first).toBeGreaterThanOrEqual((1 << 20) * 0.5 - GRANULE);
    expect(feed(a, 30, 20)).toBe(0); // warming up again after the change
  });

  it('judges very slow frames by time rather than frame count', () => {
    const a = new AdaptiveCount(1 << 15, { warmupMs: 1000 });
    const changed = feed(a, 700, 8); // ~1.4 fps
    expect(changed).toBeGreaterThan(0);
    expect(a.count).toBeLessThan(1 << 15);
  });

  it('never goes below the floor, and accepts a smaller explicit start', () => {
    const a = new AdaptiveCount(1 << 16, { minCount: 8192 });
    feed(a, 200, 5000);
    expect(a.count).toBe(8192);
    const small = new AdaptiveCount(4096);
    feed(small, 200, 500);
    expect(small.count).toBe(4096);
  });

  it('treats a long stall (tab switch) as not a frame', () => {
    const a = new AdaptiveCount(1 << 20, { warmupMs: 0 });
    expect(a.sample(5000)).toBe(false);
    expect(a.frameMs).toBe(0);
  });

  it('starts over after reset()', () => {
    const a = new AdaptiveCount(1 << 20, { warmupMs: 0 });
    feed(a, 16.7, 50);
    expect(a.frameMs).toBeGreaterThan(0);
    a.reset();
    expect(a.frameMs).toBe(0);
  });
});

describe('formatCount', () => {
  it('reads well in the corner readout', () => {
    expect(formatCount(1 << 20)).toBe('1.05M');
    expect(formatCount(262144)).toBe('262k');
    expect(formatCount(8192)).toBe('8192');
  });
});

describe('parseOptions', () => {
  it('reads renderer, count, preset and stats', () => {
    expect(parseOptions('')).toEqual({ renderer: 'auto', count: null, preset: null, stats: null });
    expect(parseOptions('?renderer=webgl&count=5000&preset=aurora&stats')).toEqual({ renderer: 'webgl', count: 5000, preset: 'aurora', stats: true });
    expect(parseOptions('?renderer=WebGL2').renderer).toBe('webgl');
    expect(parseOptions('?renderer=webgpu').renderer).toBe('webgpu');
    expect(parseOptions('?stats=0').stats).toBe(false);
  });
  it('ignores nonsense', () => {
    expect(parseOptions('?renderer=canvas&count=-3&preset=lava')).toEqual({ renderer: 'auto', count: null, preset: null, stats: null });
    expect(parseOptions('?count=1e12').count).toBe(1 << 22);
  });
});
