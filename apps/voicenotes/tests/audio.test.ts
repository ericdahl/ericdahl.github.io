import { describe, expect, it } from 'vitest';
import { downmix, formatTime, frameRms, resample } from '../src/audio';
import { pickMimeType } from '../src/media';

function sine(freq: number, rate: number, seconds: number, amp = 0.5): Float32Array {
  const out = new Float32Array(Math.round(rate * seconds));
  for (let i = 0; i < out.length; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / rate);
  return out;
}

function rms(x: Float32Array, from = 0, to = x.length): number {
  let s = 0;
  for (let i = from; i < to; i++) s += x[i] * x[i];
  return Math.sqrt(s / (to - from));
}

/** Zero crossings per second, a rough frequency estimate. */
function crossingsPerSecond(x: Float32Array, rate: number): number {
  let n = 0;
  for (let i = 1; i < x.length; i++) if ((x[i - 1] < 0) !== (x[i] < 0)) n++;
  return n / 2 / (x.length / rate);
}

describe('resample', () => {
  it('48 kHz to 16 kHz gives a third of the samples', () => {
    expect(resample(new Float32Array(48_000), 48_000, 16_000).length).toBe(16_000);
    expect(resample(new Float32Array(44_100 * 2), 44_100, 16_000).length).toBe(32_000);
  });

  it('keeps a constant level (DC gain of 1), edges included', () => {
    const out = resample(new Float32Array(4800).fill(0.25), 48_000, 16_000);
    for (const v of out) expect(v).toBeCloseTo(0.25, 5);
  });

  it('keeps a speech-band tone: same frequency and loudness', () => {
    const out = resample(sine(440, 48_000, 1), 48_000, 16_000);
    expect(crossingsPerSecond(out, 16_000)).toBeCloseTo(440, -1);
    expect(rms(out, 200, out.length - 200)).toBeCloseTo(0.5 / Math.SQRT2, 2);
    const out44 = resample(sine(3000, 44_100, 1), 44_100, 16_000);
    expect(crossingsPerSecond(out44, 16_000)).toBeCloseTo(3000, -2);
    expect(rms(out44, 200, out44.length - 200)).toBeCloseTo(0.5 / Math.SQRT2, 2);
  });

  it('removes content above the new Nyquist frequency instead of aliasing it', () => {
    // 12 kHz would alias to 4 kHz at 16 kHz without the low-pass filter.
    const out = resample(sine(12_000, 48_000, 1), 48_000, 16_000);
    expect(rms(out, 200, out.length - 200)).toBeLessThan(0.01);
  });

  it('upsamples too', () => {
    const out = resample(sine(500, 8000, 1), 8000, 16_000);
    expect(out.length).toBe(16_000);
    expect(crossingsPerSecond(out, 16_000)).toBeCloseTo(500, -1);
  });

  it('copies when the rate already matches', () => {
    const x = sine(100, 16_000, 0.1);
    const y = resample(x, 16_000, 16_000);
    expect(y).toEqual(x);
    expect(y).not.toBe(x);
  });
});

describe('downmix', () => {
  it('averages channels', () => {
    const l = Float32Array.from([1, 0, 0.5]);
    const r = Float32Array.from([0, 1, 0.5]);
    expect([...downmix([l, r])]).toEqual([0.5, 0.5, 0.5]);
  });
  it('passes mono through', () => {
    const m = Float32Array.from([0.1, 0.2]);
    expect(downmix([m])).toBe(m);
  });
});

describe('frameRms', () => {
  it('measures each frame', () => {
    const x = new Float32Array(300);
    x.fill(0.5, 100, 200);
    const r = frameRms(x, 100);
    expect([...r].map((v) => Math.round(v * 100) / 100)).toEqual([0, 0.5, 0]);
  });
});

describe('formatTime', () => {
  it('formats minutes and hours', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(5.9)).toBe('0:05');
    expect(formatTime(65)).toBe('1:05');
    expect(formatTime(3723)).toBe('1:02:03');
  });
});

describe('pickMimeType', () => {
  const chrome = (t: string) => t.startsWith('audio/webm') || t.startsWith('audio/mp4');
  it('uses WebM/Opus on Chrome and MP4/AAC on Safari', () => {
    expect(pickMimeType(chrome, false)).toBe('audio/webm;codecs=opus');
    expect(pickMimeType(chrome, true)).toBe('audio/mp4;codecs=mp4a.40.2');
    expect(pickMimeType((t) => t === 'audio/mp4', false)).toBe('audio/mp4');
    expect(pickMimeType(() => false, false)).toBe('');
  });
});
