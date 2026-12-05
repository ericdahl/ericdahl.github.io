import './style.css';
import { AudioEngine, INSTRUMENTS, Voice, type InstrumentId } from './audio';
import { Renderer, noteColor, readTheme, type Scene, type StageHand, type StageTouch } from './draw';
import { FistDetector, assignRoles, coverTransform, palmCenter, pinchAmount } from './gestures';
import { Loop, type VoiceFrame } from './looper';
import { KEY_NAMES, SCALES, centsOff, freqToMidi, heightFromY, makeLayout, midiToFreq, noteName, pickNote, volumeCurve, type Layout } from './music';
import * as store from './settings';
import { Glide, OneEuro } from './smooth';
import { HandTracker, TrackerError, loadLandmarker, openCamera, stopCamera } from './tracker';
import { h, icon, segmented } from './ui';

type Mode = 'idle' | 'camera' | 'touch';
type Status = 'idle' | 'starting' | 'loading' | 'ready' | 'error';

const settings = store.load();
let layout: Layout = relayout();
let mode: Mode = 'idle';
let status: Status = 'idle';
let engine: AudioEngine | null = null;
let tracker: HandTracker | null = null;
/** Bumped whenever the camera is started or stopped, so a slow start can tell it was cancelled. */
let cameraRun = 0;

/** Fraction of the play area kept free at each end of the ruler. */
const MARGIN = 0.07;
/** Volume when only the pitch hand is up. */
const ONE_HAND_VOLUME = 0.7;
const MAX_TOUCHES = 5;

function relayout(): Layout {
  return makeLayout(settings.key, settings.scale, settings.octave, settings.octaves);
}

// ---------- DOM ----------

const app = document.getElementById('app')!;
const canvas = h('canvas', { class: 'stage', 'aria-label': 'Play area' });
const video = h('video', { class: 'cam', playsinline: true, muted: true, autoplay: true, 'aria-hidden': 'true' });
video.muted = true;
video.playsInline = true;

const noteEl = h('span', { class: 'note', id: 'note' }, '—');
const subEl = h('span', { class: 'sub' }, '');
const needle = h('span', { class: 'needle' });
const cents = h('span', { class: 'cents', hidden: true, 'aria-hidden': 'true' }, needle);
const readout = h('div', { class: 'readout', 'aria-live': 'off' }, noteEl, h('span', { class: 'sub-row' }, cents, subEl));
const meter = h('span', { class: 'meter-fill' });
const top = h(
  'header',
  { class: 'top' },
  h('div', { class: 'brand' }, h('img', { src: './icon.svg', alt: '', width: 28, height: 28 }), h('span', {}, 'Theremin')),
  readout,
  h('div', { class: 'meter', 'aria-hidden': 'true' }, meter),
);
const hint = h('div', { class: 'hint', role: 'status' });
const notice = h('div', { class: 'notice', role: 'alert', hidden: true });

const instrumentButtons = INSTRUMENTS.map((inst) =>
  h(
    'button',
    { type: 'button', class: 'inst', role: 'radio', 'aria-checked': String(inst.id === settings.instrument), title: inst.hint, 'data-id': inst.id, onclick: () => setInstrument(inst.id) },
    icon(inst.id),
    h('span', {}, inst.label),
  ),
);
const modeBtn = h('button', { type: 'button', class: 'tool', onclick: () => (mode === 'camera' ? startTouch() : startCamera()) });
const scaleBtn = h('button', { type: 'button', class: 'tool scale-chip', onclick: () => openSettings() });
const loopBtn = h('button', { type: 'button', class: 'tool loop', onclick: () => toggleLoop() });
const settingsBtn = h('button', { type: 'button', class: 'tool', 'aria-label': 'Sound settings', onclick: () => openSettings() }, icon('sliders'), h('span', {}, 'Sound'));
const dock = h(
  'nav',
  { class: 'dock', 'aria-label': 'Controls' },
  h('div', { class: 'instruments', role: 'radiogroup', 'aria-label': 'Instrument' }, instrumentButtons),
  h('div', { class: 'tools' }, modeBtn, scaleBtn, loopBtn, settingsBtn),
);

const intro = h(
  'section',
  { class: 'intro' },
  h(
    'div',
    { class: 'intro-card' },
    h('img', { class: 'intro-icon', src: './icon.svg', alt: '', width: 88, height: 88 }),
    h('h1', {}, 'Theremin'),
    h('p', { class: 'lede' }, 'Play music by waving your hands at the camera.'),
    h(
      'ul',
      { class: 'how' },
      h('li', {}, h('b', { class: 'c-pitch' }, settings.leftHanded ? 'Left hand' : 'Right hand'), ' sets the pitch: higher hand, higher note.'),
      h('li', {}, h('b', { class: 'c-volume' }, settings.leftHanded ? 'Right hand' : 'Left hand'), ' sets the volume. Make a fist to mute.'),
      h('li', {}, h('b', {}, 'Pinch'), settings.pinch === 'filter' ? ' thumb and finger to close the filter.' : ' thumb and finger for vibrato.'),
    ),
    h('div', { class: 'intro-actions' }, h('button', { type: 'button', class: 'primary', onclick: () => startCamera() }, icon('camera'), 'Start with camera'), h('button', { type: 'button', class: 'secondary', onclick: () => startTouch() }, icon('touch'), 'Play by touch')),
    h('p', { class: 'fine' }, 'The camera picture never leaves this device. The hand tracker (about 12 MB) downloads from Google and jsDelivr the first time. No camera? Touch mode needs none.'),
  ),
);

app.append(h('div', { class: 'stage-wrap' }, canvas, video), top, notice, hint, dock, intro);

const renderer = new Renderer(canvas);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => (renderer.theme = readTheme()));
new ResizeObserver(() => renderer.resize()).observe(canvas);

// ---------- audio ----------

function audio(): AudioEngine | null {
  if (!engine) {
    if (!window.AudioContext && !(window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext) {
      showNotice("This browser can't make sound here (no Web Audio).");
      return null;
    }
    // Safari: play through the silent switch, like a music app.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    engine = new AudioEngine();
    applySound();
  }
  void engine.resume();
  return engine;
}

function applySound(): void {
  if (!engine) return;
  engine.setEcho(settings.echo);
  engine.setReverb(settings.reverb);
  engine.setVolume(settings.volume);
}

document.addEventListener('visibilitychange', () => {
  if (!engine) return;
  if (document.hidden) void engine.ctx.suspend();
  else void engine.resume();
});

// ---------- the player's voices ----------

/** One thing making sound: the pitch hand, or one finger in touch mode. */
interface Player {
  slot: number;
  voice: Voice | null;
  note: number | null;
  pitch: Glide;
  gain: Glide;
  mod: Glide;
  freq: number;
  midi: number;
  out: number;
}

function newPlayer(slot: number): Player {
  return { slot, voice: null, note: null, pitch: new Glide(0), gain: new Glide(0.03), mod: new Glide(0.06), freq: 0, midi: 0, out: 0 };
}

/** Moves a player toward a position (0..1 on the ruler), a level and a pinch amount. */
function drive(p: Player, u: number, level: number, mod: number, dt: number): void {
  const eng = engine;
  p.note = pickNote(layout, u, p.note);
  p.pitch.tau = settings.glide / 3000;
  p.midi = p.pitch.update(p.note, dt);
  p.out = p.gain.update(level, dt);
  const m = p.mod.update(mod, dt);
  p.freq = midiToFreq(p.midi);
  if (!eng) return;
  if (!p.voice || p.voice.instrument !== settings.instrument) {
    p.voice?.release();
    p.voice = new Voice(eng, settings.instrument);
  }
  p.voice.set(p.freq, p.out, m, settings.pinch);
}

function silence(p: Player, dt: number): void {
  p.out = p.gain.update(0, dt);
  p.voice?.set(p.freq || 220, 0, 0, settings.pinch);
  // Once it has faded out, free the oscillators until the hand comes back.
  if (p.out < 1e-4) releasePlayer(p);
}

function releasePlayer(p: Player): void {
  p.voice?.release();
  p.voice = null;
}

// ---------- camera mode ----------

const handPlayer = newPlayer(0);
const pitchFilter = new OneEuro(1.4, 6);
const volumeFilter = new OneEuro(1.4, 6);
const fist = new FistDetector();
let seenPitchAt = -Infinity;
let seenVolumeAt = -Infinity;
let lastHandsAt = 0;
let stageHands: StageHand[] = [];
let volumeLevel = ONE_HAND_VOLUME;
let muted = false;
let pinch = 0;
/** Smoothed pitch-hand height on screen, 0 = top of the play area. */
let pitchY = 0.5;
let lastTrackAt = 0;

async function startCamera(): Promise<void> {
  const run = ++cameraRun;
  audio();
  clearTouches();
  mode = 'camera';
  status = 'starting';
  intro.hidden = true;
  hideNotice();
  updateChrome();
  try {
    await openCamera(video);
    if (run !== cameraRun) return;
    status = 'loading';
    updateChrome();
    const lm = await loadLandmarker();
    if (run !== cameraRun) return;
    tracker = new HandTracker(lm, video);
    status = 'ready';
    lastHandsAt = performance.now();
    updateChrome();
  } catch (e) {
    if (run !== cameraRun) return;
    stopCamera(video);
    tracker = null;
    status = 'error';
    const msg = e instanceof TrackerError ? e.message : `The camera didn't start: ${(e as Error)?.message ?? e}`;
    const help =
      e instanceof TrackerError && e.kind === 'denied'
        ? ' To use it, allow the camera for this site in the browser settings, then try again. Touch mode works meanwhile.'
        : ' Touch mode works without a camera.';
    startTouch();
    showNotice(msg + help, 'Try camera again', () => startCamera());
  }
}

function stopCameraMode(): void {
  cameraRun++;
  stopCamera(video);
  tracker = null;
  stageHands = [];
  releasePlayer(handPlayer);
  handPlayer.note = null;
  seenPitchAt = seenVolumeAt = -Infinity;
}

function cameraFrame(now: number, dt: number): void {
  const { w, h: hgt } = renderer.size;
  const area = playArea();
  const span = area.bottom - area.top;
  if (tracker?.update(now)) {
    // The filters run once per camera frame, which is slower than the screen's.
    const trackDt = Math.min(0.2, Math.max(0.001, (now - lastTrackAt) / 1000));
    lastTrackAt = now;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const tf = coverTransform(vw, vh, w, hgt, true);
    const hands = tracker.hands.map((hd) => hd.landmarks.map((p) => tf.map(p)));
    const palms = hands.map((pts) => palmCenter(pts));
    const roles = assignRoles(
      palms.map((p) => p.x / w),
      settings.leftHanded,
    );
    if (hands.length) lastHandsAt = now;
    stageHands = [];
    if (roles.pitch !== null) {
      const pts = hands[roles.pitch];
      if (now - seenPitchAt > 300) pitchFilter.reset();
      seenPitchAt = now;
      const y = pitchFilter.filter((palms[roles.pitch].y - area.top) / span, trackDt);
      pinch = pinchAmount(pts);
      stageHands.push({ points: pts, role: 'pitch', palm: palms[roles.pitch], pinch, fist: false });
      pitchY = y;
    }
    if (roles.volume !== null) {
      const pts = hands[roles.volume];
      if (now - seenVolumeAt > 300) {
        volumeFilter.reset();
        fist.reset();
      }
      seenVolumeAt = now;
      const y = volumeFilter.filter((palms[roles.volume].y - area.top) / span, trackDt);
      muted = fist.update(pts);
      volumeLevel = volumeCurve(heightFromY(y, MARGIN));
      stageHands.push({ points: pts, role: 'volume', palm: palms[roles.volume], pinch: 0, fist: muted, level: volumeLevel });
    }
  }
  const pitchUp = now - seenPitchAt < 160;
  const volumeUp = now - seenVolumeAt < 160;
  if (!volumeUp) muted = false;
  // Hands that dropped out of view stop being drawn after a moment.
  if (!pitchUp && !volumeUp) stageHands = [];
  if (pitchUp) {
    const level = muted ? 0 : volumeUp ? volumeLevel : ONE_HAND_VOLUME;
    drive(handPlayer, heightFromY(pitchY, MARGIN), level, pinch, dt);
  } else {
    silence(handPlayer, dt);
  }
  for (const s of stageHands) {
    if (s.role !== 'pitch') continue;
    s.midi = handPlayer.midi;
    s.label = noteName(handPlayer.note ?? handPlayer.midi, layout.flats);
  }
}

// ---------- touch mode ----------

interface Touch extends Player {
  id: number;
  x: number;
  y: number;
}
const touches = new Map<number, Touch>();
let touched = false;

function startTouch(): void {
  if (mode === 'camera') stopCameraMode();
  mode = 'touch';
  if (status !== 'error') status = 'idle';
  intro.hidden = true;
  audio();
  updateChrome();
}

function clearTouches(): void {
  for (const t of touches.values()) releasePlayer(t);
  touches.clear();
}

function freeSlot(): number {
  const used = new Set([...touches.values()].map((t) => t.slot));
  let s = 0;
  while (used.has(s)) s++;
  return s;
}

canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'touch' || touches.size >= MAX_TOUCHES) return;
  e.preventDefault();
  audio();
  canvas.setPointerCapture?.(e.pointerId);
  touches.set(e.pointerId, { ...newPlayer(freeSlot()), id: e.pointerId, x: e.offsetX, y: e.offsetY });
  touched = true;
  updateHint();
});
canvas.addEventListener('pointermove', (e) => {
  const t = touches.get(e.pointerId);
  if (!t) return;
  t.x = e.offsetX;
  t.y = e.offsetY;
});
const lift = (e: PointerEvent) => {
  const t = touches.get(e.pointerId);
  if (!t) return;
  releasePlayer(t);
  touches.delete(e.pointerId);
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('lostpointercapture', lift);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function touchFrame(dt: number): StageTouch[] {
  const area = playArea();
  const out: StageTouch[] = [];
  for (const t of touches.values()) {
    const u = ((t.x - area.left) / (area.right - area.left) - MARGIN) / (1 - 2 * MARGIN);
    const vol = 0.08 + 0.92 * volumeCurve(heightFromY((t.y - area.top) / (area.bottom - area.top), MARGIN));
    drive(t, u, vol, 0, dt);
    out.push({ x: t.x, y: t.y, midi: t.midi, label: noteName(t.note ?? t.midi, layout.flats), gain: t.out });
  }
  return out;
}

// ---------- looper ----------

type LoopState = 'empty' | 'recording' | 'playing';
let loopState: LoopState = 'empty';
let loop: Loop | null = null;
let loopStart = 0;
let loopInstrument: InstrumentId = settings.instrument;
let loopVoices: Voice[] = [];
/** Last pitch of each loop voice, so a silent stretch fades out without sliding. */
let loopFreqs: number[] = [];
let loopNotes: number[] = [];

function toggleLoop(): void {
  const eng = audio();
  if (!eng) return;
  const now = eng.ctx.currentTime;
  if (loopState === 'empty') {
    loop = new Loop();
    loopStart = now;
    loopInstrument = settings.instrument;
    loopState = 'recording';
  } else if (loopState === 'recording') {
    if (loop?.finish(now - loopStart)) {
      loopState = 'playing';
      loopStart = now;
      loopVoices = Array.from({ length: loop.slots }, () => new Voice(eng, loopInstrument));
      loopFreqs = loopVoices.map(() => 220);
    } else {
      loop = null;
      loopState = 'empty';
      showNotice('Nothing to loop yet: press Loop, play a phrase, then press it again.');
    }
  } else {
    clearLoop();
  }
  updateLoopButton();
}

function clearLoop(): void {
  for (const v of loopVoices) v.release();
  loopVoices = [];
  loopNotes = [];
  loop = null;
  loopState = 'empty';
}

function loopFrame(): void {
  if (!engine || !loop) return;
  const t = engine.ctx.currentTime - loopStart;
  if (loopState === 'recording') {
    const players: Player[] = mode === 'camera' ? [handPlayer] : [...touches.values()];
    const slots: (VoiceFrame | null)[] = [];
    for (const p of players) slots[p.slot] = p.out > 0.001 ? { freq: p.freq, gain: p.out, mod: p.mod.value ?? 0 } : null;
    for (let i = 0; i < slots.length; i++) slots[i] ??= null;
    if (!loop.record(t, slots)) toggleLoop();
    updateLoopButton(t);
  } else if (loopState === 'playing') {
    const f = loop.at(t);
    loopNotes = [];
    loopVoices.forEach((v, i) => {
      const s = f?.voices[i];
      if (s) {
        v.set(s.freq, s.gain * 0.85, s.mod, settings.pinch);
        loopFreqs[i] = s.freq;
        if (s.gain > 0.05) loopNotes.push(freqToMidi(s.freq));
      } else v.set(loopFreqs[i], 0, 0, settings.pinch);
    });
  }
}

let loopLabel = '';

function updateLoopButton(t = 0): void {
  const key = `${loopState}${loopState === 'recording' ? t.toFixed(1) : ''}`;
  if (key === loopLabel) return;
  loopLabel = key;
  loopBtn.replaceChildren();
  loopBtn.classList.toggle('rec', loopState === 'recording');
  loopBtn.classList.toggle('on', loopState === 'playing');
  if (loopState === 'empty') loopBtn.append(icon('rec'), h('span', {}, 'Loop'));
  else if (loopState === 'recording') loopBtn.append(icon('stop'), h('span', {}, `${t.toFixed(1)}s`));
  else loopBtn.append(icon('close'), h('span', {}, 'Clear'));
  loopBtn.setAttribute('aria-label', loopState === 'empty' ? 'Record a loop' : loopState === 'recording' ? 'Stop recording and play the loop' : 'Clear the loop');
}

// ---------- chrome ----------

function playArea(): Scene['area'] {
  const { w } = renderer.size;
  const t = top.getBoundingClientRect().bottom;
  const d = dock.getBoundingClientRect().top;
  return { top: t + 4, bottom: Math.max(t + 40, d - 4), left: 0, right: w || 1 };
}

function showNotice(text: string, action?: string, onAction?: () => void): void {
  notice.replaceChildren(h('span', {}, text));
  if (action && onAction) notice.append(h('button', { type: 'button', onclick: () => { hideNotice(); onAction(); } }, action));
  notice.append(h('button', { type: 'button', class: 'x', 'aria-label': 'Dismiss', onclick: hideNotice }, icon('close')));
  notice.hidden = false;
}

function hideNotice(): void {
  notice.hidden = true;
}

function updateHint(): void {
  const pitchSide = settings.leftHanded ? 'left' : 'right';
  const volSide = settings.leftHanded ? 'right' : 'left';
  let text = '';
  let busy = false;
  if (mode === 'camera') {
    if (status === 'starting') [text, busy] = ['Starting the camera…', true];
    else if (status === 'loading') [text, busy] = ['Loading the hand tracker…', true];
    else if (status === 'ready' && performance.now() - lastHandsAt > 1500) text = `Raise your ${pitchSide} hand to play. Your ${volSide} hand sets the volume.`;
  } else if (mode === 'touch' && !touched) {
    text = 'Drag anywhere: across for pitch, up for louder. Use more fingers for chords.';
  }
  hint.classList.toggle('busy', busy);
  if (hint.textContent !== text) hint.textContent = text;
  hint.hidden = !text;
}

function updateChrome(): void {
  document.body.dataset.mode = mode;
  modeBtn.replaceChildren(...(mode === 'camera' ? [icon('touch'), h('span', {}, 'Touch')] : [icon('camera'), h('span', {}, 'Camera')]));
  modeBtn.setAttribute('aria-label', mode === 'camera' ? 'Switch to touch mode' : 'Switch to camera mode');
  const scale = SCALES.find((s) => s.id === settings.scale)!;
  scaleBtn.replaceChildren(h('span', { class: 'chip-key' }, settings.scale === 'continuous' ? '∿' : KEY_NAMES[settings.key]), h('span', {}, settings.scale === 'continuous' ? 'Free' : scale.id === 'minorPent' ? 'Min. pent.' : scale.label));
  scaleBtn.setAttribute('aria-label', `Scale: ${settings.scale === 'continuous' ? 'continuous' : `${KEY_NAMES[settings.key]} ${scale.label}`}. Change`);
  for (const b of instrumentButtons) b.setAttribute('aria-checked', String(b.dataset.id === settings.instrument));
  updateHint();
}

function updateReadout(notes: number[]): void {
  const level = engine ? Math.min(1, engine.level() * 4) : 0;
  meter.style.transform = `scaleX(${level.toFixed(3)})`;
  if (!notes.length) {
    readout.classList.add('quiet');
    cents.hidden = true;
    return;
  }
  readout.classList.remove('quiet');
  const text = notes.map((m) => noteName(m, layout.flats)).join(' · ');
  if (noteEl.textContent !== text) noteEl.textContent = text;
  noteEl.style.color = noteColor(notes[0], renderer.theme.dark);
  const sub = `${Math.round(midiToFreq(notes[0]))} Hz`;
  if (subEl.textContent !== sub) subEl.textContent = sub;
  cents.hidden = !layout.continuous || notes.length > 1;
  if (layout.continuous) needle.style.transform = `translateX(${centsOff(notes[0]) * 0.4}px)`;
}

// ---------- settings ----------

function setInstrument(id: InstrumentId): void {
  settings.instrument = id;
  store.save(settings);
  audio();
  updateChrome();
}

let dialog: HTMLDialogElement | null = null;

function openSettings(): void {
  dialog?.remove();
  const change = (fn: () => void, relayoutToo = false) => {
    fn();
    store.save(settings);
    if (relayoutToo) {
      layout = relayout();
      handPlayer.note = null;
      for (const t of touches.values()) t.note = null;
    }
    applySound();
    updateChrome();
  };
  const slider = (label: string, value: number, min: number, max: number, step: number, fmt: (v: number) => string, set: (v: number) => void) => {
    const out = h('output', {}, fmt(value));
    const input = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
    input.addEventListener('input', () => {
      const v = Number(input.value);
      out.textContent = fmt(v);
      change(() => set(v));
    });
    return h('label', { class: 'field slider' }, h('span', { class: 'label' }, label, out), input);
  };
  const select = (label: string, options: { value: string; label: string }[], value: string, set: (v: string) => void) => {
    const sel = h('select', { 'aria-label': label }, options.map((o) => h('option', { value: o.value, selected: o.value === value }, o.label)));
    sel.addEventListener('change', () => change(() => set(sel.value), true));
    if (label === 'Key') sel.addEventListener('change', () => refreshOctaves());
    return h('label', { class: 'field' }, h('span', { class: 'label' }, label), sel);
  };
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  // The octave names follow the key, so rebuild them when it changes.
  const octaveOptions = () => [1, 2, 3, 4, 5].map((o) => ({ value: String(o), label: `From ${KEY_NAMES[settings.key]}${o}` }));
  const octaveSelect = select('Lowest note', octaveOptions(), String(settings.octave), (v) => (settings.octave = Number(v)));
  const refreshOctaves = () => {
    const sel = octaveSelect.querySelector('select')!;
    sel.replaceChildren(...octaveOptions().map((o) => h('option', { value: o.value, selected: o.value === String(settings.octave) }, o.label)));
  };
  const close = () => dlg.close();
  const dlg = h(
    'dialog',
    { class: 'sheet', 'aria-label': 'Sound and scale' },
    h('div', { class: 'sheet-head' }, h('h2', {}, 'Sound & scale'), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', onclick: close }, icon('close'))),
    h(
      'div',
      { class: 'sheet-body' },
      select('Scale', SCALES.map((s) => ({ value: s.id, label: s.label })), settings.scale, (v) => (settings.scale = v as typeof settings.scale)),
      h('div', { class: 'row2' }, select('Key', KEY_NAMES.map((k, i) => ({ value: String(i), label: k })), String(settings.key), (v) => (settings.key = Number(v))), octaveSelect),
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Range'), segmented('Range', [1, 2, 3].map((n) => ({ value: n, label: n === 1 ? '1 octave' : `${n} octaves` })), settings.octaves, (v) => change(() => (settings.octaves = v), true))),
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Pinch controls'), segmented('Pinch controls', [{ value: 'vibrato', label: 'Vibrato' }, { value: 'filter', label: 'Filter' }], settings.pinch, (v) => change(() => (settings.pinch = v as typeof settings.pinch)))),
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Pitch hand'), segmented('Pitch hand', [{ value: 'right', label: 'Right (classic)' }, { value: 'left', label: 'Left' }], settings.leftHanded ? 'left' : 'right', (v) => change(() => (settings.leftHanded = v === 'left'), true))),
      slider('Glide', settings.glide, 0, 400, 10, (v) => `${v} ms`, (v) => (settings.glide = v)),
      slider('Echo', settings.echo, 0, 1, 0.01, pct, (v) => (settings.echo = v)),
      slider('Reverb', settings.reverb, 0, 1, 0.01, pct, (v) => (settings.reverb = v)),
      slider('Volume', settings.volume, 0, 1, 0.01, pct, (v) => (settings.volume = v)),
    ),
  );
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });
  dlg.addEventListener('close', () => {
    dlg.remove();
    dialog = null;
  });
  document.body.append(dlg);
  dialog = dlg;
  dlg.showModal();
}

document.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || dialog) return;
  if (e.key === 'l' || e.key === 'L') toggleLoop();
  const n = Number(e.key);
  if (n >= 1 && n <= INSTRUMENTS.length) setInstrument(INSTRUMENTS[n - 1].id);
});

// ---------- main loop ----------

let last = performance.now();
let lastNotes: string[] = [];
let lastMidi: number[] = [];

let trackerErrors = 0;

function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  let stageTouches: StageTouch[] = [];
  if (mode === 'camera') {
    try {
      cameraFrame(now, dt);
      trackerErrors = 0;
    } catch (e) {
      // A GPU hiccup can make one frame fail; many in a row means tracking is broken.
      console.warn(e);
      if (++trackerErrors > 30) {
        startTouch();
        showNotice(`Hand tracking stopped working (${(e as Error)?.message ?? e}). Touch mode works meanwhile.`, 'Try camera again', () => startCamera());
      }
    }
  } else if (mode === 'touch') stageTouches = touchFrame(dt);
  loopFrame();

  const playing: number[] =
    mode === 'camera' ? (handPlayer.out > 0.02 && handPlayer.note !== null ? [layout.continuous ? handPlayer.midi : handPlayer.note] : []) : [...touches.values()].filter((t) => t.note !== null).map((t) => (layout.continuous ? t.midi : t.note!));
  const scene: Scene = {
    mode,
    video: mode === 'camera' ? video : null,
    layout,
    axis: mode === 'touch' ? 'horizontal' : 'vertical',
    side: settings.leftHanded ? 'left' : 'right',
    area: playArea(),
    margin: MARGIN,
    hands: mode === 'camera' ? stageHands : [],
    touches: stageTouches,
    playing,
    looping: loopNotes,
  };
  renderer.draw(scene, now, dt);
  updateReadout(playing);
  lastNotes = playing.map((m) => noteName(m, layout.flats));
  lastMidi = playing;
  updateHint();
}

updateChrome();
updateLoopButton();
requestAnimationFrame(frame);

// A read-only view of the state, for the end-to-end tests.
(window as unknown as { __theremin: unknown }).__theremin = {
  snapshot: () => ({
    mode,
    status,
    notes: lastNotes,
    midi: lastMidi,
    gain: mode === 'camera' ? handPlayer.out : Math.max(0, ...[...touches.values()].map((t) => t.out)),
    level: engine?.level() ?? 0,
    audio: engine?.ctx.state ?? 'none',
    hands: stageHands.map((s) => ({ role: s.role, fist: s.fist, pinch: s.pinch, level: s.level })),
    touches: touches.size,
    loop: loopState,
    layout: { notes: layout.notes.length, continuous: layout.continuous },
  }),
};

