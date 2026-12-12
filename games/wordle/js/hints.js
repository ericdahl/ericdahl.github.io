// The suggestion engine, shared by the worker and the main-thread fallback.
import { NA, rankGuesses, sortCandidates, scoringSet, indexOf } from './wordle.js';

// The empty board always gives the same answer, so it's precomputed (by rankGuesses
// over all 2,315 likely answers) rather than making the page wait ~1.5s on load.
const OPEN_ANY = [
  ['roate', 60.42, 126, 195], ['tiare', 60.93, 142, 194], ['raise', 61.0, 132, 168], ['raile', 61.33, 128, 173],
  ['soare', 62.3, 127, 183], ['arise', 63.73, 123, 168], ['irate', 63.78, 124, 194], ['orate', 63.89, 127, 195],
  ['ariel', 65.29, 125, 173], ['arose', 66.02, 121, 183],
];
const OPEN_ANSWERS = [
  ['raise', 61.0, 132, 168], ['arise', 63.73, 123, 168], ['irate', 63.78, 124, 194], ['arose', 66.02, 121, 183],
  ['alter', 69.99, 128, 196], ['saner', 70.13, 132, 219], ['later', 70.22, 134, 196], ['snare', 71.1, 132, 219],
  ['stare', 71.29, 133, 227], ['slate', 71.57, 147, 221],
];
const opening = (list) => list.map(([word, expected, groups, worst]) => {
  const i = indexOf(word);
  return { i, word, expected, groups, worst, isCand: i < NA, likely: i < NA };
});

/**
 * cands: indices of every word that fits. Returns
 *  best: top guesses for narrowing down (only words that fit, if onlyAnswers)
 *  bestAnswer: the best guess that could itself be the answer
 *  sorted: cands, most useful / likely first
 */
export function analyse(cands, onlyAnswers, isOpening = false) {
  if (isOpening) {
    const best = opening(onlyAnswers ? OPEN_ANSWERS : OPEN_ANY);
    return { best, bestAnswer: best.find((b) => b.isCand), sorted: null };
  }
  if (!cands.length) return { best: [], bestAnswer: null, sorted: [] };
  const target = scoringSet(cands);
  const best = rankGuesses(target, onlyAnswers ? cands : null, 10);
  const bestAnswer = best.find((b) => b.isCand && b.likely) || rankGuesses(target, target, 1)[0];
  return { best, bestAnswer, sorted: sortCandidates(cands) };
}
