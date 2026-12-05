import './style.css';
import { Audio } from './audio';
import { Hud } from './hud';
import { Controls } from './input';
import { type Quality, Renderer } from './render/renderer';
import { drawAmount, sway } from './sim/bow';
import { Game, type GameEvent, NO_INPUT, TICK, solveAim } from './sim/game';
import { eyeOf } from './sim/player';
import { type Vec3, anglesFromDir, copy, lerp, sub, v3 } from './sim/vec';

type State = 'title' | 'playing' | 'paused' | 'over';

interface Settings {
  sens: number;
  volume: number;
  invert: boolean;
  quality: Quality;
}

/**
 * Medal scores. From simulated runs: a near-perfect sprint scores about 3,500, a sharp
 * archer who rarely misses gold about 2,700, a steady one who finishes about 1,700, and
 * a shaky aim runs out of time around station six with about 300.
 */
export const MEDALS = [
  { name: 'Gold', score: 2500 },
  { name: 'Silver', score: 1500 },
  { name: 'Bronze', score: 400 },
];

const params = new URLSearchParams(location.search);
const opts = {
  seed: params.has('seed') ? Number(params.get('seed')) : undefined,
  time: params.has('time') ? Number(params.get('time')) : undefined,
  freeze: params.has('freeze'),
};
// ?nolock plays without pointer lock (for automated tests); mouse input is then always live.
const requireLock = !params.has('nolock');

const SETTINGS_KEY = 'fletchwood.settings';
const BEST_KEY = 'fletchwood.best';
const isTouch = matchMedia('(pointer: coarse)').matches && 'ontouchstart' in window;
const settings: Settings = {
  sens: 1,
  volume: 0.7,
  invert: false,
  quality: isTouch ? 'low' : 'high',
  ...(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<Settings>),
};
if (params.get('quality') === 'low' || params.get('quality') === 'high') settings.quality = params.get('quality') as Quality;
const best = () => Number(localStorage.getItem(BEST_KEY) ?? 0);

const canvas = document.getElementById('view') as HTMLCanvasElement;
const ui = document.getElementById('ui')!;
document.body.classList.toggle('is-touch', isTouch);

function fail(msg: string): never {
  const e = ui.querySelector<HTMLElement>('[data-error]')!;
  e.textContent = msg;
  e.hidden = false;
  throw new Error(msg);
}

if (!canvas.getContext('webgl2') && !canvas.getContext('webgl')) fail('Fletchwood needs WebGL, which this browser has turned off or does not support.');

let game = new Game(opts);
let renderer: Renderer;
try {
  renderer = new Renderer(canvas, game, settings.quality);
} catch (err) {
  console.error(err);
  fail(`Could not start the 3D renderer: ${(err as Error)?.message ?? String(err)}`);
}
const hud = new Hud(document.body);
const audio = new Audio();
const controls = new Controls(canvas, requireLock);
audio.setVolume(settings.volume);

let state: State = 'title';
let acc = 0;
let prevEye = game.eye();
let curEye = prevEye;
let overT = 0;
let attractT = 0;
let frames = 0;
let clock = 0;

// ---- Screens -------------------------------------------------------------------------

function show(s: State): void {
  state = s;
  for (const el of ui.querySelectorAll<HTMLElement>('[data-screen]')) el.hidden = el.dataset.screen !== s;
  document.body.dataset.state = s;
  hud.el.hidden = s === 'title';
  renderer.bow.root.setEnabled(s !== 'title');
  controls.enabled = s === 'playing';
  if (s !== 'playing') controls.releaseAll();
  const settingsEl = ui.querySelector('.settings')!;
  if (s === 'paused') ui.querySelector('.pause .settings-slot')!.appendChild(settingsEl);
  if (s === 'title') {
    ui.querySelector('.title .panel')!.appendChild(settingsEl);
    const b = best();
    ui.querySelector<HTMLElement>('[data-best]')!.textContent = b ? `Best score ${b.toLocaleString('en-US')}` : '';
  }
}

function newGame(): void {
  game = new Game(opts);
  renderer.reset(game);
  hud.reset();
  acc = 0;
  prevEye = curEye = game.eye();
  overT = 0;
}

async function begin(): Promise<void> {
  audio.start();
  audio.click();
  newGame();
  show('playing');
  const events = game.drain();
  renderer.handle(events, game);
  hud.handle(events, game);
  sounds(events);
  await controls.lock();
  canvas.focus();
}

async function resume(): Promise<void> {
  audio.resume();
  audio.click();
  const ok = await controls.lock();
  if (!ok && requireLock && !controls.touch) {
    ui.querySelector<HTMLElement>('[data-lockhint]')!.hidden = false;
    return;
  }
  ui.querySelector<HTMLElement>('[data-lockhint]')!.hidden = true;
  show('playing');
  canvas.focus();
}

function pause(): void {
  if (state !== 'playing') return;
  show('paused');
  audio.suspend();
}

function gameOver(): void {
  const s = game.stats;
  const total = game.course.targets.length;
  const accuracy = s.arrows ? Math.round((s.hits / s.arrows) * 100) : 0;
  const rows: [string, string][] = [
    ['Stations cleared', `${s.stations} / ${game.course.stations.length}`],
    ['Targets hit', `${s.hits} / ${total}`],
    ['Golds', String(s.golds)],
    ['Arrows loosed', String(s.arrows)],
    ['Accuracy', `${accuracy}%`],
    ['Best streak', String(s.bestStreak)],
  ];
  if (game.finished) rows.push(['Time bonus', `+${s.finishBonus.toLocaleString('en-US')}`]);
  ui.querySelector('[data-stats]')!.innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  ui.querySelector('[data-final]')!.textContent = s.score.toLocaleString('en-US');
  ui.querySelector('[data-over-title]')!.textContent = game.finished ? 'Course complete' : 'Out of time';
  ui.querySelector('[data-over-kicker]')!.textContent = game.finished ? `Finished with ${game.timeLeft.toFixed(1)} s to spare` : `Reached station ${game.station + 1} of ${game.course.stations.length}`;
  const medal = MEDALS.find((m) => s.score >= m.score);
  const medalEl = ui.querySelector<HTMLElement>('[data-medal]')!;
  medalEl.hidden = !medal;
  if (medal) {
    medalEl.dataset.medal = medal.name.toLowerCase();
    medalEl.querySelector('span')!.textContent = `${medal.name} medal`;
  }
  const next = [...MEDALS].reverse().find((m) => s.score < m.score);
  ui.querySelector('[data-next]')!.textContent = next ? `${(next.score - s.score).toLocaleString('en-US')} more for ${next.name.toLowerCase()}` : '';
  const isBest = s.score > best();
  if (isBest) localStorage.setItem(BEST_KEY, String(s.score));
  ui.querySelector<HTMLElement>('[data-newbest]')!.hidden = !isBest || s.score === 0;
  controls.unlock();
  show('over');
}

ui.addEventListener('click', (e) => {
  const action = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset.action;
  if (action === 'start' || action === 'restart') void begin();
  if (action === 'resume') void resume();
  if (action === 'quit' || action === 'menu') {
    audio.click();
    controls.unlock();
    newGame();
    show('title');
  }
});

document.addEventListener('pointerlockchange', () => {
  if (!controls.locked && state === 'playing' && requireLock && !controls.touch) pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') {
    audio.toggleMute();
    hud.showBanner(audio.isMuted ? 'MUTED' : 'SOUND ON', '', 0.8);
  }
  if ((e.code === 'KeyP' || (e.code === 'Escape' && !requireLock)) && state === 'playing') {
    controls.unlock();
    pause();
  } else if (e.code === 'KeyR' && state === 'playing') {
    void begin();
  } else if (e.code === 'Enter' && (state === 'title' || state === 'over')) void begin();
});

// ---- Settings ------------------------------------------------------------------------

function bindSettings(): void {
  const save = () => localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  for (const input of ui.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-setting]')) {
    const key = input.dataset.setting as keyof Settings;
    const out = ui.querySelector<HTMLOutputElement>(`[data-out="${key}"]`);
    const showValue = () => {
      if (out) out.value = key === 'volume' ? `${Math.round(settings.volume * 100)}%` : `${settings.sens.toFixed(2)}×`;
    };
    if (input instanceof HTMLInputElement && input.type === 'checkbox') input.checked = Boolean(settings[key]);
    else input.value = String(settings[key]);
    showValue();
    input.addEventListener('input', () => {
      if (key === 'invert') settings.invert = (input as HTMLInputElement).checked;
      else if (key === 'quality') {
        settings.quality = input.value as Quality;
        save();
        // Shadows, light shafts and the amount of grass are set up at start.
        location.reload();
        return;
      } else (settings[key] as number) = Number(input.value);
      if (key === 'volume') audio.setVolume(settings.volume);
      showValue();
      save();
    });
  }
}
bindSettings();

// ---- Frame loop ----------------------------------------------------------------------

function sounds(events: readonly GameEvent[]): void {
  for (const e of events) {
    switch (e.type) {
      case 'bow':
        if (e.e.type === 'drawStart') audio.drawStart();
        else if (e.e.type === 'fullDraw') audio.fullDraw();
        else if (e.e.type === 'release') audio.release(e.e.draw);
        else if (e.e.type === 'letDown') audio.letDown();
        else if (e.e.type === 'nocked') audio.nocked();
        break;
      case 'arrowHit':
        audio.impact(e.surface, e.point, e.ring);
        if (e.points > 0) audio.scored(e.surface === 'bell' ? 0 : e.ring, e.streak);
        break;
      case 'countdown':
        audio.countdown(e.n);
        break;
      case 'go':
        audio.go();
        break;
      case 'stationClear':
        audio.stationClear();
        break;
      case 'warn':
        audio.warn(e.seconds);
        break;
      case 'timeUp':
        audio.timeUp();
        break;
      case 'finish':
        audio.finish();
        break;
      case 'move':
        if (e.what === 'step') audio.step(Math.hypot(game.player.vel.x, game.player.vel.z) > 5.5);
        else if (e.what === 'jump') audio.jump();
        else if (e.what === 'land') audio.land();
        break;
      default:
        break;
    }
  }
}

const SENS = 0.0022;

/** Title screen: drift slowly along the trail. */
function attract(dt: number): Vec3 {
  attractT += dt;
  const trail = game.course.trail;
  const u = (attractT * 1.2) % (trail.length - 8);
  const i = Math.floor(u);
  const a = lerp(trail[i], trail[i + 1], u - i);
  const ahead = trail[Math.min(trail.length - 1, i + 5)];
  const eye = v3(a.x, a.y + 2.4 + Math.sin(attractT * 0.3) * 0.3, a.z);
  const look = anglesFromDir(sub(v3(ahead.x, ahead.y + 1.8, ahead.z), eye));
  game.player.yaw = look.yaw;
  game.player.pitch = look.pitch;
  return eye;
}

renderer.engine.runRenderLoop(() => {
  const dt = Math.min(0.1, renderer.engine.getDeltaTime() / 1000);
  frames++;
  clock += dt;
  let eye: Vec3;
  if (state === 'title') {
    eye = attract(dt);
  } else {
    if (state === 'playing' || state === 'over') {
      if (state === 'playing') {
        const { dx, dy } = controls.takeLook();
        // Slightly finer aim at full draw.
        const k = SENS * settings.sens * (game.bow.state === 'drawing' ? 1 - 0.25 * drawAmount(game.bow) : 1);
        game.look(dx * k, dy * k * (settings.invert ? -1 : 1));
        renderer.noteLook(dx * k, dy * k);
      }
      acc += dt;
      let steps = 0;
      while (acc >= TICK && steps < 24) {
        prevEye = curEye;
        game.step(state === 'playing' && !game.over ? controls.sample() : NO_INPUT);
        curEye = game.eye();
        acc -= TICK;
        steps++;
      }
      if (steps === 24) acc = 0;
      const events = game.drain();
      renderer.handle(events, game);
      hud.handle(events, game);
      sounds(events);
      if (game.over && state === 'playing') {
        overT += dt;
        if (overT > (game.finished ? 3.2 : 2.6)) gameOver();
      }
    }
    eye = lerp(prevEye, curEye, Math.min(1, acc / TICK));
    hud.update(game, state === 'paused' ? 0 : dt, (p) => renderer.project(p), controls.drawing);
    audio.setListener(eye, game.player.yaw);
    const w = game.wind();
    audio.update(clock, game.bow.state === 'drawing' ? drawAmount(game.bow) : 0, game.bow.state === 'drawing', Math.hypot(w.x, w.z));
  }
  renderer.render(game, eye, state === 'paused' ? 0 : dt);
});

addEventListener('resize', () => renderer.engine.resize());
show('title');

// For tests and the curious: window.fletchwood.
Object.assign(window, {
  fletchwood: {
    get state() {
      return state;
    },
    get game() {
      return game;
    },
    get frames() {
      return frames;
    },
    start: () => begin(),
    pause,
    /** Points the bow at a target, allowing for drop, wind, motion and sway. */
    aimAt(id: number) {
      const t = game.course.targets[id];
      const a = solveAim(game, t);
      const p = game.player;
      const s = sway(game.bow, game.time, Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 4.6));
      p.yaw = a.yaw - s.yaw;
      p.pitch = a.pitch - s.pitch;
    },
    /** Moves you to a station's shooting mark, facing its targets. */
    goTo(index: number) {
      const s = game.course.stations[index];
      game.player.pos = copy(s.pos);
      game.player.vel = v3();
      game.player.yaw = s.facing;
      game.player.pitch = 0;
      prevEye = curEye = eyeOf(game.player);
    },
    /** Puts the camera anywhere (pause first, or the game moves it back). */
    view(x: number, y: number, z: number, yaw: number, pitch: number) {
      prevEye = curEye = v3(x, y, z);
      game.player.yaw = yaw;
      game.player.pitch = pitch;
    },
    project: (p: Vec3) => renderer.project(p),
    get renderer() {
      return renderer;
    },
  },
});
