import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS } from '../src/world/places.js';
import { ARENAS } from '../src/world/arenas.js';
import { FOE, GEAR, ITEMS, SKILLS } from '../src/game/data.js';
import { FOES } from '../src/art/foes.js';
import { PROPS } from '../src/art/props.js';
import { TUNES } from '../src/audio/tunes.js';
import { plan, VOID } from '../src/world/room.js';
import { GROUND } from '../src/art/ground.js';
import { game, step } from '../tools/driver.js';
import { Bot } from '../tools/bot.js';
import { Field } from '../src/game/field.js';

test('every room is made of known things', () => {
  for (const [id, r] of Object.entries(ROOMS)) {
    const p = plan(r); for (const m of p.mat) assert.ok(m === null || GROUND[m], `${id}: ground ${m}`); if (r.alt) { const q = plan({ ...r, map: r.alt }); assert.equal(q.W, p.W, id); assert.equal(q.H, p.H, id); }
    for (const q of r.props ?? []) assert.ok(PROPS[q[0]], `${id}: prop ${q[0]}`); assert.ok(TUNES[r.tune], `${id}: tune`); assert.ok(!r.arena || ARENAS[r.arena], `${id}: arena`);
    for (const e of r.exits) { assert.ok(p.at[e.at], `${id}: exit ${e.at}`); if (e.to !== 'map') { const t = ROOMS[e.to]; assert.ok(t, `${id} leads to ${e.to}`); assert.ok(plan(t).at[e.mark] || t.spots?.[e.mark], `${id} to ${e.to}: mark ${e.mark}`); } }
    for (const t of r.things ?? []) { for (const k of t.group ?? []) assert.ok(FOE[k] && FOES[FOE[k].art ?? k], `${id}: foe ${k}`); if (t.give) assert.ok(GEAR[t.give] || ITEMS[t.give], `${id}: gives ${t.give}`); if (typeof t.at === 'string') assert.ok(p.at[t.at], `${id}: thing at ${t.at}`); if (t.t === 'npc') assert.ok(t.shop || t.bare || t.say, `${id}: ${t.who} is silent`); }
  }
  for (const [id, a] of Object.entries(ARENAS)) { const p = plan(a); for (const m of p.mat) assert.ok(m === null || GROUND[m], id); for (const q of a.props ?? []) assert.ok(PROPS[q[0]], `${id}: ${q[0]}`); }
  for (const k in SKILLS) assert.ok(SKILLS[k].text && SKILLS[k].fx, k); assert.equal(Object.values(ROOMS).flatMap(r => r.things ?? []).filter(t => t.t === 'loose').length >= 20, true, 'twenty loose pages'); void VOID;
});

const LATE = { start: 1, intro: 1, nibs: 1, jumped: 1, crumb: 1, marrow: 1, tilda: 1, fenIn: 1, hallIn: 1, seaIn: 1, castleIn: 1, tideIn: 1, kingTold: 1, b1: 1, b2: 1, b3: 1, b4: 1, b4home: 1, t1: 1, t2: 1, t3: 1, pen: 1, study: 1, cutdown: 1 };
test('everything in every room can be reached on foot', () => {
  const g = game(), out = []; g.over = null;
  for (const id of Object.keys(ROOMS)) {
    g.s.flags = { ...LATE }; if (ROOMS[id].alt && !ROOMS[id].tide) g.s.flags[id + ':alt'] = 1; const first = Object.values(ROOMS).flatMap(r => r.exits.map(e => [r.id, e])).find(([, e]) => e.to === id), f = g.field = new Field(g, id, first?.[1].mark ?? 'S'); step(g, 30); const b = new Bot(g); b.graph(); const seen = b.reach(), N = b.G, near = (x, y, z, r, up = 1.2) => N.some(n => !n.slab && seen.has(n.i) && Math.hypot(n.x - x, n.y - y) < r && Math.abs(n.z - z) < up);
    for (const t of f.things) { if (['slab', 'jelly', 'trig', 'crate'].includes(t.t)) continue; const r = t.t === 'penny' || t.t === 'loose' ? 0.75 : (t.reach ?? 1.25), high = t.t === 'penny' || t.t === 'loose' ? 2.2 : 1.25; if (!near(t.x, t.y, t.z, r + (high > 2 ? 0.9 : 0), high)) out.push(`${id}: ${t.t} ${t.who ?? t.give ?? ''} at ${t.x},${t.y},${t.z.toFixed(1)}`); }
    for (const e of ROOMS[id].exits) if (!N.some(n => !n.slab && seen.has(n.i) && f.at[e.at].some(c => c[0] === Math.floor(n.x) && c[1] === Math.floor(n.y)))) out.push(`${id}: way out ${e.at}`);
  }
  assert.deepEqual(out, []);
});
