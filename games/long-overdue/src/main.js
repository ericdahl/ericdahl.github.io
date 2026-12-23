// Starts the game on the page: sizes the picture, runs the clock, listens for hands.
import { Game } from './game/app.js';

const el = document.getElementById('view'), word = document.getElementById('word');
/** Browsers that keep nothing still get a game, only without saving. */
const store = (() => { try { localStorage.setItem('lo-test', '1'); localStorage.removeItem('lo-test'); return localStorage; } catch { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; } })();
const cx = el.getContext('2d', { alpha: false }), g = new Game(store); let img = null;

/** Whole screen pixels per game pixel, so nothing smears. */
function fit() {
  const cs = getComputedStyle(document.body), dpr = Math.min(4, window.devicePixelRatio || 1), box = document.body.getBoundingClientRect(); void cs;
  const L = el.offsetLeft, T = el.offsetTop, W = Math.max(200, box.width - L * 2), H = Math.max(160, box.height - T), dw = Math.round(W * dpr), dh = Math.round(H * dpr), tall = dh > dw;
  const k = Math.max(1, Math.floor(Math.min(dw / (tall ? 288 : 416), dh / (tall ? 420 : 232)))), w = Math.ceil(dw / k), h = Math.ceil(dh / k);
  if (g.scr.w === w && g.scr.h === h && img) return; el.width = w; el.height = h; el.style.width = w * k / dpr + 'px'; el.style.height = h * k / dpr + 'px'; g.size(w, h, k); img = new ImageData(g.scr.bytes, w, h);
}
fit(); addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 200));
g.input.bind(el, () => g.audio.wake());
document.addEventListener('visibilitychange', () => { g.audio.hush(document.hidden); last = 0; });

let last = 0, owe = 0; const STEP = 1 / 60;
function frame(t) {
  requestAnimationFrame(frame); if (document.hidden) return; const dt = last ? Math.min(0.1, (t - last) / 1000) : STEP; last = t; owe += dt; let n = 0;
  // A screen near 60 a second gets exactly one step a frame.
  if (Math.abs(dt - STEP) < 0.0035) { owe = 0; g.update(STEP); n = 1; } else while (owe >= STEP - 1e-4 && n < 6) { g.update(STEP); owe -= STEP; n++; } if (n >= 6) owe = 0;
  if (n) { g.draw(); cx.putImageData(img, 0, 0); } if (word.isConnected) word.remove();
}
requestAnimationFrame(frame);
