// What the second edition added: duets, chats, counting sheep, the reading desk.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { game, step } from '../tools/driver.js';
import { Bot } from '../tools/bot.js';
import { Battle } from '../src/game/battle.js';
import { DUETS, pairKey, closer, duetsFor, TOGETHER } from '../src/game/duets.js';
import { CHATS, topicFor } from '../src/game/chat.js';
import { CountSheep } from '../src/game/counting.js';
import { AGAIN, marks } from '../src/game/reread.js';
import { ROOMS } from '../src/world/places.js';
import { ARENAS } from '../src/world/arenas.js';
import { HEROES, FOE } from '../src/game/data.js';
const late = fs.readFileSync(new URL('./saves/live-after.json', import.meta.url), 'utf8'), start = () => { const g = game(480, 270, { 'long-overdue:0': late }); g.load(0); g.field.scene = null; return g; };
const drive = (g, b, co) => { const bot = new Bot(g, { skill: 0.9 }); let done = false; b.co = (function* () { yield* co; done = true; })(); for (let i = 0; i < 1800 && !done; i++) { const c = b.cues.find(q => q.q === undefined && b.clock >= q.t - 0.02); g.input.down.a = b.bar && b.bar.f < b.bar.mark - 0.02 ? 1 : 0; if (c) g.input.press('a'); step(g); if (c) g.input.lift('a'); } void bot; g.input.down.a = 0; return done; };
test('every pair of friends has a duet, and each one runs to its end and does something', () => {
  const W = Object.keys(HEROES); for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) {
    const key = pairKey(W[i], W[j]), D = DUETS[key]; assert.ok(D, key); const g = start(), third = W.find(w => w !== W[i] && w !== W[j] && w !== 'wren') ?? 'wren'; g.s.team = [...new Set(['wren', W[i], W[j], third])].slice(0, 3); g.s.duo = { [key]: TOGETHER }; const b = g.battle = new Battle(g, ['souffle', 'whisk'], { arena: 'kitchen' }); step(g, 40); for (const c of b.team) c.hp = Math.round(c.max * 0.5); const c = b.team.find(q => q.who === W[i]), o = duetsFor(b, c); assert.equal(o.length, 1, key); g.s.ink = 20; const before = JSON.stringify([b.foes.map(f => [f.hp, f.on]), b.team.map(q => [q.hp, Object.keys(q.on)])]), at = D.to === 'foe' ? [b.foes[0]] : D.to === 'foes' ? b.foes : b.team; b.menu = null; assert.ok(drive(g, b, b.duet(c, key, o[0].with, at)), key + ' ends'); assert.notEqual(JSON.stringify([b.foes.map(f => [f.hp, f.on]), b.team.map(q => [q.hp, Object.keys(q.on)])]), before, key + ' does something'); assert.equal(g.s.ink <= 20, true);
  }
});
test('friends learn a duet after three wins together, once', () => { const s = {}; assert.deepEqual(closer(s, ['wren', 'nibs']), []); assert.deepEqual(closer(s, ['wren', 'nibs']), []); assert.deepEqual(closer(s, ['wren', 'nibs']), ['nibs+wren']); assert.deepEqual(closer(s, ['wren', 'nibs']), []); });
test('every chat can come up somewhere, with people who exist', () => {
  const g = start(), flags = [{}, { b1: 1 }, { b1: 1, b2: 1 }, { b1: 1, b2: 1, b3: 1, b4: 1 }, { ...g.s.flags, b6: 1, counted: 1, gribble: 1, view0: 1, view1: 1, view2: 1, view3: 1, view4: 1 }]; assert.ok(CHATS.length >= 35); assert.equal(new Set(CHATS.map(c => c.id)).size, CHATS.length);
  for (const c of CHATS) { for (const r of c.rooms ?? []) assert.ok(ROOMS[r], `${c.id}: ${r}`); for (const w of c.with) assert.ok(HEROES[w], c.id); g.s.team = ['wren', ...c.with, ...Object.keys(HEROES).filter(w => w !== 'wren' && !c.with.includes(w))]; const room = c.rooms?.[0] ?? 'margin', others = Object.fromEntries(CHATS.filter(q => q !== c).map(q => ['c:' + q.id, 1])); assert.ok(flags.some(f => topicFor(g, room, { ...f, ...others }) === c), `${c.id} never comes up`); }
});
test('forty sheep can be counted, and the wolf costs a life', () => {
  const g = start(), play = (help, wolfToo) => { g.s.opts.help = help; const o = new CountSheep(g); o.fence = 270; let n = 0; while (!o.done && n++ < 60 * 200) { const next = o.flock.filter(q => q.over === undefined && !q.oops && q.x < 300).sort((a, c) => c.x - a.x)[0]; g.input.any = !!(o.over || (next && (wolfToo || !next.wolf) && next.x >= 269)); o.update(1 / 60); } g.input.any = false; return o.result; };
  assert.equal(play(1), 40); assert.equal(play(3), 40); assert.ok(play(1, true) < 40);
});
test('the reading desk knows its fights', () => { for (const q of AGAIN) { assert.ok(ARENAS[q.arena], q.id); for (const k of q.kinds) assert.ok(FOE[k], k); } assert.equal(marks({ team: [{ hp: 1 }], fell: false, tally: [0, 1, 9] }), 3); assert.equal(marks({ team: [{ hp: 1 }], fell: true, tally: [9, 1, 0] }), 1); });
