import { ABILITIES } from '../data/abilities';
import { ITEMS, item } from '../data/items';
import { COMMON_JOBS, JOBS, PASSIVES, job, jobLevel } from '../data/jobs';
import { buildMap, mapSpec } from '../data/maps';
import { makeFoe, recruitChar, type FoeSpec } from '../data/people';
import { STORY, type Encounter, type Guest } from '../data/story';
import { companion } from '../data/story/cast';
import { holds, type Deed } from '../data/story/script';
import { HUNTS, OPENS, SITES, type Hunt } from '../data/world';
import { clauseMet, createBattle } from '../sim/battle';
import { hash, int, next, pick } from '../sim/rng';
import type { Battle, Char, Item, Slot, Unit } from '../sim/types';
import { canEquip, learned, statsOf, tidyGear, toUnit, twoHanded } from '../sim/units';

export type Diff = 'story' | 'captain' | 'warlord';
export const DIFFS: Record<Diff, { name: string; desc: string; lv: number; hp: number; pw: number; pay: number }> = {
  story: { name: 'Story', desc: 'Gentler foes. Nobody is ever lost for good.', lv: -1, hp: 0.75, pw: 0.72, pay: 1.5 },
  captain: { name: 'Captain', desc: 'As intended. Hired hands can die.', lv: 0, hp: 0.92, pw: 0.86, pay: 1.15 },
  warlord: { name: 'Warlord', desc: 'Harder hearts, sharper swords, thinner purses.', lv: 1, hp: 1.1, pw: 1, pay: 1 },
};
export type Kind = 'story' | 'hunt' | 'wild';
export interface Mid { kind: Kind; id: string; battle: Battle; cues: string[] }
export interface Save {
  v: 1;
  rng: number;
  diff: Diff;
  chars: Char[];
  stash: Record<string, number>;
  marks: number;
  won: number; // story battles finished
  hunts: string[];
  at: string;
  flags: Record<string, number>;
  hands: { made: number; list: Char[] };
  fallen: { name: string; job: string; level: number; where: string }[];
  time: number; // seconds played
  battles: number;
  nextId: number;
  ended?: number;
  /** A story battle whose closing scene has not been seen yet. */
  owed?: string;
  /** Talks by the fire that have been had. */
  talks?: string[];
  mid?: Mid;
}
export const MAX_COMPANY = 16;

export function newSave(diff: Diff, seed: number): Save {
  const s: Save = { v: 1, rng: seed >>> 0 || 7, diff, chars: [companion('wren', 1), companion('bastian', 2), companion('pim', 1)], stash: { salve: 6, salts: 2, tonic: 1, purge: 2, knife1: 1, cap1: 1 }, marks: 200, won: 0, hunts: [], at: 'ford', flags: {}, hands: { made: -1, list: [] }, fallen: [], time: 0, battles: 0, nextId: 1 };
  for (const j of ['recruit', 'recruit']) s.chars.push(recruitChar(`hand${s.nextId++}`, s, 1, j));
  return s;
}

// ---- progress

export const nextStory = (s: Save): Encounter | undefined => (s.ended !== undefined ? undefined : STORY[s.won]);
export const chapterOf = (s: Save) => STORY[Math.min(s.won, STORY.length - 1)].chapter;
export const shopTier = (s: Save) => (s.won >= 14 ? 4 : s.won >= 10 ? 3 : s.won >= 5 ? 2 : 1);
export const isOpen = (s: Save, id: string) => s.won >= (OPENS[id] ?? 99);
export const cleared = (s: Save, id: string) => STORY.some((e, i) => i < s.won && e.node === id);
export function hasShop(s: Save, id: string): boolean {
  if (id === 'harrowgate') return s.won >= 2;
  if (id === 'brackwater') return s.won >= 5;
  if (id === 'blackspire') return s.won >= 12;
  if (id === 'mill') return s.won >= 3;
  if (id === 'ford') return s.won >= 15;
  if (id === 'merrow') return s.won === 7 || s.won >= 15;
  return false;
}
export const huntsOpen = (s: Save): Hunt[] => HUNTS.filter((h) => s.won >= h.from && !s.hunts.includes(h.id));
export const canRoam = (s: Save, id: string) => !!SITES[id] && isOpen(s, id) && (id !== 'pass' || s.won >= 6) && (id !== 'marsh' || s.won >= 4);
export const topLevel = (s: Save) => { const l = s.chars.map((c) => c.level).sort((a, b) => b - a).slice(0, 5); return Math.round(l.reduce((a, b) => a + b, 0) / l.length); };

// ---- people

export const baseJob = (c: Char) => c.base ?? 'recruit';
/** Every job this person could ever take. */
export const jobsFor = (c: Char): string[] => [baseJob(c), ...COMMON_JOBS.filter((j) => j !== 'recruit')];
export const levelIn = (c: Char, j: string) => jobLevel(c.jpTotal[j] ?? 0);
export function missing(c: Char, j: string): [string, number][] {
  return Object.entries(job(j).needs).filter(([k, n]) => levelIn(c, k === 'recruit' ? baseJob(c) : k) < n);
}
export const unlocked = (c: Char, j: string) => j === baseJob(c) || (jobsFor(c).includes(j) && !missing(c, j).length);
export const costOf = (id: string) => ABILITIES[id]?.jp ?? PASSIVES[id]?.jp ?? 0;
export function learn(c: Char, jobId: string, id: string): boolean {
  const cost = costOf(id);
  if (c.known.includes(id) || (c.jp[jobId] ?? 0) < cost) return false;
  c.jp[jobId] -= cost; c.known.push(id);
  // The first habit of a kind is worn at once
  const p = PASSIVES[id];
  if (p && !c[p.kind]) c[p.kind] = id;
  return true;
}
export function setJob(s: Save, c: Char, j: string): void {
  if (c.job === j || !unlocked(c, j)) return;
  const was = c.job;
  c.job = j;
  if (c.second === j) c.second = undefined;
  // What they knew comes with them, unless they have already chosen something else
  if (!c.second && learned(c, was).length) c.second = was;
  if (c.jp[j] === undefined) c.jp[j] = 0;
  for (const i of tidyGear(c)) put(s, i);
}
export const put = (s: Save, id: string, n = 1) => { s.stash[id] = (s.stash[id] ?? 0) + n; if (s.stash[id] <= 0) delete s.stash[id]; };
export function equip(s: Save, c: Char, slot: Slot, id: string | null): void {
  const old = c.eq[slot];
  if (id && !s.stash[id]) return;
  if (id && !canEquip(c, item(id), slot)) return;
  if (old) { put(s, old); delete c.eq[slot]; }
  if (id) { put(s, id, -1); c.eq[slot] = id; if (slot === 'weapon' && twoHanded(item(id)) && c.eq.off) { put(s, c.eq.off); delete c.eq.off; } }
  for (const i of tidyGear(c)) put(s, i);
}
/** Rough worth of a piece of gear to someone. */
export function worth(c: Char, i: Item): number {
  const j = job(c.job), magic = j.m[3] > j.m[2];
  if (i.slot === 'weapon') {
    const pow = (i.wp ?? 0) * (i.kind === 'great' ? 0.9 : 1) + (i.range && i.range[1] > 2 ? 1 : 0);
    return (magic ? (i.ma ?? 0) * 4 + pow * 0.4 + (i.boost?.length ?? 0) * 1.5 + (i.heal ?? 0) * 0.12 : pow * 2) + (i.sp ?? 0) * 4 + (i.pa ?? 0) * 2 + (i.element ? 0.5 : 0) + i.tier * 0.2 + (j.weapons[0] === i.kind ? 1.5 : 0);
  }
  return (i.hp ?? 0) * 0.2 + (i.mp ?? 0) * (magic ? 0.25 : 0.05) + (i.ev ?? 0) * 0.5 + (i.pa ?? 0) * (magic ? 1 : 5) + (i.ma ?? 0) * (magic ? 5 : 1) + (i.sp ?? 0) * 8 + (i.mv ?? 0) * 5 + (i.jump ?? 0) * 1 + (i.start?.length ?? 0) * 7 + (i.immune?.length ?? 0) + (i.resist?.length ?? 0) * 2;
}
export const SLOTS: Slot[] = ['weapon', 'off', 'head', 'body', 'acc'];
export function options(s: Save, c: Char, slot: Slot): Item[] {
  return Object.keys(s.stash).filter((id) => ITEMS[id] && ITEMS[id].slot !== 'use' && canEquip(c, ITEMS[id], slot)).map(item).sort((a, b) => worth(c, b) - worth(c, a));
}
/** Dress someone in the best of what is in the wagon. */
export function dress(s: Save, c: Char): number {
  let n = 0;
  for (const slot of SLOTS) {
    if (slot === 'off') { const w = c.eq.weapon ? item(c.eq.weapon) : undefined; if (w && twoHanded(w)) continue; }
    const best = options(s, c, slot)[0];
    if (!best) continue;
    const old = c.eq[slot] ? worth(c, item(c.eq[slot]!)) : -1;
    if (worth(c, best) > old + 0.01) { equip(s, c, slot, best.id); n++; }
  }
  return n;
}

/** Do what a scene says was done. Returns a line to show, if there is one. */
export function deed(s: Save, d: Deed): string | undefined {
  const who = (id: string) => s.chars.find((c) => c.id === id);
  const first = (c: Char) => c.name.split(' ')[0];
  switch (d.t) {
    case 'marks': s.marks = Math.max(0, s.marks + d.n); return `${d.n > 0 ? '+' : ''}${d.n.toLocaleString('en-US')} marks`;
    case 'item': put(s, d.id, d.n); return `${item(d.id).name}${d.n > 1 ? ` ×${d.n}` : ''}`;
    case 'join': {
      if (who(d.id) || s.chars.length >= MAX_COMPANY) return undefined;
      const c = companion(d.id, Math.max(1, topLevel(s)));
      s.chars.push(c);
      return `${c.name} joins the company`;
    }
    case 'bond': {
      const a = who(d.a), b = who(d.b);
      if (!a || !b || a.bonds?.includes(b.id)) return undefined;
      a.bonds = [...(a.bonds ?? []), b.id]; b.bonds = [...(b.bonds ?? []), a.id];
      return `${first(a)} and ${first(b)}: +10% side by side`;
    }
    case 'nerve': case 'kindle': {
      const c = who(d.who);
      if (!c) return undefined;
      c[d.t] = Math.max(5, Math.min(90, c[d.t] + d.n));
      return `${first(c)}: ${d.t === 'nerve' ? 'Nerve' : 'Kindle'} ${d.n > 0 ? '+' : ''}${d.n}`;
    }
    case 'learn': {
      const c = who(d.who);
      if (!c || c.known.includes(d.id)) return undefined;
      c.known.push(d.id);
      const p = PASSIVES[d.id];
      if (p && !c[p.kind]) c[p.kind] = d.id;
      return `${first(c)} learns ${ABILITIES[d.id]?.name ?? p.name}`;
    }
  }
}

// ---- shops

export function stock(s: Save): Item[] {
  const t = shopTier(s);
  return Object.values(ITEMS).filter((i) => i.price > 0 && i.tier <= t && (i.slot === 'use' || i.slot === 'acc' || i.tier >= t - 1));
}
export const sellPrice = (i: Item) => Math.floor(i.price / 2);
export const hirePrice = (c: Char) => 100 + c.level * 45 + (c.job === 'recruit' || c.job === 'apothecary' ? 0 : 150 + c.level * 15);
export function hands(s: Save): Char[] {
  if (s.hands.made !== s.battles) {
    s.hands.made = s.battles; s.hands.list = [];
    const lv = Math.max(1, topLevel(s) - 1);
    const pool = ['recruit', 'apothecary', ...(s.won >= 3 ? ['vanguard', 'ranger', 'kindler', 'lampwright'] : []), ...(s.won >= 6 ? ['pugilist', 'cutpurse', 'envoy'] : []), ...(s.won >= 10 ? ['hourkeeper', 'hexer', 'lancer', 'waywarden'] : [])];
    for (let i = 0; i < 4; i++) {
      const j = i < 2 ? ['recruit', 'apothecary'][i] : pick(s, pool);
      const c = recruitChar(`hand${s.nextId++}`, s, Math.max(1, lv - (i % 2)), j);
      seasoned(c, j);
      s.hands.list.push(c);
    }
  }
  return s.hands.list;
}
/** Give a new hand the job levels their trade would need. */
function seasoned(c: Char, j: string): void {
  const bump = (id: string, lv: number) => { const need = [0, 0, 110, 260, 460, 760][lv] ?? 760; if ((c.jpTotal[id] ?? 0) >= need) return; c.jpTotal[id] = need; c.jp[id] = c.jp[id] ?? 0; for (const [k, n] of Object.entries(job(id).needs)) bump(k, n); };
  for (const [k, n] of Object.entries(job(j).needs)) bump(k, n);
  const total = 60 + c.level * 45;
  c.jpTotal[j] = Math.max(c.jpTotal[j] ?? 0, total);
  let left = Math.round(total * 0.8);
  for (const a of [...job(j).abilities, ...job(j).passives]) { const k = costOf(a); if (!c.known.includes(a) && k <= left) { c.known.push(a); left -= k; const p = PASSIVES[a]; if (p) c[p.kind] = a; } }
  c.jp[j] = Math.max(0, left);
}
export function hire(s: Save, c: Char): boolean {
  const p = hirePrice(c);
  if (s.marks < p || s.chars.length >= MAX_COMPANY) return false;
  s.marks -= p; s.chars.push(c); s.hands.list = s.hands.list.filter((q) => q !== c);
  return true;
}
export function dismiss(s: Save, c: Char): void { if (c.named) return; for (const i of Object.values(c.eq)) if (i) put(s, i); s.chars = s.chars.filter((q) => q !== c); }

// ---- battles

export function foeUnit(s: Save, f: FoeSpec, level: number, tier: number, seed: number): Unit {
  const d = DIFFS[s.diff], friend = f.team === 2;
  return makeFoe({ ...f, lv: (f.lv ?? 0) + (friend ? 0 : d.lv), hp: (f.hp ?? 1) * (friend ? 1 : d.hp), pw: (f.pw ?? 1) * (friend ? 1 : d.pw) }, level, tier, seed);
}
export function guestUnit(s: Save, g: Guest, level: number): Unit {
  const c = s.chars.find((q) => q.id === g.id) ?? guestChar(g, level);
  return toUnit(c, 0, g.x, g.y, g.dir ?? 2, 'player');
}
export function guestChar(g: Guest, level: number): Char {
  const c = companion(g.id, Math.max(1, level + (g.lv ?? 0)));
  if (g.known) c.known = g.known;
  return c;
}
export const usable = (s: Save) => Object.fromEntries(Object.entries(s.stash).filter(([i]) => ITEMS[i]?.slot === 'use'));

export const altOf = (s: Save, e: Encounter) => e.alt?.find((a) => holds(s.flags, a.if));
export function storyBattle(s: Save, e: Encounter): Battle {
  const seed = hash(`${e.id}:${s.rng}:${s.battles}`);
  const alt = altOf(s, e);
  const units = [...e.foes.filter((f) => holds(s.flags, f.if)).map((f) => foeUnit(s, f, e.level, e.tier, hash(`${e.id}:${f.id}`))), ...(e.guests ?? []).map((g) => guestUnit(s, g, e.level))];
  return createBattle({
    map: buildMap(mapSpec(e.map)), units, goal: structuredClone(alt?.goal ?? e.goal), clause: e.clause, protect: ['wren', ...(e.protect ?? [])], seed, bag: usable(s), marks: 0, easy: s.diff === 'story',
    drops: (e.chests ?? []).map((c) => ({ x: c.x, y: c.y, kind: 'chest' as const, item: c.item, marks: c.marks })),
    hazards: e.hazards?.map((h) => ({ ...h, i: 0 })),
  });
}
export function huntBattle(s: Save, h: Hunt): Battle {
  const seed = hash(`${h.id}:${s.rng}:${s.battles}`);
  return createBattle({ map: buildMap(mapSpec(h.map)), units: h.foes.map((f) => foeUnit(s, f, h.level, h.tier, hash(h.id + f.id))), goal: { t: 'slay', id: h.lead }, clause: h.clause, protect: ['wren'], seed, bag: usable(s), marks: 0, easy: s.diff === 'story' });
}
export function wildBattle(s: Save, at: string): Battle {
  const site = SITES[at];
  const r = { rng: hash(`${at}:${s.rng}:${s.battles}`) };
  const pool = [...site.pools].reverse().find((p) => s.won >= p.from)!;
  const kinds = pick(r, pool.foes), lv = Math.max(1, topLevel(s));
  const spots = [...site.foeAt];
  const units = kinds.map((k, i) => {
    const [x, y] = spots.splice(int(r, 0, Math.min(1, spots.length - 1)), 1)[0];
    const dir = ((site.dir + 2) % 4) as 0 | 1 | 2 | 3;
    return foeUnit(s, { id: `w${i}`, ...(JOBS[k] ? { job: k, f: 'brigand' as const } : { beast: k }), x, y, dir, lv: next(r) < 0.35 ? -1 : 0 }, lv, shopTier(s), int(r, 1, 1e6));
  });
  return createBattle({ map: buildMap(mapSpec(site.map)), units, goal: { t: 'rout' }, protect: ['wren'], seed: r.rng, bag: usable(s), marks: 0, easy: s.diff === 'story' });
}
/** Those who can march. Wren must. */
export const fit = (c: Char) => !c.hurt;

export interface Report {
  won: boolean; title: string; pay: number; bonus: number; found: string[]; loose: number;
  people: { id: string; name: string; xp0: number; lv0: number; xp: number; lv: number; jp: number; job: string; jl0: number; jl: number; kills: number; opened: string[]; hurt?: boolean }[];
  lost: string[]; joined: string[]; clause?: boolean;
}
/** Settle up: pay, experience, loot, wounds and graves. */
export function settle(s: Save, b: Battle, o: { title: string; where: string; pay: number; reward?: string[]; joins?: string[]; level: number }): Report {
  const won = b.over === 'won', d = DIFFS[s.diff];
  s.battles++;
  // Whatever was used up stays used up
  for (const id of Object.keys(ITEMS)) if (ITEMS[id].slot === 'use') { const n = b.bag[id] ?? 0; if (n) s.stash[id] = n; else delete s.stash[id]; }
  for (const c of s.chars) if (c.hurt) c.hurt--;
  const joined: string[] = [];
  if (won) for (const id of o.joins ?? []) if (!s.chars.some((c) => c.id === id)) { s.chars.push(companion(id, Math.max(o.level, topLevel(s) - 1))); joined.push(id); }
  const pay = won ? Math.round((o.pay * d.pay) / 10) * 10 : 0;
  const met = won && !!b.clause && clauseMet(b);
  const bonus = met ? Math.round(pay * 0.05) * 10 : 0;
  const found = won ? [...b.found, ...(o.reward ?? [])] : [];
  s.marks += pay + bonus + (won ? b.marks : 0);
  for (const i of found) put(s, i);
  const people: Report['people'] = [];
  const share: Record<string, number> = {};
  const there = b.units.filter((u) => u.team === 0 && s.chars.some((c) => c.id === u.id));
  for (const u of there) share[u.job] = (share[u.job] ?? 0) + u.jpGain;
  const mean = there.length ? there.reduce((n, u) => n + u.xpGain, 0) / there.length : 0;
  for (const c of [...s.chars]) {
    const u = there.find((q) => q.id === c.id);
    const before = new Set(jobsFor(c).filter((j) => unlocked(c, j)));
    const lv0 = c.level, xp0 = c.xp, jb = u?.job ?? c.job, jl0 = levelIn(c, jb);
    let xp = 0, jp = 0;
    if (u) { xp = u.xpGain + (won ? 25 : 0); jp = u.jpGain + (won ? 25 : 0); c.kills = (c.kills ?? 0) + u.kills; } else if (won) xp = Math.round(mean * 0.5);
    // Whoever is behind learns faster
    const gap = topLevel(s) - c.level;
    if (gap > 1) xp = Math.round(xp * (1 + Math.min(1, gap * 0.15)));
    c.xp += xp;
    while (c.xp >= 100) { c.xp -= 100; c.level++; }
    const add = (j: string, n: number) => { c.jp[j] = (c.jp[j] ?? 0) + n; c.jpTotal[j] = (c.jpTotal[j] ?? 0) + n; };
    if (jp) add(jb, jp);
    for (const [j, n] of Object.entries(share)) { const other = n - (u && u.job === j ? u.jpGain : 0); if (other > 0 && jobsFor(c).includes(j) && before.has(j)) { const k = Math.round(other / 4); add(j, k); if (j === jb) jp += k; } }
    const opened = jobsFor(c).filter((j) => unlocked(c, j) && !before.has(j));
    const hurt = !!u && b.lost.includes(c.id);
    if (u || opened.length) people.push({ id: c.id, name: c.name, xp0, lv0, xp, lv: c.level, jp, job: jb, jl0, jl: levelIn(c, jb), kills: u?.kills ?? 0, opened, hurt });
  }
  const lost: string[] = [];
  if (won) for (const id of b.lost) {
    const c = s.chars.find((q) => q.id === id);
    if (!c) continue;
    if (c.named || s.diff === 'story') { c.hurt = c.id === 'wren' ? 0 : 1; if (!c.hurt) delete c.hurt; } else {
      for (const i of Object.values(c.eq)) if (i) put(s, i);
      s.chars = s.chars.filter((q) => q !== c);
      s.fallen.push({ name: c.name, job: job(c.job).name, level: c.level, where: o.where });
      lost.push(c.name);
    }
  }
  s.rng = next(b) * 1e9 >>> 0;
  return { won, title: o.title, pay, bonus, found, loose: won ? b.marks : 0, people, lost, joined, clause: b.clause ? met : undefined };
}

/** Let the quartermaster spend everybody's points sensibly. Used by the balance runs, and by the Suggest button. */
export function suggest(c: Char): number {
  let n = 0;
  const list = [...job(c.job).abilities, ...job(c.job).passives];
  for (;;) {
    const can = list.filter((a) => !c.known.includes(a)).sort((a, b) => costOf(a) - costOf(b))[0];
    if (!can || !learn(c, c.job, can)) return n;
    n++;
  }
}
export { statsOf };
