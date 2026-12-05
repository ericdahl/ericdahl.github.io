import { describe, expect, it } from 'vitest';
import { analyse } from '../src/analyse';
import { clean, segment, utterance } from '../src/contour';
import { addRecording, learnedRange, midi, provisionalRange, type VoiceData } from '../src/range';
import { PitchTracker } from '../src/yin';
import { chaoF0, concat, frames, silence, voice } from './synth';

const fresh: VoiceData = { samples: [], recordings: 0 };

/** A calibrated speaker whose range is 110-220 Hz. */
function calibrated(): VoiceData {
  let v = fresh;
  for (let k = 0; k < 4; k++) {
    const p: number[] = [];
    for (let i = 0; i <= 100; i++) p.push(midi(110) + (12 * i) / 100);
    v = addRecording(v, p);
  }
  return v;
}

describe('range', () => {
  it('learns a range after a few recordings', () => {
    expect(learnedRange(fresh)).toBeNull();
    const r = learnedRange(calibrated())!;
    expect(r.lo).toBeCloseTo(midi(110) + 0.6, 0);
    expect(r.hi).toBeCloseTo(midi(220) - 0.6, 0);
  });

  it('makes a provisional range at least 8 semitones wide', () => {
    const r = provisionalRange([60, 60.5, 61]);
    expect(r.hi - r.lo).toBeCloseTo(8);
    expect((r.hi + r.lo) / 2).toBeCloseTo(60.5);
  });
});

describe('contour', () => {
  it('folds octave jumps back and drops blips', () => {
    const f = frames([{ chao: '33', dur: 0.4 }]);
    f[30].f0 *= 2;
    f[31].f0 *= 2;
    f[5] = { t: f[5].t, f0: 300, conf: 0.9, db: -20 };
    const pts = clean(f);
    expect(Number.isNaN(pts[5].m)).toBe(true);
    expect(Math.abs(pts[30].m - midi(155.6))).toBeLessThan(0.5);
  });

  it('finds the utterance among stray sounds', () => {
    const f = frames([{ chao: '51', dur: 0.4 }]);
    for (let i = 0; i < 6; i++) f.push({ t: f[f.length - 1].t + 0.01, f0: 0, conf: 0, db: -70 });
    for (let i = 0; i < 60; i++) f.push({ t: f[f.length - 1].t + 0.01, f0: 0, conf: 0, db: -70 });
    for (let i = 0; i < 6; i++) f.push({ t: f[f.length - 1].t + 0.01, f0: 200, conf: 0.9, db: -25 });
    const [s, e] = utterance(clean(f))!;
    expect(e - s).toBeGreaterThan(35);
    expect(e - s).toBeLessThan(45);
  });

  it('splits two syllables at an unvoiced gap', () => {
    const f = frames([
      { chao: '55', dur: 0.3, gap: 0.08 },
      { chao: '51', dur: 0.3 },
    ]);
    const pts = clean(f);
    const [s, e] = utterance(pts)!;
    const [a, b] = segment(pts, s, e, [1, 1]);
    expect(a[1]).toBeGreaterThanOrEqual(s + 29);
    expect(a[1]).toBeLessThanOrEqual(s + 39);
    expect(b[1]).toBe(e);
  });

  it('splits continuous voicing at a dip in loudness', () => {
    const f = frames([
      { chao: '35', dur: 0.32, dip: true },
      { chao: '214', dur: 0.45, dip: true },
    ]);
    const pts = clean(f);
    const [s, e] = utterance(pts)!;
    const [a] = segment(pts, s, e, [1, 1.3]);
    expect(Math.abs(a[1] - (s + 32))).toBeLessThanOrEqual(3);
  });
});

describe('analyse', () => {
  it('needs some voice', () => {
    const r = analyse(frames([]), [1], fresh);
    expect(r.ok).toBe(false);
  });

  for (const [chao, tone] of [
    ['55', 1],
    ['35', 2],
    ['214', 3],
    ['51', 4],
  ] as const) {
    it(`hears tone ${tone} from frames, before and after calibration`, () => {
      for (const v of [fresh, calibrated()]) {
        const r = analyse(frames([{ chao, dur: 0.42 }]), [tone], v);
        if (!r.ok) throw new Error(r.reason);
        expect(r.syllables[0].heard).toBe(tone);
        expect(r.score).toBeGreaterThan(75);
      }
    });
  }

  it('scores 你好 said with sandhi (ní hǎo) as correct', () => {
    const f = frames([
      { chao: '35', dur: 0.3, gap: 0.05 },
      { chao: '214', dur: 0.42 },
    ]);
    const r = analyse(f, [3, 3], calibrated());
    if (!r.ok) throw new Error(r.reason);
    expect(r.syllables.map((s) => s.heard)).toEqual([2, 3]);
    expect(r.score).toBeGreaterThan(70);
  });

  it('scores 老师 with a half third then a first tone', () => {
    const f = frames([
      { chao: '21', dur: 0.28, gap: 0.12 },
      { chao: '55', dur: 0.36 },
    ]);
    const r = analyse(f, [3, 1], calibrated());
    if (!r.ok) throw new Error(r.reason);
    expect(r.syllables.map((s) => s.heard)).toEqual([3, 1]);
    expect(r.score).toBeGreaterThan(70);
  });

  it('flags the wrong second syllable in a pair', () => {
    const f = frames([
      { chao: '51', dur: 0.3, gap: 0.1 },
      { chao: '55', dur: 0.36 },
    ]);
    const r = analyse(f, [4, 4], calibrated());
    if (!r.ok) throw new Error(r.reason);
    expect(r.syllables[0].heard).toBe(4);
    expect(r.syllables[1].heard).toBe(1);
    expect(r.syllables[1].score).toBeLessThan(50);
  });

  const track = (audio: Float32Array) => {
    const tr = new PitchTracker(44100);
    const f = [];
    for (let i = 0; i < audio.length; i += 128) f.push(...tr.push(audio.subarray(i, i + 128)));
    return f;
  };

  for (const [lo, hi, who] of [
    [95, 170, 'low'],
    [180, 340, 'high'],
  ] as const) {
    it(`hears all four tones from audio in a ${who} voice`, () => {
      for (const [chao, tone] of [
        ['44', 1],
        ['3235', 2],
        ['2114', 3],
        ['52', 4],
      ] as const) {
        const audio = concat(silence(0.25, 44100), voice(chaoF0(chao, 0.42, lo, hi), 0.42, 44100), silence(0.25, 44100));
        const r = analyse(track(audio), [tone], fresh);
        if (!r.ok) throw new Error(r.reason);
        expect(r.syllables[0].heard, `${chao} in a ${who} voice`).toBe(tone);
      }
    });
  }

  it('splits a word at a fricative between its syllables (谢谢 xièxie)', () => {
    const audio = concat(
      silence(0.25, 44100),
      silence(0.1, 44100, 0.05), // "x"
      voice(chaoF0('51', 0.3, 110, 220), 0.3, 44100),
      silence(0.09, 44100, 0.05), // "x"
      voice(chaoF0('21', 0.18, 110, 220), 0.18, 44100),
      silence(0.25, 44100),
    );
    const r = analyse(track(audio), [4, 5], calibrated());
    if (!r.ok) throw new Error(r.reason);
    expect(r.syllables.map((s) => s.heard)).toEqual([4, 5]);
    expect(r.score).toBeGreaterThan(70);
  });

  it('hears a synthetic falling voice as tone 4, from audio through the pitch tracker', () => {
    const audio = concat(silence(0.3), voice(chaoF0('51', 0.45, 120, 240), 0.45), silence(0.3));
    const tr = new PitchTracker(48000);
    const f = [];
    for (let i = 0; i < audio.length; i += 128) f.push(...tr.push(audio.subarray(i, i + 128)));
    for (const v of [fresh, calibrated()]) {
      const r = analyse(f, [4], v);
      if (!r.ok) throw new Error(r.reason);
      expect(r.syllables[0].heard).toBe(4);
      expect(r.score).toBeGreaterThan(70);
    }
  });
});
