import { describe, expect, it } from 'vitest';
import { voicedLive } from '../src/contour';
import { PitchTracker } from '../src/yin';
import { concat, silence, voice } from './synth';

function median(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

describe('PitchTracker', () => {
  for (const rate of [44100, 48000]) {
    for (const f of [85, 120, 180, 260, 400]) {
      it(`finds ${f} Hz at ${rate} Hz sample rate`, () => {
        const tr = new PitchTracker(rate);
        const frames = tr.push(voice(() => f, 0.5, rate));
        const voiced = frames.filter((x) => x.conf > 0.8);
        expect(voiced.length).toBeGreaterThan(frames.length * 0.8);
        expect(Math.abs(median(voiced.map((x) => x.f0)) / f - 1)).toBeLessThan(0.01);
      });
    }
  }

  it('makes about 100 frames a second', () => {
    const tr = new PitchTracker(48000);
    const n = tr.push(voice(() => 150, 2)).length;
    expect(n).toBeGreaterThan(190);
    expect(n).toBeLessThan(201);
  });

  it('follows a falling glide', () => {
    const tr = new PitchTracker(48000);
    const frames = tr.push(voice((t) => 240 - 220 * t, 0.5)).filter((x) => x.conf > 0.8);
    const first = frames.slice(2, 6).map((x) => x.f0);
    const last = frames.slice(-6, -2).map((x) => x.f0);
    expect(median(first)).toBeGreaterThan(215);
    expect(median(last)).toBeLessThan(152);
  });

  it('does not report pitch in near-silence or noise', () => {
    const tr = new PitchTracker(48000);
    const quiet = tr.push(silence(0.5));
    const peak = -20;
    expect(quiet.filter((f) => voicedLive(f, peak)).length).toBe(0);
    const noisy = tr.push(silence(0.5, 48000, 0.2));
    expect(noisy.filter((f) => voicedLive(f, peak)).length).toBeLessThan(noisy.length * 0.1);
  });

  it('keeps timing across blocks', () => {
    const tr = new PitchTracker(48000);
    const audio = concat(silence(0.3), voice(() => 200, 0.4), silence(0.3));
    const frames = [];
    for (let i = 0; i < audio.length; i += 128) frames.push(...tr.push(audio.subarray(i, i + 128)));
    const voiced = frames.filter((f) => voicedLive(f, -10));
    expect(voiced[0].t).toBeGreaterThan(0.27);
    expect(voiced[0].t).toBeLessThan(0.36);
    expect(voiced[voiced.length - 1].t).toBeGreaterThan(0.64);
    expect(voiced[voiced.length - 1].t).toBeLessThan(0.73);
  });
});
