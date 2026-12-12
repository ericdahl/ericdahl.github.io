# Wordle Coach

A hint-giving Wordle helper. Paste a screenshot of your game (or type your guesses
and tap the tiles to colour them), then take as much help as you want:

1. **What you know**: the letters fixed in place, letters in the word but not where
   you tried them, repeats, letters ruled out, and letters not tried yet.
2. **Next guess**: the guess that leaves the fewest possible answers on average,
   why (how many colour patterns it can show, how many words are left at worst), and
   the best guess that could also win. A toggle limits it to words that could be the
   answer (hard mode).
3. **Possible answers**: every word that still fits, best guesses first; rarer words
   the game accepts are listed separately.

Tap any suggested word to put it on the board, then colour it in after you play it.

Static site, no build step, no server: everything (including the image reading) runs
in the browser. Deployed with the other games by `.github/workflows/pages.yml`, at
`https://ericdahl.github.io/games/wordle/`.

## Getting a board in

- **Paste a screenshot** anywhere on the page (Ctrl/⌘+V), drop an image, or pick one
  (on a phone: from Photos). Light, dark and high-contrast themes all work. You get a
  review banner with the cropped board to compare; tiles that were hard to read are
  outlined.
- **Type rows**: paste or type lines like `crane bbygb` (also `00102`, or the share
  emoji `⬛⬛🟨⬛🟩`).
- **On the board**: type letters; tap a tile to cycle grey → yellow → green;
  long-press or right-click a tile to retype it.

## How it works

- **Words**: the 2,315 original Wordle answers (common words, ranked as "likely") and
  the other 12,540 words the game accepts as guesses (`js/words.js`).
- **Filtering**: a word is still possible if guessing each of your words against it
  gives exactly the colours you saw, using the game's rules for repeated letters.
- **Ranking**: each of the 14,855 accepted words is scored against the likely answers
  that still fit (or against every fitting word, if no likely one does): the expected
  number of words left after seeing its colours, counting a win as zero. The opener is
  precomputed (ROATE, or RAISE in hard mode); later guesses are ranked in a Web Worker.
- **Screenshots** (`js/ocr.js`): pixels brighter or darker than the page background
  form blobs; filled squares in rows of exactly five, evenly spaced and lined up with
  each other, are the board (keyboard keys are taller than wide). Each tile's colour
  is read near its edge, and its letter is cut out by contrast and matched against
  A–Z rendered in several fonts, then against confident letters from the same image.
  Each row is snapped to the closest accepted word.

## Code

- `js/wordle.js`: patterns, filtering, what's known, guess ranking
- `js/hints.js`: the suggestion engine (precomputed opener, ranking, sorting answers)
- `js/solver-worker.js`: runs `hints.js` off the main thread
- `js/ocr.js`: image → rows
- `js/app.js`: UI

## Tests

```bash
node --test tests/*.test.mjs   # solver
node tests/ocr-e2e.mjs         # screenshots: a real one, plus synthetic boards (needs playwright)
node tests/ui-e2e.mjs          # the page in headless Chromium (needs playwright)
```
