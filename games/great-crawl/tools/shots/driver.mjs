// Runs the real game in Node, frame by frame, with pretend keys and clicks.
import * as env from './env.mjs';
export async function start(W = 1280, H = 720, o = {}) {
  const G = await env.load('tools/shots/play.ts'); G.setCanvasMaker(env.makeCanvas); const { gl, canvas } = env.makeGL(W, H), r = new G.THREE.WebGLRenderer({ canvas, context: gl }), mem = new Map(Object.entries(o.mem ?? {})), log = [];
  const app = new G.App(r, { play: (i) => log.push(i), music: (i) => { if (D.tune !== i) { D.tune = i; log.push(`music:${i}`); } }, update() {}, volumes() {}, wake() {} }, { get: (k) => mem.get(k) ?? null, set: (k, v) => mem.set(k, v), del: (k) => mem.delete(k) }, o.festive ?? true); if (o.quality) { app.set.quality = o.quality; app.apply(); } app.resize(W, H, 1);
  const c = env.createCanvas(W, H), g = c.getContext('2d'), blank = app.stage.render.bind(app.stage), u = app.gui;
  const D = { G, app, mem, log, gl, W, H, tune: '',
    /** Run for a while. Only the last frame is really drawn. */
    step(sec = 0.5, dt = 1 / 30) { app.stage.render = () => {}; for (let t = 0; t < sec; t += dt) { g.clearRect(0, 0, W, H); app.frame(dt, g, W, H); } app.stage.render = blank; },
    until(f, max = 60) { let t = 0; while (!f() && t < max) { D.step(0.1); t += 0.1; } return f(); },
    shot(n) { g.clearRect(0, 0, W, H); app.frame(0.0001, g, W, H); return env.save(n, gl, W, H, c); },
    key(k, hold = 0.05) { app.controls.key(k, true); D.step(hold); app.controls.key(k, false); D.step(0.04); },
    click(x, y) { u.p.x = x; u.p.y = y; D.step(0.034); u.p.down = u.p.pressed = true; D.step(0.034); u.p.down = false; u.p.released = true; D.step(0.034); },
    press(w) { const q = u.words.find((t) => t.s === w) ?? u.words.find((t) => t.s.includes(w)); if (!q) throw new Error(`No "${w}" on screen: ${u.words.map((t) => t.s).join(' | ')}`); D.click(q.x * u.s, q.y * u.s); },
    talk() { let n = 0; while (app.game.talk && n++ < 60) D.key('KeyE'); } };
  return D;
}
export { env };
