import { describe, expect, it } from 'vitest';
import { ABILITIES } from '../src/data/abilities';
import { ITEMS } from '../src/data/items';
import { JOBS, PASSIVES } from '../src/data/jobs';
import { buildMap, MAPS } from '../src/data/maps';
import { BEASTS, type FoeSpec } from '../src/data/people';
import { ENDINGS, EPILOGUE, STORY } from '../src/data/story';
import { CAST } from '../src/data/story/cast';
import { flow, parse, type Cond } from '../src/data/story/script';
import { TALKS } from '../src/data/story/talks';
import { companion } from '../src/data/story/cast';
import { HUNTS, NODES, OPENS, ROADS, SITES } from '../src/data/world';
import type { BattleMap } from '../src/sim/types';

const free = (m: BattleMap, x: number, y: number) => x >= 0 && y >= 0 && x < m.w && y < m.h && !m.block[y * m.w + x] && !['deep', 'void', 'lava'].includes(m.terr[y * m.w + x]);
const maps = new Map(Object.values(MAPS).map((s) => [s.id, buildMap(s)]));

/** Could both of these be true in one story? */
const together = (a?: Cond, b?: Cond) => !a || !b || Object.keys(a).every((k) => b[k] === undefined || [a[k]].flat().some((v) => [b[k]].flat().includes(v)));
function checkFoes(where: string, m: BattleMap, foes: FoeSpec[], bad: string[], taken = new Set<string>()): void {
  const spots: FoeSpec[] = [];
  for (const f of foes) {
    const flies = f.beast && ['harpy', 'wisp'].includes(f.beast);
    if (!free(m, f.x, f.y) && !(flies && m.terr[f.y * m.w + f.x] === 'deep')) bad.push(`${where}: ${f.id} cannot stand at ${f.x},${f.y}`);
    if (spots.some((q) => q.x === f.x && q.y === f.y && together(q.if, f.if))) bad.push(`${where}: two on ${f.x},${f.y}`);
    spots.push(f);
    taken.add(`${f.x},${f.y}`);
    if (f.job && !JOBS[f.job]) bad.push(`${where}: job ${f.job}`);
    if (f.beast && !BEASTS[f.beast]) bad.push(`${where}: beast ${f.beast}`);
    for (const a of f.skills ?? []) if (!ABILITIES[a]) bad.push(`${where}: skill ${a}`);
    for (const a of f.passives ?? []) if (!PASSIVES[a]) bad.push(`${where}: passive ${a}`);
    for (const a of [...Object.values(f.eq ?? {}), f.loot]) if (a && !ITEMS[a]) bad.push(`${where}: item ${a}`);
  }
}
function checkScript(where: string, src: string | undefined, bad: string[], ids: Set<string>, m0?: BattleMap): void {
  if (!src) return;
  let m = m0, deep = 0;
  for (const b of parse(src)) {
    if (b.t === 'map') { if (!maps.has(b.id)) bad.push(`${where}: map ${b.id}`); m = maps.get(b.id); }
    if ('who' in b && !CAST[b.who] && !ids.has(b.who)) bad.push(`${where}: nobody called ${b.who}`);
    if (b.t === 'if') deep++;
    if (b.t === 'end' && --deep < 0) bad.push(`${where}: @end without @if`);
    if (b.t === 'item' && !ITEMS[b.id]) bad.push(`${where}: item ${b.id}`);
    if (b.t === 'learn' && !ABILITIES[b.id] && !PASSIVES[b.id]) bad.push(`${where}: learns ${b.id}`);
    if (b.t === 'join' && companion(b.id, 5).name !== CAST[b.id].name) bad.push(`${where}: joins ${b.id}`);
    if (b.t === 'choice') { if (b.opts.length < 2) bad.push(`${where}: no choice`); for (let i = 0; i < b.opts.length; i++) [...flow(parse(src), { [b.key]: i })]; }
    if (b.t === 'put' && m && !free(m, b.x, b.y)) bad.push(`${where}: ${b.who} put at ${b.x},${b.y}`);
    if (b.t === 'walk' && m) for (const [x, y] of b.path) if (!free(m, x, y)) bad.push(`${where}: ${b.who} walks to ${x},${y}`);
    if ((b.t === 'say' || b.t === 'tell') && b.text.length > 330) bad.push(`${where}: too long: ${b.text.slice(0, 40)}`);
    if ((b.t === 'say' || b.t === 'tell') && /[—–]/.test(b.text)) bad.push(`${where}: dash in ${b.text.slice(0, 40)}`);
  }
  if (deep) bad.push(`${where}: @if without @end`);
}

describe('the story', () => {
  it('never gives a foe the name-tag of someone in the company', () => {
    for (const e of STORY) for (const f of [...e.foes, ...(e.cues ?? []).flatMap((c) => c.add ?? [])]) { expect(f.id).not.toMatch(/^hand\d/); expect(['wren', 'bastian', 'pim', 'ilse', 'osric', 'wick', 'sable'].includes(f.id) && e.n > 9, `${e.id}/${f.id}`).toBe(false); }
  });
  it('stands everyone somewhere they can stand', () => {
    const bad: string[] = [];
    for (const e of STORY) {
      const m = maps.get(e.map)!;
      const taken = new Set<string>();
      checkFoes(e.id, m, e.foes, bad, taken);
      for (const [x, y] of e.tiles) { if (!free(m, x, y)) bad.push(`${e.id}: deploy ${x},${y}`); if (taken.has(`${x},${y}`)) bad.push(`${e.id}: deploy on someone ${x},${y}`); taken.add(`${x},${y}`); }
      for (const g of e.guests ?? []) { if (!free(m, g.x, g.y)) bad.push(`${e.id}: guest ${g.id}`); if (taken.has(`${g.x},${g.y}`)) bad.push(`${e.id}: guest ${g.id} on someone`); }
      for (const c of e.chests ?? []) if (!free(m, c.x, c.y)) bad.push(`${e.id}: chest ${c.x},${c.y}`);
      for (const a of e.alt ?? []) for (const [x, y] of a.tiles ?? []) if (!free(m, x, y) || e.foes.some((f) => f.x === x && f.y === y)) bad.push(`${e.id}: other way in ${x},${y}`);
      for (const a of e.alt ?? []) if (a.tiles && a.tiles.length < (a.max ?? e.max)) bad.push(`${e.id}: other way in is cramped`);
      if (e.goal.t === 'touch') for (const [x, y] of e.goal.left) if (!free(m, x, y)) bad.push(`${e.id}: goal ${x},${y}`);
      for (const h of [...(e.hazards ?? []), ...(e.cues ?? []).flatMap((c) => c.hazards ?? [])]) for (const [x, y] of h.sets.flat()) if (x < 0 || y < 0 || x >= m.w || y >= m.h || m.terr[y * m.w + x] === 'void') bad.push(`${e.id}: ${h.id} at ${x},${y}`);
      if (e.tiles.length < e.max) bad.push(`${e.id}: not enough room`);
      const ids = new Set([...e.foes, ...(e.cues ?? []).flatMap((c) => c.add ?? [])].map((f) => f.id));
      for (const c of e.cues ?? []) checkFoes(`${e.id}/${c.id}`, m, c.add ?? [], bad);
      checkScript(`${e.id} before`, e.before, bad, ids);
      checkScript(`${e.id} opening`, e.opening, bad, ids, m);
      checkScript(`${e.id} after`, e.after, bad, ids);
      for (const c of e.cues ?? []) checkScript(`${e.id} ${c.id}`, c.script, bad, ids, m);
      for (const r of e.reward ?? []) if (!ITEMS[r]) bad.push(`${e.id}: reward ${r}`);
    }
    for (const [k, v] of Object.entries(ENDINGS)) checkScript(`ending ${k}`, v, bad, new Set());
    checkScript('epilogue', EPILOGUE, bad, new Set());
    for (const t of TALKS) { checkScript(`talk ${t.id}`, t.src, bad, new Set()); for (const w of t.who) if (!CAST[w]) bad.push(`talk ${t.id}: ${w}`); }
    expect(bad).toEqual([]);
  });
  it('has a map that joins up', () => {
    const bad: string[] = [];
    for (const [a, b] of ROADS) for (const n of [a, b]) if (!NODES.some((q) => q.id === n)) bad.push(n);
    for (const n of NODES) { if (OPENS[n.id] === undefined) bad.push(`${n.id} never opens`); if (!ROADS.some((r) => r.includes(n.id))) bad.push(`${n.id} has no road`); }
    for (const [id, s] of Object.entries(SITES)) { const m = maps.get(s.map)!; for (const [x, y] of [...s.tiles, ...s.foeAt]) if (!free(m, x, y)) bad.push(`${id}: ${x},${y}`); for (const p of s.pools) for (const f of p.foes) for (const k of f) if (!JOBS[k] && !BEASTS[k]) bad.push(`${id}: ${k}`); }
    for (const h of HUNTS) { checkFoes(h.id, maps.get(h.map)!, h.foes, bad); if (!ITEMS[h.reward]) bad.push(h.reward); for (const [x, y] of h.tiles) if (!free(maps.get(h.map)!, x, y)) bad.push(`${h.id}: ${x},${y}`); }
    // Every story place can be reached on roads that are open by then
    STORY.forEach((e, i) => {
      const open = (id: string) => (OPENS[id] ?? 99) <= i;
      if (!open(e.node)) { bad.push(`${e.id}: ${e.node} not open`); return; }
      const seen = new Set(['ford']), q = ['ford'];
      while (q.length) { const a = q.pop()!; for (const [x, y] of ROADS) for (const [p, r] of [[x, y], [y, x]]) if (p === a && open(r) && !seen.has(r)) { seen.add(r); q.push(r); } }
      if (!seen.has(e.node)) bad.push(`${e.id}: no road to ${e.node}`);
    });
    expect(bad).toEqual([]);
  });
});
