# Theremin: play music with your hands

A theremin you play by waving your hands at the webcam. One hand sets the pitch, the other the volume, as on the real instrument. It runs in the browser on a phone or a laptop, and the camera picture stays on the device. Touch mode plays without a camera: drag on the screen instead. "Add to Home Screen" gives it an app icon.

## Using it

**Start with camera** asks for the front camera, then loads the hand tracker. The picture is mirrored and dimmed, with your hands' skeletons drawn over it and glowing trails behind the fingertips.

- **Pitch hand** (right by default): higher hand, higher note. The note ruler down the side shows where each note sits and lights up as you play it. The note name and frequency are shown at the top.
- **Volume hand** (left): higher is louder. A ring around the palm shows the level.
  - Make a **fist** to mute. Open it fully to unmute; half-open doesn't count, so the sound doesn't stutter.
  - With only the pitch hand up, it plays at a steady 70%.
- **Pinch** thumb and index finger on the pitch hand to deepen the vibrato. Settings can switch the pinch to close a lowpass filter instead.
- Roles go by side of the screen, not by which hand MediaPipe thinks it is: the hand on the right plays pitch. "Pitch hand: Left" in settings swaps the sides for left-handed players.

**Play by touch** (or **Touch** in the dock) needs no camera. Drag anywhere: left to right is pitch, along the same ruler, now across the bottom. Bottom to top is volume. Each finger is its own voice, up to five, so two or three fingers play intervals and chords. A mouse works the same way with one voice. If the camera is blocked or missing, the app explains why and switches to touch mode.

**The dock**:

- **Instruments** (or keys 1–4):
  - **Theremin**: a sine with a little 2nd and 3rd harmonic and a singing vibrato.
  - **Warm saw**: two detuned saws and a sub-octave square through a resonant lowpass that follows the pitch.
  - **Glass**: two-operator FM, a sine carrier modulated at three times its frequency, plus a faint sparkle two octaves up.
  - **Choir**: four detuned saws through three "ah" formant filters, with a slower attack.
- **Scale chip**: opens settings.
- **Loop** (or key L): press once to record, play a phrase, press again and it loops underneath while you play over it. Press again to clear. Up to 30 seconds.
- **Sound**: settings.

**Settings** (kept in `localStorage`):

- **Scale**:
  - **Continuous** is a true theremin: pitch slides freely, and a small meter shows how many cents you are off the nearest note.
  - **Chromatic**, **Major**, **Minor pentatonic** and **Blues** snap to the scale. Each note gets an equal-sized zone, so the wide steps of a pentatonic scale are as easy to hit as the narrow ones. You have to move a little past the halfway point before the note changes, so a hand resting on a boundary doesn't flicker between two notes.
- **Key**, **Lowest note** and **Range** (1–3 octaves) set what the ruler covers. The default is A minor pentatonic from A3, two octaves. Note names follow the key: flat keys, and minor pentatonic and blues in keys like C, D and G, use flats (B♭, E♭).
- **Glide** (0–400 ms): how long the pitch takes to slide to a new note.
- **Echo**, **Reverb** and **Volume**.

**Smoothing.** Hand positions go through a One Euro filter, which smooths heavily while the hand is still (no jitter) and lightly while it moves (no lag). Pitch then glides in semitones rather than hertz, so slides sound even across the range. Volume and pinch are smoothed too, and each change reaches the synth as a short ramp, which avoids clicks.

## Privacy and storage

Video frames go from the camera to the hand tracker and the canvas, on the device; nothing is uploaded or recorded. The only network requests are the app itself, a ping to `ericdahl.app` when the app opens and once a minute while it's in use, to count visits, and, the first time the camera is used, the tracker:

- MediaPipe's WASM runtime from jsDelivr (`cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@<version>/wasm`, about 3.5 MB compressed).
- The `hand_landmarker.task` model from Google's model bucket (`storage.googleapis.com/mediapipe-models`, about 8 MB).

The browser caches both. The ping carries the app's name and a random id that lasts until the page closes; the server's log also records your IP address and browser. Settings are kept in `localStorage`; loops are kept in memory only and are gone on reload.

## Development

```
npm install
npm run dev        # http://localhost:5202
npm test           # scales, note names, snapping, smoothing, hand geometry, looper (vitest)
npm run e2e        # Playwright, phone and desktop viewports, fake camera
npm run build      # typecheck + static build to dist/
node scripts/icons.mjs   # re-render the PNG icons from public/icon.svg
```

Set `PW_CHROMIUM=/path/to/chrome` to run Playwright with an already-installed Chromium. The e2e tests need the network: the camera tests load the real model, and one of them feeds MediaPipe's sample hand photos (fetched from `storage.googleapis.com/mediapipe-assets`) through a canvas standing in for the camera, then checks that a raised hand plays, a lower hand plays lower, and a fist mutes.

It's Vite and TypeScript with no framework, like the other apps and games here, and the GitHub Pages workflow builds and publishes it with them. It needs no cross-origin isolation, so plain static hosting works. Source:

- `src/music.ts`: note names, scales, snapping with hysteresis, the ruler layout
- `src/smooth.ts`: glide and the One Euro filter
- `src/gestures.ts`: palm position, pinch, fist detection, which hand does what, camera-to-screen mapping
- `src/audio.ts`: the four voices, echo, generated reverb impulse response, limiter
- `src/looper.ts`: the looper, which records voice parameters frame by frame rather than audio
- `src/tracker.ts`: camera and MediaPipe HandLandmarker (GPU, with CPU fallback)
- `src/draw.ts`: the canvas: mirrored video, ruler, skeletons, trails, touch points
- `src/main.ts`: the screens, controls and main loop
