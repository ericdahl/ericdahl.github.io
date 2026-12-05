import { describe, expect, it } from 'vitest';
import type { Tone } from '../src/pinyin';
import { pairStats, practiceDays, toneStats, weakestPair } from '../src/progress';
import type { Attempt } from '../src/store';

const DAY = 86_400_000;
const T0 = new Date(2026, 10, 20, 12).getTime();

function attempt(id: string, tones: Tone[], said: Tone[], scores: number[], day = 0, deck: Attempt['deck'] = 'pairs'): Attempt {
  return { t: T0 + day * DAY, id, deck, tones, said, heard: said, scores, score: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) };
}

describe('progress', () => {
  const history = [
    attempt('s-ma4', [4], [4], [90], 0, 'syllables'),
    attempt('p-ni3hao3', [3, 3], [2, 3], [80, 50], 0),
    attempt('p-ni3hao3', [3, 3], [2, 3], [70, 40], 1),
    attempt('p-mei3guo2', [3, 2], [3, 2], [60, 80], 1),
    attempt('p-mei3guo2', [3, 2], [3, 2], [70, 90], 2),
    attempt('p-xie4xie5', [4, 5], [4, 5], [20, 30], 2),
  ];

  it('averages each tone under the tone it is said with', () => {
    const s = toneStats(history);
    const by = (t: Tone) => s.find((x) => x.tone === t)!;
    // 你好's first syllable counts as a second tone
    expect(by(2).n).toBe(4);
    expect(by(2).recent).toBe(Math.round((80 + 70 + 80 + 90) / 4));
    expect(by(3).recent).toBe(Math.round((50 + 40 + 60 + 70) / 4));
    expect(by(3).days.map((d) => d.avg)).toEqual([50, 50, 70]);
    expect(by(5).n).toBe(1);
  });

  it('groups two-syllable words by written tone pair', () => {
    const p = pairStats(history);
    expect(p.get('3-3')).toMatchObject({ n: 2, avg: 60 });
    expect(p.get('3-2')).toMatchObject({ n: 2, avg: 75 });
    expect(p.has('4')).toBe(false);
  });

  it('finds the weakest pair, preferring ones tried more than once', () => {
    expect(weakestPair(history)?.key).toBe('3-3');
    expect(weakestPair(history.slice(-1))?.key).toBe('4-5');
    expect(weakestPair([])).toBeNull();
  });

  it('lists practice days', () => {
    expect(practiceDays(history)).toHaveLength(3);
  });
});
