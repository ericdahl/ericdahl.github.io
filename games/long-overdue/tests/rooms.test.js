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

test('every room is made of known things', () => {
  for (const [id, r] of Object.entries(ROOMS)) {
    const p = plan(r); for (const m of p.mat) assert.ok(m === null || GROUND[m], `${id}: ground ${m}`); if (r.alt) { const q = plan({ ...r, map: r.alt }); assert.equal(q.W, p.W, id); assert.equal(q.H, p.H, id); }
    for (const q of r.props ?? []) assert.ok(PROPS[q[0]], `${id}: prop ${q[0]}`); for (const f of [{}, { b6: 1 }]) assert.ok(TUNES[typeof r.tune === 'function' ? r.tune({ flags: f }) : r.tune], `${id}: tune`); assert.ok(!r.arena || ARENAS[r.arena], `${id}: arena`);
    for (const e of r.exits) { assert.ok(p.at[e.at], `${id}: exit ${e.at}`); if (e.to !== 'map') { const t = ROOMS[e.to]; assert.ok(t, `${id} leads to ${e.to}`); assert.ok(plan(t).at[e.mark] || t.spots?.[e.mark], `${id} to ${e.to}: mark ${e.mark}`); } }
    for (const t of r.things ?? []) { for (const k of t.group ?? []) assert.ok(FOE[k] && FOES[FOE[k].art ?? k], `${id}: foe ${k}`); if (t.give) assert.ok(GEAR[t.give] || ITEMS[t.give], `${id}: gives ${t.give}`); if (typeof t.at === 'string') assert.ok(p.at[t.at], `${id}: thing at ${t.at}`); if (t.t === 'npc') assert.ok(t.shop || t.bare || t.say, `${id}: ${t.who} is silent`); }
  }
  for (const [id, a] of Object.entries(ARENAS)) { const p = plan(a); for (const m of p.mat) assert.ok(m === null || GROUND[m], id); for (const q of a.props ?? []) assert.ok(PROPS[q[0]], `${id}: ${q[0]}`); }
  for (const k in SKILLS) assert.ok(SKILLS[k].text && SKILLS[k].fx, k); assert.equal(Object.values(ROOMS).flatMap(r => r.things ?? []).filter(t => t.t === 'loose').length >= 20, true, 'twenty loose pages'); void VOID;
});
