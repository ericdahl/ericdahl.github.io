// Plays the whole story with the AI on every side, buying gear and learning skills as a sensible player might.
import { JOBS, PASSIVES } from '../src/data/jobs';
import { item } from '../src/data/items';
import { STORY } from '../src/data/story';
import { SITES } from '../src/data/world';
import { apply, arm, due } from '../src/game/cues';
import { altOf, dress, equip, fit, hands, hire, hirePrice, jobsFor, newSave, setJob, settle, stock, storyBattle, suggest, topLevel, unlocked, wildBattle, worth, type Diff, type Save } from '../src/game/company';
import { aiTurn } from '../src/sim/auto';
import { advance, round, unit } from '../src/sim/battle';
import type { Battle, Char } from '../src/sim/types';
import { canEquip, toUnit, twoHanded } from '../src/sim/units';

const WANT: Record<string, string[]> = { wren: ['captain'], bastian: ['vanguard', 'oldguard'], pim: ['lampwright', 'apothecary'], ilse: ['poacher'], osric: ['lampwright'], wick: ['lampchild'], lucan: ['blackblade'], sable: ['nightwarden'] };
const LINES = [['pugilist', 'vanguard', 'recruit'], ['kindler', 'apothecary'], ['ranger', 'recruit'], ['lampwright', 'apothecary']];

function outfitAll(s: Save, squad: Char[]): void {
  for (const c of squad) {
    const want = WANT[c.id] ?? LINES[Number(c.id.slice(4)) % LINES.length];
    const j = want.find((q) => jobsFor(c).includes(q) && unlocked(c, q));
    if (j && j !== c.job) setJob(s, c, j);
    suggest(c);
    if (!c.second) { const o = jobsFor(c).filter((q) => q !== c.job && c.known.some((k) => JOBS[q].abilities.includes(k)))[0]; if (o) c.second = o; }
    dress(s, c);
  }
  // Buy the best upgrade per mark until the purse is thin
  for (let k = 0; k < 60; k++) {
    let best: { c: Char; slot: 'weapon' | 'off' | 'head' | 'body' | 'acc'; id: string; v: number } | undefined;
    for (const c of squad) for (const i of stock(s)) {
      if (i.slot === 'use' || i.price > s.marks - 250) continue;
      const slot = i.slot as 'weapon';
      if (!canEquip(c, i, slot)) continue;
      if (i.slot === 'off' && c.eq.weapon && twoHanded(item(c.eq.weapon))) continue;
      const v = (worth(c, i) - (c.eq[slot] ? worth(c, item(c.eq[slot]!)) : 0)) / i.price;
      if (v > 0.002 && (!best || v > best.v)) best = { c, slot, id: i.id, v };
    }
    if (!best) break;
    s.marks -= item(best.id).price; s.stash[best.id] = (s.stash[best.id] ?? 0) + 1; equip(s, best.c, best.slot, best.id);
  }
  while ((s.stash.salve ?? 0) < 5 && s.marks > 100) { s.stash.salve = (s.stash.salve ?? 0) + 1; s.marks -= 30; }
  while ((s.stash.salts ?? 0) < 2 && s.marks > 250) { s.stash.salts = (s.stash.salts ?? 0) + 1; s.marks -= 150; }
}
function fight(s: Save, b: Battle, level: number, tier: number, cues: NonNullable<(typeof STORY)[number]['cues']>): void {
  const left = [...cues];
  arm(b, cues);
  for (const u of b.units) if (u.ai === 'player') u.ai = ['lampwright', 'apothecary', 'envoy', 'apostate'].includes(u.job) ? 'support' : 'steady';
  for (let i = 0; i < 700 && !b.over; i++) {
    advance(b);
    for (const c of [...left]) if (due(b, c, s.flags)) { left.splice(left.indexOf(c), 1); apply(s, b, c, level, tier); for (const u of b.units) if (u.ai === 'player') u.ai = 'steady'; }
    if (b.over || !b.active) continue;
    for (const _ of aiTurn(b, unit(b, b.active))) { for (const c of [...left]) if (due(b, c, s.flags)) { left.splice(left.indexOf(c), 1); apply(s, b, c, level, tier); } }
  }
}
function squadOf(s: Save, n: number, must: string[]): Char[] {
  const f = s.chars.filter(fit);
  const pri = (c: Char) => (must.includes(c.id) ? 1000 : 0) + (c.named ? 6 : 0) + c.level * 2 + (['lampwright', 'apothecary'].includes(c.job) ? 3 : 0);
  return f.sort((a, b) => pri(b) - pri(a)).slice(0, n);
}
/** How often a plain AI wins each battle first time, with a party that has only ever done what the story asked. */
export function odds(diff: Diff, seed: number, n: number, flags: Record<string, number> = {}, only?: string[]): { id: string; win: number; rounds: number; fell: number; lv: string; foe: number; marks: number }[] {
  const s = newSave(diff, seed), out: ReturnType<typeof odds> = [];
  Object.assign(s.flags, flags);
  let n0 = n;
  for (const e of STORY) {
    if (s.won >= 3) { // One hunt or skirmish along the way
      const w = wildBattle(s, 'tarnwood'), sq = squadOf(s, 5, ['wren']); outfitAll(s, sq);
      sq.forEach((c, i) => { const [x, y] = SITES.tarnwood.tiles[i]; w.units.push(toUnit(c, 0, x, y, 2, 'player')); });
      const keep = structuredClone(s); fight(s, w, topLevel(s), 1, []); if (w.over === 'won' && s.won % 2) settle(s, w, { title: '', where: '', pay: 100 + topLevel(s) * 40, level: topLevel(s) }); else Object.assign(s, keep);
    }
    while (s.chars.length < e.max + 2) { const h = hands(s).filter((c) => hirePrice(c) <= s.marks).sort((a, b) => b.level - a.level)[0]; if (!h) break; hire(s, h); }
    const alt = altOf(s, e), tiles = alt?.tiles ?? e.tiles, max = alt?.max ?? e.max, dir = alt?.dir ?? e.dir;
    const sq = squadOf(s, max, ['wren', ...(e.must ?? [])]); outfitAll(s, sq);
    if (only && !only.includes(e.id)) n0 = 1; else n0 = n;
    let win = 0, rounds = 0, fell = 0; let best: Battle | undefined, last: Battle | undefined;
    for (let k = 0; k < n0; k++) {
      s.rng = (s.rng + 7919) >>> 0;
      const b = storyBattle(s, e);
      sq.forEach((c, i) => { const [x, y] = tiles[i]; b.units.push(toUnit(c, 0, x, y, dir, 'player')); });
      for (const u of b.units) if (u.team === 0) u.ct = 34 + ((u.base.sp * 7 + u.x * 13 + u.y * 5) % 40);
      fight(s, b, e.level, e.tier, e.cues ?? []);
      rounds += round(b) / n0; fell += b.fell.length / n0; last = b;
      if (b.over === 'won') { win++; if (!best || b.fell.length < best.fell.length) best = b; }
    }
    out.push({ id: e.id, win: win / n0, rounds, fell, lv: sq.map((c) => c.level).join('/'), foe: e.level, marks: s.marks });
    const b = best ?? last!; b.over = 'won'; b.lost = [];
    settle(s, b, { title: e.title, where: e.title, pay: e.pay, reward: e.reward, joins: e.joins, level: e.level }); s.won++;
  }
  return out;
}
export function campaign(diff: Diff, seed: number, grind = 0, quiet = false): { s: Save; tries: number[] } {
  const s = newSave(diff, seed);
  const tries: number[] = [];
  for (const e of STORY) {
    let t = 0, line = '';
    for (; t < 8; t++) {
      if (s.chars.filter(fit).length < e.max) { const h = hands(s).filter((c) => hirePrice(c) <= s.marks).sort((a, b) => b.level - a.level)[0]; if (h) hire(s, h); }
      const wild = Object.keys(SITES)[0];
      if (t > 0 || grind) for (let g = 0; g < Math.max(grind, t > 1 ? 1 : 0); g++) {
        const keep = structuredClone(s);
        const w = wildBattle(s, wild), sq = squadOf(s, 5, ['wren']); outfitAll(s, sq);
        sq.forEach((c, i) => { const [x, y] = SITES[wild].tiles[i]; w.units.push(toUnit(c, 0, x, y, 2, 'player')); });
        for (const u of w.units) u.ct = 20 + ((u.x * 7 + u.y * 13) % 40);
        fight(s, w, topLevel(s), 1, []);
        if (w.over === 'won') settle(s, w, { title: '', where: '', pay: 100 + topLevel(s) * 40, level: topLevel(s) }); else { Object.assign(s, keep); s.rng++; }
      }
      const must = ['wren', ...(e.must ?? [])], sq = squadOf(s, e.max, must); outfitAll(s, sq);
      const save = structuredClone(s);
      const b = storyBattle(s, e);
      sq.forEach((c, i) => { const [x, y] = e.tiles[i]; b.units.push(toUnit(c, 0, x, y, e.dir, 'player')); });
      for (const u of b.units) if (u.team === 0) u.ct = 34 + ((u.base.sp * 7 + u.x * 13 + u.y * 5) % 40);
      fight(s, b, e.level, e.tier, e.cues ?? []);
      const mine = sq.map((c) => c.level).join('/');
      if (b.over === 'won') { const r = settle(s, b, { title: e.title, where: e.title, pay: e.pay, reward: e.reward, joins: e.joins, level: e.level }); s.won++; line = `${e.id.padEnd(11)} L${String(e.level).padEnd(3)} party ${mine.padEnd(18)} rounds ${round(b)} fell ${b.fell.length} lost ${r.lost.length} clause ${r.clause ? 'y' : 'n'} marks ${s.marks} size ${s.chars.length}`; break; }
      if (!quiet) console.log(`   ${e.id} try ${t + 1}: ${b.over ?? 'stuck'} rounds ${round(b)} party ${mine} foes left ${b.units.filter((u) => u.team === 1 && !u.gone && u.down === undefined).map((u) => `${u.name}:${u.hp}/${u.base.hp}`).join(', ')}`);
      Object.assign(s, save); s.rng += 17;
    }
    tries.push(t + 1);
    if (t >= 8) { if (!quiet) console.log(`${e.id}: gave up`); s.won++; for (const j of e.joins ?? []) if (!s.chars.some((c) => c.id === j)) { /* carry on without */ } }
    if (!quiet && line) console.log(line);
  }
  return { s, tries };
}
void PASSIVES;
