// localStorage: the learned voice range, attempt history, and where you were.
import type { Deck } from './content';
import type { Tone } from './pinyin';
import type { VoiceData } from './range';

export interface Attempt {
  /** ms since epoch */
  t: number;
  id: string;
  deck: Deck;
  /** tones as written */
  tones: Tone[];
  /** tones as said (after sandhi) */
  said: Tone[];
  heard: Tone[];
  scores: number[];
  score: number;
}

export interface Prefs {
  deck: Deck;
  /** last item per deck */
  item: Partial<Record<Deck, string>>;
}

const K = { voice: 'tones.voice', attempts: 'tones.attempts', prefs: 'tones.prefs' };
const MAX_ATTEMPTS = 3000;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode or full: carry on without saving */
  }
}

export const store = {
  voice: (): VoiceData => read(K.voice, { samples: [], recordings: 0 }),
  setVoice: (v: VoiceData) => write(K.voice, v),
  resetVoice: () => localStorage.removeItem(K.voice),

  attempts: (): Attempt[] => read(K.attempts, []),
  addAttempt: (a: Attempt) => write(K.attempts, [...store.attempts(), a].slice(-MAX_ATTEMPTS)),
  clearAttempts: () => localStorage.removeItem(K.attempts),

  prefs: (): Prefs => ({ deck: 'syllables', item: {}, ...read<Partial<Prefs>>(K.prefs, {}) }),
  setPrefs: (p: Prefs) => write(K.prefs, p),
};
