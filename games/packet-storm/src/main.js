// The page: canvas size, fingers, keys, the clock, and what the browser lends us.
import { App } from './app.js'; import { Sound } from './audio.js';
const canvas = document.getElementById('view'), g = canvas.getContext('2d', { alpha: false }), word = document.getElementById('word');
const memory = new Map(); let store; try { store = window.localStorage; store.getItem('x'); } catch { store = { getItem: k => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: k => memory.delete(k) }; }
const sound = new Sound(window.AudioContext || window.webkitAudioContext);
const app = new App({ store, sound, buzz: n => { try { navigator.vibrate && navigator.vibrate(n); } catch { /* some browsers mind */ } }, copy: navigator.clipboard ? text => navigator.clipboard.writeText(text).catch(() => {}) : null });
if (!store.getItem('packet-storm:1') && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) app.save.d.set.calm = true;
let sharp = 3; // how many dots to a pixel we allow; a phone that cannot keep up gets fewer
const probe = document.getElementById('safe');
function size() {
  const w = Math.max(200, window.innerWidth), h = Math.max(200, window.innerHeight), dpr = Math.min(sharp, Math.max(1, window.devicePixelRatio || 1)) * (w * h > 1400000 && window.devicePixelRatio > 1.5 ? 0.75 : 1), s = getComputedStyle(probe), px = v => parseFloat(v) || 0;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; app.size(w, h, dpr, { t: px(s.paddingTop), r: px(s.paddingRight), b: px(s.paddingBottom), l: px(s.paddingLeft) });
}
size(); addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 250));
let finger = null; const at = e => [e.clientX, e.clientY];
canvas.addEventListener('pointerdown', e => { sound.wake(); if (finger !== null || (e.pointerType === 'mouse' && e.button)) return; finger = e.pointerId; try { canvas.setPointerCapture(e.pointerId); } catch { /* fine without */ } app.press(...at(e)); e.preventDefault(); });
canvas.addEventListener('pointermove', e => { if (e.pointerId === finger) app.drag(...at(e)); });
canvas.addEventListener('pointerup', e => { if (e.pointerId === finger) { finger = null; sound.wake(); app.lift(...at(e)); } });
for (const k of ['pointercancel', 'lostpointercapture']) canvas.addEventListener(k, e => { if (e.pointerId === finger) { finger = null; app.cancel(); } });
canvas.addEventListener('wheel', e => { app.wheel(e.deltaMode ? e.deltaY * 24 : e.deltaY); e.preventDefault(); }, { passive: false }); canvas.addEventListener('contextmenu', e => e.preventDefault());
for (const k of ['touchstart', 'touchmove', 'gesturestart']) canvas.addEventListener(k, e => e.preventDefault(), { passive: false });
addEventListener('touchend', () => sound.wake(), { passive: true });
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; if (['Space', 'Tab'].includes(e.code) && app.screen === 'play') e.preventDefault(); sound.wake(); app.key(e.code); });
let slow = 0; const pace = dt => { slow = dt > 0.2 ? slow : Math.max(0, slow + (dt > 0.026 ? 1 : -1.5)); if (slow > 110 && sharp > 1.5) { sharp = sharp > 2 ? 2 : 1.5; slow = 0; size(); } };
let last = 0, waiting = 0; const away = () => { app.hide(); sound.hush(true); };
document.addEventListener('visibilitychange', () => { if (document.hidden) away(); else { sound.hush(false); last = 0; } }); addEventListener('pagehide', away); addEventListener('blur', () => app.cancel());
function frame(now) { waiting = requestAnimationFrame(frame); if (document.hidden) return; const dt = last ? (now - last) / 1000 : 0.016; last = now; pace(dt); app.frame(g, dt); sound.pump(); if (word.isConnected) word.remove(); }
waiting = requestAnimationFrame(frame);
