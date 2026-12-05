/** How a write-from-memory attempt went. */
export type Result = 'clean' | 'hints' | 'failed';

/** One write-from-memory attempt. Reviews are the whole history: card state is replayed from them. */
export interface Review {
  char: string;
  /** ISO timestamp */
  at: string;
  /** local calendar day, YYYY-MM-DD */
  date: string;
  result: Result;
  /** strokes drawn wrong */
  misses: number;
  /** strokes that had to be shown (after three misses, or with the Hint button) */
  shown: number;
  strokes: number;
}

/** Where a character stands in the Leitner schedule. */
export interface Card {
  char: string;
  /** 0 = not written from memory yet; 1–6 = Leitner box */
  box: number;
  /** YYYY-MM-DD the character is next due */
  due: string;
  /** YYYY-MM-DD it was first added */
  added: string;
  reviews: number;
  /** times it fell back to box 1 */
  lapses: number;
  last?: Review;
}

export interface Word {
  w: string;
  py: string;
  en: string;
}

export interface CharInfo {
  py: string;
  alt?: string[];
  gloss: string;
  words: Word[];
  /** an example sentence from Tīngdú */
  line?: { story: string; zh: string; en: string };
}

export interface Deck {
  id: string;
  kind: 'story' | 'poem' | 'hsk';
  level: number;
  title: string;
  titlePy?: string;
  en: string;
  /** characters new in this deck */
  chars: string;
  /** every character in it */
  all: string;
}

/** Stroke data as published in hanzi-writer-data (from Make Me a Hanzi). */
export interface StrokeData {
  strokes: string[];
  medians: number[][][];
  radStrokes?: number[];
}
