import test from 'node:test';
import assert from 'node:assert/strict';
import { game, step } from '../tools/driver.js';
import { Bot } from '../tools/bot.js';
const at = (g, x, y, z) => { g.draw(); g.input.taps.push(g.field.view.at(x, y, z)); step(g); };
test('one click on somebody walks there, hops what is in the way and says hello', () => {
  const g = game(960, 540), b = new Bot(g); g.fresh(); b.settle(); b.exit('stacks'); b.settle(); const n = g.field.things.find(t => t.who === 'nibs'); at(g, n.x, n.y, n.z + 0.5); let hopped = false; for (let i = 0; i < 400 && !g.field.scene; i++) { step(g); if (g.field.hero.z > 0.6) hopped = true; } assert.ok(hopped); assert.ok(g.field.scene, 'the scene began');
});
test('a click on a wall is given up on quietly', () => { const g = game(960, 540), b = new Bot(g); g.fresh(); b.settle(); at(g, 3, 0.2, 0); step(g, 500); assert.equal(g.field.goal, null); assert.ok(g.field.hero.ground); });
