import { describe, expect, it } from 'vitest';
import { targets, type Tone } from '../src/pinyin';
import { chaoCurve, distance, dtw, scoreSyllable } from '../src/score';

const single = (t: Tone) => targets([t])[0];

function jitter(v: number[], amount: number, seed = 7): number[] {
  let s = seed;
  return v.map((x) => {
    s = (s * 16807) % 2147483647;
    return x + amount * ((s / 2147483647) * 2 - 1);
  });
}

describe('chaoCurve', () => {
  it('runs through the digits', () => {
    const c = chaoCurve('214', 21);
    expect(c[0]).toBeCloseTo(0.25);
    expect(c[10]).toBeCloseTo(0);
    expect(c[20]).toBeCloseTo(0.75);
    expect(chaoCurve('55').every((x) => x === 1)).toBe(true);
  });
});

describe('dtw', () => {
  it('is zero for identical curves and forgives a small shift in time', () => {
    const a = chaoCurve('214');
    expect(dtw(a, a)).toBe(0);
    const shifted = [...a.slice(2), a[19], a[19]];
    expect(dtw(shifted, a)).toBeLessThan(0.03);
  });
});

describe('scoreSyllable', () => {
  const ideal: Record<number, string> = { 1: '55', 2: '35', 3: '214', 4: '51' };

  for (const lw of [0.1, 0.45]) {
    for (const t of [1, 2, 3, 4] as Tone[]) {
      it(`recognises a clean tone ${t} (level weight ${lw})`, () => {
        const r = scoreSyllable(chaoCurve(ideal[t]), single(t), lw);
        expect(r.heard).toBe(t);
        expect(r.score).toBeGreaterThan(95);
      });

      it(`recognises a wobbly, smaller tone ${t} (level weight ${lw})`, () => {
        // two thirds of the movement, around the middle of the range, with noise
        const c = chaoCurve(ideal[t]).map((x) => 0.5 + (x - 0.5) * 0.66);
        const r = scoreSyllable(jitter(c, 0.06), single(t), lw);
        expect(r.heard).toBe(t);
        expect(r.score).toBeGreaterThan(60);
      });
    }
  }

  it('scores a wrong tone low and says which tone it sounded like', () => {
    for (const [said, target] of [
      ['51', 1],
      ['55', 4],
      ['35', 4],
      ['51', 2],
      ['55', 2],
      ['214', 1],
    ] as [string, Tone][]) {
      const r = scoreSyllable(chaoCurve(said), single(target), 0.45);
      expect(r.heard, `${said} for tone ${target}`).not.toBe(target);
      expect(r.score).toBeLessThan(40);
    }
    expect(scoreSyllable(chaoCurve('51'), single(1), 0.45).heard).toBe(4);
    expect(scoreSyllable(chaoCurve('35'), single(4), 0.45).heard).toBe(2);
  });

  it('accepts a half third (no final rise) for a third tone on its own', () => {
    const r = scoreSyllable(chaoCurve('211'), single(3), 0.45);
    expect(r.heard).toBe(3);
    expect(r.score).toBeGreaterThan(85);
  });

  it('accepts a rising second tone with a small dip first', () => {
    const r = scoreSyllable(chaoCurve('3235'), single(2), 0.45);
    expect(r.heard).toBe(2);
    expect(r.score).toBeGreaterThan(70);
  });

  it('tells a low half third from a fourth tone by height once the range is known', () => {
    const [half] = targets([3, 1]);
    expect(half.shape).toBe('half3');
    expect(scoreSyllable(chaoCurve('21'), half, 0.45).heard).toBe(3);
    expect(scoreSyllable(chaoCurve('51'), half, 0.45).heard).toBe(4);
  });

  it('expects the neutral tone at a height set by the tone before', () => {
    const [, afterThird] = targets([3, 5]);
    expect(afterThird.chao).toBe('44');
    expect(scoreSyllable(chaoCurve('44'), afterThird, 0.45).score).toBeGreaterThan(90);
    const [, afterFourth] = targets([4, 5]);
    expect(scoreSyllable(chaoCurve('21'), afterFourth, 0.45).heard).toBe(5);
  });

  it('ranks closer attempts higher', () => {
    const t = single(4);
    const good = scoreSyllable(chaoCurve('51'), t, 0.45).score;
    const ok = scoreSyllable(chaoCurve('42'), t, 0.45).score;
    const poor = scoreSyllable(chaoCurve('43'), t, 0.45).score;
    expect(good).toBeGreaterThan(ok);
    expect(ok).toBeGreaterThan(poor);
    expect(distance(chaoCurve('51'), chaoCurve('51'), 0.45)).toBe(0);
  });
});
