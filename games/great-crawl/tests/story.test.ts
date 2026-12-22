import { expect, test } from 'vitest';
import { Bot } from './bot';
import { LAST, LEGS } from './play';

test('the whole story can be played from the first crawl to the first step', () => {
  const b = new Bot(); for (const [name, leg] of [...LEGS, ...LAST]) expect(leg(b), `${name} (step ${b.g.s.step} at ${Math.round(b.g.p.x)},${Math.round(b.g.p.y)},${Math.round(b.g.p.z)})`).toBe(true);
  expect(b.g.s.step).toBe(24); expect(b.g.s.flags.clean).toBe(1); expect(b.g.s.firsts.step).toBeDefined(); expect(b.cries).toBe(0); b.g.finish(); while (b.g.talk) b.g.nextLine(); b.wait(2); expect(b.g.p.pose).toBe('crawl');
});
