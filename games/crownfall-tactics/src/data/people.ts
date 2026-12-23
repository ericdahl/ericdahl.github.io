import { ABILITIES } from './abilities';
import { ITEMS } from './items';
import { job, JOBS, PASSIVES } from './jobs';
import { canEquip, toUnit, twoHanded } from '../sim/units';
import { hash, int, next, pick, type HasRng } from '../sim/rng';
import type { AiKind, Char, Dir, Element, Equipment, HairStyle, Item, Look, Slot, Team, Unit } from '../sim/types';

export type Faction = 'penny' | 'vessaly' | 'thornwald' | 'morcant' | 'vigil' | 'ledger' | 'brigand' | 'folk';

/** Cloth, trim and metal for each side. Panes, banners and figures all use these. */
export const COLORS: Record<Faction, { c1: string; c2: string; c3: string; name: string }> = {
  penny: { c1: '#3f6f8f', c2: '#d9a441', c3: '#6b4a33', name: 'The Bent Penny' },
  vessaly: { c1: '#2b4f9e', c2: '#e8c35a', c3: '#8a8f9c', name: 'House Vessaly' },
  thornwald: { c1: '#3d6b3a', c2: '#b9b9a8', c3: '#55584f', name: 'House Thornwald' },
  morcant: { c1: '#8e2536', c2: '#2a2230', c3: '#5a4a52', name: 'House Morcant' },
  vigil: { c1: '#e6dfcf', c2: '#e2813a', c3: '#a9a196', name: 'The Vigil' },
  ledger: { c1: '#7a2e2a', c2: '#c9b8a0', c3: '#3a2b2a', name: 'The Red Ledger' },
  brigand: { c1: '#6d5a43', c2: '#8b7a55', c3: '#4a3a2c', name: 'Brigands' },
  folk: { c1: '#7a6f8a', c2: '#c4a77a', c3: '#6b5846', name: 'Townsfolk' },
};

const SKIN = ['#f3cfae', '#e8b890', '#d69c70', '#b87a4e', '#8c5636', '#6a3f28'];
const HAIR = ['#2a1d18', '#4a2f1f', '#7a4a26', '#a8692f', '#c99a4a', '#d8d2c4', '#8a8a8c', '#7a2f1e'];
const STYLES: HairStyle[] = ['short', 'long', 'tail', 'bun', 'bald', 'curly', 'bob', 'spiky', 'braid'];

const FIRST_F = ['Agna', 'Betha', 'Cass', 'Dorrit', 'Edda', 'Fenna', 'Greta', 'Hilde', 'Isa', 'Joan', 'Katrin', 'Lise', 'Maud', 'Nessa', 'Orla', 'Petra', 'Runa', 'Sefa', 'Tilda', 'Una', 'Vanna', 'Ysa'];
const FIRST_M = ['Aldo', 'Berin', 'Corm', 'Dunn', 'Emmet', 'Fitch', 'Garrick', 'Hob', 'Ivo', 'Joss', 'Kell', 'Lorne', 'Matty', 'Ned', 'Oswy', 'Perrin', 'Quill', 'Rafe', 'Stig', 'Tam', 'Ulric', 'Wat'];
const LAST = ['Applegarth', 'Birch', 'Cobb', 'Dray', 'Eelman', 'Farrow', 'Goss', 'Hask', 'Inkpen', 'Jessop', 'Kettle', 'Larkin', 'Mudd', 'Nettles', 'Oake', 'Pellow', 'Quarrel', 'Reed', 'Sallow', 'Thatcher', 'Underhill', 'Voss', 'Wick', 'Yarrow'];

export function randomLook(r: HasRng, f: Faction): Look {
  const fem = next(r) < 0.5;
  const c = COLORS[f];
  const style = pick(r, fem ? (['long', 'tail', 'bun', 'curly', 'bob', 'braid', 'short'] as HairStyle[]) : (['short', 'bald', 'spiky', 'curly', 'tail', 'short'] as HairStyle[]));
  return {
    body: 'human', skin: pick(r, SKIN), hair: pick(r, HAIR), style, fem, c1: c.c1, c2: c.c2, c3: c.c3,
    beard: !fem && next(r) < 0.4 ? pick(r, ['full', 'stubble', 'moustache'] as const) : undefined,
    scar: next(r) < 0.12, age: next(r) < 0.18 ? 'old' : 'adult',
  };
}
export const randomName = (r: HasRng, fem: boolean) => `${pick(r, fem ? FIRST_F : FIRST_M)} ${pick(r, LAST)}`;

/** The best gear of a tier that a job can wear. */
export function outfit(jobId: string, tier: number, r: HasRng, support?: string): Equipment {
  const c: Pick<Char, 'job' | 'support' | 'eq'> = { job: jobId, support, eq: {} };
  const j = job(jobId);
  const best = (slot: Slot, want?: (i: Item) => boolean): string | undefined => {
    const all = Object.values(ITEMS).filter((i) => i.tier <= tier && i.tier < 5 && canEquip(c, i, slot) && (!want || want(i)));
    if (!all.length) return undefined;
    const top = Math.max(...all.map((i) => i.tier));
    return pick(r, all.filter((i) => i.tier === top)).id;
  };
  const kind = j.weapons.length && j.weapons[0] !== 'fist' && j.weapons[0] !== 'claw' ? (next(r) < 0.72 ? j.weapons[0] : pick(r, j.weapons)) : undefined;
  if (kind) c.eq.weapon = best('weapon', (i) => i.kind === kind) ?? best('weapon');
  const w = c.eq.weapon ? ITEMS[c.eq.weapon] : undefined;
  if (!(w && twoHanded(w))) c.eq.off = j.innate?.includes('twoblades') ? best('off', (i) => i.slot === 'weapon') : best('off');
  if (!c.eq.off) delete c.eq.off;
  const armor = j.armor[0];
  c.eq.head = best('head', (i) => i.kind === armor) ?? best('head');
  c.eq.body = best('body', (i) => i.kind === armor) ?? best('body');
  if (tier >= 3 && next(r) < 0.4) c.eq.acc = best('acc', (i) => i.tier <= 2);
  return c.eq;
}

export interface FoeSpec {
  id: string;
  /** Only there if this was decided. */
  if?: Record<string, number | number[]>;
  job?: string;
  beast?: string;
  name?: string;
  x: number;
  y: number;
  dir?: Dir;
  /** Added to the battle's level. */
  lv?: number;
  tier?: number;
  f?: Faction;
  look?: Partial<Look>;
  ai?: AiKind;
  team?: Team;
  boss?: boolean;
  named?: boolean;
  skills?: string[];
  second?: string;
  passives?: string[];
  eq?: Equipment;
  hp?: number; // multiplier
  pw?: number; // multiplier on Attack and Magic
  loot?: string;
  undead?: boolean;
}

interface Beast { name: string; body: Look['body']; c: [string, string, string]; m: [number, number, number, number]; sp: number; mv: number; jump: number; ev: number; skills: string[]; passives?: string[]; weak?: Element[]; strong?: Element[]; undead?: boolean; ai?: AiKind; loot?: string[]; scale?: number }
/** HP, MP, Attack and Magic multipliers over the raw curve. */
export const BEASTS: Record<string, Beast> = {
  wolf: { name: 'Moor Wolf', body: 'wolf', c: ['#6f7480', '#c9cbd0', '#3a3d46'], m: [0.88, 0, 0.86, 0.5], sp: 1, mv: 5, jump: 4, ev: 14, skills: ['bite', 'howl'], weak: ['fire'], loot: ['salve', 'cap1'] },
  direwolf: { name: 'Barrow Wolf', body: 'wolf', c: ['#3b3a48', '#8a8ea6', '#1c1b26'], m: [1.25, 0, 1.0, 0.6], sp: 1, mv: 5, jump: 4, ev: 16, skills: ['bite', 'howl'], strong: ['dark'], weak: ['light'], loot: ['salve2'], scale: 1.2 },
  boar: { name: 'Thornback', body: 'boar', c: ['#6a4a35', '#a88a62', '#e9dcc0'], m: [1.3, 0, 0.96, 0.4], sp: -1, mv: 4, jump: 2, ev: 4, skills: ['gore', 'bite'], weak: ['frost'], loot: ['salve', 'salve2'] },
  bogmaw: { name: 'Bogmaw', body: 'bogmaw', c: ['#4c6b45', '#9fb35c', '#d9704a'], m: [1.2, 0.5, 0.88, 0.8], sp: -1, mv: 3, jump: 3, ev: 3, skills: ['lash', 'belch'], passives: ['reed'], weak: ['fire', 'storm'], strong: ['frost'], loot: ['purge', 'tonic'] },
  wisp: { name: 'Lampwisp', body: 'wisp', c: ['#ffcf6a', '#ff8a3a', '#fff3c8'], m: [0.62, 2, 0.5, 1.12], sp: 1, mv: 4, jump: 9, ev: 22, skills: ['flicker', 'wisp'], weak: ['frost', 'dark'], strong: ['fire', 'light'], loot: ['tonic'], ai: 'steady' },
  harpy: { name: 'Crag Harrier', body: 'harpy', c: ['#7b6a8c', '#d7b98a', '#3f3550'], m: [0.86, 0, 0.9, 0.6], sp: 2, mv: 5, jump: 9, ev: 18, skills: ['rake', 'gust'], weak: ['storm'], loot: ['cap3', 'salve'] },
  bear: { name: 'Pass Bear', body: 'bear', c: ['#5c4636', '#8a6d52', '#2e231b'], m: [1.75, 0, 1.12, 0.4], sp: -1, mv: 4, jump: 3, ev: 3, skills: ['maul', 'gore'], weak: ['fire'], loot: ['salve2', 'gloves1'], scale: 1.1 },
  hollow: { name: 'Hollow', body: 'hollow', c: ['#7d8577', '#ffb050', '#4b4a44'], m: [1.02, 0.5, 0.9, 0.7], sp: -1, mv: 3, jump: 3, ev: 4, skills: ['grasp'], undead: true, weak: ['light', 'fire'], strong: ['dark'], loot: ['tonic', 'charm1'] },
  hollowbow: { name: 'Hollow Archer', body: 'hollow', c: ['#6f7a80', '#ffb050', '#40464a'], m: [0.85, 0.5, 0.86, 0.7], sp: 0, mv: 3, jump: 3, ev: 4, skills: ['pin'], undead: true, weak: ['light', 'fire'], strong: ['dark'], ai: 'steady' },
  saint: { name: 'Hollow Saint', body: 'saint', c: ['#d8cba6', '#ff9a3c', '#8a7748'], m: [2.6, 1, 1.05, 1.12], sp: -1, mv: 3, jump: 4, ev: 2, skills: ['grasp', 'toll', 'lampbeam'], undead: true, weak: ['light'], strong: ['dark', 'fire'], loot: ['staff3', 'ring3'], scale: 1.5 },
};

/** Pick skills and passives a foe of this level would plausibly know. */
function train(jobId: string, level: number, r: HasRng): { skills: string[]; passives: string[] } {
  const j = job(jobId);
  let budget = 120 + level * 75;
  const skills: string[] = [];
  for (const id of j.abilities) {
    const cost = ABILITIES[id].jp;
    if (budget >= cost && !['buyout', 'heave', 'sink', 'mire', 'blink'].includes(id)) { skills.push(id); budget -= cost; }
  }
  const passives = [...(j.innate ?? [])];
  for (const kind of ['reaction', 'support', 'move'] as const) {
    const p = j.passives.find((q) => PASSIVES[q].kind === kind);
    if (p && level * 40 > PASSIVES[p].jp && next(r) < 0.35 + level * 0.02) passives.push(p);
  }
  return { skills, passives };
}

const power = (u: Unit, k = 1) => { u.base = { ...u.base, pa: +(u.base.pa * k).toFixed(1), ma: +(u.base.ma * k).toFixed(1) }; };

export function makeFoe(s: FoeSpec, level: number, tier: number, seed: number): Unit {
  const r: HasRng = { rng: hash(`${seed}/${s.id}/${s.x},${s.y}`) };
  next(r); next(r);
  const lv = Math.max(1, level + (s.lv ?? 0));
  const T = Math.max(1, Math.min(4, s.tier ?? tier));
  const f = s.f ?? 'brigand';
  const team = s.team ?? 1;
  if (s.beast) {
    const d = BEASTS[s.beast];
    if (!d) throw new Error(`No beast ${s.beast}`);
    const look: Look = { body: d.body, skin: d.c[0], hair: d.c[1], style: 'bald', c1: d.c[0], c2: d.c[1], c3: d.c[2], scale: d.scale, ...s.look };
    const c: Char = { id: s.id, name: s.name ?? d.name, look, job: 'beast', level: lv, xp: 0, seed: [0, 0, 0, 0], nerve: 50 + int(r, -8, 12), kindle: 45 + int(r, -8, 10), jp: {}, jpTotal: {}, known: [], eq: {} };
    const u = toUnit(c, team, s.x, s.y, s.dir ?? 0, s.ai ?? d.ai ?? 'charge');
    const l = lv - 1;
    u.base = { hp: Math.round((72 + 12 * l) * d.m[0] * (s.hp ?? 1)), mp: Math.round((16 + 2.4 * l) * d.m[1]), pa: +((7 + 0.32 * l) * d.m[2]).toFixed(1), ma: +((7 + 0.32 * l) * d.m[3]).toFixed(1), sp: 8 + Math.floor(l / 10) + d.sp, mv: d.mv, jump: d.jump, ev: d.ev, shield: 0, cloak: 0 };
    u.hp = u.base.hp; u.mp = u.base.mp;
    power(u, s.pw);
    u.skills = s.skills ?? d.skills; u.passives = [...(d.passives ?? []), ...(s.passives ?? [])];
    if (s.beast === 'hollowbow') u.eq = { weapon: `bow${T}` };
    u.weak = d.weak; u.strong = d.strong; u.undead = d.undead; u.boss = s.boss; u.named = s.named;
    u.loot = s.loot ?? (d.loot ? pick(r, d.loot) : undefined);
    u.charId = undefined;
    return u;
  }
  const jobId = s.job ?? 'recruit';
  const look: Look = { ...randomLook(r, f), ...s.look };
  const known = train(jobId, lv, r);
  const eq = s.eq ?? outfit(jobId, T, r);
  const c: Char = {
    id: s.id, name: s.name ?? randomName(r, !!look.fem), named: s.named, look, job: jobId, level: lv, xp: 0, seed: [int(r, -4, 4), int(r, -2, 2), int(r, -4, 4) / 10, int(r, -4, 4) / 10],
    nerve: 48 + int(r, -8, 14), kindle: 50 + int(r, -10, 14), jp: {}, jpTotal: {}, known: s.skills ?? known.skills, eq,
  };
  const support = known.passives.concat(s.passives ?? []);
  c.support = support.find((p) => PASSIVES[p]?.kind === 'support'); c.move = support.find((p) => PASSIVES[p]?.kind === 'move'); c.reaction = support.find((p) => PASSIVES[p]?.kind === 'reaction');
  const kindly = ['lampwright', 'apothecary', 'skald', 'envoy'].includes(jobId);
  const u = toUnit(c, team, s.x, s.y, s.dir ?? 0, s.ai ?? (kindly ? 'support' : ['ranger', 'kindler', 'hexer', 'hourkeeper', 'invoker'].includes(jobId) ? 'steady' : 'charge'));
  u.charId = undefined;
  u.skills = s.skills ?? known.skills;
  u.passives = [...new Set([...(job(jobId).innate ?? []), ...support])];
  if (s.second) { u.second = s.second; u.secondSkills = train(s.second, lv, r).skills; }
  if (s.hp) { u.base = { ...u.base, hp: Math.round(u.base.hp * s.hp) }; u.hp = u.base.hp; }
  power(u, s.pw);
  u.boss = s.boss; u.named = s.named; u.undead = s.undead;
  if (s.undead) { u.weak = ['light', 'fire']; u.strong = ['dark']; }
  u.loot = s.loot;
  return u;
}

/** A hired hand. */
export function recruitChar(id: string, r: HasRng, level: number, jobId: string, f: Faction = 'penny'): Char {
  const look = randomLook(r, f);
  const c: Char = {
    id, name: randomName(r, !!look.fem), look, job: jobId, level, xp: 0, seed: [int(r, -5, 6), int(r, -3, 4), int(r, -5, 6) / 10, int(r, -5, 6) / 10],
    nerve: 45 + int(r, 0, 25), kindle: 42 + int(r, 0, 28), jp: { [jobId]: 60 }, jpTotal: { [jobId]: 60 }, known: [], eq: outfit(jobId, 1, r),
  };
  c.known.push(JOBS[jobId].abilities[0]);
  return c;
}
export { STYLES, SKIN, HAIR };
