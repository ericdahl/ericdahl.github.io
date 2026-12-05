# 写字 Hanzi: stroke-order writing practice

A companion to [听读 Tīngdú](../tingdu/), for someone who speaks Mandarin and is learning to read and write characters. Tīngdú teaches reading; this teaches writing by hand, in the right stroke order, with a finger or an Apple Pencil. It runs in the browser on a phone, tablet or computer. "Add to Home Screen" gives it an app icon, and characters practised once keep working offline.

## Using it

Each character goes through three steps, the tabs above the writing square:

- **看 Watch**: the strokes are drawn in order on a 米字格 grid, each numbered as it appears. "Replay" runs it again; "One stroke" draws one stroke per tap.
- **描 Trace**: the character is shown in pale red, as in a 描红 tracing book, and you draw over it. Each stroke is checked as you lift your finger. A wrong stroke is rejected and the square shakes. After two misses on a stroke it is highlighted. The number of the next stroke sits at its starting point.
- **写 Write**: a blank square. You write it from memory, prompted by the pinyin, the English, and the example words with the character blanked out. After three misses on a stroke, that stroke is shown. "Hint" shows the next stroke straight away, and "Show me" gives up and draws the whole character.

Above the square: the pinyin with tone marks, coloured by tone as in Tīngdú (tap the speaker to hear it in the device's Mandarin voice), an English gloss, and any other readings. Below it: two example words with pinyin and English, and the shortest Tīngdú sentence the character appears in, with its translation and a link to the story.

New characters start at Watch. Characters you have written before start at Write. You can switch tabs at any time.

**Decks** on the home screen:

- **Tīngdú stories and poems**, grouped by Tīngdú's levels. Each deck holds the characters that are new in that story, in reading order, so working through the decks in order covers every character in Tīngdú once (513 in all). "Whole story" shows every character in it.
- **HSK 1 and HSK 2**: the characters of the HSK 2.0 word lists, about 150 words per level (628 characters across all the decks).
- **Free practice**: type or paste any characters, such as a name, a word from a menu or a line from a message. Characters outside the decks get pinyin from pinyin-pro, but no gloss.

On a deck, "Learn 5 new" adds the next five characters you haven't started and begins a session. The number per batch can be changed on the Data page. Tiles are coloured by how well you know each character, and a dot marks the ones due. Tap a tile for the character's page, which has its stroke order, its schedule, and every attempt you've made at it.

**Review schedule.** Only the first write-from-memory of a character in a session is graded. The grade is one of:

- **Clean**: no wrong strokes, nothing shown.
- **With hints**: some wrong strokes, or a stroke shown.
- **Not yet**: half the strokes or more had to be shown, or "Show me".

Each character sits in a Leitner box from 1 to 6, reviewed every 1, 2, 4, 8, 16 or 32 days. Clean moves it up a box, with hints moves it down one, and not yet sends it back to box 1. The home screen shows what is due today (reviews first, then new characters you added but haven't written yet) and your streak: the days in a row on which you wrote at least one character from memory. A streak isn't broken until a whole day passes without writing.

Keyboard, in a session: 1/2/3 switch steps, Enter goes to the next character after a result.

## Drawing

Drawing uses the touch and mouse events hanzi-writer listens for. On an iPad, the Apple Pencil arrives as touch events too. The writing square has `touch-action: none`, and its `touchmove` and `gesturestart` events are cancelled, so drawing never scrolls, zooms, selects text or opens the long-press menu. Pull-to-refresh is turned off while practising. On a wide screen (an iPad in landscape, a computer) the square goes on the right, so a right hand drawing on it doesn't cover the prompt.

Strokes are matched against the stroke's centre line: shape, direction, start and end. "Stroke checking" on the Data page makes this stricter or more forgiving.

## Storage

The schedule and history are kept in `localStorage` on this device and browser. Card state isn't stored. It is replayed from the list of attempts, so the history is the only thing that matters.

The only network requests are for stroke data. Each character's file (1–3 KB) is downloaded from jsDelivr the first time it's needed and kept in Cache Storage (in `localStorage` where Cache Storage isn't available). A deck page can save the whole deck's strokes for offline use in one go. A small service worker (`public/sw.js`) caches the app itself, so it opens without a connection. There are no analytics.

**Export** on the Data page downloads, copies or shares a JSON Lines file:

```jsonl
{"type":"meta","app":"hanzi","format_version":1,"exported_at":"…","time_zone":"America/Los_Angeles","characters":12,"reviews":30,"notes":"…"}
{"type":"card","char":"我","pinyin":"wǒ","added":"2026-11-29","box":2,"due":"2026-12-04","reviews":3,"lapses":0,"last_result":"clean"}
{"type":"review","char":"我","at":"2026-12-02T08:14:03.120Z","date":"2026-12-02","result":"clean","misses":0,"shown":0,"strokes":7}
```

- `card` lines give each character's box, next due day and counts, for whoever reads the file.
- `review` lines are the attempts. `misses` counts wrong strokes, and `shown` counts strokes revealed.
- **Import** takes the same file. It merges attempts by character and time, so importing twice changes nothing, and recomputes the schedule from the merged history. A code fence around the lines is fine, and unknown line types are skipped.

Clearing site data deletes the history, so export now and then.

## Development

```sh
npm install
npm run dev        # http://localhost:5205
npm test           # scheduler, deck extraction, glossary coverage, JSONL round trip (vitest)
npm run e2e        # Playwright, phone and desktop sizes; jsDelivr is stubbed with e2e/fixtures/
npm run build      # rebuilds the decks, typechecks, static build to dist/
npm run decks      # rebuild src/generated/decks.json only
node scripts/icons.mjs   # re-render the PNG icons from public/icon.svg
```

Set `PW_CHROMIUM=/path/to/chrome` to run Playwright with an already-installed Chromium.

The e2e tests draw real strokes. They serve saved stroke data for 人, 大 and 我, then drag along each stroke's centre line, with touch events on the phone project and the mouse on desktop. They check that a correct stroke is accepted, that a stroke drawn out of order is rejected, and that the grade and next review date come out right.

It's Vite and TypeScript with no framework, like the other apps here, and the GitHub Pages workflow builds and publishes it with them.

**Decks are built from Tīngdú's own story files.** `scripts/decks.mjs` reads `../tingdu/content/stories/*.txt` (it never changes them). It takes each story's title and Chinese lines, keeps the English lines for example sentences, and writes `src/generated/decks.json`. Adding a story to Tīngdú and running `npm run decks` (or a build) adds its deck. The script stops if a character has no gloss. Pinyin comes from pinyin-pro, plus a few fixes:

- neutral tones in example words (朋友 péng you)
- final 子 (饺子 jiǎo zi) and 儿 (哪儿 nǎr)
- the stories' own `fix:` lines

A character's main reading is taken from its first example word, or given in the glossary for polyphones (长 cháng / zhǎng). The unit tests fail if the committed JSON is out of date.

Source:

- `data/glossary.txt`: a short English gloss and two example words for every character, written for this app
- `data/hsk.txt`: the HSK 1 and 2 word lists with English
- `scripts/decks.mjs`: builds the decks
- `src/board.ts`: the writing square: hanzi-writer, the 米字格 grid, stroke numbers, watch/trace/write
- `src/practice.ts`: a practice session and its summary
- `src/schedule.ts`: Leitner boxes, due list, streak
- `src/store.ts`: storage
- `src/jsonl.ts`: export and import
- `src/strokes.ts`: stroke data download and cache
- `home.ts`, `deckView.ts`, `charView.ts`, `freeView.ts` and `dataView.ts`: the pages

## Credits and licences

- **Stroke order and quizzing**: [hanzi-writer](https://github.com/chanind/hanzi-writer) by David Chanin, MIT licence, bundled.
- **Stroke data**: [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data), loaded at runtime from jsDelivr. It is derived from [Make Me a Hanzi](https://github.com/skishore/makemeahanzi), whose character outlines come from fonts by Arphic Technology. The data is under the **Arphic Public License** (see `ARPHICPL.TXT` in that package). The 永 in the app icon is drawn from the same data.
- **Pinyin**: [pinyin-pro](https://github.com/zh-lx/pinyin-pro), MIT licence. It runs at build time for the decks, and in the browser (loaded only when needed) for free-practice characters outside them.
- **Stories**: the characters and example sentences are from Tīngdú, whose stories are written for it and whose poems are public domain.
- **Glosses and example words** were written for this app.
