# Reps: webcam rep counter

A rep counter that watches you through the camera. Prop a phone or laptop up, pick an exercise, and it counts your reps from your body pose, calls out form problems, and runs your sets and rests. Pose detection runs in the browser; the video never leaves the device. "Add to Home Screen" gives it an app icon.

## Using it

**Train** is the start screen:

1. Pick one of six exercises. The tip under them says where to put the camera.
2. Set a goal: a number of **Reps** per set, a **Timer** per set, or **Just count**. Then the number of sets and the rest between them.
3. Choose whether it counts out loud and beeps, and which camera (front or back).
4. Tap **Start**. The browser asks for the camera the first time.

The workout screen is meant to be read from 2–3 metres away. The rep count fills the bottom half of a phone held upright, or the right third of a landscape screen. Next to it, a bar fills as you go down (or up) and turns green once a rep is deep enough. The line across the bar is the half-rep mark.

- **Before counting starts** a blue banner says what's missing: "Step into the frame", "Step back so your legs are in view", "Keep your arms in view", or the start position ("Stand tall to start"). Nothing is counted until the camera has seen the start position, and the set's clock starts then.
- **Each rep** beeps and is counted out loud.
- **A rep that isn't deep enough** isn't counted. It gets a low beep and "Go lower" (or the equivalent cue), and is logged as a half rep.
- **A form fault** still counts, but the rep is flagged and the cue is shown and spoken, e.g. "Keep your back straight".
- **When the set's target is reached** (or its timer runs out) a rest countdown starts, with beeps for the last 3 seconds. **+15 s** adds time and **Skip rest** starts the next set now. **End set** finishes a set early.
- **The ✕ or Finish** ends the workout and saves it. The screen stays awake while the workout is open, where the browser supports the Wake Lock API.
- The camera button in the corner (shown when there is more than one camera) switches between front and back. The speaker button turns sound and speech off.

### Where to put the camera

Put the camera where it sees the joints that matter, side-on for the exercises that bend in that plane. Everything the exercise uses has to be in the picture for the whole rep. A frame where the model can't see those joints is skipped. After more than 0.8 s of skipped frames, counting waits for the start position again.

| Exercise | Camera | What it measures | Rep | Half rep | Form check |
| --- | --- | --- | --- | --- | --- |
| Squats | Side-on, ~2.5 m away, at hip height, head to feet in view | Knee angle (hip–knee–ankle), the side nearer the camera | Standing (≥160°) → below 100° → standing | Below 140° but not 100° | Torso leaning more than 55° from upright: "Keep your chest up" |
| Push-ups | Side-on, phone on the floor ~2 m away, shoulders to feet in view | Elbow angle (shoulder–elbow–wrist) | Arms straight (≥155°) → below 95° → straight | Below 135° but not 95° | Shoulder–hip–ankle line bent past 150° (sagging or piking): "Keep your back straight" |
| Jumping jacks | Facing the camera, ~3 m away, room above your head | Arm angle (hip–shoulder–wrist), both arms averaged | Arms down (≤50°) → above 135° → down | Above 90° but not 135° | Feet never wider than 1.4× shoulder width: "Jump your feet wider" |
| Lunges | Side-on, ~2.5 m away, at hip height, both legs in view | The more bent of the two knees | Standing (≥155°) → below 110° → standing | Below 140° but not 110° | Torso leaning more than 30°: "Keep your torso upright" |
| Bicep curls | Side-on or at a slight angle, ~2 m away | Elbow angle of the arm nearer the camera | Arm straight (≥140°) → below 60° → straight | Below 110° but not 60° | Upper arm swinging more than 35° forward: "Keep your elbow by your side" |
| Overhead press | Facing the camera, ~2.5 m away, room above your head | How far the wrists rise above the shoulders, in torso lengths, both arms averaged | Hands at shoulders (≤0.35) → above 0.9 → back down | Above 0.6 but not 0.9 | Wrists more than 0.35 torso lengths apart in height: "Press both arms evenly" |

Push-ups are only counted while the torso is within 45° of horizontal, so bending your arms while standing up isn't a push-up.

### Demo

**Watch the demo** (or open the page with `?demo`) plays a made-up person doing five squats, the third one too shallow. The figure is generated from joint angles, with a little jitter added to the landmarks the way a real camera's are. It goes through the same counter as the camera, so it ends with 4 squats and 1 half rep. A demo isn't saved unless you tap **Save to history**. `?demo&speed=4` plays it faster, and `?demo&reps=2&sets=3&rest=20` shows the set and rest flow.

**History** shows this week's reps, workouts and time, a bar per week for the last 8 weeks, and every workout by day. Tap one to see its sets, or to delete it.

## How the counting works

The pose model gives 33 body landmarks per video frame. Each exercise is a few lines of data in [`src/exercises.ts`](src/exercises.ts): which angle or distance to follow, its values at rest and at the far end of the rep, a half-rep line between them, and its form checks. One state machine in [`src/counter.ts`](src/counter.ts) runs all six:

- **Rest → peak → rest.** A rep is counted only when the value has gone from rest past the peak threshold and all the way back past the rest threshold. The two thresholds are far apart (hysteresis), so jitter around either one can't add a rep.
- **Smoothing.** Each value is the median of the last 3 frames, then an exponential moving average, and a change of state has to hold for 2 frames. One misdetected frame can't move it.
- **Visibility gating.** A frame counts only if every landmark the exercise needs is at least 50% likely to be visible and inside the picture. For one-sided exercises it uses the side the camera sees better, and only switches when the other side is clearly better.
- **Gaps.** A gap of more than 0.8 s resets to "waiting for the start position", so a rep can't be pieced together across a gap.
- **Glitches.** A rep quicker than the exercise's minimum (0.35–0.6 s) is ignored.

The unit tests drive the counter with synthetic people: a small forward-kinematics model in [`src/synth.ts`](src/synth.ts) turns joint angles into landmarks seen from the side or the front. That gives clean reps, shallow reps, bad form, landmark noise, hidden joints and people stepping out of the frame for every exercise. It has not been tuned against recordings of real people, so the thresholds may need adjusting.

## Privacy and storage

- **Video.** The camera picture is processed on the device, frame by frame, and never uploaded or recorded.
- **Downloads.** The pose library's JavaScript is bundled with the app. Its WebAssembly runtime (about 15 MB, less compressed) comes from jsDelivr, and the model file (`pose_landmarker_lite.task`, about 5.8 MB) from Google's `storage.googleapis.com/mediapipe-models`. Both are fetched the first time you start the camera; after that the browser usually has them cached. Apart from the visit count below, nothing else goes over the network.
- **Storage.** Workouts and settings are kept in `localStorage` on this device and browser. Clearing site data deletes them, so export now and then.
- **Visits.** The app sends a ping to `ericdahl.app` when the app opens and once a minute while it's in use, to count visits. The ping carries the app's name and a random id that lasts until the page closes; the server's log also records your IP address and browser. Nothing about your workouts is sent.

## Export format (JSONL)

"Download .jsonl", "Copy" or "Share…" on the History page. Each line is one object with a `type`. Field names carry their units.

```jsonl
{"type":"meta","app":"reps","format_version":1,"exported_at":"…","time_zone":"America/Los_Angeles","sessions":12,"first_date":"2026-11-02","last_date":"2026-12-04","notes":"…","form_flag_labels":{"shallow":"half rep: not deep or high enough, not counted","chest":"squat: leaning forward",…}}
{"type":"week","week_start":"2026-11-30","total_reps":62,"sessions":2,"duration_s":712,"reps_by_exercise":{"squat":34,"pushup":28},"form_flags":6}
{"type":"session","id":"s:…","exercise":"squat","exercise_name":"Squats","date":"2026-12-04","started_at":"…","ended_at":"…","duration_s":412,"goal":{"kind":"reps","reps":12},"total_reps":34,"half_reps":3,"sets":[{"set":1,"reps":12,"half_reps":1,"duration_s":50,"form_flags":{"shallow":1,"chest":1}},…],"form_flags":{"shallow":3,"chest":1}}
```

- `total_reps` counts full reps only. `half_reps` were too shallow and weren't counted.
- `form_flags` counts the reps each check flagged. The meta line's `form_flag_labels` says what each one means.
- **Import** on the History page reads the same file back. Ids are kept, so importing twice doesn't duplicate anything.

## Browser support

It's built for current Safari on iPhone and iPad, Chrome on Android, and desktop browsers; the automated tests run in Chromium. The camera needs HTTPS (or localhost). The video element is `playsinline` and muted, and the camera, sound and speech only start from a tap, as iOS requires. The pose model runs on the GPU through WebGL2 where it can, and falls back to the CPU. There's no use of SharedArrayBuffer, so the plain GitHub Pages hosting (no special headers) is enough. Without a camera, or with camera access blocked, the app says so and offers the demo.

## Development

```
npm install
npm run dev        # http://localhost:5206
npm test           # rep state machine, every exercise, workout flow, JSONL (vitest)
npm run e2e        # Playwright, phone and desktop viewports; Chromium's fake camera, the real model
npm run build      # typecheck + static build to dist/
node scripts/icons.mjs   # re-render the PNG icons from public/icon.svg
```

Set `PW_CHROMIUM=/path/to/chrome` to run Playwright with an already-installed Chromium. The camera test downloads the real model, so it needs network access to jsDelivr and storage.googleapis.com.

It's Vite and TypeScript with no framework, like the other apps here, and the GitHub Pages workflow builds and publishes it with them. Source:

- `src/exercises.ts`: the six exercises as data, and how each measurement is taken
- `src/counter.ts`: the rep state machine and the landmark tracker that feeds it
- `src/geometry.ts`: landmark indices, angles, visibility
- `src/synth.ts`: synthetic landmarks from joint angles, for the demo and the tests
- `src/workout.ts`: sets, rests, timers and the saved session
- `src/session.ts`: the workout screen (camera loop, cues, rest, summary)
- `src/pose.ts`: loading MediaPipe's PoseLandmarker
- `src/device.ts`: camera, beeps, speech and wake lock
- `src/draw.ts`: the skeleton overlay and the exercise pictograms
- `src/demo.ts`: the demo sequence
- `src/setupView.ts`, `src/historyView.ts`: the two pages
- `src/stats.ts`, `src/jsonl.ts`, `src/store.ts`: weekly totals, export/import, storage
