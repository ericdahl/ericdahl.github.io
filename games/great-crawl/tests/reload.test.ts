import { expect, test } from 'vitest';
import { Game } from '../src/sim/game';
import { Bot } from './bot';
import { LAST, LEGS } from './play';

/** What closing the page and coming back does. */
export const reload = (b: Bot): Bot => { const c = new Bot({}, new Game(JSON.parse(JSON.stringify(b.g.s)), true)); c.near2 = false; return c; };

test('closing the page between any two parts of the story never blocks it', () => {
  // coming back in the flooded bath starts Alex from his nest, and these legs begin where the last one stopped
  const whole = new Set(['soap', 'stool', 'rim', 'star4', 'sail', 'lint']); let b = new Bot();
  for (const [name, leg] of [...LEGS, ...LAST]) { if (!whole.has(name) && name !== 'long') b = reload(b); expect(leg(b), `${name} after a reload (step ${b.g.s.step} at ${Math.round(b.g.p.x)},${Math.round(b.g.p.y)},${Math.round(b.g.p.z)})`).toBe(true); }
  expect(b.g.s.step).toBeGreaterThan(23);
});
test('the first bunnies come back after a reload, and after a night', () => { const b = reload(new Bot({ step: 3, tools: ['rattle'] })); b.wait(1); expect(b.g.foes.length).toBeGreaterThan(1); b.g.s.time = 5.99; b.wait(2); expect(b.g.foes.length).toBeGreaterThan(1); });
test('Gus comes for his first round after a reload, and moves the story on wherever Alex is', () => {
  for (const [x, z] of [[128, 140], [92, 118], [20, 130], [20, 40], [330, 140]]) { const b = reload(new Bot({ step: 8, mode: 'cozy' })); b.g.place({ x, y: x === 128 ? 2 : 0, z }); expect(b.until(() => b.g.s.step === 9, 90), `from ${x},${z}`).toBe(true); }
});
