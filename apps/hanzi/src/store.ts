import { localDate, replay } from './schedule';
import { load, save } from './storage';
import type { Card, Review } from './types';

/**
 * Everything the app keeps, in one localStorage entry. Card state isn't stored: it is replayed
 * from the reviews, so an import only has to merge reviews.
 */
export interface Data {
  v: 1;
  /** character → day it was added to the review queue */
  added: Record<string, string>;
  reviews: Review[];
  /** last deck opened, for "Continue" on the home screen */
  lastDeck?: string;
  settings: Settings;
}

export interface Settings {
  /** stroke numbers while watching and tracing */
  numbers: boolean;
  /** stroke matching: 1 is hanzi-writer's default, higher is more forgiving */
  leniency: number;
  /** a new session's batch of new characters */
  batch: number;
}

const KEY = 'hanzi.v1';
const DEFAULTS: Settings = { numbers: true, leniency: 1, batch: 5 };

function fresh(): Data {
  return { v: 1, added: {}, reviews: [], settings: { ...DEFAULTS } };
}

let data: Data = (() => {
  const d = load<Data | null>(KEY, null);
  if (!d || d.v !== 1) return fresh();
  return { ...fresh(), ...d, settings: { ...DEFAULTS, ...d.settings } };
})();
let cardCache: Map<string, Card> | null = null;

function commit(): void {
  cardCache = null;
  save(KEY, data);
}

export function getData(): Data {
  return data;
}

export function settings(): Settings {
  return data.settings;
}

export function updateSettings(patch: Partial<Settings>): void {
  data.settings = { ...data.settings, ...patch };
  commit();
}

export function setLastDeck(id: string): void {
  if (data.lastDeck === id) return;
  data.lastDeck = id;
  save(KEY, data);
}

export function cards(): Map<string, Card> {
  cardCache ??= replay(data.added, data.reviews);
  return cardCache;
}

export function card(char: string): Card | undefined {
  return cards().get(char);
}

/** Put characters in the review queue (no-op for ones already there). */
export function addChars(chars: Iterable<string>, day = localDate()): void {
  let changed = false;
  for (const c of chars) {
    if (!data.added[c] && !data.reviews.some((r) => r.char === c)) {
      data.added[c] = day;
      changed = true;
    }
  }
  if (changed) commit();
}

export function recordReview(r: Review): void {
  if (!data.added[r.char]) data.added[r.char] = r.date;
  data.reviews.push(r);
  commit();
}

export function reviewsOf(char: string): Review[] {
  return data.reviews.filter((r) => r.char === char).sort((a, b) => (a.at < b.at ? 1 : -1));
}

/** Take a character out of the schedule, with its history. */
export function forget(char: string): void {
  delete data.added[char];
  data.reviews = data.reviews.filter((r) => r.char !== char);
  commit();
}

/** Merge imported reviews and added days. Reviews are matched on character and time. */
export function merge(added: Record<string, string>, reviews: Review[]): { reviews: number; chars: number } {
  const seen = new Set(data.reviews.map((r) => `${r.char}@${r.at}`));
  let nReviews = 0;
  for (const r of reviews) {
    const k = `${r.char}@${r.at}`;
    if (seen.has(k)) continue;
    seen.add(k);
    data.reviews.push(r);
    nReviews++;
  }
  let nChars = 0;
  for (const [c, day] of Object.entries(added)) {
    if (!data.added[c]) nChars++;
    if (!data.added[c] || day < data.added[c]) data.added[c] = day;
  }
  commit();
  return { reviews: nReviews, chars: nChars };
}

export function resetAll(): void {
  data = fresh();
  commit();
}
