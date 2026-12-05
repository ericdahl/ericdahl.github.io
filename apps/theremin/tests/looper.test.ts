import { describe, expect, it } from 'vitest';
import { impulseResponse, rng } from '../src/audio';
import { Loop, MAX_LOOP_SECONDS } from '../src/looper';
import { DEFAULTS, sanitize } from '../src/settings';

const on = (freq: number) => ({ freq, gain: 0.5, mod: 0 });

describe('Loop', () => {
  it('plays back the frame in effect at each moment, wrapping around', () => {
    const loop = new Loop();
    loop.record(0, [on(220)]);
    loop.record(0.5, [on(330)]);
    loop.record(1, [null]);
    expect(loop.finish(1.5)).toBe(true);
    expect(loop.at(0)?.voices[0]?.freq).toBe(220);
    expect(loop.at(0.49)?.voices[0]?.freq).toBe(220);
    expect(loop.at(0.5)?.voices[0]?.freq).toBe(330);
    expect(loop.at(1.2)?.voices[0]).toBeNull();
    expect(loop.at(1.5 + 0.6)?.voices[0]?.freq).toBe(330); // second time round
    expect(loop.at(3 * 1.5 + 0.1)?.voices[0]?.freq).toBe(220);
  });

  it('copies frames, so later changes to the live voice do not leak in', () => {
    const loop = new Loop();
    const v = on(440);
    loop.record(0, [v]);
    v.freq = 880;
    loop.finish(1);
    expect(loop.at(0.2)?.voices[0]?.freq).toBe(440);
  });

  it('counts voice slots across frames', () => {
    const loop = new Loop();
    loop.record(0, [on(220)]);
    loop.record(0.1, [on(220), null, on(440)]);
    expect(loop.slots).toBe(3);
  });

  it('ignores out-of-order frames and stops at the maximum length', () => {
    const loop = new Loop();
    loop.record(1, [on(220)]);
    expect(loop.record(0.5, [on(330)])).toBe(true);
    expect(loop.frames).toHaveLength(1);
    expect(loop.record(MAX_LOOP_SECONDS + 0.1, [on(330)])).toBe(false);
  });

  it('refuses loops that are too short or silent', () => {
    const short = new Loop();
    short.record(0, [on(220)]);
    expect(short.finish(0.2)).toBe(false);
    const silent = new Loop();
    silent.record(0, [null]);
    silent.record(1, [{ freq: 220, gain: 0, mod: 0 }]);
    expect(silent.finish(2)).toBe(false);
    expect(new Loop().at(1)).toBeNull();
  });
});

describe('reverb impulse response', () => {
  it('is stereo, the right length, and decays', () => {
    const ir = impulseResponse(8000, 2);
    expect(ir).toHaveLength(2);
    expect(ir[0]).toHaveLength(16000);
    const energy = (a: Float32Array, from: number, to: number) => a.slice(from, to).reduce((s, v) => s + v * v, 0);
    const early = energy(ir[0], 0, 4000);
    const late = energy(ir[0], 12000, 16000);
    expect(early).toBeGreaterThan(late * 50);
    expect(ir[0][0]).toBe(0); // pre-delay
    expect(ir[0][ir[0].length - 1]).toBeCloseTo(0, 5);
  });

  it('has different left and right channels, the same on every run', () => {
    const a = impulseResponse(8000, 0.5);
    const b = impulseResponse(8000, 0.5);
    expect(a[0]).toEqual(b[0]);
    expect(a[0]).not.toEqual(a[1]);
  });

  it('uses a deterministic noise source in [0, 1)', () => {
    const r = rng(1);
    const xs = Array.from({ length: 1000 }, r);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
    expect(rng(1)()).toBe(xs[0]);
  });
});

describe('settings', () => {
  it('fills in defaults for anything missing or broken', () => {
    expect(sanitize(null)).toEqual(DEFAULTS);
    expect(sanitize({ instrument: 'kazoo', key: 99, octave: 2.6, glide: 'slow', echo: -1 })).toEqual({ ...DEFAULTS, key: 11, octave: 3, echo: 0 });
    expect(sanitize({ instrument: 'choir', scale: 'blues', leftHanded: true, pinch: 'filter' })).toMatchObject({ instrument: 'choir', scale: 'blues', leftHanded: true, pinch: 'filter' });
  });
});
