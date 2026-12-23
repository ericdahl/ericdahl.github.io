import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/alegreya-sans/latin-800.css';
import '@fontsource/alegreya/latin-500.css';
import '@fontsource/alegreya/latin-500-italic.css';
import '@fontsource/alegreya/latin-700.css';
import '@fontsource/grenze-gotisch/latin-500.css';
import './style.css';
import { WebGLRenderer } from 'three';
import { Synth } from './audio/synth';
import { App, type Store } from './game/app';
import { Game } from './game/game';
import { Soft } from './render/soft';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const view = $<HTMLCanvasElement>('view'), hud = $<HTMLCanvasElement>('hud'), cover = $('cover'), word = $('word');

const store: Store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del: (k) => { try { localStorage.removeItem(k); } catch { /* nothing kept */ } },
};
function stuck(msg: string): void { document.body.append(cover); cover.classList.remove('gone'); cover.classList.add('stuck'); word.textContent = msg; }

async function start(): Promise<void> {
  let gl: WebGLRenderer | Soft;
  // With no graphics card to draw on, or with ?soft in the address, the processor does it
  try { if (new URLSearchParams(location.search).has('soft')) throw new Error('asked'); gl = new WebGLRenderer({ canvas: view, antialias: false, powerPreference: 'high-performance' }); }
  catch { const c = view.cloneNode() as HTMLCanvasElement; view.replaceWith(c); gl = new Soft(c); }
  await Promise.race([Promise.all(['500 16px "Alegreya Sans"', '700 16px "Alegreya Sans"', '800 16px "Alegreya Sans"', '500 16px Alegreya', 'italic 500 16px Alegreya', '700 16px Alegreya', '500 16px "Grenze Gotisch"'].map((f) => document.fonts.load(f, 'Crownfall é ’'))), new Promise((r) => setTimeout(r, 4000))]);
  const g = hud.getContext('2d')!;
  const sound = new Synth();
  const app = new App(gl, sound, store);
  const p = app.ui.p;

  let w = 0, h = 0, ox = 0, oy = 0; // size, and how far in from the corner
  const fit = () => {
    const nw = hud.clientWidth || window.innerWidth, nh = hud.clientHeight || window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (nw === w && nh === h && hud.width === Math.round(nw * dpr)) return;
    w = nw; h = nh; const box = hud.getBoundingClientRect(); ox = box.left; oy = box.top;
    hud.width = Math.round(w * dpr); hud.height = Math.round(h * dpr);
    app.board.stage.resize(w, h, dpr);
  };
  window.addEventListener('resize', fit);
  fit();

  // ---- pointer: one finger or the mouse steers, two fingers zoom and turn
  const down = new Map<number, { x: number; y: number }>();
  let lead = -1, sx = 0, sy = 0, lift = false, spread = 0, twist = 0;
  const put = (e: PointerEvent) => { p.x = (e.clientX - ox) / app.ui.s; p.y = (e.clientY - oy) / app.ui.s; p.touch = e.pointerType !== 'mouse'; };
  hud.addEventListener('pointerdown', (e) => {
    hud.focus(); sound.wake();
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { hud.setPointerCapture(e.pointerId); } catch { /* fine without */ }
    if (e.button === 2) { p.right = true; return; }
    if (down.size > 1) { p.dragging = true; const [a, b] = [...down.values()]; spread = Math.hypot(a.x - b.x, a.y - b.y); twist = Math.atan2(b.y - a.y, b.x - a.x); return; }
    lead = e.pointerId; put(e); sx = e.clientX; sy = e.clientY; lift = false;
    p.down = p.pressed = true; p.dragging = false;
  });
  hud.addEventListener('pointermove', (e) => {
    const was = down.get(e.pointerId);
    if (was) down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (down.size > 1) {
      const [a, b] = [...down.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (spread && Math.abs(d / spread - 1) > 0.07) { p.wheel += d > spread ? -1 : 1; spread = d; }
      let q = Math.atan2(b.y - a.y, b.x - a.x) - twist; q = Math.atan2(Math.sin(q), Math.cos(q));
      if (Math.abs(q) > 0.42) { twist += q; app.ui.keys.push(q > 0 ? 'e' : 'q'); }
      return;
    }
    if (was && e.pointerId === lead) {
      if (!p.dragging && Math.hypot(e.clientX - sx, e.clientY - sy) > (e.pointerType === 'mouse' ? 5 : 11)) p.dragging = true;
      if (p.dragging) { p.dragX += (e.clientX - was.x) / app.ui.s; p.dragY += (e.clientY - was.y) / app.ui.s; }
    }
    put(e); p.moved = true;
  });
  const up = (e: PointerEvent) => {
    sound.wake(); // a finger only counts as a wish for sound when it lifts
    down.delete(e.pointerId);
    if (e.pointerId !== lead) return;
    if (e.type === 'pointerup') { put(e); p.released = true; } else p.dragging = true;
    p.down = false; lead = -1; lift = p.touch;
  };
  hud.addEventListener('pointerup', up); hud.addEventListener('pointercancel', up);
  hud.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !p.down) { p.x = p.y = -99; } });
  hud.addEventListener('contextmenu', (e) => e.preventDefault());
  hud.addEventListener('wheel', (e) => { e.preventDefault(); p.wheel += Math.sign(e.deltaY); }, { passive: false });

  // ---- keys
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    sound.wake();
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'f' || k === 'Shift') { app.hurry = true; return; }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab', 'Backspace', 'Enter'].includes(k)) e.preventDefault();
    if (app.ui.keys.length < 6) app.ui.keys.push(k === 'Tab' && e.shiftKey ? 'BackTab' : k);
  });
  window.addEventListener('keyup', (e) => { if (e.key.toLowerCase() === 'f' || e.key === 'Shift') app.hurry = false; });
  window.addEventListener('blur', () => { app.hurry = false; });
  document.addEventListener('visibilitychange', () => sound.rest(document.hidden));
  view.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stuck('The picture was lost for a moment. Your place is saved: reload the page to carry on.'); });
  view.addEventListener('webglcontextrestored', () => location.reload());

  // ---- what the machine can do besides
  if (typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches) { app.canBuzz = true; app.buzz = (ms) => { try { navigator.vibrate(ms); } catch { /* never mind */ } }; }
  if (document.fullscreenEnabled) app.wide = {
    on: () => !!document.fullscreenElement,
    flip: () => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {}); },
  };

  const game = new Game(app);
  if (import.meta.env.DEV) Object.assign(window, { app, game });

  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    fit();
    const dt = (now - last) / 1000; last = now;
    app.frame(dt, g, w, h);
    if (lift && !p.down) { lift = false; p.x = p.y = -99; }
    if (!app.screen?.flat) app.board.stage.render();
  };
  requestAnimationFrame((t) => { last = t; frame(t); cover.classList.add('gone'); setTimeout(() => cover.remove(), 700); });
}
start().catch((e: unknown) => { console.error(e); stuck('Something went wrong while starting. Reload the page to try again.'); });
