import { beforeEach, describe, expect, it } from 'vitest';
import { parseJsonl, toJsonl } from '../src/jsonl';
import { replay } from '../src/schedule';
import { addChars, cards, getData, merge, recordReview, resetAll } from '../src/store';
import type { Review } from '../src/types';

const reviews: Review[] = [
  { char: '人', at: '2026-12-01T09:00:00.000Z', date: '2026-12-01', result: 'clean', misses: 0, shown: 0, strokes: 2 },
  { char: '大', at: '2026-12-01T09:01:00.000Z', date: '2026-12-01', result: 'hints', misses: 2, shown: 0, strokes: 3 },
  { char: '人', at: '2026-12-02T08:00:00.000Z', date: '2026-12-02', result: 'clean', misses: 0, shown: 0, strokes: 2 },
];
const added = { 人: '2026-12-01', 大: '2026-12-01', 我: '2026-12-02' };

describe('export', () => {
  const text = toJsonl({ added, reviews, pinyin: (c) => ({ 人: 'rén', 大: 'dà' })[c], now: new Date('2026-12-05T12:00:00Z') });
  const lines = text.trim().split('\n').map((l) => JSON.parse(l));

  it('starts with a meta line that explains the format', () => {
    expect(lines[0]).toMatchObject({ type: 'meta', app: 'hanzi', format_version: 1, exported_at: '2026-12-05T12:00:00.000Z', characters: 3, reviews: 3 });
    expect(lines[0].notes).toMatch(/Leitner/);
  });

  it('has a card line per character with its box and due day', () => {
    const cardLines = lines.filter((l) => l.type === 'card');
    expect(cardLines.map((l) => l.char)).toEqual(['人', '大', '我']);
    expect(cardLines[0]).toEqual({ type: 'card', char: '人', pinyin: 'rén', added: '2026-12-01', box: 2, due: '2026-12-04', reviews: 2, lapses: 0, last_result: 'clean' });
    expect(cardLines[2]).toMatchObject({ char: '我', pinyin: null, box: 0, last_result: null });
  });

  it('has a review line per attempt, oldest first', () => {
    const rl = lines.filter((l) => l.type === 'review');
    expect(rl).toHaveLength(3);
    expect(rl[1]).toEqual({ type: 'review', char: '大', at: '2026-12-01T09:01:00.000Z', date: '2026-12-01', result: 'hints', misses: 2, shown: 0, strokes: 3 });
  });

  it('round-trips: importing the export gives the same schedule', () => {
    const back = parseJsonl(text);
    expect(back.errors).toEqual([]);
    expect(back.added).toEqual(added);
    expect(back.reviews).toEqual(reviews);
    expect([...replay(back.added, back.reviews).values()]).toEqual([...replay(added, reviews).values()]);
  });
});

describe('import', () => {
  it('tolerates code fences, blank lines and unknown types, and reports bad lines', () => {
    const text = [
      '```jsonl',
      '{"type":"meta","app":"hanzi"}',
      '',
      '{"type":"review","char":"山","at":"2026-11-30T10:00:00Z","result":"clean"}',
      '{"type":"review","char":"水","result":"clean"}',
      '{"type":"review","char":"火","at":"2026-11-30T10:00:00Z","result":"great"}',
      'not json',
      '{"type":"something-else"}',
      '```',
    ].join('\n');
    const p = parseJsonl(text);
    expect(p.reviews).toEqual([{ char: '山', at: '2026-11-30T10:00:00Z', date: '2026-11-30', result: 'clean', misses: 0, shown: 0, strokes: 0 }]);
    expect(p.errors).toHaveLength(3);
  });
});

describe('merging into the store', () => {
  beforeEach(() => resetAll());

  it('skips reviews it already has, so importing twice changes nothing', () => {
    addChars(['人']);
    recordReview(reviews[0]);
    const first = merge(added, reviews);
    expect(first).toEqual({ reviews: 2, chars: 2 });
    const second = merge(added, reviews);
    expect(second).toEqual({ reviews: 0, chars: 0 });
    expect(getData().reviews).toHaveLength(3);
    expect(cards().get('人')).toMatchObject({ box: 2 });
    expect(cards().get('我')).toMatchObject({ box: 0 });
  });

  it('keeps the earlier added day', () => {
    addChars(['人'], '2026-12-04');
    merge({ 人: '2026-12-01' }, []);
    expect(getData().added['人']).toBe('2026-12-01');
  });
});
