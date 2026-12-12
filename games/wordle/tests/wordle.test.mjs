// Solver tests. Run: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  pattern, decodeMarks, encodeMarks, candidates, wordAt, knowledge, rankGuesses, firstContradiction,
  isWord, indexOf, N, NA, ALL_GREEN,
} from '../js/wordle.js';
import { analyse } from '../js/hints.js';

const rowsOf = (spec) => spec.map(([word, m]) => ({ word, marks: [...m].map(Number) }));
const words = (idx) => idx.map(wordAt);

test('word lists', () => {
  assert.equal(NA, 2315);
  assert.equal(N, 14855);
  assert.ok(isWord('crane') && isWord('ROATE') && !isWord('zzzzz'));
  assert.ok(indexOf('aback') === 0);
});

test('patterns follow the game, repeated letters included', () => {
  const p = (g, a) => decodeMarks(pattern(g, a)).join('');
  assert.equal(p('crane', 'crane'), '22222');
  assert.equal(pattern('crane', 'crane'), ALL_GREEN);
  assert.equal(p('speed', 'abide'), '00101');  // one E in the answer: only the first E lights up
  assert.equal(p('eerie', 'there'), '10102');  // green E counts first, then one yellow
  assert.equal(p('geese', 'eagle'), '11002');  // second E is grey: the answer's other E is used up
  assert.equal(p('allee', 'eagle'), '11012');
  assert.equal(encodeMarks([2, 0, 1, 0, 0]), 2 + 9);
});

test('the screenshot example narrows to _ _ A _ E words', () => {
  const rows = rowsOf([['rouse', '00002'], ['paint', '01000'], ['cheap', '00110'], ['chalk', '00200'], ['blade', '00202']]);
  const c = candidates(rows);
  assert.deepEqual(words(c.filter((i) => i < NA)).sort(), ['amaze', 'weave']);
  assert.ok(words(c).includes('agave')); // a rarer word the game accepts
  for (const w of words(c)) assert.match(w, /^..a.e$/);
  const k = knowledge(rows);
  assert.deepEqual(k.greens, ['', '', 'a', '', 'e']);
  assert.deepEqual(k.present.a.notAt, [1, 3]);
  assert.ok(k.absent.includes('r') && !k.absent.includes('e'));
  assert.equal(k.keys.a, 'correct');
});

test('every candidate reproduces every row', () => {
  const rows = rowsOf([['crane', '00102'], ['sloth', '01000']]);
  for (const i of candidates(rows)) {
    for (const r of rows) assert.equal(pattern(r.word, wordAt(i)), encodeMarks(r.marks), wordAt(i));
  }
});

test('repeated-letter knowledge', () => {
  const k = knowledge(rowsOf([['geese', '01100']])); // two yellow Es and a grey one: exactly two
  assert.equal(k.present.e.min, 2);
  assert.equal(k.present.e.exact, true);
  assert.ok(!k.absent.includes('e'));
});

test('contradictions are pinned to a row', () => {
  const rows = rowsOf([['crane', '20000'], ['clump', '00000']]); // C green, then C grey in the same spot
  assert.equal(candidates(rows).length, 0);
  assert.equal(firstContradiction(rows), 1);
});

test('ranking: a lone candidate is the guess; known openers score as expected', () => {
  const one = [indexOf('weave')];
  assert.equal(rankGuesses(one, null, 1)[0].word, 'weave');
  const r = rankGuesses([indexOf('agave'), indexOf('amaze'), indexOf('weave')], null, 3);
  // guessing one of the three tells them apart and wins a third of the time
  assert.equal(r[0].groups, 3);
  assert.ok(r[0].isCand && Math.abs(r[0].expected - 2 / 3) < 1e-9);
  const open = analyse([], false, true);
  assert.equal(open.best[0].word, 'roate');
  assert.equal(analyse([], true, true).best[0].word, 'raise');
});

test('hint engine: hard mode only suggests words that fit', () => {
  const rows = rowsOf([['raise', '00001'], ['count', '00000']]);
  const c = candidates(rows);
  const set = new Set(c);
  const res = analyse(c, true);
  assert.ok(res.best.length && res.best.every((g) => set.has(g.i)));
  assert.ok(res.bestAnswer.isCand);
  assert.equal(res.sorted.length, c.length);
});

test('solving by always taking the top suggestion takes at most 6 guesses', () => {
  for (const answer of ['weave', 'agave', 'eerie', 'jazzy', 'mamma', 'fluff', 'nymph', 'vivid']) {
    const rows = [];
    let guess = 'roate';
    for (let n = 1; n <= 6; n++) {
      const p = pattern(guess, answer);
      rows.push({ word: guess, marks: decodeMarks(p) });
      if (p === ALL_GREEN) break;
      const res = analyse(candidates(rows), false);
      guess = res.best[0].word;
    }
    assert.equal(rows[rows.length - 1].word, answer, `${answer}: ${rows.map((r) => r.word).join(' ')}`);
    assert.ok(rows.length <= 6);
  }
});
