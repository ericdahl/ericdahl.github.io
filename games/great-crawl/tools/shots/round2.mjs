// Hide and seek, the grand tour, the lost lullaby.
import { start } from './driver.mjs';
const W = +(process.env.W ?? 1280), H = +(process.env.H ?? 720), P = process.env.P ?? 'r2', save = (o) => ({ ...base, ...o }); let base;
const D0 = await start(W, H, { quality: 'medium' }), { app, G } = D0, D = D0; D.step(0.5); D.press('Start crawling'); D.step(0.2); D.press('Off we go'); D.step(0.5); D.talk(); base = structuredClone(app.game.s);
Object.assign(base, { step: 24, day: 4, time: 10, flags: { clean: 1, gus: 1 }, tools: ['rattle', 'snips', 'scoop', 'flinger', 'cape'], rooms: ['nursery', 'hall', 'living', 'kitchen', 'bath', 'laundry'], built: [{ n: 1, id: 'nest', x: 58, y: 0, z: 70, rot: 0, hp: 9, t: 0 }], next: 2 });
const go = (o, x, y, z, yaw) => { app.start(structuredClone(save(o))); app.game.foes = app.game.foes.filter((f) => f.calm); app.game.place({ x, y, z }); app.game.p.yaw = yaw; app.stage.yaw = yaw; D.step(4.5); app.toasts = []; };
go({}, 58, 0, 62, 0); app.game.chat('moss'); D.step(2); D.shot(`${P}-lull`); go({}, 100, 0, 254, 0); app.game.seek = { x: 100, y: 0, z: 262, clue: 'You found me here once before. You will never think of it.', t: 0 }; D.step(0.1); app.game.place({ x: 100, y: 0, z: 255 }); D.step(0.3); D.shot(`${P}-seek`);
go({ step: 28, best: { gus: 33.4 } }, 200, 2.6, 130, -1.57); app.game.gus.x = 180; app.game.gus.z = 130; app.game.gus.ride = true; app.game.race = { i: 1, t: 3.2, armed: true }; app.game.gus.yaw = -1.57; D.step(0.4); D.shot(`${P}-race`);
go({ step: 25, notes: [0, 1, 2, 4, 5] }, 331, 36, 226, Math.PI); D.shot(`${P}-note`); go({ step: 27, notes: [0, 1, 2, 3, 4, 5] }, 294, 0, 46, 0); app.stage.pitch = 0.5; app.stage.far = 16; app.game.lull.say = 3; D.step(0.2); D.shot(`${P}-chimes`);
