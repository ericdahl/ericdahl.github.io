// Games kept by the first edition, as it was on the live page, still open and go on.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { game, step, tap } from '../tools/driver.js';
import { Bot } from '../tools/bot.js';
import { ROOMS } from '../src/world/places.js';
const read = f => fs.readFileSync(new URL(`./saves/live-${f}.json`, import.meta.url), 'utf8');
test('nothing in an old room has changed its number', () => {
  const old = JSON.parse(read('things')); for (const id in old) { const now = ROOMS[id].things.map(t => [t.t, t.give ?? t.who ?? t.group?.join('+') ?? '', String(t.at)].join(' ')); assert.deepEqual(now.slice(0, old[id].length), old[id], id); }
});
for (const name of ['fen', 'sea', 'closed', 'after']) test(`a game kept at “${name}” opens, walks, fights, saves and opens again`, () => {
  const was = JSON.parse(read(name)), g = game(480, 270, { 'long-overdue:0': read(name) }), b = new Bot(g); assert.ok(g.load(0)); b.settle(); const s = g.s; assert.equal(s.lv, was.lv); assert.equal(s.pennies, was.pennies); assert.deepEqual(s.team, was.team); assert.deepEqual(s.gear, was.gear); for (const k in was.flags) assert.equal(s.flags[k], was.flags[k], k);
  for (const k in s.duo) assert.ok(s.duo[k] >= 1); if (was.team.length > 1) assert.ok(Object.keys(s.duo).length); g.menu(); for (let i = 0; i < 9; i++) { step(g, 3); tap(g, 'right'); } g.over = null; for (const id of ['margin', 'fen1', 'fen2', ...(was.flags.b2 ? ['gate', 'foyer', 'shore'] : []), ...(was.flags.end ? ['throne', 'trench', 'quilt'] : [])]) { g.enter(id, 'S' in { ...ROOMS[id].marks } ? 'S' : ROOMS[id].exits[0].at); b.settle(); step(g, 20); }
  g.field.run(g.fight(['mite'], { arena: 'stacks' })); b.settle(); assert.ok(b.stats.fights >= 1); assert.equal(g.battle, null); assert.ok(g.save(1)); const g2 = game(480, 270, Object.fromEntries(g.mem)); assert.ok(g2.load(1)); step(g2, 5); assert.ok(g2.field);
});
