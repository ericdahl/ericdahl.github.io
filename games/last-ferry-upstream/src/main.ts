import '@fontsource/jersey-15/400.css';
import './style.css';
import { App } from './game/app';
import { Game } from './game/game';
import { Band } from './audio/synth';

const canvas = document.getElementById('view') as HTMLCanvasElement, app = new App(canvas), band = new Band(); app.snd = band;
const fit = () => { const d = Math.min(3, window.devicePixelRatio || 1); app.resize(Math.max(1, Math.round(window.innerWidth * d)), Math.max(1, Math.round(window.innerHeight * d))); };
fit(); addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 200));
addEventListener('keydown', (e) => { band.wake(); if (e.metaKey || e.ctrlKey || e.altKey) return; if (app.inp.key(e.code, true)) e.preventDefault(); });
addEventListener('keyup', (e) => { app.inp.key(e.code, false); });
addEventListener('blur', () => { app.inp.held.clear(); app.inp.down = false; });
const at = (e: PointerEvent, k: 'down' | 'move' | 'up' | 'cancel') => { const r = canvas.getBoundingClientRect(); app.inp.pointer(k, (e.clientX - r.left) / r.width * app.W, (e.clientY - r.top) / r.height * app.H, e.pointerType === 'touch', performance.now()); };
canvas.addEventListener('pointerdown', (e) => { band.wake(); canvas.focus(); try { canvas.setPointerCapture(e.pointerId); } catch { /* gone already */ } at(e, 'down'); e.preventDefault(); });
canvas.addEventListener('pointermove', (e) => at(e, 'move')); canvas.addEventListener('pointerup', (e) => { band.wake(); at(e, 'up'); }); canvas.addEventListener('pointercancel', (e) => at(e, 'cancel'));
canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); app.inp.tapKey('back'); });
document.addEventListener('visibilitychange', () => band.pause(document.hidden));

// a pad, if there is one
const PAD: [number, Parameters<typeof app.inp.tapKey>[0]][] = [[0, 'ok'], [1, 'back'], [2, 'fast'], [3, 'menu'], [4, 'prev'], [5, 'next'], [9, 'menu'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']], was = new Set<string>();
function pad() { const p = navigator.getGamepads?.().find((q) => q?.connected); if (!p) return; const now = new Set<string>(); for (const [i, k] of PAD) if (p.buttons[i]?.pressed) now.add(k); if ((p.axes[0] ?? 0) < -0.5) now.add('left'); if ((p.axes[0] ?? 0) > 0.5) now.add('right'); if ((p.axes[1] ?? 0) < -0.5) now.add('up'); if ((p.axes[1] ?? 0) > 0.5) now.add('down'); for (const k of now) if (!was.has(k)) { band.wake(); app.inp.tapKey(k as 'ok'); app.inp.held.add(k as 'ok'); } for (const k of was) if (!now.has(k)) app.inp.held.delete(k as 'ok'); was.clear(); now.forEach((k) => was.add(k)); }

let then = performance.now();
const upright = window.matchMedia?.('(orientation: portrait) and (max-width: 640px)'); // style.css asks for a turn: wait for it
function frame(now: number) { const dt = Math.min(0.05, (now - then) / 1000); then = now; if (!upright?.matches) { pad(); app.update(dt); app.draw(); } requestAnimationFrame(frame); }
const fonts = document.fonts ? Promise.race([Promise.all([document.fonts.load('400 12px "Jersey 15"')]), new Promise((r) => setTimeout(r, 2500))]) : Promise.resolve();
void fonts.catch(() => undefined).then(() => { document.getElementById('cover')?.remove(); void new Game(app).start(); requestAnimationFrame(frame); });
