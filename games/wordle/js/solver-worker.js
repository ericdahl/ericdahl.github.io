// Ranks guesses off the main thread (the first guess scores 14,855 words against
// 2,315 answers, ~35M patterns).
import { analyse } from './hints.js';

self.onmessage = (e) => {
  const { id, cands, onlyAnswers, opening } = e.data;
  self.postMessage({ id, result: analyse(cands, onlyAnswers, opening) });
};
