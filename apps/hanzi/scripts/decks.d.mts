// Types for scripts/decks.mjs, so the unit tests can import it.
import type { CharInfo, Deck } from '../src/types';

export interface Story {
  id: string;
  title: string;
  en: string;
  level: number;
  kind: 'story' | 'poem';
  fix: Record<string, string>;
  lines: { zh: string; en: string }[];
}

export interface HskWord {
  level: number;
  word: string;
  en: string;
}

export interface GlossEntry {
  readings: string[] | null;
  gloss: string;
  words: { w: string; en: string }[];
}

export type PinyinFn = (text: string) => string[];

export function hanChars(s: string): string[];
export function parseStory(id: string, text: string): Story;
export function storyDecks(stories: Story[]): Deck[];
export function parseHsk(text: string): HskWord[];
export function hskDecks(words: HskWord[]): Deck[];
export function parseGlossary(text: string): Map<string, GlossEntry>;
export const WORD_FIXES: Record<string, string>;
export function wordPinyin(word: string, pinyin: PinyinFn, fixes?: Record<string, string>): string[];
export function joinPinyin(word: string, syllables: string[]): string;
export function buildData(input: { stories: Story[]; hsk: HskWord[]; glossary: Map<string, GlossEntry>; pinyin: PinyinFn }): {
  decks: Deck[];
  chars: Record<string, CharInfo>;
  missing: string[];
};
export function readStories(dir?: string): Story[];
export function pinyinPro(): Promise<PinyinFn>;
