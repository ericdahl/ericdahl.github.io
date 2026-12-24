# Tones: a Mandarin tone trainer

A phone-first trainer for the four Mandarin tones. You hold a button and say a syllable, a word or a short phrase. The app draws your pitch as you speak, over the shape the tone should have, then scores it and says which tone it sounded like. Pitch tracking runs in the browser; nothing is recorded or sent anywhere. "Add to Home Screen" gives it an app icon.

## Using it

**Practice** shows one thing to say at a time: the characters, the pinyin with tone marks, the English, and a small tag per syllable with its tone number and [Chao tone letters](https://en.wikipedia.org/wiki/Tone_letter) (55 high level, 35 rising, 214 dipping, 51 falling). Characters and pinyin are coloured by tone, as in 听读: 1 red, 2 green, 3 blue, 4 purple, neutral grey. The number is always shown too, so the colours aren't needed.

There are three sets, picked with the tabs, then with the list or ‹ ›:

- **Syllables**: one syllable with all four tones: mā má mǎ mà (妈麻马骂), shī shí shǐ shì, bā bá bǎ bà, tāng táng tǎng tàng, and five more.
- **Tone pairs**: the 20 combinations of a first tone (1-4) and a second tone (1-4 or neutral), with two common words each: 飞机, 中国, 老师, 朋友, 再见… Third-tone sandhi is shown: 你好 is written nǐ hǎo but said ní hǎo, and the target is a rise then a dip.
- **Phrases**: eight short sentences such as 你好吗？, 我很好。 (wó hén hǎo), 你叫什么名字？

The **plot** has five lines for levels 1 (bottom of your voice) to 5 (top). The target is a soft band in the tone's colour.

- **Hum it** plays the target as a hummed glide in your own range, made with Web Audio, and a dot follows along the band. It works on every device.
- **Voice** reads the word with the device's Mandarin voice (Web Speech API). It only appears when the device has one. On iPhone, a Chinese voice can be added in Settings → Accessibility → Spoken Content → Voices.
- **Hold to speak**: hold the mic button, say it, let go. Your pitch is drawn live as a line. A quick tap works too: it waits for you to start, and stops by itself about half a second after you finish. Space does the same on a keyboard; ← → change the word and H hums.

The first press asks for the microphone. After you let go, the line is redrawn syllable by syllable over each target. You get:

- a score out of 100;
- a chip per syllable with its own score and "4th tone ✓", or "sounded like 2nd tone";
- a tip for the weakest syllable, such as "Start high and fall all the way".

**Progress** shows:

- the average of your last 30 syllables of each tone, counted under the tone actually said (so the 你 of 你好 counts as a second tone);
- a line chart of daily averages per tone, over the last 14 days you practised;
- a 4 × 5 grid of tone pairs with your average for each. The weakest pair (lowest recent average, among pairs tried at least twice) gets a card with its words and a Practise button. Tap any cell to practise that pair.
- your voice range, with buttons to reset it or clear the scores.

## How it works

**Pitch.** The microphone goes through a high-pass and a low-pass filter into an AudioWorklet. There, the audio is reduced to about 16 kHz and run through [YIN](http://audition.ens.fr/adc/pdf/2002_JASA_YIN.pdf) every 10 ms, over a 25 ms window, for 65-600 Hz. Each frame carries a pitch, a confidence and a loudness, and is posted to the page. Browsers without AudioWorklet use a ScriptProcessorNode running the same code. Echo cancellation, noise suppression and auto-gain are turned off, since they smear pitch.

**Cleaning.** A frame counts as voiced when YIN is confident and it is within 30 dB of the loudest frame. Then:

- octave jumps are folded back, comparing each frame with its neighbours;
- blips shorter than 40 ms are dropped, and dropouts of up to 30 ms are filled in (third tones often go creaky at the bottom);
- the pitch is median-filtered.

The utterance is the longest stretch of voicing, allowing gaps of up to 300 ms for consonants like sh, x and t.

**Syllables.** A word or phrase is split at the expected place for each syllable: third tones take longer and neutral tones about half as long. Each boundary then moves to a nearby unvoiced gap or dip in loudness. Each syllable's pitch is trimmed at the edges, where consonants bend it, and resampled to 20 points.

**Your range.** Pitches are converted to semitones. Level 1 is the 5th percentile of the voiced pitches from your recent recordings and level 5 the 95th, from a rolling sample of up to 600 kept in `localStorage`. Until three recordings have been made, each one is scaled to its own range instead, so only the shape counts.

**Scoring.** Each syllable is compared with every tone shape, built from Chao letters:

- the mean is removed and a bit of stretch is allowed, so a smaller fall still counts as a fall;
- the shapes are compared with dynamic time warping;
- the net rise or fall is compared too, and the average height once your range is known.

The closest shape is what it "sounded like". The score is how close it came to the target, capped at 55 when another tone was closer.

Tones change with their neighbours, and the targets follow:

- A third tone before another tone is a low "half third" (21) with no rise. On its own, a third tone is also accepted with just the dip (21, 211, 213), since that is how it's usually said in speech.
- A neutral tone's height depends on the tone before it: low after a fourth tone, high after a third.
- A second tone may dip slightly before it rises.

## Privacy and storage

Audio never leaves the device and is never stored: only pitch frames are kept, and only until the recording is scored. `localStorage` holds:

- the voice-range sample;
- up to 3000 scored attempts: time, item, tones and scores;
- the last word you were on.

Clearing site data, or the buttons on the Progress page, deletes them. The only network requests are loading the page and a ping to `ericdahl.app` when the app opens and once a minute while it's in use, to count visits. The ping carries the app's name and a random id that lasts until the page closes; the server's log also records your IP address and browser.

## Development

```
npm install
npm run dev        # http://localhost:5201, also on your LAN (the mic needs HTTPS or localhost)
npm test           # pitch tracker, contour cleaning, scoring, sandhi, content, progress (vitest)
npm run e2e        # Playwright, phone and desktop sizes, with a fake microphone
npm run build      # typecheck + static build to dist/
node scripts/icons.mjs     # re-render the PNG icons from public/icon.svg
python3 scripts/fixture.py # regenerate the e2e audio fixture (needs numpy)
```

Set `PW_CHROMIUM=/path/to/chrome` to run Playwright with an already-installed Chromium. The e2e tests start Chromium with a fake microphone that loops `e2e/fixtures/tone4.wav`, a synthetic voice gliding from 240 Hz to 125 Hz, and check that it's scored as a fourth tone (and as the wrong tone for 妈).

It's Vite and TypeScript with no framework, like the other apps here, and the GitHub Pages workflow builds and publishes it with them. Source:

- `src/yin.ts`: YIN pitch detection and the decimating frame tracker
- `src/pitch-worklet.ts`: the AudioWorklet processor around it
- `src/audio.ts`: AudioContext, the microphone graph, and the hummed target
- `src/contour.ts`: gating, octave fixes, smoothing, finding and splitting the utterance
- `src/range.ts`: the learned voice range
- `src/score.ts`: tone shapes, DTW, scoring and tips
- `src/analyse.ts`: one recording from frames to scores
- `src/pinyin.ts`: tone marks, sandhi and per-syllable targets
- `src/content.ts`: the syllables, tone pairs and phrases
- `src/plot.ts`: the canvas
- `src/practice.ts`, `src/progressView.ts`, `src/progress.ts`: the pages and their data
- `src/speech.ts`, `src/store.ts`: the device voice, and storage
