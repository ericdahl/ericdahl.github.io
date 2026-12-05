import { Tracker, type Frame, type RepEvent } from './counter';
import { DEMO_VIEW, demoFrames, drawDemoBackdrop, drawDemoHead } from './demo';
import { Awake, cameraErrorMessage, openCamera, stopStream, type Coach, type Facing } from './device';
import { drawSkeleton, trackedPoints } from './draw';
import { exercise, type Exercise } from './exercises';
import type { Joint, Landmarks } from './geometry';
import { loadPose, type PoseDetector } from './pose';
import { fmtClock, fmtDuration } from './stats';
import * as store from './store';
import { h, icon } from './ui';
import { totalFlags, totalReps, Workout, type Plan, type Session, type WorkoutEvent } from './workout';

/**
 * The full-screen workout: camera (or the demo) on top, the big rep count below (or beside it
 * in landscape), cues over the picture, rest countdowns between sets, a summary at the end.
 */

const awake = new Awake();
const ACCENT = '#ff7a2f';

export interface WorkoutOpts {
  plan: Plan;
  demo: boolean;
  /** Demo playback speed. */
  speed?: number;
  facing: Facing;
  coach: Coach;
  /** Called after the summary is dismissed. */
  onClose: (next: 'history' | 'setup' | 'demo') => void;
}

type CueKind = 'info' | 'warn' | 'good';

export function flagText(id: string, n: number, ex: Exercise): string {
  if (id === 'shallow') return `${n} half rep${n === 1 ? '' : 's'}`;
  const f = ex.form.find((x) => x.id === id);
  return `${n} ${f?.label ?? id}`;
}

function missingText(missing: Joint[]): string {
  if (missing.some((j) => j === 'ankle' || j === 'knee')) return 'Step back so your legs are in view';
  if (missing.some((j) => j === 'wrist' || j === 'elbow')) return 'Keep your arms in view';
  return 'Get your whole body in view';
}

export function openWorkout(o: WorkoutOpts): void {
  const ex = exercise(o.plan.exercise);
  const tracker = new Tracker(ex);
  const workout = new Workout(o.plan);
  const coach = o.coach;
  const speed = o.speed ?? 1;
  let facing = o.facing;
  let stream: MediaStream | null = null;
  let detector: PoseDetector | null = null;
  let raf = 0;
  let closed = false;
  let finished = false;
  let lastVideoTime = -1;
  let flash: { text: string; kind: CueKind; until: number } | null = null;
  let guide: { text: string; kind: CueKind } | null = null;

  // ---------- DOM ----------
  const video = h('video', { class: 'feed', playsinline: true, muted: true, autoplay: true, 'aria-hidden': 'true' });
  video.muted = true;
  const canvas = h('canvas', { class: 'feed overlay', 'aria-label': o.demo ? 'Demo: a stick figure doing squats' : 'Camera view with the detected pose' });
  const ctx = canvas.getContext('2d')!;
  const cue = h('div', { class: 'cue', role: 'status', 'aria-live': 'polite', hidden: true });
  const loadingText = h('span', {}, 'Starting…');
  const loading = h('div', { class: 'loading' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), loadingText);
  const errorBox = h('div', { class: 'go-error', hidden: true });
  const setLabel = h('span', { class: 'go-set' });
  const clock = h('span', { class: 'go-clock', 'aria-label': 'Time' });
  const soundBtn = h('button', { class: 'round-btn', 'aria-label': 'Sound on', 'aria-pressed': 'true', onclick: toggleSound }, icon('sound'));
  const flipBtn = h('button', { class: 'round-btn', 'aria-label': 'Switch camera', hidden: o.demo, onclick: () => void flip() }, icon('flip'));
  const closeBtn = h('button', { class: 'round-btn', 'aria-label': 'Finish workout', onclick: () => finish() }, icon('close'));
  const top = h('div', { class: 'go-top' }, closeBtn, h('div', { class: 'go-title' }, h('b', {}, ex.name), setLabel), h('div', { class: 'go-tools' }, flipBtn, soundBtn));
  const stage = h('div', { class: 'go-stage' }, video, canvas, top, cue, loading, errorBox);

  const countEl = h('output', { class: 'count', 'aria-label': 'Reps', 'data-testid': 'count' }, '0');
  const ofEl = h('span', { class: 'of' });
  const countLine = h('div', { class: 'count-line' }, countEl, ofEl);
  const fill = h('i');
  const partialMark = h('b', { class: 'mark' });
  const gauge = h('div', { class: 'gauge', 'aria-hidden': 'true' }, fill, partialMark);
  const halfEl = h('span', { class: 'half', 'data-testid': 'half' });
  const unit = h('span', { class: 'unit' }, ex.name.toLowerCase());
  const endSetBtn = h('button', { class: 'btn', onclick: () => handle(workout.endSet(now())) }, 'End set');
  const finishBtn = h('button', { class: 'btn', onclick: () => finish() }, icon('check'), 'Finish');
  const restClock = h('output', { class: 'rest-clock', 'data-testid': 'rest' });
  const restNext = h('span', { class: 'rest-next' });
  const restBox = h(
    'div',
    { class: 'rest' },
    h('span', { class: 'rest-label' }, 'Rest'),
    restClock,
    restNext,
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => workout.addRest(15) }, '+15 s'), h('button', { class: 'btn primary', onclick: () => handle(workout.nextSet()) }, 'Skip rest')),
  );
  const panel = h(
    'div',
    { class: 'go-panel' },
    h('div', { class: 'tally' }, countLine, unit, h('div', { class: 'tally-meta' }, clock, halfEl)),
    gauge,
    restBox,
    h('div', { class: 'go-controls' }, endSetBtn, finishBtn),
  );
  const root = h('div', { class: `go${o.demo ? ' demo' : ''}`, role: 'dialog', 'aria-label': `${ex.name} workout`, 'data-stage': 'ready' }, stage, panel);
  partialMark.style.setProperty('--p', String((ex.partial - ex.rest) / (ex.peak - ex.rest)));
  document.body.append(root);
  document.body.classList.add('going');
  history.pushState({ reps: 'go' }, '');
  window.addEventListener('popstate', onPop);
  syncSound();

  // ---------- start ----------
  let demoStart = 0;
  let demoIndex = 0;
  if (o.demo) {
    loading.hidden = true;
    canvas.width = DEMO_VIEW.width;
    canvas.height = DEMO_VIEW.height;
    demoStart = performance.now();
    root.dataset.model = 'demo';
    loop();
  } else {
    void startCamera();
  }

  function now(): number {
    return o.demo ? (performance.now() - demoStart) * speed : performance.now();
  }

  async function startCamera(): Promise<void> {
    const model = loadPose(); // fetch the model while the camera permission prompt is up
    model.catch(() => {});
    loadingText.textContent = 'Starting camera…';
    try {
      stream = await openCamera(facing);
    } catch (e) {
      return fail(cameraErrorMessage(e));
    }
    if (closed) return stopStream(stream);
    video.srcObject = stream;
    root.classList.toggle('mirror', facing === 'user');
    await video.play().catch(() => {});
    void awake.on();
    void countCameras();
    loadingText.textContent = 'Loading the pose model…';
    try {
      detector = await model;
    } catch {
      return fail("The pose model didn't load. Check the connection and try again.");
    }
    if (closed) return;
    loading.hidden = true;
    root.dataset.model = 'ready';
    root.dataset.delegate = detector.delegate;
    cancelAnimationFrame(raf); // a retry after an error: one loop only
    loop();
  }

  async function countCameras(): Promise<void> {
    try {
      const n = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput').length;
      flipBtn.hidden = n < 2;
    } catch {
      flipBtn.hidden = true;
    }
  }

  async function flip(): Promise<void> {
    facing = facing === 'user' ? 'environment' : 'user';
    store.saveSettings({ facing });
    stopStream(stream);
    try {
      stream = await openCamera(facing);
      video.srcObject = stream;
      root.classList.toggle('mirror', facing === 'user');
      await video.play().catch(() => {});
    } catch (e) {
      fail(cameraErrorMessage(e));
    }
  }

  function fail(msg: string): void {
    loading.hidden = true;
    errorBox.hidden = false;
    errorBox.replaceChildren(
      h('p', {}, msg),
      h(
        'div',
        { class: 'row wrap' },
        h('button', { class: 'btn primary', onclick: () => { errorBox.hidden = true; loading.hidden = false; delete root.dataset.error; void startCamera(); } }, 'Try again'),
        h('button', { class: 'btn', onclick: () => close('demo') }, icon('play'), 'Watch the demo'),
        h('button', { class: 'btn ghost', onclick: () => close('setup') }, 'Back'),
      ),
    );
    root.dataset.error = '1';
  }

  // ---------- frames ----------
  function loop(): void {
    if (closed || finished) return;
    raf = requestAnimationFrame(loop);
    const t = now();
    if (o.demo) return demoStep(t);
    if (detector && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      const w = video.videoWidth;
      const hgt = video.videoHeight;
      if (canvas.width !== w || canvas.height !== hgt) {
        canvas.width = w;
        canvas.height = hgt;
      }
      let lm: Landmarks | null = null;
      try {
        lm = detector.detect(video, t);
      } catch (e) {
        console.warn('pose', e);
      }
      process(lm, t, w / hgt);
      draw(lm, w, hgt);
    }
    handle(workout.tick(t));
    render(t);
  }

  function demoStep(t: number): void {
    const frames = demoFrames();
    let last: Landmarks | null = null;
    while (demoIndex < frames.length && frames[demoIndex].t <= t) {
      const f = frames[demoIndex++];
      process(f.landmarks, f.t, f.aspect);
      last = f.landmarks;
    }
    if (last) draw(last, canvas.width, canvas.height);
    handle(workout.tick(t));
    render(t);
    if (demoIndex >= frames.length && !finished) finish();
  }

  function draw(lm: Landmarks | null, w: number, hgt: number): void {
    if (o.demo) drawDemoBackdrop(ctx, w, hgt);
    else ctx.clearRect(0, 0, w, hgt);
    if (lm) drawSkeleton(ctx, lm, w, hgt, trackedPoints(ex, tracker.side), ACCENT);
    if (lm && o.demo) drawDemoHead(ctx, lm, w, hgt);
  }

  function process(lm: Landmarks | null, t: number, aspect: number): void {
    if (workout.stage !== 'ready' && workout.stage !== 'active') {
      guide = null;
      return;
    }
    const f = tracker.update(lm, t, aspect);
    for (const e of f.events) onRepEvent(e, t);
    guide = guidance(f);
    fill.style.setProperty('--p', f.progress.toFixed(3));
    gauge.dataset.phase = f.phase;
  }

  function guidance(f: Frame): { text: string; kind: CueKind } | null {
    switch (f.status) {
      case 'nobody':
        return { text: 'Step into the frame', kind: 'info' };
      case 'frame':
        return { text: missingText(f.missing), kind: 'info' };
      case 'position':
        return { text: ex.position?.cue ?? ex.startCue, kind: 'info' };
      case 'tracking':
        return f.phase === 'unknown' ? { text: ex.startCue, kind: 'info' } : null;
    }
  }

  function onRepEvent(e: RepEvent, t: number): void {
    switch (e.type) {
      case 'ready':
        handle(workout.ready(t));
        break;
      case 'rep': {
        const evs = workout.rep(t, e.flags);
        coach.repSound();
        coach.say(String(workout.current.reps), { interrupt: true });
        bump();
        const bad = e.flags.map((id) => ex.form.find((f) => f.id === id)).find(Boolean);
        if (bad) {
          showCue(bad.cue, 'warn');
          coach.say(bad.cue, { gapMs: 6000 });
        } else if (!evs.includes('set-done')) {
          showCue('Good rep', 'good', 900);
        }
        handle(evs);
        break;
      }
      case 'partial':
        handle(workout.half(t));
        coach.halfSound();
        showCue(ex.partialCue, 'warn');
        coach.say(ex.partialCue, { gapMs: 4000 });
        break;
      case 'form': {
        const f = ex.form.find((x) => x.id === e.id);
        if (f) {
          showCue(f.cue, 'warn');
          coach.say(f.cue, { gapMs: 6000 });
        }
        break;
      }
      case 'lost':
        break;
    }
  }

  function handle(evs: WorkoutEvent[]): void {
    for (const e of evs) {
      switch (e) {
        case 'start':
          showCue('Go!', 'good', 1200);
          break;
        case 'set-done':
          coach.doneSound();
          if (workout.stage === 'rest') {
            coach.say(`Set ${workout.setIndex + 1} done. Rest.`);
            showCue(`Set ${workout.setIndex + 1} done`, 'good', 1800);
          }
          break;
        case 'rest-tick':
          coach.beep(520, 90);
          break;
        case 'rest-done':
          tracker.reset();
          coach.beep(990, 220);
          coach.say(`Set ${workout.setIndex + 1}. ${ex.startCue}.`);
          break;
        case 'done':
          finish();
          break;
      }
    }
    render(now());
  }

  function showCue(text: string, kind: CueKind, ms = 2200): void {
    flash = { text, kind, until: performance.now() + ms };
  }

  function bump(): void {
    countEl.classList.remove('bump');
    void countEl.offsetWidth;
    countEl.classList.add('bump');
  }

  function render(t: number): void {
    const s = workout.current;
    root.dataset.stage = workout.stage;
    const g = o.plan.goal;
    const count = String(s.reps);
    const of = g.kind === 'reps' ? `/${g.reps}` : '';
    if (countEl.textContent !== count || ofEl.textContent !== of) {
      countEl.textContent = count;
      ofEl.textContent = of;
      // as big as fits the panel's width: ~0.6em per digit, the "/10" at a third of the size
      countLine.style.setProperty('--fit', `${Math.floor(100 / (0.6 * (count.length + 0.34 * of.length)))}cqi`);
    }
    unit.textContent = s.reps === 1 ? ex.one : ex.name.toLowerCase();
    setLabel.textContent = o.plan.sets > 1 ? `Set ${workout.setIndex + 1} of ${o.plan.sets}` : '';
    const rem = workout.remaining(t);
    clock.textContent = workout.stage === 'rest' ? '' : g.kind === 'time' ? fmtClock(rem ?? 0) : fmtClock(workout.elapsed(t));
    halfEl.textContent = s.half ? `${s.half} half` : '';
    endSetBtn.hidden = o.plan.sets <= 1 || workout.setIndex + 1 >= o.plan.sets || workout.stage === 'rest';
    if (workout.stage === 'rest') {
      restClock.textContent = fmtClock(rem ?? 0);
      restNext.textContent = `Next: set ${workout.setIndex + 2} of ${o.plan.sets}`;
    }
    const c = flash && flash.until > performance.now() ? flash : guide;
    if (!c) {
      cue.hidden = true;
    } else {
      cue.hidden = false;
      if (cue.textContent !== c.text) cue.textContent = c.text;
      cue.dataset.kind = c.kind;
    }
  }

  // ---------- sound ----------
  function toggleSound(): void {
    const on = !(coach.voice || coach.beepOn);
    coach.voice = on;
    coach.beepOn = on;
    if (!on) coach.quiet();
    else coach.unlock();
    store.saveSettings({ voice: on, beep: on });
    syncSound();
  }

  function syncSound(): void {
    const on = coach.voice || coach.beepOn;
    soundBtn.replaceChildren(icon(on ? 'sound' : 'mute'));
    soundBtn.setAttribute('aria-pressed', String(on));
    soundBtn.setAttribute('aria-label', on ? 'Sound on' : 'Sound off');
  }

  // ---------- end ----------
  function stopMedia(): void {
    cancelAnimationFrame(raf);
    stopStream(stream);
    stream = null;
    video.srcObject = null;
    void awake.off();
  }

  function finish(): void {
    if (finished) return;
    finished = true;
    workout.finish(now());
    stopMedia();
    coach.doneSound();
    const session = workout.session(new Date(), { demo: o.demo });
    const anything = session.sets.some((s) => s.reps || s.half);
    let saved = false;
    if (anything && !o.demo) {
      store.saveSession(session);
      saved = true;
    }
    if (anything) coach.say(`Done. ${totalReps(session)} ${totalReps(session) === 1 ? ex.one : ex.name.toLowerCase()}.`);
    showSummary(session, saved, anything);
  }

  function showSummary(session: Session, saved: boolean, anything: boolean): void {
    root.dataset.stage = 'done';
    const total = totalReps(session);
    const flags = Object.entries(totalFlags(session));
    const saveBtn = h('button', {
      class: 'btn primary',
      onclick: () => {
        store.saveSession(session);
        saveBtn.disabled = true;
        saveBtn.replaceChildren(icon('check'), 'Saved');
        status.textContent = 'Saved to history';
      },
    }, 'Save to history');
    const status = h('p', { class: 'sum-status' }, saved ? 'Saved to history' : o.demo ? 'Demo: not saved unless you save it' : anything ? '' : 'Nothing was counted, so nothing was saved.');
    const card = h(
      'div',
      { class: 'sum-card', 'data-testid': 'summary' },
      h('p', { class: 'sum-ex' }, ex.name),
      h('div', { class: 'sum-total' }, h('b', {}, String(total)), h('span', {}, total === 1 ? ex.one : ex.name.toLowerCase())),
      h(
        'ul',
        { class: 'sum-facts' },
        h('li', {}, h('span', {}, 'Sets'), h('b', {}, session.sets.length === 1 ? '1' : `${session.sets.length}: ${session.sets.map((s) => s.reps).join(' · ')}`)),
        h('li', {}, h('span', {}, 'Time'), h('b', {}, fmtDuration(session.durationSec))),
        h('li', {}, h('span', {}, 'Form'), h('b', {}, flags.length ? flags.map(([k, n]) => flagText(k, n, ex)).join(', ') : anything ? 'clean' : '–')),
      ),
      status,
      h(
        'div',
        { class: 'sum-actions' },
        o.demo && anything ? saveBtn : null,
        h('button', { class: `btn${o.demo && anything ? '' : ' primary'}`, onclick: () => close(saved || saveBtn.disabled ? 'history' : 'setup') }, 'Done'),
        !o.demo ? h('button', { class: 'btn ghost', onclick: () => { close('setup'); } }, 'New workout') : null,
      ),
    );
    root.replaceChildren(h('div', { class: 'sum' }, card));
  }

  function close(next: 'history' | 'setup' | 'demo'): void {
    if (closed) return;
    closed = true;
    finished = true;
    stopMedia();
    window.removeEventListener('popstate', onPop);
    root.remove();
    document.body.classList.remove('going');
    if (history.state?.reps === 'go') {
      // drop the history entry pushed on open, then move on once it's gone
      const after = () => {
        window.removeEventListener('popstate', after);
        o.onClose(next);
      };
      window.addEventListener('popstate', after);
      history.back();
    } else {
      o.onClose(next);
    }
  }

  function onPop(): void {
    // the back button: finish (saving what was done), then leave
    if (!finished) finish();
    close('setup');
  }
}
