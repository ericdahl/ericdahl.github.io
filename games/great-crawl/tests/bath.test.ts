import { expect, test } from 'vitest';
import { Bot } from './bot';
import { LEGS } from './play';

const TAPS: [string, (n: number) => object][] = [['never hopping', () => ({})], ['tapping slowly', (n) => ({ jump: n % 43 === 0, jumpHeld: n % 43 < 7 })], ['tapping', (n) => ({ jump: n % 30 === 0, jumpHeld: n % 30 < 6 })], ['tapping fast', (n) => ({ jump: n % 12 === 0, jumpHeld: n % 12 < 5 })], ['holding on', (n) => ({ jump: n === 0, jumpHeld: true })]];

test.each(TAPS)('the tub lets you out whichever way you head, %s', (_, press) => {
  for (const [tx, tz] of [[172, 100], [120, 14], [210, 14], [150, 60]]) for (const x of [136, 150, 162, 188]) {
    const b = new Bot({ step: 18 }), p = b.g.p; b.g.place({ x, y: 14, z: 14 }); p.safe = { x: 172, y: 0, z: 95 }; let n = 0;
    expect(b.until(() => p.z > 90 && p.y < 1, 25, () => ({ ...b.dir(tx, tz), ...press(n++) })), `from ${x} towards ${tx},${tz}, at ${p.x.toFixed(0)},${p.y.toFixed(1)},${p.z.toFixed(0)}`).toBe(true);
  }
});

test('falling in at any point on the way out still leaves a way to the star', () => {
  const names = LEGS.map(([n]) => n), at = names.indexOf('sail'), legs = LEGS.slice(at);
  for (let fall = 1; fall < legs.length; fall++) {
    const b = new Bot({ step: 17, tools: ['rattle', 'snips', 'flinger'] as never }), g = b.g, p = g.p; g.place({ x: 172, y: 0, z: 91 }); b.wait(0.3);
    for (let k = 0; k < fall; k++) expect(legs[k][1](b), `${legs[k][0]} before falling`).toBe(true);
    expect(b.until(() => p.z > 90 && p.y < 1 && p.grounded, 25, () => ({ x: 0.2, z: 1, jump: p.grounded })), `ashore after ${legs[fall - 1][0]}`).toBe(true);
    b.go(172, 91.5, 1); expect(b.until(() => g.hint?.verb === 'Climb on', 20), `the boat comes back after ${legs[fall - 1][0]}, it is at ${g.duck.x.toFixed(0)},${g.duck.z.toFixed(0)}`).toBe(true); b.wait(1);
    b.near2 = false; for (const [n, leg] of legs) expect(leg(b), `${n} on the second try, at ${p.x.toFixed(0)},${p.y.toFixed(1)},${p.z.toFixed(0)}`).toBe(true);
  }
});

test('the boat finds its way home from anywhere in the bath', () => {
  for (let x = 127; x < 212; x += 6) for (let z = 4; z < 88; z += 6) {
    const b = new Bot({ step: 18 }), g = b.g; g.place({ x: 172, y: 0, z: 97 }); g.duck.x = x; g.duck.z = z;
    expect(b.until(() => Math.hypot(g.duck.x - 172, g.duck.z - 86) < 1, 25), `from ${x},${z}`).toBe(true);
  }
});
