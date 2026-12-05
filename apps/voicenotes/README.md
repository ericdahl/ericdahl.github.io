# Voice Notes: private notes, transcribed on the device

A phone-first voice memo app. You record a note and Whisper, OpenAI's speech recognition model, turns it into text inside the browser. There is no server and no account, and the audio never leaves the device. The only download is the model, once. "Add to Home Screen" gives it an app icon.

## Using it

**Record.** Tap the red button and talk. The recording screen shows a timer and a live level meter, and has a pause button and a discard button. The screen stays on while you record (on browsers with the Wake Lock API). Tap the square to stop. The note is saved straight away and transcription starts. A recording stops and saves itself at one hour.

**Import** takes an audio file instead: MP3, M4A, WAV, WebM, Ogg, FLAC, or the sound from a video. It takes whatever the browser can decode.

**Transcription** runs in the background, one note at a time:

- The first time, the model downloads. A progress line shows the megabytes so far and the total. Whisper tiny is 44 MB on the CPU. After that the model loads from the browser's cache, offline.
- Long recordings are cut into pieces of up to 29 seconds, because Whisper reads 30 seconds at a time. Each cut goes at the quietest moment between 20 and 29 seconds, so it rarely splits a word.
- Text appears a piece at a time as each one finishes. Each line keeps the time it was spoken.
- Silent pieces are skipped, since Whisper tends to invent text for silence. So are lines that are only a sound tag, such as "[BLANK_AUDIO]" or "(music)".

**A note** shows its title, date, length and the model that transcribed it, an audio player, and the transcript as timed lines:

- Tap a line, or its time, to play from there. The line being played is highlighted, and the page follows along while the audio plays. The speed button cycles through 1×, 1.25×, 1.5×, 2× and 0.75×.
- The pencil edits the title and the text. Each line is edited on its own, so it keeps its time and still seeks. Leave the title empty to go back to the first sentence (or first words).
- Share sends the text through the system share sheet (Web Share), or copies it where there's no share sheet.
- The ⋯ menu has: copy the text or Markdown, download Markdown or JSON Lines, save or share the audio file, transcribe again with the current model, and delete.

**Notes** are listed newest first, with title, date, length and the start of the text. Search matches notes that contain every word typed, ignoring case and accents, and highlights the first match.

**Settings:**

- **Size:** Tiny (fast) or Base (slower, more accurate).
- **Language:** English only (the `.en` models, best for English), or multilingual. Multilingual takes a spoken language from Whisper's 99 and can translate into English. It starts on the browser's language, since this pipeline doesn't detect the language itself.
- **Run on:** Automatic, GPU (WebGPU) or CPU (WebAssembly). Automatic uses WebGPU when the browser has a GPU adapter, and falls back to the CPU if the model won't load there.
- **Downloaded files:** lists the cached models and the speech engine with their sizes, each with Remove.
- **Notes on this device:** a count, whether storage is persistent, export of all notes (Markdown or JSON Lines), and delete all.

## Models

The models come from the [onnx-community](https://huggingface.co/onnx-community) Whisper repos: `whisper-tiny.en`, `whisper-tiny`, `whisper-base.en` and `whisper-base`. They run with [transformers.js](https://github.com/huggingface/transformers.js) and ONNX Runtime Web in a Web Worker. The precision depends on the backend:

| | CPU (WebAssembly) | GPU (WebGPU) |
|---|---|---|
| Encoder | 8-bit | fp32 |
| Decoder | 8-bit | 4-bit |
| Tiny download | 44 MB | 123 MB |
| Base download | 80 MB | 209 MB |

Sizes include about 3 MB of tokenizer files. GitHub Pages can't send the headers that cross-origin isolation needs, so WebAssembly runs on one thread. A minute of speech takes a few seconds with Tiny on a laptop CPU.

## Export formats

**Markdown**: the title as a heading, a line with date, length and model, then one paragraph per line of the transcript with its time:

```markdown
# Remember to buy apples and bananas

2026-12-05 14:03 · 1:23 · Whisper base (English)

[0:00] Remember to buy apples and bananas.

[0:04] Then call the bakery about the cake.
```

**JSON Lines** follows the same pattern as the Macros app: one object per line, each with a `type`, and units in the field names. A `meta` line comes first, then one `note` line per note, oldest first. Each note line is complete on its own:

```jsonl
{"type":"meta","app":"voicenotes","format_version":1,"exported_at":"…","time_zone":"Europe/Berlin","note_count":12,"notes":"…"}
{"type":"note","id":"n-…","created_at":"…","updated_at":"…","title":"Remember to buy apples and bananas","title_is_custom":false,"duration_s":83.4,"source":"recording","file_name":null,"audio_type":"audio/webm;codecs=opus","audio_bytes":52000,"model":"onnx-community/whisper-base.en","language":null,"task":null,"edited":false,"status":"done","text":"Remember to buy … the cake.","segments":[{"start_s":0,"end_s":4.2,"text":"Remember to buy apples and bananas."},…]}
```

Neither format includes the audio. "Save audio" downloads a note's recording as a file.

## Privacy and storage

What is downloaded:

- The page and its speech engine (ONNX Runtime's WebAssembly build, 27 MB) come from this site.
- The Whisper model you pick comes from `huggingface.co` (44 to 209 MB, see above), the first time a note is transcribed or when you press "Download now".

Both go into the browser's Cache Storage (`transformers-cache`). Settings lists them and can remove them. Nothing else is fetched, and nothing is uploaded. There are no analytics.

What is stored, all in this browser on this device:

- **IndexedDB** (`voicenotes`) holds each recording as the browser made it (WebM/Opus on Chrome and Firefox, MP4/AAC on Safari, about 0.5 MB a minute) or the imported file. It also holds each note's text, timed lines, title and details.
- **localStorage** holds the settings.

After the first note is saved the app asks for persistent storage. Browsers then don't clear the notes under storage pressure. Chrome decides by itself and Firefox asks you. Clearing the site's data deletes the notes, so export now and then.

The microphone and Web Audio only start when you tap record. If microphone access is blocked, or the browser has no MediaRecorder, the app says so and explains what to change.

## Development

```
npm install
npm run dev        # http://localhost:5207 (add ?fake-asr to skip the model)
npm test           # resampling, chunking and timestamps, search, export formats (vitest)
npm run e2e        # Playwright on the production build, phone and desktop viewports
npm run build      # typecheck + static build to dist/
node scripts/icons.mjs   # re-render the PNG icons from public/icon.svg
```

Set `PW_CHROMIUM=/path/to/chrome` to run Playwright with an already-installed Chromium.

The e2e tests build the app and serve `dist/` with `vite preview` on port 5207. That way they cover the bundled worker and WASM files as GitHub Pages serves them.

- Chromium's fake microphone plays `e2e/fixtures/speech.wav`, made with espeak-ng: "Remember to buy apples and bananas at the market tomorrow morning."
- Most tests load the app with `?fake-asr`. It swaps the worker for a stand-in that returns made-up sentences every 3 seconds, so they finish in seconds.
- `e2e/whisper.spec.ts` records the fake microphone and transcribes it with the real `whisper-tiny.en` on the WebAssembly backend. It downloads the model from Hugging Face and checks that the key words come back. `SKIP_WHISPER=1` skips it.
- `SCREENSHOTS=1 npx playwright test screens` saves the main screens, light and dark, to `test-results/screens/`.

It's Vite and TypeScript with no framework, like the other apps here. The GitHub Pages workflow builds and publishes it with them. Vite bundles the worker, and emits ONNX Runtime's `.wasm` and `.mjs` files as assets next to it. The worker points ONNX Runtime at those files, so nothing loads from a CDN. Source:

- `src/worker.ts`: the Web Worker that loads Whisper and transcribes window by window
- `src/asr.ts`: the page's side of the worker, and the `?fake-asr` stand-in
- `src/chunks.ts`: cutting long audio into windows, and merging timestamped segments
- `src/audio.ts`: downmix, windowed-sinc resampling to 16 kHz, loudness, time format
- `src/media.ts`: recording (getUserMedia, MediaRecorder, level meter, Wake Lock) and decoding
- `src/jobs.ts`: the transcription queue
- `src/models.ts`: the model list, precision per backend, sizes, languages
- `src/notes.ts`, `src/store.ts`, `src/db.ts`: notes, titles, search, and IndexedDB
- `src/export.ts`: Markdown and JSON Lines
- `src/listView.ts`, `src/noteView.ts`, `src/recordView.ts`, `src/settingsView.ts`: the screens
