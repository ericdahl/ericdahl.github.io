import { ITEMS, item } from '../data/items';
import { JOBS, job } from '../data/jobs';
import type { Char, Dir, Item, Job, Slot, Stats, Team, Unit, AiKind, StatusId } from './types';

const r1 = (n: number) => Math.round(n * 10) / 10;

export const has = (c: { support?: string; reaction?: string; move?: string }, j: Job, id: string) =>
  c.support === id || c.reaction === id || c.move === id || !!j.innate?.includes(id);

/** Raw numbers before a job shapes them. */
export function raw(level: number, seed: readonly number[]) {
  const l = level - 1;
  return { hp: 60 + 10 * l + seed[0], mp: 16 + 2.4 * l + seed[1], pa: 7 + 0.32 * l + seed[2], ma: 7 + 0.32 * l + seed[3], sp: 8 + Math.floor(l / 10) };
}

export function gear(c: { eq: Char['eq'] }): Item[] {
  return (Object.values(c.eq) as (string | undefined)[]).filter((x): x is string => !!x && !!ITEMS[x]).map(item);
}

export function statsOf(c: Pick<Char, 'job' | 'level' | 'seed' | 'eq' | 'support' | 'move' | 'reaction'>): Stats {
  const j = job(c.job);
  const b = raw(c.level, c.seed);
  const s: Stats = {
    hp: (b.hp * j.m[0]) / 100, mp: (b.mp * j.m[1]) / 100, pa: (b.pa * j.m[2]) / 100, ma: (b.ma * j.m[3]) / 100,
    sp: b.sp + j.m[4], mv: j.m[5], jump: j.m[6], ev: j.m[7], shield: 0, cloak: 0,
  };
  for (const i of gear(c)) {
    s.hp += i.hp ?? 0; s.mp += i.mp ?? 0; s.pa += i.pa ?? 0; s.ma += i.ma ?? 0; s.sp += i.sp ?? 0; s.mv += i.mv ?? 0; s.jump += i.jump ?? 0;
    if (i.kind === 'shield') s.shield += i.ev ?? 0;
    else if (i.slot === 'acc') s.cloak += i.ev ?? 0;
    else s.ev += i.ev ?? 0;
  }
  if (c.move === 'move1') s.mv += 1;
  if (c.move === 'move2') s.mv += 2;
  if (c.move === 'move3') s.mv += 3;
  if (c.move === 'jump2') s.jump += 2;
  if (c.move === 'jump4') s.jump += 4;
  s.hp = Math.round(s.hp); s.mp = Math.round(s.mp); s.pa = r1(s.pa); s.ma = r1(s.ma);
  return s;
}

/** Can this character put that item in that slot? */
export function canEquip(c: Pick<Char, 'job' | 'support' | 'eq'>, i: Item, slot: Slot): boolean {
  const j = job(c.job);
  const inn = (id: string) => c.support === id || !!j.innate?.includes(id);
  if (i.slot === 'use') return false;
  if (slot === 'acc') return i.slot === 'acc';
  if (i.slot === 'weapon') {
    const ok = j.weapons.includes(i.kind as never) || (inn('swords') && i.kind === 'sword') || (inn('longarm') && i.kind === 'spear');
    if (!ok) return false;
    if (slot === 'weapon') return true;
    if (slot !== 'off' || !inn('twoblades')) return false;
    const main = c.eq.weapon && ITEMS[c.eq.weapon];
    return ['knife', 'sword', 'axe'].includes(i.kind as string) && !(main && twoHanded(main));
  }
  if (i.slot === 'off') {
    if (slot !== 'off') return false;
    const main = c.eq.weapon && ITEMS[c.eq.weapon];
    return (!!j.shield || inn('heavykit')) && !(main && twoHanded(main));
  }
  if (i.slot !== slot) return false;
  return j.armor.includes(i.kind as never) || (inn('heavykit') && i.kind === 'heavy');
}
export const twoHanded = (i: Item) => i.kind === 'great' || i.kind === 'bow' || i.kind === 'crossbow';

/** Takes off anything the current job cannot use; returns what came off. */
export function tidyGear(c: Char): string[] {
  const off: string[] = [];
  for (const slot of ['weapon', 'off', 'head', 'body', 'acc'] as Slot[]) {
    const id = c.eq[slot];
    if (id && !canEquip(c, item(id), slot)) { off.push(id); delete c.eq[slot]; }
  }
  return off;
}

/** Skills of a job this character has learned. */
export const learned = (c: Pick<Char, 'known'>, jobId: string) => (JOBS[jobId]?.abilities ?? []).filter((a) => c.known.includes(a));

export function toUnit(c: Char, team: Team, x: number, y: number, dir: Dir, ai: AiKind): Unit {
  const s = statsOf(c);
  const j = job(c.job);
  const st: { id: StatusId; left: number }[] = [];
  for (const i of gear(c)) for (const id of i.start ?? []) st.push({ id, left: 99 });
  return {
    id: c.id, name: c.name, team, charId: c.id, named: c.named, look: c.look, job: c.job, level: c.level, base: s, hp: s.hp, mp: s.mp,
    nerve: c.nerve, kindle: c.kindle, mod: { pa: 0, ma: 0, sp: 0 }, eq: { ...c.eq }, skills: learned(c, c.job),
    second: c.second && c.second !== c.job && learned(c, c.second).length ? c.second : undefined,
    passives: [...(j.innate ?? []), c.reaction, c.support, c.move].filter((p): p is string => !!p),
    x, y, dir, ct: 0, st, ai, jpGain: 0, xpGain: 0, kills: 0, marks: 0,
    ...(c.bonds?.length ? { bonds: [...c.bonds] } : {}),
    ...(c.second && c.second !== c.job ? { secondSkills: learned(c, c.second) } : {}),
  } as Unit;
}
