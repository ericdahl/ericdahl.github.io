import { describe, expect, it } from 'vitest';
import { appendSegments, cleanText, isSilent, joinText, planWindows, segmentAt, windowSegments } from '../src/chunks';

const RATE = 16_000;

/** Loud noise with silent gaps at the given seconds. */
function speechWithGaps(seconds: number, gaps: number[]): Float32Array {
  const x = new Float32Array(seconds * RATE);
  let seed = 1;
  for (let i = 0; i < x.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    x[i] = (seed / 0x7fffffff - 0.5) * 0.4;
  }
  for (const g of gaps) x.fill(0, Math.round((g - 0.25) * RATE), Math.round((g + 0.25) * RATE));
  return x;
}

describe('planWindows', () => {
  it('keeps short audio in one window', () => {
    expect(planWindows(new Float32Array(10 * RATE))).toEqual([{ start: 0, end: 10 * RATE }]);
    expect(planWindows(new Float32Array(0))).toEqual([{ start: 0, end: 0 }]);
  });

  it('cuts long audio at the quietest moment between 20 and 29 seconds', () => {
    const x = speechWithGaps(70, [24, 50]);
    const w = planWindows(x);
    expect(w).toHaveLength(3);
    expect(w[0].start).toBe(0);
    expect(Math.abs(w[0].end / RATE - 24)).toBeLessThan(0.15);
    expect(Math.abs(w[1].end / RATE - 50)).toBeLessThan(0.15);
    expect(w[2].end).toBe(x.length);
    // contiguous and never longer than 29 s
    for (let i = 0; i < w.length; i++) {
      if (i) expect(w[i].start).toBe(w[i - 1].end);
      expect(w[i].end - w[i].start).toBeLessThanOrEqual(29 * RATE);
    }
  });

  it('still cuts within 29 seconds when there is no pause', () => {
    const w = planWindows(speechWithGaps(100, []));
    expect(w.length).toBeGreaterThanOrEqual(4);
    expect(w.length).toBeLessThanOrEqual(5);
    for (const x of w) expect(x.end - x.start).toBeLessThanOrEqual(29 * RATE);
  });
});

describe('isSilent', () => {
  it('spots silence and speech', () => {
    const x = speechWithGaps(4, []);
    x.fill(0, 0, 2 * RATE);
    expect(isSilent(x, { start: 0, end: 2 * RATE })).toBe(true);
    expect(isSilent(x, { start: 0, end: 4 * RATE })).toBe(false);
  });
});

describe('windowSegments', () => {
  it('shifts timestamps by the window start and fills a missing end', () => {
    const segs = windowSegments(
      [
        { text: ' Hello there.', timestamp: [0, 2.5] },
        { text: ' How are you?', timestamp: [2.5, null] },
      ],
      29,
      12,
    );
    expect(segs).toEqual([
      { start: 29, end: 31.5, text: 'Hello there.' },
      { start: 31.5, end: 41, text: 'How are you?' },
    ]);
  });

  it('keeps times inside the window and drops noise tags and repeats', () => {
    const segs = windowSegments(
      [
        { text: '[BLANK_AUDIO]', timestamp: [0, 1] },
        { text: ' Buy milk.', timestamp: [1, 3] },
        { text: ' buy milk', timestamp: [3, 5] },
        { text: ' (music)', timestamp: [5, 6] },
        { text: ' Then call Sam.', timestamp: [6, 40] },
      ],
      0,
      10,
    );
    expect(segs).toEqual([
      { start: 1, end: 5, text: 'Buy milk.' },
      { start: 6, end: 10, text: 'Then call Sam.' },
    ]);
  });
});

describe('appendSegments', () => {
  it('keeps time moving forward across windows and drops a repeat at the cut', () => {
    const a = [{ start: 0, end: 24, text: 'First part.' }];
    const b = [
      { start: 24, end: 25, text: 'first part' },
      { start: 23.5, end: 30, text: 'Second part.' },
    ];
    const out = appendSegments(a, b);
    expect(out).toEqual([
      { start: 0, end: 25, text: 'First part.' },
      { start: 25, end: 30, text: 'Second part.' },
    ]);
    expect(a[0].end).toBe(24); // input untouched
    expect(joinText(out)).toBe('First part. Second part.');
  });
});

describe('segmentAt', () => {
  const segs = [
    { start: 0.5, end: 2, text: 'a' },
    { start: 2, end: 5, text: 'b' },
    { start: 7, end: 9, text: 'c' },
  ];
  it('finds the segment that is playing', () => {
    expect(segmentAt(segs, 0)).toBe(-1);
    expect(segmentAt(segs, 0.5)).toBe(0);
    expect(segmentAt(segs, 1.99)).toBe(0);
    expect(segmentAt(segs, 2)).toBe(1);
    expect(segmentAt(segs, 6)).toBe(1); // in a gap: the last one stays lit
    expect(segmentAt(segs, 100)).toBe(2);
    expect(segmentAt([], 3)).toBe(-1);
  });
});

describe('cleanText', () => {
  it('trims and drops bracketed noise, keeps real text with brackets', () => {
    expect(cleanText('  hi   there ')).toBe('hi there');
    expect(cleanText('[Music]')).toBe('');
    expect(cleanText('♪ ♪')).toBe('');
    expect(cleanText('(laughs) That was funny.')).toBe('(laughs) That was funny.');
  });
});
