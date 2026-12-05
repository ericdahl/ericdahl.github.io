import { replay } from './schedule';
import type { Card, Result, Review } from './types';

/**
 * JSON Lines export: one self-describing object per line.
 *
 *   {"type":"meta", ...}     format notes, export time, time zone
 *   {"type":"card", ...}     one per character in the schedule: box, next review, counts
 *   {"type":"review", ...}   one per write-from-memory attempt
 *
 * Card lines are a convenience for whoever reads the file. Import only needs the review lines
 * (and a card's `added` day): the schedule is replayed from the history.
 */
export const FORMAT_VERSION = 1;

interface ExportInput {
  added: Record<string, string>;
  reviews: Review[];
  /** pinyin for card lines */
  pinyin?: (char: string) => string | undefined;
  now?: Date;
}

export function cardLine(c: Card, pinyin?: string) {
  return {
    type: 'card',
    char: c.char,
    pinyin: pinyin ?? null,
    added: c.added,
    box: c.box,
    due: c.due,
    reviews: c.reviews,
    lapses: c.lapses,
    last_result: c.last?.result ?? null,
  };
}

export function reviewLine(r: Review) {
  return { type: 'review', char: r.char, at: r.at, date: r.date, result: r.result, misses: r.misses, shown: r.shown, strokes: r.strokes };
}

export function toJsonl(input: ExportInput): string {
  const now = input.now ?? new Date();
  const cards = [...replay(input.added, input.reviews).values()].sort((a, b) => (a.added < b.added ? -1 : a.added > b.added ? 1 : a.char < b.char ? -1 : 1));
  const reviews = [...input.reviews].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const lines: unknown[] = [
    {
      type: 'meta',
      app: 'hanzi',
      format_version: FORMAT_VERSION,
      exported_at: now.toISOString(),
      time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      characters: cards.length,
      reviews: reviews.length,
      notes:
        'Chinese character writing practice, one JSON object per line. "review" lines are attempts to write a character ' +
        'from memory: result is clean (no wrong strokes), hints (some wrong strokes or a stroke shown) or failed (half the ' +
        'strokes shown, or gave up); misses = wrong strokes, shown = strokes revealed. "card" lines give each character\'s ' +
        'Leitner box (1-6, review intervals 1/2/4/8/16/32 days; 0 = not yet written) and next due date. Dates are local days.',
    },
    ...cards.map((c) => cardLine(c, input.pinyin?.(c.char))),
    ...reviews.map(reviewLine),
  ];
  return lines.map((l) => JSON.stringify(l)).join('\n') + '\n';
}

const RESULTS: Result[] = ['clean', 'hints', 'failed'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export interface Parsed {
  added: Record<string, string>;
  reviews: Review[];
  errors: string[];
}

/** Read an export back. Unknown line types are skipped; bad lines are reported, not fatal. */
export function parseJsonl(text: string): Parsed {
  const out: Parsed = { added: {}, reviews: [], errors: [] };
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('```')) return;
    let o: Record<string, unknown>;
    try {
      o = JSON.parse(line);
    } catch {
      out.errors.push(`line ${i + 1}: not JSON`);
      return;
    }
    if (!o || typeof o !== 'object') return;
    const char = typeof o.char === 'string' ? [...o.char][0] : undefined;
    if (o.type === 'card') {
      if (!char || typeof o.added !== 'string' || !DAY.test(o.added)) {
        out.errors.push(`line ${i + 1}: card needs char and added`);
        return;
      }
      if (!out.added[char] || o.added < out.added[char]) out.added[char] = o.added;
    } else if (o.type === 'review') {
      const at = typeof o.at === 'string' && !Number.isNaN(Date.parse(o.at)) ? o.at : undefined;
      const result = RESULTS.includes(o.result as Result) ? (o.result as Result) : undefined;
      if (!char || !at || !result) {
        out.errors.push(`line ${i + 1}: review needs char, at and result`);
        return;
      }
      const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);
      const date = typeof o.date === 'string' && DAY.test(o.date) ? o.date : at.slice(0, 10);
      out.reviews.push({ char, at, date, result, misses: num(o.misses), shown: num(o.shown), strokes: num(o.strokes) });
    }
  });
  return out;
}
