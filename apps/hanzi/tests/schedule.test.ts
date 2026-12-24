import { describe, expect, it } from 'vitest';
import { addDays, applyReview, daysBetween, due, grade, newCard, nextBox, relativeDay, replay, streak, TOP_BOX } from '../src/schedule';
import type { Result, Review } from '../src/types';

let clock = 0;
function review(char: string, date: string, result: Result, extra: Partial<Review> = {}): Review {
  clock++;
  return { char, at: `${date}T10:00:${String(clock % 60).padStart(2, '0')}.000Z`, date, result, misses: 0, shown: 0, strokes: 4, ...extra };
}

describe('dates', () => {
  it('adds days across months, years and daylight saving', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetween('2026-12-05', '2027-01-04')).toBe(30);
    expect(relativeDay('2026-12-06', '2026-12-05')).toBe('tomorrow');
    expect(relativeDay('2026-12-09', '2026-12-05')).toBe('in 4 days');
  });
});

describe('grading', () => {
  it('is clean only with no wrong strokes and nothing shown', () => {
    expect(grade(0, 0, 7)).toBe('clean');
    expect(grade(1, 0, 7)).toBe('hints');
    expect(grade(3, 1, 7)).toBe('hints');
  });

  it('fails when half the strokes had to be shown, or on giving up', () => {
    expect(grade(9, 3, 7)).toBe('hints');
    expect(grade(12, 4, 7)).toBe('failed');
    expect(grade(3, 1, 1)).toBe('failed');
    expect(grade(0, 0, 7, true)).toBe('failed');
  });
});

describe('Leitner boxes', () => {
  it('moves up on clean, down one on hints, to box 1 on failed', () => {
    expect(nextBox(0, 'clean')).toBe(1);
    expect(nextBox(3, 'clean')).toBe(4);
    expect(nextBox(TOP_BOX, 'clean')).toBe(TOP_BOX);
    expect(nextBox(3, 'hints')).toBe(2);
    expect(nextBox(0, 'hints')).toBe(1);
    expect(nextBox(5, 'failed')).toBe(1);
  });

  it('schedules the next review by the new box: 1, 2, 4, 8 days…', () => {
    let c = newCard('我', '2026-12-01');
    expect(c).toMatchObject({ box: 0, due: '2026-12-01' });
    c = applyReview(c, review('我', '2026-12-01', 'clean'));
    expect(c).toMatchObject({ box: 1, due: '2026-12-02', reviews: 1 });
    c = applyReview(c, review('我', '2026-12-02', 'clean'));
    expect(c).toMatchObject({ box: 2, due: '2026-12-04' });
    c = applyReview(c, review('我', '2026-12-04', 'clean'));
    expect(c).toMatchObject({ box: 3, due: '2026-12-08' });
    c = applyReview(c, review('我', '2026-12-08', 'hints'));
    expect(c).toMatchObject({ box: 2, due: '2026-12-10', lapses: 0 });
    c = applyReview(c, review('我', '2026-12-10', 'failed'));
    expect(c).toMatchObject({ box: 1, due: '2026-12-11', lapses: 1, reviews: 5 });
  });

  it('replays state from the history, in time order, whatever order it is stored in', () => {
    const rs = [review('人', '2026-12-01', 'clean'), review('人', '2026-12-02', 'clean'), review('大', '2026-12-02', 'failed')];
    const cards = replay({ 人: '2026-12-01', 大: '2026-12-02', 一: '2026-12-03' }, [rs[2], rs[1], rs[0]]);
    expect(cards.get('人')).toMatchObject({ box: 2, due: '2026-12-04', added: '2026-12-01' });
    expect(cards.get('大')).toMatchObject({ box: 1, due: '2026-12-03' });
    expect(cards.get('一')).toMatchObject({ box: 0, due: '2026-12-03', reviews: 0 });
  });

  it('a reviewed character without an added day counts from its first review', () => {
    const cards = replay({}, [review('山', '2026-11-20', 'clean')]);
    expect(cards.get('山')).toMatchObject({ added: '2026-11-20', box: 1 });
  });
});

describe('due today', () => {
  it('lists overdue reviews first, then new characters', () => {
    const cards = replay({ 一: '2026-12-05', 二: '2026-12-01', 三: '2026-12-01', 四: '2026-12-01' }, [
      review('二', '2026-12-01', 'clean'), // due 12-02
      review('三', '2026-12-03', 'clean'), // due 12-04
      review('四', '2026-12-05', 'clean'), // due 12-06
    ]);
    expect(due(cards.values(), '2026-12-05').map((c) => c.char)).toEqual(['二', '三', '一']);
    expect(due(cards.values(), '2026-12-06').map((c) => c.char)).toEqual(['二', '三', '四', '一']);
  });
});

describe('streak', () => {
  const rs = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05'].map((d) => review('人', d, 'clean'));

  it('counts consecutive days ending today', () => {
    expect(streak(rs, '2026-12-05')).toEqual({ days: 1, today: true });
    expect(streak([...rs, review('人', '2026-12-04', 'hints')], '2026-12-05')).toEqual({ days: 5, today: true });
  });

  it('keeps yesterday’s streak alive until today is over', () => {
    expect(streak(rs.slice(0, 3), '2026-12-04')).toEqual({ days: 3, today: false });
    expect(streak(rs.slice(0, 3), '2026-12-05')).toEqual({ days: 0, today: false });
  });
});
