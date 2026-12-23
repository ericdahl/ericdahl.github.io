import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { has, wide } from '../src/core/font.js';
import { NAMES, nameOf } from '../src/game/talk.js';
import { HEROES, SKILLS, ITEMS, GEAR, FOE } from '../src/game/data.js';
import { CAST, portrait } from '../src/art/figures.js';
const src = ['story', 'bosses', 'battle', 'field', 'night', 'slips', 'chat', 'reread', 'duets', 'counting'].map(f => fs.readFileSync(new URL(`../src/game/${f}.js`, import.meta.url), 'utf8')).join('\n') + ['places', 'more'].map(f => fs.readFileSync(new URL(`../src/world/${f}.js`, import.meta.url), 'utf8')).join('\n'), looks = fs.readFileSync(new URL('../src/art/people.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../src/art/foes.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../src/art/night.js', import.meta.url), 'utf8');
const said = [...src.matchAll(/(?:[`'\n]|\\n)([a-z]*)(?:\.([a-z]+))?\| ?([^\n`]*?)(?=\\n|\n|`)/g)].filter(m => !/^\|/.test(m[3]) && m[3]);
test('everyone who speaks has a name, a face and a mood they can wear', () => {
  assert.ok(said.length > 300, 'found ' + said.length); const who = new Set(said.map(m => m[1]).filter(Boolean)), bad = [];
  for (const w of who) { if (!HEROES[w] && !NAMES[w]) bad.push('no name: ' + w); try { assert.ok(portrait(w).w > 0); } catch (e) { bad.push(`no face: ${w} ${e.message}`); } assert.ok(nameOf(w)); } for (const m of new Set(said.map(q => q[2]).filter(Boolean))) if (!looks.includes(`'${m}'`)) bad.push('no such mood: ' + m); assert.deepEqual(bad, []); assert.ok(CAST.length > 20);
});
test('every letter used can be drawn', () => { const miss = new Set(); const all = said.map(m => m[3]).join('') + JSON.stringify([HEROES, SKILLS, ITEMS, GEAR, FOE, NAMES]); for (const c of all.replace(/\$\{[^}]*\}/g, '')) if (!has(c) && !'{}\\`$'.includes(c)) miss.add(c); assert.deepEqual([...miss], []); });
test('names fit where they are written', () => { for (const t of [...Object.values(ITEMS), ...Object.values(SKILLS)]) assert.ok(wide(t.name) < 112, t.name); for (const g of Object.values(GEAR)) assert.ok(wide(g.name) < 130, g.name); for (const h of Object.values(HEROES)) assert.ok(wide(h.name) < 62, h.name); });
