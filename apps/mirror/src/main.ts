import './style.css';
import { clampParam, EFFECTS, effectIndex, formatParam, paramVector, wrapIndex, type Effect } from './effects';
import { clock, describeCameraError, extensionFor, fileName, isAppleWebKit, pickRecorderMime, saveFile, type SaveResult } from './media';
import { Quality, renderSize } from './quality';
import { Renderer, type Frame } from './renderer';
import { PLAIN } from './shaders';
import { loadSettings, saveSettings } from './store';
import { h, icon } from './ui';

const MAX_CLIP_S = 15;
const THUMB_PX = 96;
const IDLE_MS = 3500;

const settings = loadSettings();
let index = effectIndex(settings.effect);
let effect: Effect = EFFECTS[index];

// ---- DOM -------------------------------------------------------------------------

const app = document.getElementById('app')!;
const canvas = h('canvas', { class: 'stage', 'aria-label': 'Camera with effect' });
const video = h('video', { playsinline: true, muted: true, autoplay: true, class: 'cam' });
video.muted = true; // the attribute alone doesn't satisfy every autoplay policy

const ename = h('b', { class: 'ename' });
const ecount = h('span', { class: 'ecount' });
const banner = h('div', { class: 'banner', 'aria-hidden': 'true' });
const recPill = h('div', { class: 'rec-pill', hidden: true, role: 'status' }, h('i'), h('span'));
const sliders = h('div', { class: 'sliders' });
const strip = h('div', { class: 'strip', role: 'toolbar', 'aria-label': 'Effects' });
const recBtn = h('button', { class: 'round rec', type: 'button', 'aria-label': 'Record a clip' }, icon('record'));
const shutter = h('button', { class: 'shutter', type: 'button', 'aria-label': 'Take a photo' }, h('span'));
const flipBtn = h('button', { class: 'round flip', type: 'button', 'aria-label': 'Switch camera' }, icon('flip'));
const prevBtn = h('button', { class: 'round small nav', type: 'button', 'aria-label': 'Previous effect' }, icon('prev'));
const nextBtn = h('button', { class: 'round small nav', type: 'button', 'aria-label': 'Next effect' }, icon('next'));
const chrome = h(
  'div',
  { class: 'chrome' },
  h('header', { class: 'top' }, h('div', { class: 'title' }, ename, ecount), h('div', { class: 'navs' }, prevBtn, nextBtn)),
  h('footer', { class: 'bottom' }, sliders, strip, h('div', { class: 'actions' }, recBtn, shutter, flipBtn)),
);
const toast = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
const flash = h('div', { class: 'flash' });

const startBtn = h('button', { class: 'start-btn', type: 'button' }, 'Start camera');
const startErr = h('p', { class: 'start-err', role: 'alert', hidden: true });
const start = h(
  'section',
  { class: 'start' },
  h(
    'div',
    { class: 'start-card' },
    h('img', { src: './icon.svg', alt: '', width: 88, height: 88 }),
    h('h1', {}, 'Mirror'),
    h('p', { class: 'lede' }, 'A fun-house mirror for your camera. Swipe through ASCII art, kaleidoscopes, slit-scan time smears, thermal vision, comic-book ink and more.'),
    startBtn,
    startErr,
    h('p', { class: 'fine' }, 'Video stays on this device. Nothing is uploaded.'),
  ),
);

app.append(video, canvas, flash, chrome, banner, recPill, toast, start);

const thumbs = EFFECTS.map((e, i) => {
  const c = h('canvas', { width: THUMB_PX, height: THUMB_PX, 'aria-hidden': 'true' });
  const b = h('button', { class: 'thumb', type: 'button', 'data-effect': e.id, onclick: () => select(i) }, c, h('span', {}, e.name));
  strip.append(b);
  return { button: b, ctx: c.getContext('2d')! };
});

// ---- renderer --------------------------------------------------------------------

let renderer = Renderer.create(canvas);
if (!renderer) {
  showStartError('Mirror draws its effects with WebGL2, and this browser doesn’t have it (or has it turned off). Try a current Safari, Chrome or Firefox.');
  startBtn.disabled = true;
}

const PLAIN_EFFECT: Effect = { id: 'plain', name: 'Plain', frag: PLAIN, params: [] };
const quality = new Quality({ min: 0.4, max: 1 }, matchMedia('(pointer: coarse)').matches ? 0.8 : 1);
let sizeDirty = true;
new ResizeObserver(() => (sizeDirty = true)).observe(canvas);

function frameFor(e: Effect, now = performance.now()): Frame {
  return { effect: e, params: paramVector(e, settings.params[e.id]), time: now / 1000, mirror: facing === 'user' };
}

function resizeIfNeeded(): void {
  if (!renderer || !sizeDirty) return;
  sizeDirty = false;
  const r = canvas.getBoundingClientRect();
  const [w, h] = renderSize(r.width, r.height, devicePixelRatio || 1, quality.scale);
  renderer.resize(w, h);
}

// ---- camera ----------------------------------------------------------------------

let stream: MediaStream | null = null;
let facing: 'user' | 'environment' = settings.facing;
let cameraFps = 30;

async function openCamera(want: 'user' | 'environment'): Promise<void> {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no getUserMedia'), { name: 'Unsupported' });
  stream?.getTracks().forEach((t) => t.stop()); // iOS won't open a second camera while one is live
  stream = null;
  const s = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: want }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
  });
  stream = s;
  video.srcObject = s;
  await video.play().catch(() => {});
  const st = s.getVideoTracks()[0]?.getSettings() ?? {};
  cameraFps = Math.min(60, Math.max(15, st.frameRate || 30));
  // laptops don't report a facing mode; treat them as the selfie camera
  facing = st.facingMode === 'environment' || st.facingMode === 'user' ? st.facingMode : want;
  renderer?.resetTime();
}

async function countCameras(): Promise<number> {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === 'videoinput').length;
  } catch {
    return 1;
  }
}

function showStartError(msg: string): void {
  startErr.textContent = msg;
  startErr.hidden = false;
}

startBtn.addEventListener('click', async () => {
  if (!renderer) return;
  startBtn.disabled = true;
  startBtn.textContent = 'Starting…';
  startErr.hidden = true;
  try {
    await openCamera(facing);
  } catch (e) {
    showStartError(describeCameraError(e));
    startBtn.disabled = false;
    startBtn.textContent = 'Try again';
    return;
  }
  start.hidden = true;
  document.body.classList.add('live');
  flipBtn.hidden = (await countCameras()) < 2;
  recBtn.hidden = !canRecord();
  select(index, { quiet: false, force: true });
  wake();
  run();
  void keepAwake();
});

flipBtn.addEventListener('click', async () => {
  if (recorder) return;
  const was = facing;
  flipBtn.disabled = true;
  try {
    await openCamera(was === 'user' ? 'environment' : 'user');
    settings.facing = facing;
    saveSettings(settings);
  } catch (e) {
    say(describeCameraError(e));
    try {
      await openCamera(was);
    } catch {
      // leave it; the next start will report it
    }
  } finally {
    flipBtn.disabled = false;
  }
});

// ---- render loop -----------------------------------------------------------------

let running = false;
let lastNow = 0;
let frames = 0;
let thumbTurn = 0;
const useVFC = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;

// Each start of the loop gets a new generation, so a callback still pending from before
// a pause (or from the previous camera) can't fork a second loop.
let loopGen = 0;
let lastTickAt = 0;

function run(): void {
  if (running || !renderer || !stream) return;
  running = true;
  lastNow = 0;
  quality.reset();
  if (video.paused) void video.play().catch(() => {});
  loopGen++;
  schedule();
}

function halt(): void {
  running = false;
  loopGen++;
}

function schedule(): void {
  if (!running) return;
  const gen = loopGen;
  const cb = (now: number) => {
    if (gen === loopGen) tick(now);
  };
  if (useVFC) video.requestVideoFrameCallback(cb);
  else requestAnimationFrame(cb);
}

function tick(now: number): void {
  if (!running) return;
  lastTickAt = performance.now();
  frame(now);
  schedule();
}

// requestVideoFrameCallback goes quiet if the video stalls (or its stream is swapped at
// the wrong moment); restart the loop rather than leave a frozen picture
setInterval(() => {
  if (running && !document.hidden && performance.now() - lastTickAt > 1500) {
    if (video.paused) void video.play().catch(() => {});
    loopGen++;
    lastTickAt = performance.now();
    schedule();
  }
}, 1000);

function frame(now: number): void {
  if (!renderer) return;
  const dt = lastNow ? now - lastNow : 0;
  lastNow = now;
  // the budget is what the source can deliver: camera frames with rVFC, display frames without
  if (!recorder && quality.update(dt, useVFC ? 1000 / cameraFps : 1000 / 60)) sizeDirty = true;
  resizeIfNeeded();
  if (!renderer.uploadVideo(video)) return;
  renderer.render(frameFor(effect));
  frames++;
  // thumbnails stay live while the strip is showing: one effect every few frames (every
  // frame at first, to fill the strip),
  // read back asynchronously so the GPU never stalls for them
  const done = renderer.takeThumb();
  if (done) paintThumb(done.tag, done.size, done.pixels);
  if (!idle && !recorder && (frames < 60 || frames % 4 === 0) && renderer.requestThumb(frameFor(EFFECTS[thumbTurn]), THUMB_PX, thumbTurn)) {
    thumbTurn = (thumbTurn + 1) % EFFECTS.length;
  }
}

function paintThumb(i: number, size: number, px: Uint8Array): void {
  const img = new ImageData(size, size);
  const row = size * 4;
  for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * row, (size - y) * row), y * row);
  thumbs[i]?.ctx.putImageData(img, 0, 0);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (recorder) stopRecording();
    halt();
  } else if (stream) {
    run();
    void keepAwake();
  }
});

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  halt();
});
canvas.addEventListener('webglcontextrestored', () => {
  renderer = Renderer.create(canvas);
  sizeDirty = true;
  run();
});

// keep the screen on while the mirror is up (released by the browser when hidden)
async function keepAwake(): Promise<void> {
  if (!('wakeLock' in navigator) || document.hidden) return;
  try {
    await navigator.wakeLock.request('screen');
  } catch {
    // low battery mode, or not allowed: the screen may dim, that's all
  }
}

// ---- effects and sliders ---------------------------------------------------------

let bannerTimer = 0;

function select(i: number, opts: { quiet?: boolean; force?: boolean } = {}): void {
  i = wrapIndex(i, EFFECTS.length);
  if (i === index && !opts.force) return;
  index = i;
  effect = EFFECTS[i];
  settings.effect = effect.id;
  saveSettings(settings);
  renderer?.resetTime();
  ename.textContent = effect.name;
  ecount.textContent = `${i + 1} / ${EFFECTS.length}`;
  thumbs.forEach((t, j) => t.button.setAttribute('aria-pressed', String(j === i)));
  thumbs[i].button.scrollIntoView({ inline: 'center', block: 'nearest', behavior: opts.force ? 'auto' : 'smooth' });
  buildSliders();
  if (!opts.quiet) {
    banner.textContent = effect.name;
    banner.classList.remove('show');
    void banner.offsetWidth; // restart the animation
    banner.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(() => banner.classList.remove('show'), 1300);
  }
}

function buildSliders(): void {
  const saved = (settings.params[effect.id] ??= {});
  sliders.replaceChildren(
    ...effect.params.map((p) => {
      const v = clampParam(p, saved[p.id] ?? p.value);
      const out = h('output', {}, formatParam(p, v));
      const input = h('input', { type: 'range', min: p.min, max: p.max, step: p.step, value: v, 'aria-label': p.label });
      input.value = String(v);
      input.addEventListener('input', () => {
        const nv = clampParam(p, Number(input.value));
        saved[p.id] = nv;
        out.textContent = formatParam(p, nv);
      });
      input.addEventListener('change', () => saveSettings(settings));
      input.addEventListener('dblclick', () => {
        delete saved[p.id];
        input.value = String(p.value);
        out.textContent = formatParam(p, p.value);
        saveSettings(settings);
      });
      return h('label', { class: 'slider' }, h('span', {}, p.label), input, out);
    }),
  );
}

prevBtn.addEventListener('click', () => select(index - 1));
nextBtn.addEventListener('click', () => select(index + 1));

// ---- gestures, keys and the idle fade --------------------------------------------

let idle = false;
let idleTimer = 0;
let holding = false;

function wake(): void {
  if (!document.body.classList.contains('live')) return;
  if (idle) {
    idle = false;
    document.body.classList.remove('idle');
  }
  clearTimeout(idleTimer);
  idleTimer = window.setTimeout(sleep, IDLE_MS);
}

function sleep(): void {
  if (holding || keyboardFocus()) {
    idleTimer = window.setTimeout(sleep, IDLE_MS);
    return;
  }
  idle = true;
  document.body.classList.add('idle');
}

function keyboardFocus(): boolean {
  try {
    return !!chrome.querySelector(':focus-visible');
  } catch {
    return false;
  }
}

let down: { x: number; y: number; t: number; id: number } | null = null;
canvas.addEventListener('pointerdown', (e) => {
  down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
});
canvas.addEventListener('pointerup', (e) => {
  if (!down || down.id !== e.pointerId) return;
  const dx = e.clientX - down.x;
  const dy = e.clientY - down.y;
  const dt = performance.now() - down.t;
  down = null;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) {
    select(index + (dx < 0 ? 1 : -1));
    wake();
  } else if (Math.hypot(dx, dy) < 12 && dt < 500) {
    // a tap toggles the controls; a mouse click only brings them back (they fade by themselves)
    if (idle || e.pointerType === 'mouse') wake();
    else {
      clearTimeout(idleTimer);
      sleep();
    }
  }
});
canvas.addEventListener('pointercancel', () => (down = null));

chrome.addEventListener('pointerdown', () => (holding = true));
addEventListener('pointerup', () => (holding = false));
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') wake();
});
chrome.addEventListener('pointerdown', wake);

addEventListener('keydown', (e) => {
  if (!document.body.classList.contains('live')) return;
  const onSlider = (e.target as HTMLElement)?.matches?.('input[type=range]');
  if (e.key === 'ArrowRight' && !onSlider) select(index + 1);
  else if (e.key === 'ArrowLeft' && !onSlider) select(index - 1);
  wake();
});

// ---- messages --------------------------------------------------------------------

let toastTimer = 0;
function say(msg: string, action?: { label: string; run: () => void }): void {
  toast.replaceChildren(h('span', {}, msg));
  if (action) {
    toast.append(
      h('button', {
        type: 'button',
        onclick: () => {
          toast.classList.remove('show');
          action.run();
        },
      }, action.label),
    );
  }
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), action ? 8000 : 2600);
}

async function deliver(blob: Blob, name: string, what: string): Promise<void> {
  const r: SaveResult = await saveFile(blob, name);
  if (r === 'downloaded') say(`${what} saved as ${name}`);
  else if (r === 'needs-tap') say(`${what} ready`, { label: 'Share', run: () => void deliver(blob, name, what) });
}

// ---- snapshot --------------------------------------------------------------------

function snapshot(): void {
  if (!renderer?.hasVideo) return;
  renderer.uploadVideo(video);
  renderer.render(frameFor(effect));
  const img = renderer.readImage();
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  c.getContext('2d')!.putImageData(img, 0, 0);
  flash.classList.remove('go');
  void flash.offsetWidth;
  flash.classList.add('go');
  const name = fileName(effect.id, 'png');
  c.toBlob((blob) => {
    if (blob) void deliver(blob, name, 'Photo');
    else say('Couldn’t make the photo.');
  }, 'image/png');
}
shutter.addEventListener('click', snapshot);

// ---- recording -------------------------------------------------------------------

let recorder: MediaRecorder | null = null;
let recTimer = 0;
let recStarted = 0;
let recAuto = false;

function canRecord(): boolean {
  return typeof MediaRecorder !== 'undefined' && typeof canvas.captureStream === 'function';
}

function startRecording(): void {
  if (!canRecord() || recorder) return;
  const mime = pickRecorderMime((t) => MediaRecorder.isTypeSupported(t), isAppleWebKit(navigator.userAgent));
  const cap = canvas.captureStream(cameraFps);
  let rec: MediaRecorder;
  try {
    rec = new MediaRecorder(cap, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 6_000_000 });
  } catch {
    say('This browser can’t record the canvas.');
    cap.getTracks().forEach((t) => t.stop());
    return;
  }
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  rec.onstop = () => {
    cap.getTracks().forEach((t) => t.stop());
    const type = rec.mimeType || mime || 'video/webm';
    const blob = new Blob(chunks, { type });
    if (!blob.size) {
      say('The clip came out empty.');
      return;
    }
    const name = fileName(effect.id, extensionFor(type));
    if (recAuto) say(`${MAX_CLIP_S}-second clip ready`, { label: 'Save', run: () => void deliver(blob, name, 'Clip') });
    else void deliver(blob, name, 'Clip');
  };
  recorder = rec;
  recAuto = false;
  rec.start(500);
  recStarted = performance.now();
  document.body.classList.add('recording');
  recBtn.replaceChildren(icon('stop'));
  recBtn.setAttribute('aria-label', 'Stop recording');
  recPill.hidden = false;
  updatePill();
  recTimer = window.setInterval(updatePill, 200);
}

function updatePill(): void {
  const s = (performance.now() - recStarted) / 1000;
  recPill.querySelector('span')!.textContent = `${clock(s)} / ${clock(MAX_CLIP_S)}`;
  recPill.style.setProperty('--p', String(Math.min(1, s / MAX_CLIP_S)));
  if (s >= MAX_CLIP_S && recorder) {
    recAuto = true;
    stopRecording();
  }
}

function stopRecording(): void {
  const rec = recorder;
  if (!rec) return;
  recorder = null;
  clearInterval(recTimer);
  document.body.classList.remove('recording');
  recBtn.replaceChildren(icon('record'));
  recBtn.setAttribute('aria-label', 'Record a clip');
  recPill.hidden = true;
  if (rec.state !== 'inactive') rec.stop();
}

recBtn.addEventListener('click', () => (recorder ? stopRecording() : startRecording()));

// ---- hooks for the e2e tests ------------------------------------------------------

/** Render the given effect now and average the canvas over an n×n grid (RGB floats). */
function grid(id: string, n = 16): number[] {
  if (!renderer?.hasVideo) return [];
  const e = id === 'plain' ? PLAIN_EFFECT : (EFFECTS.find((x) => x.id === id) ?? effect);
  renderer.uploadVideo(video);
  renderer.render(frameFor(e));
  renderer.checkError(e.id);
  const img = renderer.readImage();
  const out = new Array(n * n * 3).fill(0);
  const counts = new Array(n * n).fill(0);
  for (let y = 0; y < img.height; y += 2) {
    for (let x = 0; x < img.width; x += 2) {
      const cell = Math.floor((y * n) / img.height) * n + Math.floor((x * n) / img.width);
      const o = (y * img.width + x) * 4;
      out[cell * 3] += img.data[o];
      out[cell * 3 + 1] += img.data[o + 1];
      out[cell * 3 + 2] += img.data[o + 2];
      counts[cell]++;
    }
  }
  return out.map((v, i) => v / Math.max(1, counts[Math.floor(i / 3)]));
}

Object.assign(window, {
  __mirror: {
    effects: EFFECTS.map((e) => e.id),
    current: () => effect.id,
    frames: () => frames,
    errors: () => [...(renderer?.errors ?? [])],
    compileAll: () => EFFECTS.map((e) => renderer?.prepare(e) ?? false),
    grid,
  },
});
