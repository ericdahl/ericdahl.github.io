import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-700.css';
import './style.css';
import * as THREE from 'three';
import { App } from './app';
import { Sound, SILENT, type Ears } from './audio/sound';

const el = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const cover = el('cover'), word = el('word');
const fail = (s: string) => { word.textContent = s; };

async function start(): Promise<void> {
  const view = el<HTMLCanvasElement>('view'), hud = el<HTMLCanvasElement>('hud'), g = hud.getContext('2d')!, q = new URLSearchParams(location.search);
  await Promise.all(['800 20px "Baloo 2"', '700 20px "Baloo 2"', '700 20px Nunito', '600 20px Nunito'].map((f) => document.fonts.load(f))).catch(() => undefined);
  await new Promise((f) => requestAnimationFrame(() => f(0)));
  let r: THREE.WebGLRenderer; try { r = new THREE.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' }); } catch { fail('This game needs WebGL, and this browser has it switched off.'); return; }
  let ears: Ears = SILENT; const shell: Ears = { play: (i, o) => ears.play(i, o), music: (i) => ears.music(i), update: (o) => ears.update(o), volumes: (m, s) => { vol = [m, s]; ears.volumes(m, s); }, wake: () => ears.wake() }; let vol: [number, number] = [0.7, 0.8];
  const wake = () => { if (ears === SILENT) { try { ears = new Sound(); ears.volumes(...vol); } catch { /* no sound here */ } } ears.wake(); };
  const shelf = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window */ } }, del: (k: string) => { try { localStorage.removeItem(k); } catch { /* same */ } } };
  const coarse = matchMedia('(pointer: coarse)').matches, month = q.get('month') ? +q.get('month')! - 1 : new Date().getMonth();
  const app = new App(r, shell, shelf, month === 11, coarse || (navigator.hardwareConcurrency ?? 8) < 4), c = app.controls, u = app.gui; c.touch = coarse; if (q.get('quality')) { app.set.quality = q.get('quality') as 'low'; app.apply(); }
  app.reduce = app.stage.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Buzzing, on a phone or in a gamepad, and filling the whole screen where the browser lets a page do that
  type Shaker = { playEffect?(k: string, o: object): Promise<unknown> }; const doc = document.documentElement, can = !!document.fullscreenEnabled && !!doc.requestFullscreen;
  app.shell = {
    buzz: (ms, k) => { try { if (c.gamepad) { const p = [...(navigator.getGamepads?.() ?? [])].find((x) => x && x.connected) as unknown as { vibrationActuator?: Shaker } | undefined; void p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms * 1.6, strongMagnitude: k, weakMagnitude: Math.min(1, k * 0.7) })?.catch(() => undefined); } else if (c.touch) navigator.vibrate?.(Math.round(ms * (0.4 + k * 0.6))); } catch { /* nothing to shake */ } },
    full: can ? () => { if (document.fullscreenElement) void document.exitFullscreen(); else void doc.requestFullscreen({ navigationUI: 'hide' }).then(() => (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape')).catch(() => undefined); } : null, isFull: () => !!document.fullscreenElement,
  };

  const notch = document.createElement('div'); notch.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body?.appendChild(notch);
  const inset = () => { const q = getComputedStyle?.(notch), n = (v?: string) => parseFloat(v ?? '') || 0; if (q) u.safe = { l: n(q.paddingLeft), t: n(q.paddingTop) * (innerHeight > innerWidth ? 1 : 0.5), r: n(q.paddingRight), b: n(q.paddingBottom) * 0.6 }; };
  const resize = () => { inset(); const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2); hud.width = Math.round(w * d); hud.height = Math.round(h * d); app.resize(w, h, d); }; resize(); addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 300));
  // A phone can take the graphics away at any time. Keep the save, wait, and carry on when they come back
  view.addEventListener('webglcontextlost', (e) => { e.preventDefault(); app.save(); if (app.mode === 'play' && !app.game.talk) app.go('pause'); }); view.addEventListener('webglcontextrestored', () => { app.stage.quality(app.stage.q); resize(); });

  // Mouse and fingers
  const locked = () => document.pointerLockElement === hud, playing = () => app.mode === 'play' && !app.game.talk, looking = () => playing() || app.mode === 'photo';
  const at = (e: PointerEvent | MouseEvent) => { u.p.x = e.clientX; u.p.y = e.clientY; };
  const overUi = () => !!u.hot;
  hud.addEventListener('pointerdown', (e) => {
    e.preventDefault(); wake(); at(e); hud.focus(); try { hud.setPointerCapture(e.pointerId); } catch { /* fine without */ }
    if (e.pointerType === 'mouse') { c.touch = false; u.p.touch = false; if (!locked() && playing() && !overUi()) { try { void Promise.resolve(hud.requestPointerLock?.()).catch(() => undefined); } catch { /* drag to look instead */ } }
      if (playing()) { if (!(overUi() && !locked())) c.mouseBtn(e.button, true); else { u.p.down = u.p.pressed = true; } } else if (e.button === 0) u.p.down = u.p.pressed = true; }
    else { u.p.touch = true; c.touch = true; if (looking()) { if (app.mode === 'photo' && e.clientY > innerHeight - 90) { u.p.down = u.p.pressed = true; return; } c.fingerDown(e.pointerId, e.clientX, e.clientY, app.mode === 'photo' ? 0 : innerWidth); const f = c.fingers.get(e.pointerId); if (f?.kind !== 'btn') u.p.down = u.p.pressed = true; } else u.p.down = u.p.pressed = true; }
  });
  hud.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { if (locked() || (looking() && e.buttons)) c.mouseLook(e.movementX, e.movementY); if (!locked()) at(e); } else { const b = u.p.down; if (b) at(e); c.fingerMove(e.pointerId, e.clientX, e.clientY); } });
  const up = (e: PointerEvent) => { wake(); /* phones only let sound start as the finger lifts */ if (e.pointerType === 'mouse') c.mouseBtn(e.button, false); else c.fingerUp(e.pointerId); if (u.p.down) { u.p.down = false; u.p.released = true; } };
  hud.addEventListener('pointerup', up); hud.addEventListener('pointercancel', up); hud.addEventListener('contextmenu', (e) => e.preventDefault());
  hud.addEventListener('wheel', (e) => { e.preventDefault(); c.zoom(e.deltaY / 100); }, { passive: false });
  addEventListener('keydown', (e) => { if (e.metaKey || e.altKey) return; wake(); if (e.code !== 'Escape' || !locked()) { if (c.key(e.code, true) && !(e.ctrlKey && e.code !== 'ControlLeft')) e.preventDefault(); } u.p.touch = false; if (!e.repeat) c.touch = c.touch && coarse; });
  addEventListener('keyup', (e) => c.key(e.code, false)); addEventListener('blur', () => c.drop());
  // Leaving pointer lock with Escape is how the browser says "pause"
  let was = false; document.addEventListener('pointerlockchange', () => { const l = locked(); if (was && !l && app.mode === 'play' && !app.game.talk) { app.save(); app.go('pause'); } was = l; });
  let hold = false; // the mouse goes back to looking when a menu closes
  app.onmode = () => { if (app.mode !== 'play' && app.mode !== 'photo' && locked()) { hold = true; document.exitPointerLock(); } else if (app.mode === 'play' && hold && !c.touch && !c.gamepad) { hold = false; try { void Promise.resolve(hud.requestPointerLock?.()).catch(() => undefined); } catch { /* a click will do it */ } } hud.style.cursor = app.mode === 'play' ? 'default' : ''; }; document.addEventListener('visibilitychange', () => { if (!document.hidden) ears.wake(); else { ears.sleep?.(); app.save(); if (app.mode === 'play' && !app.game.talk) app.go('pause'); c.drop(); } });
  app.onphoto = () => { app.stage.render(); view.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `alexs-great-crawl-day-${app.game.s.day}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }); };

  let last = performance.now(), broke = 0; const frame = (t: number) => {
    requestAnimationFrame(frame); const dt = (t - last) / 1000; last = t; const pads = navigator.getGamepads?.() ?? [], p = [...pads].find((x) => x && x.connected) ?? null; c.poll(p ? { axes: [...p.axes], buttons: p.buttons.map((b) => b.pressed) } : null, Math.min(dt, 0.1)); if (app.mode === 'photo') app.photoLook();
    const d = hud.width / innerWidth; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, hud.width, hud.height); g.setTransform(d, 0, 0, d, 0, 0); try { app.frame(dt, g, innerWidth, innerHeight); } catch (e) { if (broke++ < 3) console.error(e); }
  }; requestAnimationFrame(frame);
  requestAnimationFrame(() => { cover.classList.add('gone'); setTimeout(() => cover.remove(), 900); }); if (import.meta.env.DEV) (window as unknown as { app: App }).app = app;
}
start().catch((e) => { console.error(e); fail('Something went wrong while waking up. Try reloading the page.'); });
