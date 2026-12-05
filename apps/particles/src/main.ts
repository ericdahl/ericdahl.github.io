import './style.css';
import { AdaptiveCount, formatCount, initialCount, type DeviceHints } from './adaptive';
import { Camera, CameraError } from './camera';
import { Forces, toWorld } from './forces';
import { activeCount, packSim, RESET, renderScale, SIM_FLOATS } from './layout';
import { parseOptions } from './options';
import { getPreset, PALETTE_IDS, PALETTES, PRESETS, randomSettings, sanitizeSettings, settingsFor, SLIDERS, trailKeep, type PaletteId, type PresetId, type Settings } from './presets';
import type { Renderer, RendererKind } from './renderer';
import { h, icon, toast } from './ui';
import { createWebGL } from './webgl';
import { createWebGPU } from './webgpu';

const STORE_KEY = 'particles.settings.v1';
const CAMERA_GAIN = 6;

const opts = parseOptions(location.search);
let settings: Settings = loadSettings();
if (opts.preset) settings = settingsFor(opts.preset, settings);
if (opts.stats !== null) settings.stats = opts.stats;

const forces = new Forces();
const camera = new Camera();
const simData = new Float32Array(SIM_FLOATS);
const ptrData = new Float32Array(64);

let renderer: Renderer | null = null;
let adaptive = new AdaptiveCount(1 << 16);
let canvas: HTMLCanvasElement | null = null;
let fallbackNote = '';
let reset: number = RESET.all;
let stir = false;
let paused = false;
let raf = 0;
let last = 0;
let time = 0;
let frameNo = 0;
let fps = 0;
let fpsFrames = 0;
let fpsSince = 0;
let restarts = 0;
let starting = false;
const losses: number[] = [];
let widthPx = 1;
let heightPx = 1;
let pxScale = 1;

// ---- DOM ----

const app = document.getElementById('app')!;
const stage = h('div', { class: 'stage' });
const badge = h('button', { class: 'badge', type: 'button', title: 'Show frame rate and particle count' }, '…');
const readout = h('span', { class: 'readout', 'aria-live': 'off' });
const hud = h('div', { class: 'hud' }, badge, readout);
const hint = h('div', { class: 'hint' }, matchMedia('(pointer: coarse)').matches ? 'Touch and drag to pull' : 'Click and drag to pull', h('br'), 'Flick to swirl');

const presetBtn = barButton('preset', settings.preset, 'Next preset');
const repelBtn = barButton('repel', 'Repel', 'Repel: fingers push instead of pull');
const stirBtn = barButton('stir', 'Stir', 'Stir with the camera');
const randomBtn = barButton('random', 'Random', 'Random preset and palette');
const panelBtn = barButton('panel', 'Tune', 'Settings');
repelBtn.setAttribute('aria-pressed', 'false');
stirBtn.setAttribute('aria-pressed', 'false');
panelBtn.setAttribute('aria-expanded', 'false');
const bar = h('div', { class: 'bar', role: 'toolbar', 'aria-label': 'Controls' }, presetBtn, repelBtn, stirBtn, randomBtn, panelBtn);

const presetRow = h('div', { class: 'chips', role: 'radiogroup', 'aria-label': 'Preset' });
for (const p of PRESETS) {
  presetRow.append(h('button', { type: 'button', class: 'chip', role: 'radio', 'data-preset': p.id, onclick: () => choosePreset(p.id) }, p.name));
}
const paletteRow = h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': 'Palette' });
for (const id of PALETTE_IDS) {
  const sw = h('button', { type: 'button', class: 'swatch', role: 'radio', 'data-palette': id, title: PALETTES[id].name, 'aria-label': PALETTES[id].name, onclick: () => choosePalette(id) });
  sw.style.background = `linear-gradient(135deg, ${PALETTES[id].stops.join(', ')})`;
  paletteRow.append(sw);
}
const sliderEls = SLIDERS.map((s) => {
  const input = h('input', { type: 'range', min: s.min, max: s.max, step: s.step, 'aria-label': s.label });
  const out = h('output', {});
  input.addEventListener('input', () => {
    settings[s.key] = Number(input.value);
    out.textContent = sliderText(s.key, settings[s.key]);
    saveSettings();
  });
  return { key: s.key, input, out, row: h('label', { class: 'slider' }, h('span', {}, s.label), out, input) };
});
const ghostBox = h('input', { type: 'checkbox' });
ghostBox.addEventListener('change', () => {
  settings.ghost = ghostBox.checked;
  saveSettings();
});
const statsBox = h('input', { type: 'checkbox' });
statsBox.addEventListener('change', () => setStats(statsBox.checked));
const panel = h(
  'section',
  { class: 'panel', id: 'panel', 'aria-label': 'Settings', hidden: true },
  h('div', { class: 'panel-head' }, h('h2', {}, 'Particles'), h('button', { type: 'button', class: 'close', 'aria-label': 'Close settings', onclick: () => setPanel(false) }, icon('close'))),
  h('h3', {}, 'Preset'),
  presetRow,
  h('h3', {}, 'Palette'),
  paletteRow,
  ...sliderEls.map((s) => s.row),
  h('label', { class: 'check' }, ghostBox, 'Show a faint camera image while stirring'),
  h('label', { class: 'check' }, statsBox, 'Show frame rate and particle count'),
  h('p', { class: 'help' }, 'Drag to pull particles in. Turn on Repel (or hold Shift, or use the right mouse button) to push them away. A fast flick leaves a swirl. Stir uses the camera: wave at it to push particles. Keys: 1–5 presets, R random, Space pause, H hide controls.'),
);
const fatal = h('div', { class: 'fatal', hidden: true, role: 'alert' });
app.append(stage, hud, hint, panel, bar, fatal);

function barButton(name: string, label: string, title: string): HTMLButtonElement {
  return h('button', { type: 'button', class: `bb bb-${name}`, title, 'data-act': name }, icon(name), h('span', {}, label));
}

function sliderText(key: string, v: number): string {
  if (key === 'trail') return v <= 0 ? 'off' : `${Math.round(v * 100)}%`;
  if (key === 'size') return `${v.toFixed(1)} px`;
  if (key === 'flow') return v.toFixed(2);
  return v.toFixed(2);
}

// ---- Settings ----

function loadSettings(): Settings {
  try {
    return sanitizeSettings(JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null'));
  } catch {
    return sanitizeSettings(null);
  }
}

function saveSettings(): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(settings));
  } catch {
    // private mode: settings just don't persist
  }
}

function syncUI(): void {
  const p = getPreset(settings.preset);
  presetBtn.querySelector('span')!.textContent = p.name;
  presetBtn.setAttribute('aria-label', `${p.name}: next preset`);
  for (const c of presetRow.children) (c as HTMLElement).setAttribute('aria-checked', String((c as HTMLElement).dataset.preset === p.id));
  for (const c of paletteRow.children) (c as HTMLElement).setAttribute('aria-checked', String((c as HTMLElement).dataset.palette === settings.palette));
  for (const s of sliderEls) {
    s.input.value = String(settings[s.key]);
    s.out.textContent = sliderText(s.key, settings[s.key]);
  }
  ghostBox.checked = settings.ghost;
  statsBox.checked = settings.stats;
  readout.hidden = !settings.stats;
  document.documentElement.classList.toggle('paper', p.invert);
}

function apply(next: Settings, announce = true): void {
  const presetChanged = next.preset !== settings.preset;
  settings = next;
  if (presetChanged) reset = RESET.dissolve;
  saveSettings();
  syncUI();
  if (announce) toast(`${getPreset(settings.preset).name} · ${PALETTES[settings.palette].name}`);
}

function choosePreset(id: PresetId): void {
  apply(settingsFor(id, settings));
}

function choosePalette(id: PaletteId): void {
  apply({ ...settings, palette: id }, false);
}

function nextPreset(): void {
  const i = PRESETS.findIndex((p) => p.id === settings.preset);
  choosePreset(PRESETS[(i + 1) % PRESETS.length].id);
}

function setStats(on: boolean): void {
  settings.stats = on;
  saveSettings();
  syncUI();
}

function setPanel(open: boolean): void {
  panel.hidden = !open;
  panelBtn.setAttribute('aria-expanded', String(open));
}

// ---- Renderer lifecycle ----

function chooseCount(hints: DeviceHints): number {
  // After a restart keep the count we had already stepped down to.
  if (renderer && renderer.kind === hints.renderer) return Math.min(adaptive.count, hints.maxParticles);
  return opts.count ?? initialCount(hints);
}

async function start(prefer: 'auto' | RendererKind): Promise<void> {
  if (starting) return;
  starting = true;
  stopLoop();
  const old = renderer;
  old?.destroy();
  let made: Renderer | null = null;
  let reason = '';
  if (prefer !== 'webgl') {
    if (!navigator.gpu) reason = 'WebGPU isn’t available in this browser';
    else {
      const c = newCanvas();
      try {
        made = await createWebGPU(c, chooseCount);
      } catch (e) {
        reason = `WebGPU failed to start (${e instanceof Error ? e.message : String(e)})`;
        console.warn(reason);
      }
    }
  }
  if (!made) {
    const c = newCanvas();
    try {
      made = createWebGL(c, chooseCount);
    } catch (e) {
      console.warn('WebGL2 failed', e);
    }
  }
  renderer = made;
  starting = false;
  if (!made) {
    showFatal();
    return;
  }
  fallbackNote = made.kind === 'webgl' && prefer !== 'webgl' ? reason : '';
  if (!old || old.kind !== made.kind || adaptive.count > made.capacity) adaptive = new AdaptiveCount(made.capacity);
  adaptive.reset();
  made.onLost = onLost;
  badge.textContent = made.kind === 'webgpu' ? 'WebGPU' : 'WebGL2';
  badge.dataset.renderer = made.kind;
  badge.title = fallbackNote ? `${fallbackNote}. Running the WebGL2 version with fewer particles.` : 'Show frame rate and particle count';
  reset = RESET.all;
  resize();
  if (!document.hidden) startLoop();
}

function newCanvas(): HTMLCanvasElement {
  // A canvas keeps its first context type, so every (re)start gets a fresh one.
  const c = h('canvas', { 'aria-label': 'Particle field' });
  canvas?.remove();
  canvas = c;
  stage.prepend(c);
  return c;
}

function onLost(reason: string): void {
  console.warn('Renderer lost:', reason);
  const kind = renderer?.kind ?? 'webgl';
  const now = performance.now();
  losses.push(now);
  while (losses.length && now - losses[0] > 60_000) losses.shift();
  if (losses.length > 5) {
    stopLoop();
    showFatal('The graphics card keeps resetting, so the particles stopped. Reload the page to try again.');
    return;
  }
  restarts++;
  toast('The graphics device was reset. Restarting…');
  // Three WebGPU losses within a minute: settle for WebGL2.
  const prefer: 'auto' | RendererKind = kind === 'webgl' || losses.length >= 3 ? 'webgl' : opts.renderer;
  stopLoop();
  setTimeout(() => void start(prefer), 250 * losses.length);
}

function showFatal(text?: string): void {
  fatal.hidden = false;
  fatal.replaceChildren(
    h('h1', {}, 'Particles'),
    h('p', {}, text ?? 'This needs WebGPU or WebGL2, and this browser offers neither (or has hardware acceleration turned off). A recent Chrome, Edge, Safari or Firefox will run it.'),
  );
  bar.hidden = true;
  hud.hidden = true;
  hint.hidden = true;
}

function resize(): void {
  if (!canvas || !renderer) return;
  const cssW = Math.max(1, stage.clientWidth);
  const cssH = Math.max(1, stage.clientHeight);
  pxScale = renderScale(cssW, cssH, window.devicePixelRatio);
  widthPx = Math.max(1, Math.round(cssW * pxScale));
  heightPx = Math.max(1, Math.round(cssH * pxScale));
  canvas.width = widthPx;
  canvas.height = heightPx;
  renderer.resize(widthPx, heightPx);
}

// ---- Frame loop ----

function startLoop(): void {
  if (raf || paused || !renderer) return;
  last = 0;
  fpsSince = 0;
  fpsFrames = 0;
  adaptive.reset();
  raf = requestAnimationFrame(frame);
}

function stopLoop(): void {
  cancelAnimationFrame(raf);
  raf = 0;
}

function frame(now: number): void {
  raf = requestAnimationFrame(frame);
  if (!renderer) return;
  const dtMs = last ? now - last : 1000 / 60;
  last = now;
  const dt = Math.min(dtMs / 1000, 1 / 20); // slow frames slow the simulation down rather than jump
  time += dt;
  frameNo++;
  if (adaptive.sample(dtMs)) updateReadout();
  fpsFrames++;
  if (!fpsSince) fpsSince = now;
  else if (now - fpsSince >= 500) {
    fps = (fpsFrames * 1000) / (now - fpsSince);
    fpsFrames = 0;
    fpsSince = now;
  }

  forces.step(dt, performance.now());
  const pointers = forces.pack(ptrData);
  const preset = getPreset(settings.preset);
  const camLive = stir && camera.running && camera.video.readyState >= 2;
  packSim(
    simData,
    settings,
    preset,
    {
      time,
      dt,
      frame: frameNo,
      widthPx,
      heightPx,
      pxScale,
      count: adaptive.count,
      reset,
      camGain: camLive ? CAMERA_GAIN : 0,
      camAspect: camLive ? camera.video.videoWidth / Math.max(1, camera.video.videoHeight) : 4 / 3,
    },
    ptrData,
    pointers,
  );
  reset = RESET.none;
  renderer.render({
    sim: simData,
    simCount: activeCount(adaptive.count, preset),
    keep: trailKeep(settings.trail, dt),
    camera: camLive ? { video: camera.video, fresh: camera.takeFrame() } : null,
  });
  if (frameNo % 10 === 0) updateReadout();
}

function updateReadout(): void {
  if (!settings.stats || !renderer) return;
  const n = activeCount(adaptive.count, getPreset(settings.preset));
  readout.textContent = `${Math.round(fps)} fps · ${formatCount(n)}`;
}

// ---- Input ----

function world(e: PointerEvent): [number, number] {
  return toWorld(e.clientX, e.clientY, stage.getBoundingClientRect());
}

let touchedOnce = false;
stage.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
  stage.setPointerCapture(e.pointerId);
  const [x, y] = world(e);
  forces.down(e.pointerId, x, y, e.timeStamp, e.button === 2 || e.shiftKey);
  if (!touchedOnce) {
    touchedOnce = true;
    hint.classList.add('gone');
  }
  if (!panel.hidden && e.pointerType !== 'mouse') setPanel(false);
});
stage.addEventListener('pointermove', (e) => {
  const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
  for (const c of events.length ? events : [e]) {
    const [x, y] = world(c);
    forces.move(e.pointerId, x, y, c.timeStamp);
  }
});
const release = (e: PointerEvent) => forces.up(e.pointerId, e.timeStamp, e.pointerType === 'mouse' && e.type === 'pointerup');
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'mouse' && !e.buttons) forces.remove(e.pointerId);
});
stage.addEventListener('contextmenu', (e) => e.preventDefault());

presetBtn.addEventListener('click', nextPreset);
repelBtn.addEventListener('click', () => {
  forces.repelAll = !forces.repelAll;
  repelBtn.setAttribute('aria-pressed', String(forces.repelAll));
});
randomBtn.addEventListener('click', () => apply(randomSettings(Math.random, settings)));
panelBtn.addEventListener('click', () => setPanel(!!panel.hidden));
badge.addEventListener('click', () => {
  setStats(!settings.stats);
  updateReadout();
  if (fallbackNote && settings.stats) toast(`${fallbackNote}, so this is the WebGL2 version.`, 'info', 4500);
});

stirBtn.addEventListener('click', async () => {
  if (stir) {
    stir = false;
    camera.stop();
    stirBtn.setAttribute('aria-pressed', 'false');
    return;
  }
  stirBtn.disabled = true;
  try {
    await camera.start();
    stir = true;
    stirBtn.setAttribute('aria-pressed', 'true');
    toast('Wave at the camera to push the particles');
  } catch (e) {
    toast(e instanceof CameraError ? e.message : 'The camera couldn’t be started.', 'error');
  } finally {
    stirBtn.disabled = false;
  }
});

window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
  const n = Number(e.key);
  if (n >= 1 && n <= PRESETS.length) choosePreset(PRESETS[n - 1].id);
  else if (e.key === 'r' || e.key === 'R') randomBtn.click();
  else if (e.key === 'h' || e.key === 'H') document.documentElement.classList.toggle('bare');
  else if (e.key === 'f' || e.key === 'F') badge.click();
  else if (e.key === 'Escape') setPanel(false);
  else if (e.key === ' ' && e.target === document.body) {
    e.preventDefault();
    paused = !paused;
    if (paused) stopLoop();
    else startLoop();
  }
});

// Fade the controls when nobody is using them.
let idleTimer = 0;
function wake(): void {
  document.documentElement.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = window.setTimeout(() => document.documentElement.classList.add('idle'), 4000);
}
window.addEventListener('pointermove', wake, { passive: true });
window.addEventListener('pointerdown', wake, { passive: true });
window.addEventListener('keydown', wake);
wake();

new ResizeObserver(() => resize()).observe(stage);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopLoop();
    camera.setPaused(true);
    forces.clear();
  } else {
    camera.setPaused(false);
    startLoop();
  }
});

// For tests and the curious: window.__particles.stats()
Object.assign(window, {
  __particles: {
    stats: () => ({
      renderer: renderer?.kind ?? null,
      fallbackNote,
      count: adaptive.count,
      simCount: activeCount(adaptive.count, getPreset(settings.preset)),
      capacity: renderer?.capacity ?? 0,
      frames: frameNo,
      fps: Math.round(fps),
      stir,
      cameraFrames: camera.frameCount,
      preset: settings.preset,
      palette: settings.palette,
      restarts,
      size: [widthPx, heightPx],
    }),
    readMotion: () => renderer?.readMotion() ?? Promise.resolve(0),
    simulateLoss: () => renderer?.simulateLoss(),
  },
});

syncUI();
void start(opts.renderer);
