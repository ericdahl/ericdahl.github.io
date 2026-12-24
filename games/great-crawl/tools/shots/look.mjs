// Pictures of the empty house from a few places. node look.mjs [name...]
import * as env from './env.mjs';
const G = await env.load('tools/shots/play.ts'); G.setCanvasMaker(env.makeCanvas);
const W = 960, H = 540, { gl, canvas } = env.makeGL(W, H), r = new G.THREE.WebGLRenderer({ canvas, context: gl });
const st = new G.Stage(r), g = new G.Game(G.newSave(), true); st.enter(g); st.quality(process.env.Q ?? 'high'); st.resize(W, H, 1);
const V = { sunpool: [62, 0, 66, 4.0, 0.42, 22], sunliving: [140, 0, 215, 0.3, 0.38, 22], moonbath: [172, 0, 98, 3.3, 0.5, 20], nursery: [40, 0, 40, 1.2, 0.25, 9], drawers: [70, 0, 34, 3.1, 0.2, 10], hall: [60, 0, 130, 1.57, 0.15, 10], living: [60, 0, 160, 0.4, 0.2, 12], sofa: [66, 13.7, 262, 3.3, 0.35, 10], kitchen: [200, 0, 220, 1.7, 0.15, 12], table: [250, 20.4, 215, 0.9, 0.4, 12], bath: [172, 0, 98, 3.3, 0.3, 11], laundry: [272, 0, 102, 3.1, 0.25, 12], top: [170, 0, 145, 0, 1.3, 26] };
const T = +(process.env.T ?? 10);
for (const n of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(V)) { const [x, y, z, yaw, pitch, far] = V[n]; Object.assign(g.p, { x, y, z }); g.s.time = T; g.room = G.Game ? g.room : g.room; st.yaw = yaw; st.pitch = pitch; st.far = far; st.time = 3; st.light(g, 0); st.follow(g, 0, true); st.render(); console.log(env.save(`look-${n}`, gl, W, H), r.info.render.triangles, r.info.render.calls); }
process.exit(0);
