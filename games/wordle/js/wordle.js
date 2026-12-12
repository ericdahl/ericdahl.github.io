// Wordle logic: feedback patterns, filtering words by the colours seen so far,
// what is known about each letter, and ranking the next guess.
//
// A feedback pattern is 5 marks (0 = grey/absent, 1 = yellow/present, 2 = green/correct)
// packed base 3, position 0 lowest, so the all-green pattern is 242.

import { ANSWERS, EXTRA } from './words.js';

export const ABSENT = 0, PRESENT = 1, CORRECT = 2;
export const ALL_GREEN = 242;
const P3 = [1, 3, 9, 27, 81];

export const NA = ANSWERS.length / 5;          // likely answers come first
export const N = NA + EXTRA.length / 5;
export const WORDS = new Uint8Array(N * 5);    // letters as 0..25
{
  const all = ANSWERS + EXTRA;
  for (let i = 0; i < all.length; i++) WORDS[i] = all.charCodeAt(i) - 97;
}
const INDEX = new Map();
for (let i = 0; i < N; i++) INDEX.set(wordAt(i), i);

export function wordAt(i) {
  return String.fromCharCode(97 + WORDS[i * 5], 97 + WORDS[i * 5 + 1], 97 + WORDS[i * 5 + 2], 97 + WORDS[i * 5 + 3], 97 + WORDS[i * 5 + 4]);
}
export const indexOf = (w) => INDEX.get(w.toLowerCase()) ?? -1;
export const isWord = (w) => INDEX.has(w.toLowerCase());
export const isLikely = (i) => i < NA;

// ------------------------------------------------------------------ patterns

const cnt = new Int8Array(26);

/** Pattern for guess g against answer a, both as offsets into a letter array. */
function patternAt(G, g, A, a) {
  let res = 0;
  for (let k = 0; k < 5; k++) {
    if (G[g + k] === A[a + k]) res += 2 * P3[k];
    else cnt[A[a + k]]++;
  }
  for (let k = 0; k < 5; k++) {
    const c = G[g + k];
    if (c !== A[a + k] && cnt[c] > 0) { res += P3[k]; cnt[c]--; }
  }
  for (let k = 0; k < 5; k++) cnt[A[a + k]] = 0;
  return res;
}

const letters = (w) => Uint8Array.from(w.toLowerCase(), (ch) => ch.charCodeAt(0) - 97);

/** Feedback pattern (number) for guessing `guess` when the answer is `answer`. */
export function pattern(guess, answer) {
  return patternAt(letters(guess), 0, letters(answer), 0);
}
export const encodeMarks = (marks) => marks.reduce((s, m, k) => s + m * P3[k], 0);
export const decodeMarks = (p) => P3.map((v) => Math.floor(p / v) % 3);

// ------------------------------------------------------------------ filtering

/** Rows that count: 5 letters. `rows` is [{ word, marks }]. */
export const completeRows = (rows) => rows.filter((r) => r.word.length === 5 && /^[a-z]{5}$/i.test(r.word));

/** Indices of every accepted word consistent with all the rows' colours. */
export function candidates(rows, pool = null) {
  const rs = completeRows(rows).map((r) => ({ L: letters(r.word), p: encodeMarks(r.marks) }));
  const out = [];
  const n = pool ? pool.length : N;
  outer: for (let j = 0; j < n; j++) {
    const i = pool ? pool[j] : j;
    for (const r of rs) if (patternAt(r.L, 0, WORDS, i * 5) !== r.p) continue outer;
    out.push(i);
  }
  return out;
}

/** The first complete row after which no word fits any more (or -1). */
export function firstContradiction(rows) {
  const rs = completeRows(rows);
  let pool = null;
  for (let k = 0; k < rs.length; k++) {
    pool = candidates([rs[k]], pool);
    if (!pool.length) return k;
  }
  return -1;
}

// ------------------------------------------------------------------ knowledge

/**
 * What the rows tell you, letter by letter:
 *  greens[k]   letter known at position k (or '')
 *  present     { letter: { min, exact, notAt:[positions] } } for letters in the word
 *  absent      letters ruled out entirely
 *  keys        { letter: 'correct' | 'present' | 'absent' } for colouring a keyboard
 */
export function knowledge(rows) {
  const greens = ['', '', '', '', ''];
  const info = {};
  const seenGrey = new Set();
  const keys = {};
  const rank = { absent: 0, present: 1, correct: 2 };
  const setKey = (ch, s) => { if (!(ch in keys) || rank[s] > rank[keys[ch]]) keys[ch] = s; };
  for (const r of completeRows(rows)) {
    const w = r.word.toLowerCase();
    const inRow = {};
    for (let k = 0; k < 5; k++) {
      const ch = w[k], m = r.marks[k];
      const e = (info[ch] ||= { min: 0, exact: false, notAt: new Set() });
      if (m === CORRECT) { greens[k] = ch; setKey(ch, 'correct'); }
      else {
        e.notAt.add(k);
        if (m === PRESENT) setKey(ch, 'present');
        else { seenGrey.add(ch); setKey(ch, 'absent'); }
      }
      inRow[ch] ||= { hit: 0, grey: false };
      if (m === ABSENT) inRow[ch].grey = true; else inRow[ch].hit++;
    }
    for (const [ch, { hit, grey }] of Object.entries(inRow)) {
      const e = info[ch];
      if (hit > e.min) e.min = hit;
      if (grey) e.exact = true;
    }
  }
  const present = {}, absent = [];
  for (const [ch, e] of Object.entries(info)) {
    if (e.min > 0) {
      const notAt = [...e.notAt].filter((k) => greens[k] !== ch).sort();
      present[ch] = { min: e.min, exact: e.exact, notAt };
    } else if (seenGrey.has(ch)) absent.push(ch);
  }
  absent.sort();
  return { greens, present, absent, keys };
}

// ------------------------------------------------------------------ ranking guesses

/**
 * Rank guesses by how well they split the possible answers `cands` (word indices).
 * expected: average number of words still possible after the guess (a guess that is
 * itself the answer leaves 0). groups: how many different colour patterns it can show.
 * Ties go to guesses that could be the answer, then to likely words.
 */
export function rankGuesses(cands, guessPool, top = 10, onProgress = null) {
  const C = cands.length;
  if (!C) return [];
  const isCand = new Uint8Array(N);
  for (const i of cands) isCand[i] = 1;
  const buckets = new Uint16Array(243);
  const touched = new Uint8Array(243);
  const best = [];
  const ca = Int32Array.from(cands, (i) => i * 5);
  const n = guessPool ? guessPool.length : N;
  for (let j = 0; j < n; j++) {
    const g = guessPool ? guessPool[j] : j;
    const go = g * 5;
    let groups = 0, sumSq = 0, worst = 0;
    const list = [];
    for (let k = 0; k < C; k++) {
      const p = patternAt(WORDS, go, WORDS, ca[k]);
      if (!touched[p]) { touched[p] = 1; list.push(p); }
      buckets[p]++;
    }
    for (const p of list) {
      const b = buckets[p];
      groups++;
      sumSq += b * b;
      if (p !== ALL_GREEN && b > worst) worst = b;
      buckets[p] = 0; touched[p] = 0;
    }
    const win = isCand[g] ? 1 : 0;
    const expected = (sumSq - win) / C;
    const key = expected - win * 1e-6 - (g < NA ? 1e-9 : 0);
    if (best.length < top || key < best[best.length - 1].key) {
      best.push({ i: g, word: wordAt(g), expected, groups, worst, isCand: !!win, likely: g < NA, key });
      best.sort((a, b) => a.key - b.key);
      if (best.length > top) best.pop();
    }
    if (onProgress && (j & 1023) === 1023) onProgress(j / n);
  }
  return best.map(({ key, ...r }) => r);
}

/** The set the ranking aims at: likely answers if any fit, otherwise every word that fits. */
export function scoringSet(cands) {
  const likely = cands.filter(isLikely);
  return likely.length ? likely : cands;
}

/** Possible answers, best first: likely ones before rare ones, each sorted by how well they split the rest. */
export function sortCandidates(cands) {
  const target = scoringSet(cands);
  if (target.length > 400) return [...cands].sort((a, b) => (b < NA) - (a < NA) || a - b);
  const ranked = rankGuesses(target, cands, cands.length);
  return ranked.map((r) => r.i).sort((a, b) => (b < NA) - (a < NA)) // stable: keeps score order
    .concat(cands.filter((i) => !ranked.some((r) => r.i === i)));
}

export function solved(rows) {
  return completeRows(rows).some((r) => r.marks.every((m) => m === CORRECT));
}
