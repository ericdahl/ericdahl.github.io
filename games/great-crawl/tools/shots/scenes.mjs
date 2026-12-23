// Staged pictures of people and animals, without the interface.
import * as env from './env.mjs';
const G = await env.load('tools/shots/play.ts'); G.setCanvasMaker(env.makeCanvas);
const W = +(process.env.W ?? 960), H = +(process.env.H ?? 540), { gl, canvas } = env.makeGL(W, H), r = new G.THREE.WebGLRenderer({ canvas, context: gl });
const st = new G.Stage(r), v = new G.View(st); st.resize(W, H, 1); v.quality(process.env.Q ?? 'high');
export const scene = (name, f) => S.push([name, f]); const S = [];
const fresh = (step, o = {}) => { const s = Object.assign(G.newSave(), { step, ...o }); for (const k in s.inv) s.inv[k] = 99; const g = new G.Game(s, true); v.enter(g); return g; };
const run = (g, n, i = {}) => { for (let k = 0; k < n; k++) { g.update(1 / 60, { ...G.NOTHING, ...i }); if (g.talk) g.talk = null; for (const e of g.ev) v.event(e, g); g.ev = []; v.update(g, 1 / 60, null); } };
const cam = (g, yaw, pitch, far) => { st.yaw = yaw; st.pitch = pitch; st.far = far; st.light(g, 0); st.follow(g, 0, true); };
const go = (g, x, z, y = 0, yaw = 0) => { Object.assign(g.p, { x, z, y, yaw }); g.p.safe = { x, y, z }; v.baby.root.rotation.y = yaw; };
scene('crawl', () => { const g = fresh(3); go(g, 40, 40, 0, 0.9); run(g, 40, { x: 0.8, z: 0.6 }); cam(g, 3.6, 0.22, 6); return g; });
scene('back', () => { const g = fresh(3); go(g, 40, 40, 0, 0.9); run(g, 40, { x: 0.8, z: 0.6 }); cam(g, 0.9, 0.4, 10); return g; });
scene('peek', () => { const g = fresh(12); go(g, 60, 62, 0, 0.2); run(g, 30, { peek: true }); cam(g, 3.5, 0.2, 5); return g; });
scene('face', () => { const g = fresh(12); go(g, 60, 62, 0, 0.2); run(g, 30); cam(g, 3.0, 0.12, 5); return g; });
scene('catface', () => { const g = fresh(13, { time: 12 }); go(g, 62, 196, 0, 0.9); Object.assign(g.cat, { x: 76, z: 212, st: 'sit', y: 0, yaw: -2.0, t: 50 }); run(g, 40); cam(g, 0.75, 0.02, 7); return g; });
scene('gusface', () => { const g = fresh(24, { flags: { gus: 1, clean: 1 }, time: 21.5 }); go(g, 150, 130, 0, 1.57); Object.assign(g.gus, { x: 166, z: 133, yaw: -1.6 }); run(g, 20); cam(g, 1.5, 0.12, 6); return g; });
scene('moss', () => { const g = fresh(1); go(g, 38, 38, 0, 0.7); run(g, 60); cam(g, 1.0, 0.25, 7); return g; });
scene('cat', () => { const g = fresh(11); go(g, 141, 240, 0, 0.3); run(g, 90); cam(g, 0.35, 0.18, 12); return g; });
scene('catwalk', () => { const g = fresh(13, { time: 12 }); go(g, 60, 190, 0, 0.3); Object.assign(g.cat, { x: 74, z: 206, st: 'stalk', y: 0, yaw: -2.4, t: 5 }); run(g, 30); cam(g, 0.9, 0.12, 9); return g; });
scene('gus', () => { const g = fresh(19); go(g, 280, 66, 0, 1.6); run(g, 130); cam(g, 1.9, 0.25, 13); return g; });
scene('six', () => { const g = fresh(12); go(g, 291, 240, 0, 1); run(g, 60); cam(g, 1.2, 0.22, 8); return g; });
scene('duck', () => { const g = fresh(17); go(g, 172, 95, 0, Math.PI); g.duck.on = true; run(g, 120, { z: -1, x: -0.2 }); cam(g, 3.6, 0.3, 11); return g; });
scene('bunnies', () => { const g = fresh(4); g.foes = []; go(g, 58, 62, 0, 0); g.foe('bunny', 60, 68); g.foe('bunny', 55, 69); g.foe('lop', 64, 73).st = 'dizzy'; g.foe('fizz', 52, 74); run(g, 26); cam(g, 0.1, 0.25, 8); return g; });
scene('fort', () => { const g = fresh(12, { time: 21.5, tools: ['lantern', 'cape', 'rattle'] }); go(g, 58, 60, 0, 0); g.foes = []; const B = (id, x, z, rot, y = 0) => { const b = { n: g.s.next++, id, x, y, z, rot, hp: 9, t: 0, full: 3 }; g.s.built.push(b); g.setSolids(b); };
  B('nest', 58, 70, 0); for (const x of [54, 58, 62]) { B('wall', x, 76, 0); if (x !== 58) B(x === 54 ? 'window' : 'wall', x, 64, 0); else B('door', x, 64, 0); } for (const z of [66, 70, 74]) { B('wall', 52, z, 1); B('window', 64, z, 1); } for (const x of [54, 58, 62]) for (const z of [70, 74]) B('roof', x, z, 0); B('lamp', 50, 62, 0); B('lamp', 66, 62, 0); B('flag', 50, 78, 0); B('steps', 70, 70, 3); B('bunting', 54, 60, 0); B('bunting', 62, 60, 0); B('bowl', 54, 67, 0); B('popper', 70, 62, 0); B('mobile', 62, 67, 0); B('rug', 58, 66, 0); g.nodes = []; run(g, 30); go(g, 58, 55, 0, 0); run(g, 3); cam(g, 0.35, 0.4, 17); return g; });
scene('drawers', () => { const g = fresh(6); go(g, 64, 21.8, 4.6, 3); run(g, 20); cam(g, 2.7, 0.5, 14); return g; });
const want = process.argv.slice(2);
for (const [n, f] of S) if (!want.length || want.includes(n)) { const g = f(); st.render(); console.log(env.save(n, gl, W, H)); }
process.exit(0);
