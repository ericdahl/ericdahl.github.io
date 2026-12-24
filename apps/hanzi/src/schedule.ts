import type { Card, Result, Review } from './types';

/**
 * A Leitner schedule. Each character sits in a box from 1 to 6, and each box has a review
 * interval that doubles: 1, 2, 4, 8, 16, 32 days.
 *
 *   clean   (written from memory with no wrong strokes)  → up one box
 *   hints   (some wrong strokes, or a stroke shown)       → down one box (not below 1)
 *   failed  (half the strokes or more shown, or gave up)  → back to box 1
 *
 * The next review is the new box's interval after the day of the attempt. A character that has
 * been added but not yet written from memory is in box 0 and due the day it was added.
 */
export const INTERVALS = [0, 1, 2, 4, 8, 16, 32];
export const TOP_BOX = INTERVALS.length - 1;

/** Local calendar day, YYYY-MM-DD. */
export function localDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** YYYY-MM-DD plus n days (calendar arithmetic, so daylight saving can't shift it). */
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** Whole days from a to b. */
export function daysBetween(a: string, b: string): number {
  const ms = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((ms(b) - ms(a)) / 86_400_000);
}

/** Grade an attempt from what happened while writing it. */
export function grade(misses: number, shown: number, strokes: number, gaveUp = false): Result {
  if (gaveUp || (strokes > 0 && shown * 2 >= strokes)) return 'failed';
  if (misses > 0 || shown > 0) return 'hints';
  return 'clean';
}

/** The box after an attempt with this result. */
export function nextBox(box: number, result: Result): number {
  if (result === 'clean') return Math.min(box + 1, TOP_BOX);
  if (result === 'hints') return Math.max(1, box - 1);
  return 1;
}

export function newCard(char: string, added: string): Card {
  return { char, box: 0, due: added, added, reviews: 0, lapses: 0 };
}

/** A card after one review. */
export function applyReview(card: Card, r: Review): Card {
  const box = nextBox(card.box, r.result);
  return {
    ...card,
    box,
    due: addDays(r.date, INTERVALS[box]),
    reviews: card.reviews + 1,
    lapses: card.lapses + (r.result === 'failed' && card.box > 1 ? 1 : 0),
    last: r,
  };
}

/**
 * Every card, replayed from the review history. `added` gives the day each character was added;
 * a character with reviews but no added day (e.g. from an import) counts from its first review.
 */
export function replay(added: Record<string, string>, reviews: Review[]): Map<string, Card> {
  const cards = new Map<string, Card>();
  for (const [char, day] of Object.entries(added)) cards.set(char, newCard(char, day));
  const sorted = [...reviews].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  for (const r of sorted) {
    const card = cards.get(r.char) ?? newCard(r.char, r.date);
    cards.set(r.char, applyReview(card, r));
  }
  return cards;
}

/** Cards due on or before `today`: reviews first (most overdue, then lowest box), then new ones. */
export function due(cards: Iterable<Card>, today: string): Card[] {
  return [...cards]
    .filter((c) => c.due <= today)
    .sort((a, b) => {
      if ((a.box === 0) !== (b.box === 0)) return a.box === 0 ? 1 : -1;
      if (a.box === 0) return a.added < b.added ? -1 : a.added > b.added ? 1 : 0;
      return a.due < b.due ? -1 : a.due > b.due ? 1 : a.box - b.box;
    });
}

/**
 * Days in a row with at least one character written from memory, ending today, or yesterday
 * if nothing has been written yet today (the streak isn't lost until the day is over).
 */
export function streak(reviews: Review[], today: string): { days: number; today: boolean } {
  const days = new Set(reviews.map((r) => r.date));
  const doneToday = days.has(today);
  let day = doneToday ? today : addDays(today, -1);
  let n = 0;
  while (days.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return { days: n, today: doneToday };
}

/** "today", "tomorrow", "in 4 days", "3 days ago"… */
export function relativeDay(date: string, today: string): string {
  const n = daysBetween(today, date);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}
