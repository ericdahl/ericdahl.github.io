import raw from './generated/decks.json?raw';
import type { CharInfo, Deck } from './types';

/** Built by scripts/decks.mjs from Tīngdú's stories, data/hsk.txt and data/glossary.txt. */
const data = JSON.parse(raw) as { decks: Deck[]; chars: Record<string, CharInfo> };

export const decks: Deck[] = data.decks;

export function deck(id: string): Deck | undefined {
  return decks.find((d) => d.id === id);
}

export function info(char: string): CharInfo | undefined {
  return data.chars[char];
}

/** Decks a character is in (as a new character, or anywhere in a story). */
export function decksWith(char: string): Deck[] {
  return decks.filter((d) => d.all.includes(char));
}


/** Readings for characters outside the decks, from pinyin-pro (loaded only when needed). */
const extra = new Map<string, string[]>();

export async function lookupPinyin(chars: string[]): Promise<void> {
  const missing = chars.filter((c) => !data.chars[c] && !extra.has(c));
  if (!missing.length) return;
  const { pinyin } = await import('pinyin-pro');
  for (const c of missing) extra.set(c, pinyin(c, { multiple: true, type: 'array' }));
}

/** What the app knows about any character: the deck entry, or just pinyin-pro's reading. */
export function describe(char: string): CharInfo {
  const known = data.chars[char];
  if (known) return known;
  const [py = '', ...alt] = extra.get(char) ?? [];
  return { py, alt: alt.length ? alt : undefined, gloss: '', words: [] };
}

const HAN = /\p{Script=Han}/u;

/** The distinct Han characters in a string, in order. */
export function hanzi(text: string): string[] {
  return [...new Set([...text].filter((c) => HAN.test(c)))];
}
