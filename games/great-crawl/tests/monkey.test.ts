import { expect, test } from 'vitest';
import { PIECES } from '../src/sim/data';
import { build, unbuild } from '../src/sim/fort';
import { STEPS } from '../src/sim/story';
import { rng } from '../src/sim/util';
import { Bot, reload } from './bot';

test('mashing every button at every point of the story breaks nothing', () => {
  for (let step = 0; step < STEPS.length; step++) {
    const r = rng(step * 31 + 7), late = step > 23; let b = new Bot({ step, day: 3, time: r() * 24, tools: step > 1 ? (['rattle', 'snips', 'scoop', 'flinger', 'cape', 'booties'] as never) : [], yarn: 5, flags: late ? { clean: 1, gus: 1 } : step > 19 ? { gus: 1 } : {}, built: step > 4 ? [{ n: 1, id: 'nest', x: 58, y: 0, z: 70, rot: 0, hp: 9, t: 0 }] : [], next: 2, rooms: ['nursery', 'hall', 'living', 'kitchen', 'laundry'] as never });
    for (const k in b.g.s.inv) b.g.s.inv[k as 'fluff'] = 40; const R = [[58, 58], [150, 130], [90, 200], [250, 170], [172, 95], [280, 60]][step % 6]; if (step < 23 && step !== 8) b.g.place({ x: R[0], y: 0, z: R[1] });
    let a = 0, act = {}; for (let i = 0; i < 1500; i++) {
      if (i % 20 === 0) { a += (r() - 0.5) * 3; act = { x: Math.sin(a), z: Math.cos(a), jump: r() < 0.4, jumpHeld: r() < 0.6, act: r() < 0.5, actHeld: r() < 0.3, roll: r() < 0.15, peek: r() < 0.05, giggle: r() < 0.1, toss: r() < 0.2, scoot: r() < 0.4, eat: r() < 0.05 }; if (step > 4 && r() < 0.15) build(b.g, PIECES[Math.floor(r() * 17)].id, 0); if (r() < 0.04) unbuild(b.g); }
      b.tick(act); if (b.g.ending) b.g.finish(); if (i === 800 && !b.g.hold) b = reload(b); const p = b.g.p;
      if (!(Number.isFinite(p.x + p.y + p.z + b.g.s.calm + b.g.s.grow) && p.x > -1 && p.x < 341 && p.z > -1 && p.z < 291 && p.y > -7 && p.y < 90)) expect.fail(`step ${step}, tick ${i}: ${p.x},${p.y},${p.z}`);
    }
    for (const [k, v] of Object.entries(b.g.s.inv)) expect(v, `step ${step} ${k}`).toBeGreaterThanOrEqual(0);
  }
}, 60000);
