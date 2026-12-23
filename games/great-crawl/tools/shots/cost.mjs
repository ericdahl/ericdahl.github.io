// What a frame costs at each picture setting: draw calls, triangles, and time spent outside the graphics card. node cost.mjs
import { start } from './driver.mjs';
for (const q of ['high', 'medium', 'low']) {
  const D = await start(320, 180, { quality: q }), { app, G } = D, s = Object.assign(G.newSave(), { step: 13, played: 9, time: 12, tools: ['rattle', 'cape'] }); app.start(s); D.talk(); const g = app.game; g.place({ x: 60, y: 0, z: 205 }); Object.assign(g.cat, { x: 80, z: 222, y: 0, st: 'sit', t: 90 }); for (let i = 0; i < 5; i++) g.foe('bunny', 64 + i * 3, 214); D.step(0.5);
  const r = app.stage.r; r.info.autoReset = false; r.info.reset(); app.stage.render(); const n = r.info.render, draws = n.calls, tris = n.triangles, keep = app.stage.render; app.stage.render = () => {}; const c = D.gl && app.gui.g, t = performance.now(); for (let i = 0; i < 200; i++) app.frame(1 / 60, c, 320, 180); app.stage.render = keep;
  console.log(q.padEnd(7), 'draw calls', draws, 'triangles', tris, 'script ms per frame', ((performance.now() - t) / 200).toFixed(2), 'graphics errors', D.gl.getError());
}
process.exit(0);
