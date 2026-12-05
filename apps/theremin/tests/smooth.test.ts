import { describe, expect, it } from 'vitest';
import { Glide, OneEuro, approach } from '../src/smooth';

describe('approach', () => {
  it('covers about 63% of the way in one time constant', () => {
    expect(approach(0, 1, 0.1, 0.1)).toBeCloseTo(1 - Math.exp(-1));
  });

  it('is the same whether stepped in one go or many small frames', () => {
    let a = 0;
    for (let i = 0; i < 10; i++) a = approach(a, 1, 0.01, 0.05);
    expect(a).toBeCloseTo(approach(0, 1, 0.1, 0.05), 10);
  });

  it('jumps straight there with no glide time', () => {
    expect(approach(3, 7, 0.016, 0)).toBe(7);
  });

  it('stays put when no time passes', () => {
    expect(approach(3, 7, 0, 0.1)).toBe(3);
  });
});

describe('Glide', () => {
  it('starts at the first target, then glides', () => {
    const g = new Glide(0.1);
    expect(g.update(60, 0.016)).toBe(60);
    const v = g.update(72, 0.016);
    expect(v).toBeGreaterThan(60);
    expect(v).toBeLessThan(62);
    for (let i = 0; i < 100; i++) g.update(72, 0.016);
    expect(g.value).toBeCloseTo(72, 3);
  });

  it('never overshoots', () => {
    const g = new Glide(0.05);
    g.update(0, 0.016);
    for (let i = 0; i < 50; i++) expect(g.update(1, 0.016)).toBeLessThanOrEqual(1);
  });
});

describe('OneEuro', () => {
  it('smooths jitter on a still hand', () => {
    const f = new OneEuro(1.4, 6);
    const dt = 1 / 30;
    let maxDev = 0;
    for (let i = 0; i < 120; i++) {
      const noisy = 0.5 + (i % 2 ? 0.01 : -0.01);
      const out = f.filter(noisy, dt);
      if (i > 30) maxDev = Math.max(maxDev, Math.abs(out - 0.5));
    }
    expect(maxDev).toBeLessThan(0.004); // the raw jitter is 0.01
  });

  it('keeps up with a fast move', () => {
    const f = new OneEuro(1.4, 6);
    const dt = 1 / 30;
    f.filter(0.8, dt);
    let out = 0.8;
    // Hand sweeps from 0.8 to 0.2 in a third of a second, then holds.
    for (let i = 1; i <= 10; i++) out = f.filter(0.8 - 0.06 * i, dt);
    for (let i = 0; i < 4; i++) out = f.filter(0.2, dt);
    expect(out).toBeLessThan(0.26);
  });

  it('restarts cleanly after reset', () => {
    const f = new OneEuro();
    f.filter(0.1, 0.03);
    f.reset();
    expect(f.filter(0.9, 0.03)).toBe(0.9);
  });
});
