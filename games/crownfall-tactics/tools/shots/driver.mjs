// Runs the real game in Node, frame by frame, with pretend clicks and keys.
import * as env from './env.mjs';
export async function start(W = 1280, H = 720, entry = 'tools/shots/play.ts') {
  const G = await env.load(entry);
  G.setCanvasMaker(env.makeCanvas);
  // SOFT=1 draws on the processor, as browsers without WebGL do
  const soft = process.env.SOFT ? env.createCanvas(W, H) : null;
  const { gl, canvas } = soft ? { gl: null, canvas: soft } : env.makeGL(W, H);
  const r = soft ? new G.Soft(soft) : new G.THREE.WebGLRenderer({ canvas, context: gl });
  const mem = new Map();
  const store = { get: (k) => mem.get(k) ?? null, set: (k, v) => { mem.set(k, v); return true; }, del: (k) => mem.delete(k) };
  const log = [];
  const sound = { play: (id) => log.push(id), music: (id) => log.push(`music:${id}`), volumes() {}, update() {} };
  const app = new G.App(r, sound, store);
  app.board.stage.resize(W, H, 1);
  const c = env.createCanvas(W, H), g = c.getContext('2d');
  const D = {
    G, app, store, mem, log, W, H, gl,
    async step(sec = 0.5, dt = 1 / 30) { for (let t = 0; t < sec; t += dt) { app.frame(dt, g, W, H); await new Promise((f) => setImmediate(f)); } },
    async until(f, max = 60, dt = 1 / 20) { let t = 0; while (!f() && t < max) { app.frame(dt, g, W, H); t += dt; await new Promise((q) => setImmediate(q)); } return f(); },
    async hover(x, y) { const p = app.ui.p; p.x = x / app.ui.s; p.y = y / app.ui.s; p.moved = true; await D.step(0.07); },
    async click(x, y) { await D.hover(x, y); const p = app.ui.p; p.pressed = p.down = true; await D.step(0.04); p.released = true; p.down = false; await D.step(0.04); },
    async key(k) { app.ui.keys.push(k); await D.step(0.07); },
    tile(x, y) { const st = app.board.stage, v = app.board.at(x, y); return st.project(v.x, v.y, v.z); },
    async clickTile(x, y) { const p = D.tile(x, y); await D.click(p.x, p.y); },
    async hoverTile(x, y) { const p = D.tile(x, y); await D.hover(p.x, p.y); },
    /** Press a button by the words on it. */
    async press(words) { const t = D.find(words); if (!t) throw new Error(`No "${words}" on screen: ${D.words().slice(0, 40).join(' | ')}`); await D.click(t.x * app.ui.s, t.y * app.ui.s); },
    find(words) { return D.texts.find((t) => t.s === words) ?? D.texts.find((t) => t.s.includes(words)); },
    words() { return D.texts.map((t) => t.s); },
    texts: [],
    shot(name) { app.frame(0.0001, g, W, H); app.board.stage.render(); return env.save(name, gl, W, H, c, soft); },
  };
  // Remember what is written where, so tests can press things by name
  const draw = app.ui.text.bind(app.ui), begin = app.ui.begin.bind(app.ui);
  let next = [];
  app.ui.begin = (...a) => { D.texts = next; next = []; begin(...a); };
  app.ui.text = (s, x, y, o = {}) => { const w = draw(s, x, y, o); const m = app.ui.g.getTransform(); void m; next.push({ s, x: o.align === 'center' ? x : o.align === 'right' ? x - w / 2 : x + w / 2, y: y - (o.size ?? 16) / 3 }); return w; };
  return D;
}
