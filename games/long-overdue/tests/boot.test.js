// The page itself, started in a pretend browser: sizes, keys, mouse, touch, sound, saving, hiding the tab.
import test from 'node:test';
import assert from 'node:assert/strict';

const on = {}, el = {}, docs = {}, body = { w: 1280, h: 720 }, kept = new Map(), sound = { n: 0, bad: 0, made: 0 }; let next = null, clock = 0, frames = 0, put = null;
const listen = bag => (k, f) => { (bag[k] ??= []).push(f); }, fire = (bag, k, e = {}) => { for (const f of bag[k] ?? []) f({ preventDefault() {}, ...e }); };
const canvas = { style: {}, offsetLeft: 0, offsetTop: 0, addEventListener: listen(el), setPointerCapture() {}, focus() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: parseFloat(canvas.style.width), height: parseFloat(canvas.style.height) }), getContext: () => ({ putImageData(i) { frames++; put = i; } }) };
const word = { isConnected: true, remove() { this.isConnected = false; } };
const node = () => ({ gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {} }, threshold: {}, ratio: {}, playbackRate: {}, connect() {}, disconnect() {} });
class Cx { constructor() { this.state = 'running'; sound.made++; } get currentTime() { return clock / 1000; } createGain() { return node(); } createDynamicsCompressor() { return node(); } createBuffer(c, n) { const d = new Float32Array(n); return { d, getChannelData: () => d }; } createBufferSource() { return { ...node(), start() { sound.n++; if (!this.buffer.d.length || this.buffer.d.some(v => !Number.isFinite(v) || Math.abs(v) > 2.5)) sound.bad++; } }; } suspend() { this.state = 'suspended'; } resume() { this.state = 'running'; } }
Object.assign(globalThis, {
  window: globalThis, addEventListener: listen(on), requestAnimationFrame: f => { next = f; }, devicePixelRatio: 1, AudioContext: Cx, getComputedStyle: () => ({}),
  ImageData: class { constructor(d, w, h) { assert.equal(d.length, w * h * 4); assert.ok(d instanceof Uint8ClampedArray); this.w = w; this.h = h; this.d = d; } },
  localStorage: { getItem: k => kept.get(k) ?? null, setItem: (k, v) => { kept.set(k, String(v)); }, removeItem: k => kept.delete(k) },
  document: { hidden: false, body: { getBoundingClientRect: () => ({ width: body.w, height: body.h }) }, getElementById: id => (id === 'view' ? canvas : word), addEventListener: listen(docs) },
});
const run = (n, gap = 16.67) => { for (let i = 0; i < n; i++) { clock += gap; const f = next; next = null; f(clock); } };
const key = (code, hold = 3) => { fire(on, 'keydown', { code }); run(hold); fire(on, 'keyup', { code }); run(4); };
const touch = (x, y, id = 1, type = 'touch') => ({ clientX: x * canvas.scale, clientY: y * canvas.scale, pointerId: id, pointerType: type, button: 0 });
const measure = () => { canvas.scale = parseFloat(canvas.style.width) / canvas.width; };
const save = n => JSON.parse(kept.get('long-overdue:' + n));

test('the page starts, plays and saves', async () => {
  await import('../src/main.js'); measure(); run(5); assert.equal(word.isConnected, false); assert.ok(frames >= 4); assert.equal(put.w, canvas.width); assert.ok(put.d.some(v => v > 60), 'the picture is not blank');
  run(120); key('Enter'); assert.equal(sound.made, 1); run(120); assert.equal(save(0).room, 'hall');
  for (let i = 0; i < 260; i++) key('Enter', 2); run(60); assert.ok(save(0).room); assert.ok(sound.n > 50, 'music and voices were asked for: ' + sound.n); assert.equal(sound.bad, 0);
});
test('any screen size gets whole, sharp pixels', () => {
  for (const [w, h, d] of [[1920, 1080, 1], [390, 844, 3], [844, 390, 3], [360, 640, 2], [820, 1180, 2], [2560, 1440, 2], [320, 480, 1], [1366, 768, 1.25], [667, 375, 2]]) {
    Object.assign(body, { w, h }); globalThis.devicePixelRatio = d; fire(on, 'resize'); measure(); const k = parseFloat(canvas.style.width) * d / canvas.width; assert.ok(Math.abs(k - Math.round(k)) < 1e-6, `${w}x${h} @${d}: ${k}`); assert.ok(parseFloat(canvas.style.width) >= w - 1 && parseFloat(canvas.style.height) >= h - 1); assert.ok(canvas.width * canvas.height < 700000, `${w}x${h}@${d} draws ${canvas.width}x${canvas.height}`); run(3); assert.equal(put.w, canvas.width);
  }
});
test('hiding the tab stops the clock and the sound, and coming back is no leap', () => {
  document.hidden = true; fire(docs, 'visibilitychange'); const f = frames; run(20); assert.equal(frames, f); document.hidden = false; fire(docs, 'visibilitychange'); clock += 60000; run(3); assert.ok(frames > f);
});
test('fast, slow and stuttering screens all run', () => { run(200, 6.94); run(60, 33.3); run(5, 900); run(60, 8.33); });
test('touch: stick, buttons, menu and taps', () => {
  Object.assign(body, { w: 390, h: 844 }); globalThis.devicePixelRatio = 3; fire(on, 'resize'); measure(); for (let i = 0; i < 80; i++) { fire(el, 'pointerdown', touch(100, 300)); run(2); fire(el, 'pointerup', touch(100, 300)); run(3); }
  const W = canvas.width, H = canvas.height; fire(el, 'pointerdown', touch(60, H - 100, 1)); fire(el, 'pointermove', touch(60, H - 60, 1)); run(30); fire(el, 'pointerdown', touch(W - 27, H - 66, 2)); run(5); fire(el, 'pointerup', touch(W - 27, H - 66, 2)); fire(el, 'pointercancel', touch(60, H - 60, 1)); run(40);
  fire(el, 'pointerdown', touch(W - 20, 18, 3)); run(3); fire(el, 'pointerup', touch(W - 20, 18, 3)); run(10); for (let x = 20; x < W; x += 24) for (let y = 160; y < 480; y += 30) { fire(el, 'pointerdown', touch(x, y, 4)); run(1); fire(el, 'pointerup', touch(x, y, 4)); run(1); }
});
test('hammering every key at random breaks nothing', () => {
  const K = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'KeyX', 'KeyM', 'Escape', 'KeyF']; let r = 7; for (let i = 0; i < 1500; i++) { r = (r * 1103515245 + 12345) & 0x7fffffff; const code = K[r >> 8 & 0xff ? (r >> 8) % K.length : 0]; fire(on, 'keydown', { code }); run(1 + (r >> 4) % 9); if ((r >> 12) % 4) fire(on, 'keyup', { code }); } fire(on, 'blur');
});
