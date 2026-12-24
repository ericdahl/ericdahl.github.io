// Runs the page's own start-up code (src/main.ts) against a pretend browser: real events, storage, frames.
import * as env from './env.mjs';
import { build } from 'esbuild';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const W = 1280, H = 720, on = {}, kept = new Map(), errors = [];
const listen = (o) => { o.h = {}; o.addEventListener = (k, f) => { (o.h[k] ??= []).push(f); }; o.fire = (k, e = {}) => { for (const f of o.h[k] ?? []) f({ type: k, preventDefault() {}, ...e }); }; return o; };
const canvas = (id) => { const c = env.createCanvas(W, H); const o = listen({ id, c, style: {}, classList: { add() {}, remove() {} }, cloneNode: () => canvas(id), replaceWith(n) { on[id] = n; }, focus() {}, getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture() {}, getContext: (k) => (k === '2d' ? c.getContext('2d') : null), remove() {}, set width(v) { c.width = v; }, get width() { return c.width; }, set height(v) { c.height = v; }, get height() { return c.height; } }); return o; };
on.view = canvas('view'); on.hud = canvas('hud'); on.cover = { classList: { add() {}, remove() {} }, remove() {} }; on.word = {};
let next = [];
listen(globalThis);
Object.assign(globalThis, {
  window: globalThis, innerWidth: W, innerHeight: H, devicePixelRatio: 1, location: { search: '?soft' }, requestAnimationFrame: (f) => { next.push(f); return next.length; },
  document: listen({ getElementById: (i) => on[i], createElement: (k) => (k === 'canvas' ? env.createCanvas(1, 1) : {}), fonts: { load: async () => [] }, body: { append() {} }, hidden: false }),
  matchMedia: () => ({ matches: true }),
  localStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) },
});
const err = console.error; console.error = (...a) => { errors.push(a.join(' ')); err(...a); };
const file = resolve(env.out, '.main.mjs');
await build({ entryPoints: [resolve(env.root, 'src/main.ts')], bundle: true, format: 'esm', platform: 'browser', outfile: file, loader: { '.css': 'empty', '.woff2': 'empty', '.woff': 'empty' }, define: { 'import.meta.env.DEV': 'true' }, logLevel: 'error' });
let clock = performance.now();
performance.now = () => clock;
await import(pathToFileURL(file).href);
const run = async (n) => { for (let i = 0; i < n; i++) { await new Promise((f) => setImmediate(f)); clock += 33; const q = next; next = []; for (const f of q) f(clock); } };
const shot = (name) => env.save(name, null, W, H, on.hud.c, on.view.c);
const ev = (x, y, o = {}) => ({ pointerId: 1, pointerType: 'mouse', button: 0, clientX: x, clientY: y, ...o });
const click = async (x, y, o) => { on.hud.fire('pointermove', ev(x, y, o)); await run(2); on.hud.fire('pointerdown', ev(x, y, o)); await run(2); on.hud.fire('pointerup', ev(x, y, o)); await run(3); };
const key = async (k) => { globalThis.fire('keydown', { key: k }); await run(2); globalThis.fire('keyup', { key: k }); await run(1); };
await run(40); shot('m-title');
await click(140, 345); await run(20); shot('m-new'); await key('ArrowDown'); await key('Enter'); await run(60); shot('m-card');
await key('Enter'); await run(60); shot('m-scene');
for (let i = 0; i < 60; i++) await key('Enter');
await click(1218, 30); await run(80); shot('m-later');
// A drag, a wheel and a two-finger pinch
for (let i = 0; i < 20 && !globalThis.app.screen.mode; i++) await run(20);
const st = globalThis.app.board.stage, z = st.zoomTo, tx = st.targetTo.x;
on.hud.fire('pointerdown', ev(900, 200)); for (let i = 0; i < 10; i++) { on.hud.fire('pointermove', ev(900 - i * 12, 200)); await run(1); } on.hud.fire('pointerup', ev(780, 200)); await run(3);
on.hud.fire('wheel', { deltaY: 100 }); await run(3); const z2 = st.zoomTo;
const t = { pointerType: 'touch' };
on.hud.fire('pointerdown', ev(600, 300, t)); on.hud.fire('pointerdown', ev(700, 300, { ...t, pointerId: 2 })); await run(1);
for (let i = 0; i < 12; i++) { on.hud.fire('pointermove', ev(700 + i * 15, 300, { ...t, pointerId: 2 })); await run(1); }
on.hud.fire('pointerup', ev(900, 300, { ...t, pointerId: 2 })); on.hud.fire('pointerup', ev(600, 300, t)); await run(4);
const y0 = st.yawTo; on.hud.fire('pointerdown', ev(600, 300, t)); on.hud.fire('pointerdown', ev(700, 300, { ...t, pointerId: 2 })); for (let i = 0; i < 8; i++) { on.hud.fire('pointermove', ev(600 + 100 * Math.cos(i * 0.08), 300 + 100 * Math.sin(i * 0.08), { ...t, pointerId: 2 })); await run(1); }
on.hud.fire('pointerup', ev(700, 300, { ...t, pointerId: 2 })); on.hud.fire('pointerup', ev(600, 300, t)); await run(4);
globalThis.innerWidth = 844; globalThis.innerHeight = 390; globalThis.fire('resize'); await run(4);
console.log({ screen: globalThis.app.screen.constructor.name, mode: globalThis.app.screen.mode, dragged: st.targetTo.x !== tx, wheel: z2 > z, pinch: st.zoomTo < z2, twist: +(st.yawTo - y0).toFixed(2), resized: `${on.hud.width}x${on.hud.height}`, saved: [...kept.keys()], errors: errors.length });
process.exit(0);
