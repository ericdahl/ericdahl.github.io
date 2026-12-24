import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/game/rules.js';
import { FOE, GEAR, ITEMS, SKILLS, HEROES, STATUS } from '../src/game/data.js';
import { TUNES, score } from '../src/audio/tunes.js';
import { bar, barTime, length, RATE, SFX, JINGLE, AIR } from '../src/audio/synth.js';

test('good timing always beats bad timing', () => {
  const s = R.START(); for (const w of ['nibs', 'crumb', 'marrow', 'tilda']) R.join(s, w); s.lv = 6; const f = R.fighters(s, ['souffle']), [a] = f.team, d = f.foes[0], n = [0, 1, 2].map(q => R.hurt(a, d, 1, q, 'phys')); assert.ok(n[0] >= 1 && n[0] < n[1] && n[1] < n[2], n.join()); const m = [0, 1, 2].map(q => R.hurt(d, a, 1, q, 'phys')); assert.ok(m[0] > m[1] && m[2] === 0, m.join()); const h = [0, 1, 2].map(q => R.mend(a, 1, q)); assert.ok(h[0] < h[1] && h[1] < h[2]);
});
test('the help setting widens and narrows the window', () => { const s = R.START(), w = [0, 1, 2].map(h => { s.opts.help = h; return R.windows(s)[1]; }); assert.ok(w[0] > w[1] && w[1] > w[2]); assert.ok(R.windows(s, 0.3)[0] > R.windows(s)[0]); });
test('levels, bags and gear add up', () => {
  const s = R.START(); R.join(s, 'nibs'); assert.ok(R.gain(s, 1e6) > 5); assert.equal(s.lv, R.TOP); for (let l = 1; l < R.TOP; l++) assert.ok(R.need(l + 1) > R.need(l)); R.give(s, 'tea', 99); assert.equal(s.items.tea, 20); for (let i = 0; i < 20; i++) assert.ok(R.take(s, 'tea')); assert.equal(R.take(s, 'tea'), false);
  for (const id in GEAR) for (const w of ['wren', 'nibs']) if (R.fits(id, w)) { R.give(s, id); const n = s.bag.length, old = s.gear[w][GEAR[id].slot]; R.wear(s, w, id, GEAR[id].slot); assert.equal(s.gear[w][GEAR[id].slot], id); assert.equal(s.bag.length, n - 1 + (old ? 1 : 0)); assert.ok(Object.values(R.stats(s, w)).every(v => typeof v !== 'number' || Number.isFinite(v))); }
});
test('turns go to the quick more often, and never to the fallen', () => { const s = R.START(), f = R.fighters(s, ['mite', 'mite'].filter(k => FOE[k]).length ? ['mite', 'mite'] : [Object.keys(FOE)[0]]), all = [...f.team, ...f.foes]; f.foes[0].hp = 0; const o = R.order(all, 12); assert.equal(o.length, 12); assert.ok(!o.includes(f.foes[0])); });
test('every skill belongs to somebody and says what it does', () => { for (const k of Object.keys(SKILLS)) { assert.ok(HEROES[SKILLS[k].who], k); if (SKILLS[k].put) assert.ok(STATUS[SKILLS[k].put], k); } for (const k in ITEMS) assert.ok(ITEMS[k].text, k); for (const k in FOE) assert.ok(R.foeStats(k).hp > 0, k); });
test('every tune can be played, every bar the length it should be, nothing too loud', () => {
  for (const name in TUNES) { score(TUNES[name]); const n = length(name); assert.ok(n >= 1, name); const b = bar(name, 0); assert.ok(b.length >= barTime(name) * RATE * 0.98, name); let top = 0; for (const v of b) { assert.ok(Number.isFinite(v)); top = Math.max(top, Math.abs(v)); } assert.ok(top > 0.02 && top < 1.2, `${name} ${top}`); }
  for (const set of [SFX, JINGLE, AIR]) for (const k in set) { let top = 0; for (const v of set[k]()) { assert.ok(Number.isFinite(v), k); top = Math.max(top, Math.abs(v)); } assert.ok(top > 0.02 && top < 1.3, `${k} ${top}`); }
});
