import './style.css';
import { Audio } from './audio';
import { Hud } from './hud';
import { Controls } from './input';
import { type Quality, Renderer } from './render/renderer';
import { Game, type GameEvent, NO_INPUT, TICK } from './sim/game';
import { eyePos } from './sim/player';
import { type Vec3, anglesFromDir, lerp, sub, v3 } from './sim/vec';

type State = 'title' | 'playing' | 'paused' | 'over';

interface Settings {
  sens: number;
  volume: number;
  invert: boolean;
  quality: Quality;
}

const params = new URLSearchParams(location.search);
const opts = {
  seed: params.has('seed') ? Number(params.get('seed')) : undefined,
  god: params.has('god'),
  startWave: params.has('wave') ? Number(params.get('wave')) : undefined,
};
// ?nolock plays without pointer lock (for automated tests); mouse input is then always live.
const requireLock = !params.has('nolock');

const SETTINGS_KEY = 'corebreach.settings';
const BEST_KEY = 'corebreach.best';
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

if (!canvas.getContext('webgl2') && !canvas.getContext('webgl')) fail('Corebreach needs WebGL, which this browser has turned off or does not support.');

let game = new Game(opts);
let renderer: Renderer;
try {
  renderer = new Renderer(canvas, game, settings.quality);
} catch (err) {
  fail(`Could not start the 3D renderer: ${(err as Error).message}`);
}
const hud = new Hud(document.body);
const audio = new Audio();
const controls = new Controls(canvas, requireLock);
audio.setVolume(settings.volume);

let state: State = 'title';
let acc = 0;
let prevEye = eyePos(game.player);
let curEye = prevEye;
let overT = 0;
let attractT = 0;
let frames = 0;

// ---- Screens -------------------------------------------------------------------------

function show(s: State): void {
  state = s;
  for (const el of ui.querySelectorAll<HTMLElement>('[data-screen]')) el.hidden = el.dataset.screen !== s;
  document.body.dataset.state = s;
  hud.el.hidden = s === 'title';
  renderer.gun.root.setEnabled(s !== 'title');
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
  renderer.reset();
  hud.reset();
  acc = 0;
  prevEye = curEye = eyePos(game.player);
  overT = 0;
}

async function begin(): Promise<void> {
  audio.start();
  audio.click();
  newGame();
  show('playing');
  hud.handle(game.drain(), game);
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
  const acc = s.shotsFired ? Math.round((s.shotsHit / s.shotsFired) * 100) : 0;
  const mins = Math.floor(s.time / 60);
  const secs = Math.floor(s.time % 60);
  const rows: [string, string][] = [
    ['Score', s.score.toLocaleString('en-US')],
    ['Wave reached', String(s.wave)],
    ['Drones destroyed', String(s.kills)],
    ['Accuracy', `${acc}%`],
    ['Time survived', `${mins}:${String(secs).padStart(2, '0')}`],
  ];
  ui.querySelector('[data-stats]')!.innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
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
    hud.banner(audio.isMuted ? 'MUTED' : 'SOUND ON', '', 0.8);
  }
  if ((e.code === 'KeyP' || (e.code === 'Escape' && !requireLock)) && state === 'playing') {
    controls.unlock();
    pause();
  } else if (e.code === 'Enter' && state === 'title') void begin();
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
        // Glow and post-processing are set up at start; a reload applies them fully.
        renderer.setQuality(settings.quality);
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
      case 'shot':
        if (e.mode === 'rail') audio.rail();
        else audio.pulse();
        break;
      case 'droneHit':
        audio.hit(e.killed);
        break;
      case 'droneKilled':
        audio.droneExplode(e.pos, e.kind === 'sentinel');
        break;
      case 'droneSpawn':
        audio.spawn(e.pos);
        break;
      case 'enemyFire':
        audio.enemyShot(e.pos, e.kind === 'sentinel');
        break;
      case 'boltImpact':
        audio.boltImpact(e.pos);
        break;
      case 'explosion':
        audio.blast(e.pos);
        break;
      case 'playerHit':
        if (e.shieldBroke) audio.shieldBreak();
        else audio.hurt(e.toHealth > 0);
        break;
      case 'playerDied':
        audio.death();
        break;
      case 'pickup':
        audio.pickup();
        break;
      case 'waveStart':
        audio.waveStart();
        break;
      case 'waveClear':
        audio.waveClear();
        break;
      case 'move':
        if (e.what === 'jump') audio.jump();
        else if (e.what === 'land') audio.land();
        else if (e.what === 'dash') audio.dash();
        else if (e.what === 'pad') audio.pad();
        break;
      case 'weapon':
        if (e.what === 'overheat') audio.overheat();
        else if (e.what === 'recovered') audio.recovered();
        else if (e.what === 'denied') audio.denied();
        break;
      default:
        break;
    }
  }
}

const SENS = 0.0022;

function attract(dt: number): Vec3 {
  // Title screen: drift slowly round the reactor.
  attractT += dt;
  const a = attractT * 0.06 + 0.8;
  const eye = v3(Math.sin(a) * 19, 5.5 + Math.sin(attractT * 0.2) * 1.2, Math.cos(a) * 19);
  const look = anglesFromDir(sub(v3(0, 6.5, 0), eye));
  game.player.yaw = look.yaw;
  game.player.pitch = look.pitch;
  return eye;
}

renderer.engine.runRenderLoop(() => {
  const dt = Math.min(0.1, renderer.engine.getDeltaTime() / 1000);
  frames++;
  let eye: Vec3;
  if (state === 'title') {
    eye = attract(dt);
  } else {
    if (state === 'playing' || state === 'over') {
      if (state === 'playing') {
        const { dx, dy } = controls.takeLook();
        const k = SENS * settings.sens;
        game.look(dx * k, dy * k * (settings.invert ? -1 : 1));
        renderer.noteLook(dx * k, dy * k);
      }
      // Fixed 120 Hz simulation; slow motion once you're dead.
      acc += state === 'over' || game.over ? dt * 0.35 : dt;
      let steps = 0;
      while (acc >= TICK && steps < 24) {
        prevEye = curEye;
        game.step(state === 'playing' && !game.over ? controls.sample() : NO_INPUT);
        curEye = eyePos(game.player);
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
        if (overT > 1.6) gameOver();
      }
    }
    eye = lerp(prevEye, curEye, Math.min(1, acc / TICK));
    hud.update(game, state === 'paused' ? 0 : dt);
    audio.setListener(eye, game.player.yaw);
    audio.setHum(1);
  }
  renderer.render(game, eye, state === 'paused' ? 0 : dt);
});

addEventListener('resize', () => renderer.engine.resize());
show('title');

// For tests and the curious: window.corebreach.
Object.assign(window, {
  corebreach: {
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
    aimAt(x: number, y: number, z: number) {
      const a = anglesFromDir(sub(v3(x, y, z), eyePos(game.player)));
      game.player.yaw = a.yaw;
      game.player.pitch = a.pitch;
    },
  },
});
