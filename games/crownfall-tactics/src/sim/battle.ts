import { ability } from '../data/abilities';
import { ITEMS, item } from '../data/items';
import { job } from '../data/jobs';
import { STATUS } from '../data/statuses';
import {
  at, canStand, dirTo, dist, flank, heightAt, hostile, inside, jumpOf, moveTiles, passive, pathTo, sideOf, sight, status, terrAt, unitAt, walkable, type Side,
} from './map';
import { chance, next, pick } from './rng';
import { DX, DY, type Ability, type Battle, type BattleMap, type Clause, type Dir, type Eff, type Element, type Ev, type Goal, type Hazard, type Item, type Pending, type StatusId, type Terrain, type Unit } from './types';

export * from './map';

export interface Setup { map: BattleMap; units: Unit[]; goal: Goal; clause?: Clause; protect: string[]; seed: number; bag: Record<string, number>; marks: number; easy?: boolean; drops?: Battle['drops']; hazards?: Hazard[] }

export function createBattle(s: Setup): Battle {
  const b: Battle = {
    rng: s.seed, map: structuredClone(s.map), units: s.units, tick: 0, pending: [], nextId: 1, goal: s.goal, protect: s.protect, clause: s.clause,
    drops: s.drops ?? [], traps: [], bag: { ...s.bag }, marks: s.marks, found: [], chests: 0, fell: [], lost: [], easy: s.easy,
    ...(s.hazards?.length ? { hazards: structuredClone(s.hazards) } : {}),
  };
  // Nobody can be talked to once they are felled
  if (s.goal.t === 'parley') { const g = s.goal, u = b.units.find((q) => q.id === g.id); if (u) u.floor = Math.max(1, Math.round((u.base.hp * g.pct) / 200)); }
  // A little stagger, so the first round is not everyone at once.
  for (const u of b.units) u.ct = Math.min(95, 20 + next(b) * 40 + (u.team === 0 ? 14 : 0));
  return b;
}

export const unit = (b: Battle, id: string): Unit => {
  const u = b.units.find((x) => x.id === id);
  if (!u) throw new Error(`No unit ${id}`);
  return u;
};
export const alive = (u: Unit) => !u.gone && u.down === undefined;
export const round = (b: Battle) => Math.floor(b.tick / 12) + 1;
export const weaponOf = (u: Unit): Item | undefined => (u.eq.weapon ? ITEMS[u.eq.weapon] : undefined);
export const offWeapon = (u: Unit): Item | undefined => {
  const o = u.eq.off ? ITEMS[u.eq.off] : undefined;
  return o?.slot === 'weapon' ? o : undefined;
};
const human = (u: Unit) => u.look.body === 'human';

export const paOf = (u: Unit) => Math.max(1, u.base.pa + u.mod.pa);
export const maOf = (u: Unit) => Math.max(1, u.base.ma + u.mod.ma);
export function speedOf(u: Unit): number {
  const s = Math.max(3, u.base.sp + u.mod.sp);
  return s * (status(u, 'haste') ? 1.5 : 1) * (status(u, 'slow') ? 0.66 : 1);
}
export const mpCost = (u: Unit, a: Ability) => Math.ceil((a.mp ?? 0) * (passive(u, 'frugal') ? 0.5 : 1));
export const chargeOf = (u: Unit, a: Ability) => (a.charge ? Math.max(1, Math.round(a.charge * (passive(u, 'quicktongue') && !a.song ? 0.6 : 1))) : 0);

/** Damage of one plain hit with a weapon, before anything is taken away. */
export function weaponPower(u: Unit, w: Item | undefined): number {
  const pa = paOf(u), sp = u.base.sp + u.mod.sp;
  if (!w) {
    if (!human(u)) return pa * (3.3 + 0.36 * u.level);
    return passive(u, 'ironhands') ? pa * (3.7 + 0.33 * u.level) : pa * 1.6;
  }
  const wp = w.wp ?? 1;
  if (w.kind === 'knife') return ((pa + sp) / 2) * wp * 1.15;
  if (w.kind === 'bow') return ((pa + sp) / 2) * wp * 0.95;
  return pa * wp;
}
const trained = (u: Unit) => 1.5 + 0.12 * (u.level - 1);

// ---------------------------------------------------------------- where things reach

export function rangeOf(u: Unit, a: Ability): [number, number] {
  if (a.range !== 'weapon') return a.range;
  return weaponOf(u)?.range ?? [1, 1];
}

/** Could `u`, standing at (fx, fy), aim `a` at (x, y)? */
export function reaches(b: Battle, u: Unit, a: Ability, fx: number, fy: number, x: number, y: number): boolean {
  const m = b.map;
  if (!inside(m, x, y) || terrAt(m, x, y) === 'void') return false;
  const d = dist(fx, fy, x, y);
  let [lo, hi] = rangeOf(u, a);
  const h = heightAt(m, fx, fy), ht = heightAt(m, x, y);
  const w = a.range === 'weapon' ? weaponOf(u) : undefined;
  if (w?.kind === 'bow') hi += Math.max(0, Math.min(3, Math.floor((h - ht) / 2)));
  if (d < lo || d > hi) return false;
  const vert = a.vert ?? (a.range === 'weapon' && (!w || !['bow', 'crossbow'].includes(w.kind as string)) ? 3 + (w?.kind === 'spear' ? 1 : 0) : undefined);
  if (vert !== undefined && Math.abs(h - ht) > vert) return false;
  if ((a.direct || w?.kind === 'crossbow') && !sight(m, fx, fy, x, y)) return false;
  // Spears and lines reach only along a row or column.
  if ((w?.kind === 'spear' || a.area?.shape === 'line' || a.area?.shape === 'front' || a.id === 'shockwave') && fx !== x && fy !== y) return false;
  return true;
}

/** Tiles covered when `a` is aimed at (x, y) from (fx, fy). */
export function areaTiles(b: Battle, a: Ability, fx: number, fy: number, x: number, y: number): { x: number; y: number }[] {
  const m = b.map;
  const s = a.area;
  if (!s) return [{ x, y }];
  const out: { x: number; y: number }[] = [];
  const base = heightAt(m, x, y);
  const push = (px: number, py: number, from = base) => {
    if (!inside(m, px, py) || terrAt(m, px, py) === 'void') return;
    if (s.vert !== undefined && Math.abs(heightAt(m, px, py) - from) > s.vert) return;
    out.push({ x: px, y: py });
  };
  if (s.shape === 'allies' || s.shape === 'foes') return [{ x, y }];
  if (s.shape === 'line') {
    const d = dirTo(fx, fy, x, y);
    for (let i = 1; i <= s.r; i++) push(fx + DX[d] * i, fy + DY[d] * i, heightAt(m, fx, fy));
    return out;
  }
  if (s.shape === 'front') {
    const d = dirTo(fx, fy, x, y);
    const cx = fx + DX[d], cy = fy + DY[d];
    for (let i = -s.r; i <= s.r; i++) push(cx + DY[d] * i, cy + DX[d] * i, heightAt(m, fx, fy));
    return out;
  }
  for (let dy = -s.r; dy <= s.r; dy++) for (let dx = -s.r; dx <= s.r; dx++) {
    if (Math.abs(dx) + Math.abs(dy) > s.r) continue;
    if (s.shape === 'ring' && !dx && !dy) continue;
    push(x + dx, y + dy);
  }
  return out;
}

const harmful = (a: Ability) => a.who === 'foe';

/** Everyone an ability would touch, given where the caster stands. */
export function targetsAt(b: Battle, u: Unit, a: Ability, fx: number, fy: number, x: number, y: number): Unit[] {
  const shape = a.area?.shape;
  if (a.who === 'tile') return [];
  if (shape === 'allies' || shape === 'foes') return b.units.filter((t) => alive(t) && !t.aloft && hostile(u, t) === (shape === 'foes'));
  const tiles = areaTiles(b, a, fx, fy, x, y);
  const out: Unit[] = [];
  for (const t of b.units) {
    if (t.gone || t.aloft) continue;
    const tx = t === u ? fx : t.x, ty = t === u ? fy : t.y;
    if (!tiles.some((p) => p.x === tx && p.y === ty)) continue;
    if (a.who === 'fallen') { if (t.down !== undefined && !hostile(u, t)) out.push(t); continue; }
    if (t.down !== undefined) continue;
    if (a.who === 'self' && t !== u) continue;
    if (a.spare && harmful(a) && !hostile(u, t)) continue;
    if (a.spare && a.who === 'ally' && hostile(u, t)) continue;
    if (harmful(a) && !a.area && t === u) continue;
    out.push(t);
  }
  return out;
}

export type Why = string | null;
/** Why an ability cannot be used at all right now, or null if it can. */
export function blockedBy(b: Battle, u: Unit, a: Ability): Why {
  if (u.acted) return 'Already acted';
  if (status(u, 'daze')) return 'Dazed';
  if (a.spell && status(u, 'silence')) return 'Silenced';
  if (mpCost(u, a) > u.mp) return 'Not enough MP';
  if (a.item && u.team === 0 && !(b.bag[a.item] > 0)) return 'None left';
  if (a.marks && u.team === 0 && b.marks < a.marks) return 'Not enough marks';
  if (a.special === 'blink' && status(u, 'root')) return 'Rooted';
  return null;
}

/** Can `u` pick (x, y) as the aim for `a`? Units matter only for single-target abilities. */
export function validAim(b: Battle, u: Unit, a: Ability, fx: number, fy: number, x: number, y: number): boolean {
  if (!reaches(b, u, a, fx, fy, x, y)) return false;
  if (a.special === 'blink') return canStand(b, x, y, u);
  if (a.special === 'heave' || a.special === 'sink') return b.map.block[at(b.map, x, y)] === 0;
  if (a.special === 'snare') return canStand(b, x, y, u) && !b.traps.some((t) => t.x === x && t.y === y);
  if (a.who === 'tile') return true;
  if (a.special === 'vault') return true;
  if (a.area) return true;
  const t = unitAt(b, x, y) ?? (x === fx && y === fy ? u : undefined);
  if (!t) return false;
  if (a.who === 'self') return t === u;
  if (a.who === 'fallen') return t.down !== undefined && !hostile(u, t);
  if (t.down !== undefined) return false;
  if (t !== u && status(t, 'veil') && hostile(u, t)) return false;
  if (harmful(a)) {
    if (t === u) return false;
    const by = u.st.find((s) => s.id === 'taunt')?.by;
    if (by && hostile(u, t) && t.id !== by && alive(unit(b, by))) return false;
  }
  return true;
}

// ---------------------------------------------------------------- working out what would happen

export interface Outcome {
  u: Unit;
  /** Percent chance the main effect lands. */
  hit: number;
  /** Total damage if every blow lands. */
  dmg: number;
  times: number;
  el?: Element;
  heal: number;
  mp: number;
  ko: boolean;
  raise: number;
  st: { id: StatusId; chance: number }[];
  notes: string[];
  side: Side;
  /** Reaction that might answer, and its percent chance. */
  react?: { name: string; chance: number };
  special?: number; // steal, hire or kill chance
}

export function evasion(t: Unit, side: Side): number {
  if (status(t, 'sleep') || status(t, 'stop')) return 0;
  const ev = side === 'front' ? t.base.ev : side === 'side' ? t.base.ev / 2 : 0;
  const sh = side === 'front' ? t.base.shield : side === 'side' ? t.base.shield / 2 : 0;
  return 100 * (1 - (1 - ev / 100) * (1 - sh / 100) * (1 - t.base.cloak / 100));
}

const kindleF = (u: Unit, t: Unit) => ((50 + u.kindle) / 100) * ((50 + t.kindle) / 100);

function elementF(b: Battle, u: Unit, t: Unit, el: Element | undefined, notes: string[]): number {
  if (!el) return 1;
  let f = 1;
  const g = (Object.values(t.eq) as string[]).map((i) => ITEMS[i]).filter(Boolean);
  if (t.weak?.includes(el)) { f *= 1.5; notes.push(`Weak to ${el}`); }
  if (t.strong?.includes(el) || g.some((i) => i.resist?.includes(el))) { f *= 0.5; notes.push(`Resists ${el}`); }
  if ((Object.values(u.eq) as string[]).some((i) => ITEMS[i]?.boost?.includes(el))) f *= 1.25;
  const wet = terrAt(b.map, t.x, t.y) === 'water' || terrAt(b.map, t.x, t.y) === 'marsh';
  if (b.map.rain) { if (el === 'storm') { f *= 1.25; notes.push('Rain +25%'); } if (el === 'fire') { f *= 0.75; notes.push('Rain -25%'); } }
  if (el === 'storm' && wet) { f *= 1.25; notes.push('Wet +25%'); }
  return f;
}

/** Terrain under the caster decides what Call the Ground does. */
export function groundKind(t: Terrain): { el: Element; st: StatusId; chance: number; name: string } {
  switch (t) {
    case 'grass': case 'moss': case 'crop': return { el: 'stone', st: 'root', chance: 45, name: 'Roots' };
    case 'water': case 'deep': return { el: 'frost', st: 'slow', chance: 50, name: 'Undertow' };
    case 'marsh': return { el: 'stone', st: 'poison', chance: 55, name: 'Mire' };
    case 'snow': case 'ice': return { el: 'frost', st: 'slow', chance: 50, name: 'White Wind' };
    case 'sand': case 'ash': return { el: 'stone', st: 'blind', chance: 50, name: 'Grit Storm' };
    case 'wood': case 'roof': case 'carpet': return { el: 'fire', st: 'burn', chance: 45, name: 'Kindling' };
    case 'lava': return { el: 'fire', st: 'burn', chance: 80, name: 'Slag' };
    default: return { el: 'stone', st: 'daze', chance: 22, name: 'Falling Stone' };
  }
}

export interface AssessOpts { x?: number; y?: number; w?: Item; charged?: boolean; quick?: boolean; side?: Side }

/** Exactly what `a` from `u` would do to `t`. The preview, the AI and the real thing all use this. */
export function assess(b: Battle, u: Unit, a: Ability, t: Unit, o: AssessOpts = {}): Outcome {
  const x = o.x ?? u.x, y = o.y ?? u.y;
  const notes: string[] = [];
  let side = o.side ?? flank(t, x, y);
  const directed = a.hit === 'phys' && !a.area;
  const usesWeapon = a.eff.some((e) => e.t === 'dmg' && e.k === 'weapon');
  const w = o.w ?? weaponOf(u);
  const out: Outcome = { u: t, hit: 100, dmg: 0, times: 1, heal: 0, mp: 0, ko: false, raise: 0, st: [], notes, side };

  if (a.special === 'behind' && !o.side) {
    const bx = t.x - DX[t.dir], by = t.y - DY[t.dir];
    if (canStand(b, bx, by, u) || (bx === x && by === y)) side = out.side = 'back';
  }
  // ---- to hit
  if (a.hit === 'phys') {
    let h = 100 + (usesWeapon ? w?.hit ?? 0 : 0);
    if (!passive(u, 'hawkeye')) h *= 1 - evasion(t, side) / 100;
    if (status(u, 'blind')) h *= 0.5;
    out.hit = h;
  } else if (typeof a.hit === 'number') {
    let h = a.hit;
    if (hostile(u, t)) {
      h += side === 'back' ? 10 : side === 'side' ? 5 : 0;
      if (passive(u, 'light') && a.eff.some((e) => e.t === 'steal')) h += 25;
      if (status(u, 'blind') && a.anim !== 'point') h *= 0.5;
      if (status(t, 'sleep') || status(t, 'stop')) h = 100;
    }
    out.hit = h;
  }
  out.hit = Math.max(3, Math.min(100, Math.round(out.hit)));

  // ---- shared physical modifiers
  let physF = 1;
  const heightF = () => {
    const dh = heightAt(b.map, x, y) - heightAt(b.map, t.x, t.y);
    const f = Math.max(-0.2, Math.min(0.3, dh * 0.05));
    if (f && a.special !== 'vault') { notes.push(`Height ${f > 0 ? '+' : '-'}${Math.round(Math.abs(f) * 100)}%`); return 1 + f; }
    return 1;
  };
  const physical = () => {
    if (physF !== 1) return physF;
    let f = 1;
    if (directed || a.special === 'behind') {
      if (side === 'back') { f *= 1.3; notes.push('Back +30%'); } else if (side === 'side') { f *= 1.1; notes.push('Side +10%'); }
    }
    if (a.hit !== 'sure' || a.special === 'dash') f *= heightF();
    if (passive(u, 'heavyhand')) f *= 1.2;
    if (status(u, 'fury')) f *= 1.25;
    if (usesWeapon && passive(u, 'grip') && w && !u.eq.off && ['sword', 'axe', 'spear'].includes(w.kind as string)) f *= 1.4;
    if (b.units.some((n) => n !== u && alive(n) && !hostile(n, u) && passive(n, 'drill') && dist(n.x, n.y, x, y) === 1)) f *= 1.1;
    const pal = friendBy(b, u, x, y);
    if (pal) { f *= 1.1; notes.push(`With ${pal.name.split(' ')[0]} +10%`); }
    if (status(t, 'guard')) { f *= 0.67; notes.push('Guard'); }
    if (passive(t, 'thickhide')) f *= 0.83;
    if (b.pending.some((p) => p.unit === t.id && !ability(p.ability).song)) { f *= 1.25; notes.push('Casting +25%'); }
    return (physF = f);
  };
  let rawLeft = t.hp;
  const magical = () => { const pal = friendBy(b, u, x, y); if (!pal) return 1; notes.push(`With ${pal.name.split(' ')[0]} +10%`); return 1.1; };
  for (const e of a.eff) {
    if (e.t === 'dmg') {
      let n = 0;
      let el = e.el;
      if (e.k === 'weapon') {
        el ??= w?.element;
        n = weaponPower(u, w) * e.pow * physical();
      } else if (e.k === 'phys') {
        if (a.special === 'ground') el = groundKind(terrAt(b.map, x, y)).el;
        n = paOf(u) * e.pow * trained(u) * physical();
      } else if (e.k === 'magic') {
        n = maOf(u) * e.pow * kindleF(u, t) * (passive(u, 'stoke') ? 1.2 : 1) * (status(t, 'ward') ? 0.67 : 1) * (passive(t, 'habit') ? 0.8 : 1) * magical();
        if (status(t, 'ward')) notes.push('Ward');
      } else if (e.k === 'pct') n = (t.hp * e.pow * (t.boss ? 0.35 : 1)) / 100;
      else if (e.k === 'missing') n = (u.base.hp - u.hp) * e.pow;
      if (e.execute && t.hp < t.base.hp / 2) { n *= 1 + e.execute; notes.push('Below half: doubled'); }
      n *= elementF(b, u, t, el, notes);
      if (status(t, 'exposed')) { n *= 1.25; notes.push('Exposed +25%'); }
      if (b.easy && u.team === 1) n *= 0.75;
      n = Math.max(1, Math.round(n));
      if (e.times) { out.times = e.times; n *= e.times; }
      out.el ??= el;
      out.dmg += n;
      rawLeft -= n;
    } else if (e.t === 'heal') {
      let n = 0;
      if (e.k === 'magic') {
        const boost = (Object.values(u.eq) as string[]).reduce((s, i) => s + (ITEMS[i]?.heal ?? 0), 0);
        n = maOf(u) * e.pow * kindleF(u, t) * (1 + boost / 100);
      } else if (e.k === 'fixed') n = e.pow * (passive(u, 'steadyhand') ? 1.5 : 1);
      else n = (t.base.hp * e.pow) / 100;
      if (t.undead) { out.dmg += Math.round(n); rawLeft -= n; notes.push('The dead burn'); } else out.heal += Math.round(n);
    } else if (e.t === 'mp') out.mp += e.drain ? -Math.min(t.mp, e.pow) : e.pow;
    else if (e.t === 'raise') { if (t.undead) { out.dmg += 9999; rawLeft = 0; } else out.raise = e.pct; }
    else if (e.t === 'status') {
      if (immune(t, e.id)) { notes.push(`Immune to ${STATUS[e.id].name}`); continue; }
      let c = e.chance;
      if (a.hit === 'magic') c = Math.min(100, c * Math.sqrt(kindleF(u, t)));
      if (t.boss && ['stop', 'sleep', 'charm', 'doom', 'daze', 'taunt'].includes(e.id)) c *= 0.4;
      out.st.push({ id: e.id, chance: Math.round(c) });
    } else if (e.t === 'push') {
      if (o.quick || !hostile(u, t) || !shoveable(t)) continue;
      const p = pushPath(b, t, e.n, dirTo(x, y, t.x, t.y));
      if (p.into) notes.push(`${PLUNGE[p.into].say}${falls(t, p.into) ? ', for good' : `, ${plungeDamage(t, p.into)} more`}`); else if (p.fall) notes.push(`Falls, ${p.fall} more`);
    } else if (e.t === 'steal') { out.special = out.hit; } else if (e.t === 'kill') { if (!t.boss && !t.named) out.st.push({ id: 'doom', chance: 0 }), (out.special = e.chance); else notes.push('Too tough to fell outright'); } else if (e.t === 'hire') {
      const can = human(t) && !t.boss && !t.named && !t.undead && t.team !== 0;
      out.hit = can ? Math.max(5, Math.min(90, Math.round(18 + 70 * (1 - t.hp / t.base.hp) + (u.level - t.level) * 3 - (t.nerve - 50) * 0.4))) : 0;
      if (!can) notes.push('Will not be bought');
    }
  }
  if (a.special === 'ground') { const g = groundKind(terrAt(b.map, x, y)); if (!immune(t, g.st)) out.st.push({ id: g.st, chance: g.chance }); }
  out.st = out.st.filter((s) => s.chance > 0);
  // A second blade
  if (a.id === 'attack' && offWeapon(u) && !o.w) {
    const second = assess(b, u, a, t, { ...o, w: offWeapon(u), quick: true });
    out.dmg += Math.round(second.dmg * 0.6);
    out.times = 2;
  }
  if (a.special === 'follow') {
    const n = helpers(b, u, t).length;
    if (n) notes.push(`${n} ${n === 1 ? 'ally joins' : 'allies join'} in`);
  }
  out.ko = out.dmg >= t.hp;
  void rawLeft;
  if (!o.quick && hostile(u, t) && (out.dmg || out.st.length) && !status(t, 'sleep') && !status(t, 'stop')) out.react = likelyReaction(b, u, a, t, out, x, y);
  return out;
}

function likelyReaction(_b: Battle, _u: Unit, a: Ability, t: Unit, o: Outcome, x: number, y: number): Outcome['react'] {
  const d = dist(x, y, t.x, t.y);
  const ph = a.hit === 'phys' || a.anim === 'punch' || a.anim === 'bite';
  const ok: Record<string, boolean> = {
    counter: ph && d === 1 && !o.ko, parry: ph && o.side !== 'back', catch: ph && a.eff.some((e) => e.t === 'dmg' && e.k === 'weapon'), first: ph && d === 1,
    returnfire: d > 1 && !o.ko, setspear: d <= 2 && !o.ko, soothe: o.dmg > 0 && human(_u), covenant: o.dmg > 0 && t.mp > 0, groundecho: d <= 5 && !o.ko,
  };
  for (const p of t.passives) if (ok[p]) return { name: REACT_NAME[p], chance: t.nerve };
  return undefined;
}
const REACT_NAME: Record<string, string> = {
  counter: 'Hit Back', parry: 'Parry', catch: 'Catch the Blade', first: 'First Strike', returnfire: 'Return Fire', setspear: 'Set Spear', soothe: 'Silver Tongue',
  covenant: 'Covenant', groundecho: 'Answering Ground', autosalve: 'Reach for the Salve', drink: 'Drink the Spark', embers: 'Embers Within', slip: 'Slip Away',
  second: 'Slip a Second', spite: 'Spite', grit: 'Grit',
};

export function immune(t: Unit, id: StatusId): boolean {
  if (t.eq && (Object.values(t.eq) as string[]).some((i) => ITEMS[i]?.immune?.includes(id))) return true;
  if (passive(t, 'hollow') && ['sleep', 'fury', 'charm', 'silence'].includes(id)) return true;
  if (t.undead && ['sleep', 'poison', 'bleed', 'charm'].includes(id)) return true;
  if (t.look.body === 'wisp' && ['root', 'bleed', 'poison', 'burn'].includes(id)) return true;
  return t.look.body === 'saint' && ['stop', 'sleep', 'charm', 'root'].includes(id);
}

/** Someone this one is close to, standing at their shoulder. */
function friendBy(b: Battle, u: Unit, x: number, y: number): Unit | undefined {
  if (!u.bonds?.length) return undefined;
  return b.units.find((n) => n !== u && u.bonds!.includes(n.id) && alive(n) && !n.aloft && !hostile(n, u) && dist(n.x, n.y, x, y) === 1);
}

/** Allies who would join in on Follow My Lead. */
function helpers(b: Battle, u: Unit, t: Unit): Unit[] {
  const atk = ability('attack');
  return b.units.filter((n) => n !== u && alive(n) && !n.aloft && !hostile(n, u) && !status(n, 'daze') && !status(n, 'sleep') && !status(n, 'stop') && reaches(b, n, atk, n.x, n.y, t.x, t.y));
}

// ---------------------------------------------------------------- making it happen

function setStatus(b: Battle, t: Unit, id: StatusId, ev: Ev[], turns?: number, by?: string): boolean {
  if (immune(t, id) || !alive(t)) return false;
  const s = STATUS[id];
  const cancels: Partial<Record<StatusId, StatusId[]>> = { haste: ['slow'], slow: ['haste'], regen: ['poison'], fury: ['sleep', 'charm'], sleep: ['fury'] };
  for (const c of cancels[id] ?? []) if (status(t, c)) { clear(t, c, ev); if (id === 'haste' || id === 'slow') return true; }
  const old = t.st.find((x) => x.id === id);
  const left = (turns ?? s.turns) + (b.active === t.id ? 1 : 0);
  if (old) { old.left = Math.max(old.left, left); old.by = by ?? old.by; } else t.st.push({ id, left, by });
  if (['sleep', 'stop', 'daze', 'charm', 'silence'].includes(id)) interrupt(b, t, ev, id === 'silence');
  ev.push({ t: 'status', u: t.id, id, on: true });
  return true;
}
function clear(t: Unit, id: StatusId, ev: Ev[]): void {
  if (!status(t, id)) return;
  t.st = t.st.filter((s) => s.id !== id);
  ev.push({ t: 'status', u: t.id, id, on: false });
}
function interrupt(b: Battle, t: Unit, ev: Ev[], spellsOnly = false): void {
  const p = b.pending.find((q) => q.unit === t.id);
  if (!p || t.aloft || (spellsOnly && !ability(p.ability).spell)) return;
  b.pending = b.pending.filter((q) => q !== p);
  ev.push({ t: 'fizzle', u: t.id, why: ability(p.ability).song ? 'The song breaks off' : 'Broken off' });
}

function hurt(b: Battle, t: Unit, n: number, ev: Ev[], by?: Unit, extra: Partial<Extract<Ev, { t: 'dmg' }>> = {}): void {
  if (!alive(t)) return;
  if (t.floor) n = Math.min(n, Math.max(0, t.hp - t.floor));
  t.hp = Math.max(0, t.hp - n);
  const ko = t.hp === 0;
  ev.push({ t: 'dmg', u: t.id, by: by?.id, n, ko, ...extra });
  for (const s of ['sleep', 'veil', 'charm'] as StatusId[]) clear(t, s, ev);
  if (!ko) return;
  interrupt(b, t, ev);
  const rise = status(t, 'rise');
  if (t.boss && t.loot && t.team !== 0 && !rise) { b.found.push(t.loot); ev.push({ t: 'take', u: t.id, kind: 'item', label: item(t.loot).name }); t.loot = undefined; }
  t.st = rise ? [{ id: 'rise', left: 99 }] : [];
  t.down = 3;
  t.ct = 0;
  t.mod = { pa: 0, ma: 0, sp: 0 };
  if (t.team === 0 && !b.fell.includes(t.id)) b.fell.push(t.id);
  if (by && by !== t) { by.kills++; by.jpGain += 8; }
  if (t.look.body !== 'human' && t.team !== 0 && !t.boss && !rise) remove(b, t, ev);
}

function remove(b: Battle, t: Unit, ev: Ev[]): void {
  t.gone = true;
  let kind: 'satchel' | 'ember' | 'carried' | 'none' = 'none';
  if (t.team === 0) {
    kind = t.named || b.easy ? 'carried' : 'satchel';
    b.lost.push(t.id);
  } else if (t.boss || t.team === 2) kind = 'carried';
  else kind = next(b) < 0.62 ? 'satchel' : 'ember';
  if (kind === 'satchel' || kind === 'ember') {
    const loot = t.loot ?? (Object.values(t.eq) as string[]).find((i) => next(b) < 0.3 && ITEMS[i]);
    b.drops.push({ x: t.x, y: t.y, kind, ...(kind === 'satchel' ? (loot && t.team !== 0 ? { item: loot } : { marks: 30 + t.level * 12 }) : {}) });
  }
  ev.push({ t: 'gone', u: t.id, kind });
}

const fallDamage = (t: Unit, drop: number) => (drop > 3 && !passive(t, 'jump4') && t.look.body !== 'harpy' && t.look.body !== 'wisp' ? Math.round((t.base.hp * 8 * (drop - 3)) / 100) : 0);

export type Plunge = 'deep' | 'lava' | 'void';
const PLUNGE: Record<Plunge, { pct: number; say: string; shout: string; st?: StatusId }> = {
  deep: { pct: 30, say: 'Into the water', shout: 'Splash', st: 'slow' },
  lava: { pct: 45, say: 'Into the metal', shout: 'Into the metal', st: 'burn' },
  void: { pct: 35, say: 'Over the edge', shout: 'Over the edge' },
};
const shoveable = (t: Unit) => alive(t) && !t.aloft && !passive(t, 'surefoot') && t.look.body !== 'saint' && t.look.body !== 'ismene';
/** Common foes do not climb back up a cliff. Everybody else catches hold of something. */
const falls = (t: Unit, k: Plunge) => k === 'void' && t.team !== 0 && t.team !== 2 && !t.boss && !t.named;
const plungeDamage = (t: Unit, k: Plunge) => Math.max(1, Math.round((t.base.hp * PLUNGE[k].pct * (t.boss ? 0.5 : 1)) / 100));

/** Where a shove would leave someone, and what it would send them into. */
/** How bad a shove would be, in health, for whoever is choosing where to shove. */
export function pushHarm(b: Battle, t: Unit, n: number, dir: Dir): number {
  if (!shoveable(t)) return 0;
  const p = pushPath(b, t, n, dir);
  return p.into ? (falls(t, p.into) ? t.hp : plungeDamage(t, p.into)) : p.fall;
}

export function pushPath(b: Battle, t: Unit, n: number, dir: Dir): { x: number; y: number; fall: number; into?: Plunge } {
  let fall = 0;
  let { x, y } = t;
  const fly = t.look.body === 'harpy' || t.look.body === 'wisp';
  for (let i = 0; i < n; i++) {
    const nx = x + DX[dir], ny = y + DY[dir];
    if (!inside(b.map, nx, ny)) break;
    const dh = heightAt(b.map, x, y) - heightAt(b.map, nx, ny);
    if (!canStand(b, nx, ny, t)) {
      const k = terrAt(b.map, nx, ny);
      if (!fly && (k === 'deep' || k === 'lava' || k === 'void') && !b.map.block[at(b.map, nx, ny)] && !unitAt(b, nx, ny) && dh >= -1) return { x: nx, y: ny, fall, into: k };
      break;
    }
    if (dh < -1) break;
    fall += fallDamage(t, dh);
    x = nx; y = ny;
    if (dh > 3) break;
  }
  return { x, y, fall };
}

function shove(b: Battle, by: Unit | undefined, t: Unit, n: number, dir: Dir, ev: Ev[]): void {
  if (!shoveable(t)) return;
  const p = pushPath(b, t, n, dir);
  if (p.into) { plunge(b, by, t, p.into, p.x, p.y, ev); return; }
  if (p.x === t.x && p.y === t.y) return;
  t.x = p.x; t.y = p.y;
  ev.push({ t: 'push', u: t.id, x: p.x, y: p.y, fall: p.fall });
  if (p.fall) hurt(b, t, p.fall, ev, by);
  spring(b, t, ev);
}

/** Into the river, the metal, or thin air. */
function plunge(b: Battle, by: Unit | undefined, t: Unit, k: Plunge, x: number, y: number, ev: Ev[]): void {
  const q = PLUNGE[k];
  ev.push({ t: 'push', u: t.id, x, y, fall: plungeDamage(t, k) }, { t: 'text', u: t.id, s: q.shout });
  interrupt(b, t, ev);
  if (falls(t, k)) {
    ev.push({ t: 'dmg', u: t.id, by: by?.id, n: t.hp, ko: true });
    t.hp = 0; t.down = 0; t.gone = true; t.st = [];
    if (by && by !== t) { by.kills++; by.jpGain += 8; }
    ev.push({ t: 'gone', u: t.id, kind: 'none' });
    return;
  }
  const out = nearestFree(b, { x, y });
  t.x = out.x; t.y = out.y;
  ev.push({ t: 'push', u: t.id, x: out.x, y: out.y, fall: 0 });
  hurt(b, t, plungeDamage(t, k), ev, by);
  if (q.st && alive(t)) setStatus(b, t, q.st, ev, 2, by?.id);
}

// ---------------------------------------------------------------- tides, slides and furnaces

export const hazardTiles = (h: Hazard): [number, number][] => h.sets[h.i % h.sets.length] ?? [];

/** Warn a round ahead, then land. */
function weather(b: Battle, ev: Ev[]): void {
  if (!b.hazards) return;
  const r = round(b);
  for (const h of [...b.hazards]) {
    if (!h.warned && r >= h.next - 1) { h.warned = true; ev.push({ t: 'hazard', id: h.id, phase: 'warn', text: h.warn, tiles: hazardTiles(h) }); }
    if (r < h.next) continue;
    const tiles = hazardTiles(h);
    ev.push({ t: 'hazard', id: h.id, phase: 'hit', text: h.name, tiles });
    const caught = b.units.filter((t) => !t.gone && !t.aloft && t.team !== h.spare && tiles.some(([x, y]) => x === t.x && y === t.y));
    const low = h.terr === 'deep' ? Math.max(0, Math.min(...tiles.map(([x, y]) => b.map.height[at(b.map, x, y)])) - 2) : 0;
    if (h.terr) for (const [x, y] of tiles) {
      const i = at(b.map, x, y);
      b.map.terr[i] = h.terr;
      if (h.terr === 'deep') b.map.height[i] = low;
    }
    if (h.terr) {
      // One event redraws the board
      ev.push({ t: 'terrain', x: tiles[0][0], y: tiles[0][1] });
      for (const d of [...b.drops]) if (!walkable(b.map, d.x, d.y)) { const f = nearestFree(b, d); d.x = f.x; d.y = f.y; }
    }
    for (const t of caught) {
      const flies = t.look.body === 'harpy' || t.look.body === 'wisp';
      if (h.kind !== 'beam' && flies) continue;
      if (!walkable(b.map, t.x, t.y, t)) { const f = nearestFree(b, t); t.x = f.x; t.y = f.y; ev.push({ t: 'push', u: t.id, x: f.x, y: f.y, fall: 0 }); }
      if (!alive(t)) continue;
      hurt(b, t, Math.max(1, Math.round((t.base.hp * h.pct * (t.boss ? 0.5 : 1)) / 100)), ev);
      if (h.st && alive(t)) setStatus(b, t, h.st, ev);
      if (h.push && h.dir !== undefined) shove(b, undefined, t, h.push, h.dir, ev);
    }
    h.i++; h.warned = false; h.next = r + h.every;
    if (h.once && h.i >= h.sets.length) b.hazards = b.hazards.filter((q) => q !== h);
  }
  checkOver(b, ev);
}

/** Traps go off. */
function spring(b: Battle, u: Unit, ev: Ev[]): boolean {
  const k = b.traps.findIndex((t) => t.x === u.x && t.y === u.y && (t.team === 2 ? 0 : t.team) !== sideOf(u));
  if (k < 0 || !alive(u) || u.look.body === 'wisp' || u.look.body === 'harpy') return false;
  const by = b.units.find((q) => q.id === b.traps[k].by);
  b.traps.splice(k, 1);
  ev.push({ t: 'text', u: u.id, s: 'Snared!' });
  hurt(b, u, Math.round(by ? paOf(by) * 1.8 * trained(by) : u.base.hp * 0.15), ev, by);
  if (alive(u)) setStatus(b, u, 'root', ev, 2, by?.id);
  return true;
}

function collect(b: Battle, u: Unit, ev: Ev[]): void {
  if (u.team !== 0 || !alive(u)) return;
  for (const d of b.drops.filter((q) => q.x === u.x && q.y === u.y)) {
    if (d.kind === 'ember') { u.hp = u.base.hp; u.mp = u.base.mp; ev.push({ t: 'take', u: u.id, kind: 'ember', label: 'An ember: fully restored' }); } else {
      if (d.kind === 'chest') b.chests++;
      if (d.item) {
        if (item(d.item).slot === 'use') b.bag[d.item] = (b.bag[d.item] ?? 0) + 1; else b.found.push(d.item);
        ev.push({ t: 'take', u: u.id, kind: d.kind, label: item(d.item).name });
      }
      if (d.marks) { const m = Math.round(d.marks * (passive(u, 'light') ? 1.6 : 1)); b.marks += m; ev.push({ t: 'take', u: u.id, kind: d.kind, label: `${m} marks` }); }
    }
  }
  b.drops = b.drops.filter((q) => q.x !== u.x || q.y !== u.y);
}

export function moveUnit(b: Battle, u: Unit, x: number, y: number): Ev[] {
  const ev: Ev[] = [];
  const r = moveTiles(b, u);
  if (!r.tiles.includes(at(b.map, x, y))) return ev;
  u.from = { x: u.x, y: u.y, dir: u.dir };
  const blink = passive(u, 'blinker');
  let path = blink ? [{ x, y }] : pathTo(b, u, r, x, y);
  // Stop at the first snare
  const k = path.findIndex((p) => b.traps.some((t) => t.x === p.x && t.y === p.y && (t.team === 2 ? 0 : t.team) !== sideOf(u)));
  if (k >= 0 && !unitAt(b, path[k].x, path[k].y)) path = path.slice(0, k + 1);
  if (!path.length) return ev;
  const last = path[path.length - 1];
  const prev = path.length > 1 ? path[path.length - 2] : u.from;
  u.dir = dirTo(prev.x, prev.y, last.x, last.y);
  u.x = last.x; u.y = last.y;
  u.moved = true;
  ev.push({ t: 'move', u: u.id, path, blink });
  if (spring(b, u, ev)) { u.from = undefined; checkOver(b, ev); }
  return ev;
}
export const canUndo = (u: Unit) => !!u.from && !!u.moved && !u.acted;
export function undoMove(u: Unit): void {
  if (!u.from) return;
  u.x = u.from.x; u.y = u.from.y; u.dir = u.from.dir;
  u.moved = false; u.from = undefined;
}

/** The spot beside a target that a leap or dash should end on. */
export function besideTile(b: Battle, u: Unit, t: { x: number; y: number }, fx: number, fy: number, back?: Dir): { x: number; y: number } | null {
  if (back !== undefined) {
    const bx = t.x - DX[back], by = t.y - DY[back];
    if ((bx === u.x && by === u.y) || canStand(b, bx, by, u)) return { x: bx, y: by };
  }
  let best: { x: number; y: number } | null = null, bd = Infinity;
  for (let d = 0; d < 4; d++) {
    const x = t.x + DX[d], y = t.y + DY[d];
    if (!((x === u.x && y === u.y) || canStand(b, x, y, u))) continue;
    if (Math.abs(heightAt(b.map, x, y) - heightAt(b.map, t.x, t.y)) > 4) continue;
    const q = dist(x, y, fx, fy);
    if (q < bd) { bd = q; best = { x, y }; }
  }
  return best;
}

/** Use an ability now, or start charging it. */
export function useAbility(b: Battle, u: Unit, id: string, x: number, y: number): Ev[] {
  const a = ability(id);
  const ev: Ev[] = [];
  if (blockedBy(b, u, a) || !validAim(b, u, a, u.x, u.y, x, y)) return ev;
  collect(b, u, ev);
  u.from = undefined;
  u.acted = true;
  if (x !== u.x || y !== u.y) u.dir = dirTo(u.x, u.y, x, y);
  u.mp -= mpCost(u, a);
  if (a.item && u.team === 0) b.bag[a.item]--;
  if (a.marks && u.team === 0) b.marks -= a.marks;
  interrupt(b, u, ev);
  const ticks = chargeOf(u, a);
  if (ticks) {
    const t = a.area && a.area.shape !== 'diamond' ? undefined : unitAt(b, x, y);
    b.pending.push({ id: b.nextId++, unit: u.id, ability: id, x, y, target: t?.id, left: ticks });
    if (a.special === 'vault') u.aloft = true;
    ev.push({ t: 'charge', u: u.id, ability: id, ticks });
    gain(b, u, 0, ev);
    return ev;
  }
  resolve(b, u, a, x, y, ev);
  checkOver(b, ev);
  return ev;
}

function gain(b: Battle, u: Unit, foeLevel: number, ev: Ev[]): void {
  if (u.team !== 0) return;
  const jp = Math.round((16 + Math.floor(u.level / 3)) * (passive(u, 'study') ? 1.5 : 1));
  const xp = foeLevel ? Math.max(3, Math.min(35, 12 + (foeLevel - u.level) * 2)) : 8;
  u.jpGain += jp; u.xpGain += xp;
  ev.push({ t: 'gain', u: u.id, xp, jp });
  void b;
}

function resolve(b: Battle, u: Unit, a: Ability, x: number, y: number, ev: Ev[], charged = false): void {
  ev.push({ t: 'use', u: u.id, ability: a.id, x, y, charged });
  if (a.who === 'foe' && status(u, 'veil')) clear(u, 'veil', ev);
  const fx = u.x, fy = u.y;
  let forced: Side | undefined;
  switch (a.special) {
    case 'blink': u.x = x; u.y = y; ev.push({ t: 'move', u: u.id, path: [{ x, y }], blink: true }); spring(b, u, ev); if (!charged) gain(b, u, 0, ev); return;
    case 'snare': b.traps.push({ x, y, team: u.team, by: u.id }); gain(b, u, 0, ev); return;
    case 'heave': case 'sink': {
      const i = at(b.map, x, y);
      const h0 = b.map.height[i];
      b.map.height[i] = Math.max(0, Math.min(24, h0 + (a.special === 'heave' ? 2 : -2)));
      ev.push({ t: 'terrain', x, y }); gain(b, u, 0, ev); return;
    }
    case 'mire':
      for (const p of areaTiles(b, a, fx, fy, x, y)) {
        const i = at(b.map, p.x, p.y);
        if (!['water', 'deep', 'void', 'lava'].includes(b.map.terr[i]) && !b.map.block[i]) { b.map.terr[i] = 'marsh'; ev.push({ t: 'terrain', x: p.x, y: p.y }); }
      }
      gain(b, u, 0, ev); return;
    case 'dash': case 'behind': {
      const t = unitAt(b, x, y);
      if (t) {
        const to = besideTile(b, u, t, fx, fy, a.special === 'behind' ? t.dir : undefined);
        if (to) {
          const from = { x: u.x, y: u.y };
          u.x = to.x; u.y = to.y;
          if (to.x !== from.x || to.y !== from.y) ev.push({ t: 'move', u: u.id, path: [to], blink: true });
          u.dir = dirTo(u.x, u.y, t.x, t.y);
          forced = flank(t, u.x, u.y);
          spring(b, u, ev);
          if (!alive(u)) return;
        }
      }
      break;
    }
    default:
  }
  const ts = targetsAt(b, u, a, u.x, u.y, x, y);
  let foe = 0;
  for (const t of ts) {
    if (!alive(u) && !charged) break;
    if (hostile(u, t)) foe = Math.max(foe, t.level);
    strike(b, u, a, t, ev, { side: forced, ox: a.special === 'vault' ? x : fx, oy: a.special === 'vault' ? y : fy });
  }
  if (a.special === 'follow' && ts[0]) {
    for (const n of helpers(b, u, ts[0])) {
      if (!alive(ts[0])) break;
      n.dir = dirTo(n.x, n.y, ts[0].x, ts[0].y);
      ev.push({ t: 'use', u: n.id, ability: 'attack', x: ts[0].x, y: ts[0].y });
      strike(b, n, ability('attack'), ts[0], ev, { quiet: true });
    }
  }
  if (!charged || !a.song) gain(b, u, foe, ev);
}

interface StrikeOpts { side?: Side; quiet?: boolean; ox?: number; oy?: number }

/** One attacker, one target: roll, apply, react. */
function strike(b: Battle, u: Unit, a: Ability, t: Unit, ev: Ev[], o: StrikeOpts = {}): void {
  const foe = hostile(u, t);
  const physicalHit = a.hit === 'phys' || (a.anim === 'punch' && a.who === 'foe') || (a.anim === 'bite' && a.who === 'foe');
  const awake = () => alive(t) && !status(t, 'sleep') && !status(t, 'stop');
  const react = (id: string) => foe && !o.quiet && awake() && passive(t, id) && chance(b, t.nerve);
  const dealsWeapon = a.eff.some((e) => e.t === 'dmg' && e.k === 'weapon');
  const d = dist(u.x, u.y, t.x, t.y);

  if (physicalHit && d === 1 && !a.area && a.special !== 'vault' && react('first')) {
    ev.push({ t: 'react', u: t.id, name: REACT_NAME.first });
    t.dir = dirTo(t.x, t.y, u.x, u.y);
    ev.push({ t: 'use', u: t.id, ability: 'attack', x: u.x, y: u.y });
    strike(b, t, ability('attack'), u, ev, { quiet: true });
    return;
  }
  const oc = assess(b, u, a, t, { side: o.side, quick: true });
  if (a.eff.some((e) => e.t === 'hire')) {
    if (chance(b, oc.hit)) {
      interrupt(b, t, ev);
      t.team = u.team; t.ai = u.team === 0 ? 'player' : 'charge'; t.st = t.st.filter((s) => STATUS[s.id].good);
      ev.push({ t: 'join', u: t.id, team: u.team });
    } else ev.push({ t: 'miss', u: t.id, by: u.id, why: 'Refused' });
    return;
  }
  if (physicalHit && foe && dealsWeapon && !a.area && react('catch')) { ev.push({ t: 'react', u: t.id, name: REACT_NAME.catch }); ev.push({ t: 'miss', u: t.id, by: u.id, why: 'Caught' }); return; }
  if (physicalHit && foe && !a.area && flank(t, u.x, u.y) !== 'back' && react('parry')) { ev.push({ t: 'react', u: t.id, name: REACT_NAME.parry }); ev.push({ t: 'miss', u: t.id, by: u.id, why: 'Parried' }); return; }

  // Each blow rolls by itself
  const second = a.id === 'attack' && !!offWeapon(u);
  const blows = second ? 2 : oc.times;
  let landed = 0, total = 0;
  const main = second ? assess(b, u, a, t, { side: o.side, quick: true, w: weaponOf(u) }).dmg : 0;
  for (let i = 0; i < blows; i++) {
    if (!alive(t) && t.down === undefined) break;
    if (t.down !== undefined && a.who !== 'fallen') break;
    if (!chance(b, oc.hit)) { ev.push({ t: 'miss', u: t.id, by: u.id }); continue; }
    landed++;
    let n = second ? (i === 0 ? main : oc.dmg - main) : Math.round(oc.dmg / blows);
    if (n > 0) {
      let crit = false;
      if (physicalHit && foe && chance(b, 5)) { crit = true; n = Math.round(n * 1.5); }
      if (react('soothe') && human(u)) { ev.push({ t: 'react', u: t.id, name: REACT_NAME.soothe }); n = Math.ceil(n / 2); }
      if (t.mp > 0 && react('covenant')) { ev.push({ t: 'react', u: t.id, name: REACT_NAME.covenant }); t.mp = Math.max(0, t.mp - n); ev.push({ t: 'dmg', u: t.id, by: u.id, n, mp: true }); } else {
        hurt(b, t, n, ev, u, { crit, el: oc.el });
        total += n;
        if (crit && alive(t) && d === 1) shove(b, u, t, 1, dirTo(u.x, u.y, t.x, t.y), ev);
      }
    }
  }
  if (!landed) return;
  for (const e of a.eff) apply(b, u, a, t, e, oc, ev, total, o);
  if (dealsWeapon && landed && alive(t)) {
    const inf = weaponOf(u)?.inflict;
    if (inf && chance(b, inf.chance)) setStatus(b, t, inf.id, ev, undefined, u.id);
  }
  if (a.special === 'ground' && alive(t)) { const g = groundKind(terrAt(b.map, u.x, u.y)); if (chance(b, g.chance)) setStatus(b, t, g.st, ev, undefined, u.id); }

  // Answers
  if (!foe || o.quiet || !alive(t) || !total) return;
  if (react('grit')) { t.mod.pa += 1; ev.push({ t: 'react', u: t.id, name: REACT_NAME.grit }, { t: 'stat', u: t.id, s: 'pa', amt: 1 }); }
  if (react('embers')) { ev.push({ t: 'react', u: t.id, name: REACT_NAME.embers }); setStatus(b, t, 'regen', ev); }
  if (react('second')) { t.ct += 20; ev.push({ t: 'react', u: t.id, name: REACT_NAME.second }); }
  if (react('slip')) { ev.push({ t: 'react', u: t.id, name: REACT_NAME.slip }); setStatus(b, t, 'veil', ev, 1); }
  if (a.hit === 'magic' && react('drink')) { const m = Math.min(t.base.mp - t.mp, Math.round(total / 3)); if (m > 0) { t.mp += m; ev.push({ t: 'react', u: t.id, name: REACT_NAME.drink }, { t: 'heal', u: t.id, n: m, mp: true }); } }
  if (t.hp < t.base.hp / 2 && react('autosalve')) {
    const k = t.team === 0 ? ['salve3', 'salve2', 'salve'].find((i) => b.bag[i] > 0) : 'salve2';
    if (k) {
      if (t.team === 0) b.bag[k]--;
      const eff = ability(k).eff[0];
      const n = Math.min(t.base.hp - t.hp, eff.t === 'heal' ? eff.pow : 0);
      t.hp += n;
      ev.push({ t: 'react', u: t.id, name: REACT_NAME.autosalve }, { t: 'heal', u: t.id, n });
    }
  }
  const strikeBack = (id: string, ok: boolean) => {
    if (!ok || status(t, 'daze') || !alive(u) || u.aloft || !react(id)) return false;
    ev.push({ t: 'react', u: t.id, name: REACT_NAME[id] });
    const use = id === 'groundecho' ? ability('ground') : ability('attack');
    t.dir = dirTo(t.x, t.y, u.x, u.y);
    ev.push({ t: 'use', u: t.id, ability: use.id, x: u.x, y: u.y });
    strike(b, t, use, u, ev, { quiet: true });
    return true;
  };
  const atk = ability('attack');
  const inReach = reaches(b, t, atk, t.x, t.y, u.x, u.y);
  if (strikeBack('counter', d === 1 && inReach)) return;
  if (strikeBack('returnfire', d > 1 && inReach)) return;
  if (strikeBack('setspear', d <= 2 && (inReach || d <= 2))) return;
  strikeBack('groundecho', d <= 5);
}

function apply(b: Battle, u: Unit, a: Ability, t: Unit, e: Eff, oc: Outcome, ev: Ev[], total: number, o: StrikeOpts): void {
  switch (e.t) {
    case 'dmg':
      if (e.drain && total && alive(u)) { const n = Math.min(u.base.hp - u.hp, Math.round((total * e.drain) / 100)); if (n > 0) { u.hp += n; ev.push({ t: 'heal', u: u.id, n }); } }
      return;
    case 'heal': {
      if (t.undead || !alive(t)) return;
      const n = Math.min(t.base.hp - t.hp, oc.heal);
      t.hp += n;
      ev.push({ t: 'heal', u: t.id, n });
      return;
    }
    case 'mp':
      if (e.drain) { const n = Math.min(t.mp, e.pow); t.mp -= n; u.mp = Math.min(u.base.mp, u.mp + n); if (n) ev.push({ t: 'dmg', u: t.id, by: u.id, n, mp: true }, { t: 'heal', u: u.id, n, mp: true }); } else { const n = Math.min(t.base.mp - t.mp, e.pow); t.mp += n; if (n) ev.push({ t: 'heal', u: t.id, n, mp: true }); }
      return;
    case 'status': {
      const s = oc.st.find((q) => q.id === e.id);
      if (!s || !alive(t) || !chance(b, s.chance)) return;
      if (setStatus(b, t, e.id, ev, e.turns, u.id) && hostile(u, t) && !STATUS[e.id].good && !o.quiet && passive(t, 'spite') && e.id !== 'taunt' && chance(b, t.nerve)) {
        ev.push({ t: 'react', u: t.id, name: REACT_NAME.spite });
        setStatus(b, u, e.id, ev, e.turns, t.id);
      }
      return;
    }
    case 'cure': for (const id of e.ids) clear(t, id, ev); return;
    case 'dispel': for (const s of [...t.st]) if (STATUS[s.id].good && s.left < 90) clear(t, s.id, ev); return;
    case 'raise': raise(t, e.pct, ev); return;
    case 'push': shove(b, u, t, e.n, dirTo(o.ox ?? u.x, o.oy ?? u.y, t.x, t.y), ev); return;
    case 'stat': {
      if (!alive(t)) return;
      if (e.s === 'nerve') t.nerve = Math.max(5, Math.min(97, t.nerve + e.amt));
      else if (e.s === 'kindle') t.kindle = Math.max(10, Math.min(95, t.kindle + e.amt));
      else { const lim = e.s === 'sp' ? 3 : 6; t.mod[e.s] = Math.max(-lim, Math.min(lim, t.mod[e.s] + e.amt)); }
      ev.push({ t: 'stat', u: t.id, s: e.s, amt: e.amt });
      return;
    }
    case 'ct': if (alive(t)) { t.ct = Math.max(0, Math.min(t === u ? 60 : 100, t.ct + e.amt)); ev.push({ t: 'stat', u: t.id, s: 'ct', amt: e.amt }); } return;
    case 'kill': if (alive(t) && !t.boss && !t.named && chance(b, e.chance)) { ev.push({ t: 'text', u: t.id, s: 'Clean' }); hurt(b, t, t.hp, ev, u); } return;
    case 'take': {
      const bad = t.st.filter((s) => !STATUS[s.id].good && s.id !== 'taunt');
      for (const s of bad) { clear(t, s.id, ev); if (t !== u) setStatus(b, u, s.id, ev, s.left, s.by); }
      return;
    }
    case 'steal': {
      if (e.what === 'marks') {
        const n = 20 + t.level * 9;
        if (t.marks >= 9999 || t.st.some((s) => s.by === 'picked')) { ev.push({ t: 'text', u: t.id, s: 'Empty pockets' }); return; }
        if ((t as Unit & { picked?: boolean }).picked) { ev.push({ t: 'text', u: t.id, s: 'Empty pockets' }); return; }
        (t as Unit & { picked?: boolean }).picked = true;
        if (u.team === 0) b.marks += n; else b.marks = Math.max(0, b.marks - n);
        ev.push({ t: 'take', u: u.id, kind: 'marks', label: `${n} marks` });
        return;
      }
      const slots = e.what === 'weapon' ? (['weapon'] as const) : (['acc', 'head', 'off', 'body'] as const).filter((s) => t.eq[s]);
      const slot = slots.length ? pick(b, slots) : undefined;
      const id = slot && t.eq[slot];
      if (!slot || !id) { ev.push({ t: 'text', u: t.id, s: 'Nothing to take' }); return; }
      delete t.eq[slot];
      const it = item(id);
      t.base = { ...t.base, hp: Math.max(1, t.base.hp - (it.hp ?? 0)), pa: t.base.pa - (it.pa ?? 0), ma: t.base.ma - (it.ma ?? 0), sp: t.base.sp - (it.sp ?? 0), mv: t.base.mv - (it.mv ?? 0), shield: it.kind === 'shield' ? 0 : t.base.shield, cloak: slot === 'acc' ? 0 : t.base.cloak };
      t.hp = Math.min(t.hp, t.base.hp);
      if (u.team === 0) b.found.push(id);
      ev.push({ t: 'take', u: u.id, kind: 'item', label: it.name });
      return;
    }
    default: return;
  }
  void a;
}

function raise(t: Unit, pct: number, ev: Ev[]): void {
  if (t.down === undefined || t.gone) return;
  t.down = undefined;
  t.hp = Math.max(1, Math.round((t.base.hp * pct) / 100));
  t.ct = 0;
  ev.push({ t: 'raise', u: t.id }, { t: 'heal', u: t.id, n: t.hp });
}

// ---------------------------------------------------------------- the clock

/** Close the active unit's turn, facing `dir`. */
export function endTurn(b: Battle, u: Unit, dir: Dir): Ev[] {
  const ev: Ev[] = [];
  if (u.dir !== dir) { u.dir = dir; ev.push({ t: 'face', u: u.id, dir }); }
  collect(b, u, ev);
  if (u.moved && alive(u)) {
    if (passive(u, 'walkoff') && u.hp < u.base.hp) { const n = Math.min(u.base.hp - u.hp, Math.round(u.base.hp * 0.1)); u.hp += n; ev.push({ t: 'heal', u: u.id, n }); }
    if (passive(u, 'gather') && u.mp < u.base.mp) { const n = Math.min(u.base.mp - u.mp, Math.max(2, Math.round(u.base.mp * 0.08))); u.mp += n; ev.push({ t: 'heal', u: u.id, n, mp: true }); }
    if (status(u, 'bleed')) hurt(b, u, Math.max(1, Math.round(u.base.hp * 0.06)), ev, undefined, { dot: 'bleed' });
  }
  progress(b, u, ev);
  if (alive(u)) {
    u.ct = Math.max(0, u.ct - (u.moved && u.acted ? 100 : u.moved || u.acted ? 80 : 60));
    tickStatus(b, u, ev);
  }
  u.moved = u.acted = false;
  u.from = undefined;
  b.active = undefined;
  checkOver(b, ev);
  return ev;
}

/** Ending a turn somewhere that counts. */
function progress(b: Battle, u: Unit, ev: Ev[]): void {
  const g = b.goal;
  if (!alive(u) || u.team !== 0 || b.over) return;
  if (g.t === 'touch') {
    const k = g.left.findIndex(([x, y]) => x === u.x && y === u.y);
    if (k < 0) return;
    g.left.splice(k, 1);
    ev.push({ t: 'text', u: u.id, s: g.done }, { t: 'goal', left: g.left.length });
  } else if (g.t === 'parley' && u.id === g.by && canParley(b)) {
    const t = b.units.find((q) => q.id === g.id)!;
    if (dist(u.x, u.y, t.x, t.y) === 1) { b.over = 'won'; ev.push({ t: 'over', result: 'won' }); }
  }
}
/** Have they been hit hard enough to listen? */
export function canParley(b: Battle): boolean {
  const g = b.goal;
  if (g.t !== 'parley') return false;
  const t = b.units.find((q) => q.id === g.id);
  return !!t && (t.hp * 100) / t.base.hp <= g.pct + 0.5;
}

function tickStatus(b: Battle, u: Unit, ev: Ev[]): void {
  for (const s of [...u.st]) {
    if (s.left >= 90) continue;
    if (--s.left > 0) continue;
    if (s.id === 'doom') { clear(u, 'doom', ev); ev.push({ t: 'text', u: u.id, s: 'Doom' }); hurt(b, u, u.hp, ev); return; }
    clear(u, s.id, ev);
  }
}

/** Run the clock until someone has a turn or the battle ends. */
export function advance(b: Battle): Ev[] {
  const ev: Ev[] = [];
  for (let guard = 0; guard < 4000 && !b.over && !b.active; guard++) {
    // Anyone already full goes first
    const ready = b.units.filter((u) => !u.gone && !u.aloft && u.ct >= 100).sort((p, q) => q.ct - p.ct || (p.id < q.id ? -1 : 1))[0];
    if (ready) { begin(b, ready, ev); if (ev.length && !b.active) return ev; continue; }
    b.tick++;
    const due: Pending[] = [];
    for (const p of b.pending) if (--p.left <= 0) due.push(p);
    for (const u of b.units) if (!u.gone && !u.aloft) u.ct += u.down !== undefined ? 8 : speedOf(u);
    for (const p of due) { if (b.pending.includes(p)) land(b, p, ev); }
    if (b.goal.t === 'hold' && !b.over) checkOver(b, ev);
    if (b.hazards && b.tick % 12 === 0 && !b.over) { const n = ev.length; weather(b, ev); if (ev.length > n) return ev; }
    if (due.length && ev.length) return ev;
  }
  return ev;
}

function land(b: Battle, p: Pending, ev: Ev[]): void {
  const u = unit(b, p.unit);
  const a = ability(p.ability);
  if (!alive(u)) { b.pending = b.pending.filter((q) => q !== p); return; }
  let { x, y } = p;
  const t = p.target ? b.units.find((q) => q.id === p.target) : undefined;
  if (t && !t.gone && !t.aloft) { x = t.x; y = t.y; }
  if (a.song) p.left = a.charge ?? 9;
  else b.pending = b.pending.filter((q) => q !== p);
  if (a.special === 'vault') {
    u.aloft = false;
    const spot = besideTile(b, u, { x, y }, u.x, u.y) ?? nearestFree(b, u);
    u.dir = dirTo(spot.x, spot.y, x, y);
    u.x = spot.x; u.y = spot.y;
    ev.push({ t: 'land', u: u.id, x: spot.x, y: spot.y });
  } else if (x !== u.x || y !== u.y) u.dir = dirTo(u.x, u.y, x, y);
  if (a.who !== 'tile' && !a.area && !targetsAt(b, u, a, u.x, u.y, x, y).length) { ev.push({ t: 'fizzle', u: u.id, why: 'Nothing there' }); return; }
  resolve(b, u, a, x, y, ev, true);
  spring(b, u, ev);
  checkOver(b, ev);
}

export function nearestFree(b: Battle, u: { x: number; y: number }): { x: number; y: number } {
  let best = { x: u.x, y: u.y }, bd = Infinity;
  for (let y = 0; y < b.map.h; y++) for (let x = 0; x < b.map.w; x++) {
    if (!canStand(b, x, y)) continue;
    const d = dist(x, y, u.x, u.y);
    if (d < bd) { bd = d; best = { x, y }; }
  }
  return best;
}

function begin(b: Battle, u: Unit, ev: Ev[]): void {
  if (u.down !== undefined) {
    u.ct -= 100;
    if (status(u, 'rise')) { u.st = []; raise(u, 30, ev); return; }
    u.down--;
    if (u.down <= 0) { remove(b, u, ev); checkOver(b, ev); } else ev.push({ t: 'text', u: u.id, s: String(u.down) });
    return;
  }
  const pct = (n: number) => Math.max(1, Math.round((u.base.hp * n) / 100));
  if (status(u, 'regen')) { const n = Math.min(u.base.hp - u.hp, pct(10)); if (n > 0) { u.hp += n; ev.push({ t: 'heal', u: u.id, n }); } }
  for (const [id, n] of [['poison', 8], ['burn', 10], ['bleed', 5]] as [StatusId, number][]) {
    if (status(u, id) && alive(u)) hurt(b, u, u.boss ? Math.ceil(pct(n) / 2) : pct(n), ev, undefined, { dot: id });
  }
  if (!alive(u)) { checkOver(b, ev); return; }
  const p = b.pending.find((q) => q.unit === u.id);
  const busy = p && !ability(p.ability).song;
  if (status(u, 'sleep') || status(u, 'stop') || busy) {
    // Still casting: hold at the brink rather than losing the turn
    if (busy) { u.ct = 99.9; return; }
    ev.push({ t: 'text', u: u.id, s: status(u, 'stop') ? 'Stopped' : 'Asleep' });
    u.ct = 0;
    tickStatus(b, u, ev);
    return;
  }
  b.active = u.id;
  u.moved = u.acted = false;
  u.from = undefined;
  ev.push({ t: 'turn', u: u.id });
}

export function checkOver(b: Battle, ev: Ev[]): void {
  if (b.over) return;
  const mine = b.units.filter((u) => u.team === 0);
  const set = (r: 'won' | 'lost') => { b.over = r; ev.push({ t: 'over', result: r }); };
  for (const id of b.protect) {
    const u = b.units.find((q) => q.id === id);
    if (u && (u.gone || (u.team === 2 && u.down !== undefined && !status(u, 'rise')))) return set('lost');
  }
  if (!mine.some((u) => alive(u) || (u.down !== undefined && !u.gone && status(u, 'rise')))) return set('lost');
  const foes = b.units.filter((u) => (u.team === 1 || u.team === 3) && (alive(u) || (!u.gone && u.down !== undefined && status(u, 'rise'))));
  const g = b.goal;
  if (g.t === 'touch' && !g.left.length) return set('won');
  if (!foes.length) return set('won');
  if (g.t === 'slay') { const u = b.units.find((q) => q.id === g.id); if (u && !alive(u) && !status(u, 'rise')) set('won'); } else if (g.t === 'hold') { if (round(b) > g.rounds) set('won'); } else if (g.t === 'reach') {
    const u = b.units.find((q) => q.id === g.id);
    if (u && alive(u) && !u.from && g.tiles.some(([x, y]) => u.x === x && u.y === y)) set('won');
  }
}

export function clauseMet(b: Battle): boolean {
  const c = b.clause;
  if (!c) return false;
  switch (c.t) {
    case 'nofall': return b.fell.length === 0;
    case 'rounds': return round(b) <= c.n;
    case 'keep': return c.ids.every((id) => { const u = b.units.find((q) => q.id === id); return !!u && alive(u) && !b.fell.includes(id); });
    case 'chests': return b.chests >= c.n;
    case 'fell': { const u = b.units.find((q) => q.id === c.id); return !!u && !alive(u); }
  }
}

/** Put someone new on the board mid-battle. */
export function addUnit(b: Battle, u: Unit): Ev[] {
  if (unitAt(b, u.x, u.y) || !walkable(b.map, u.x, u.y, u)) { const f = nearestFree(b, u); u.x = f.x; u.y = f.y; }
  u.ct = 30 + next(b) * 40;
  b.units.push(u);
  return [{ t: 'add', u: u.id }];
}

export interface Slot2 { kind: 'unit' | 'cast' | 'end'; id: string; ability?: string; tick: number }
/** Who acts next, as far as anyone can tell. `plan` adds a charge the active unit is thinking of. */
export function timeline(b: Battle, n: number, plan?: { ability: string; spend: number }): Slot2[] {
  const out: Slot2[] = [];
  const us = b.units.filter((u) => !u.gone).map((u) => ({ id: u.id, ct: u.ct, sp: u.down !== undefined ? 8 : speedOf(u), down: u.down !== undefined, aloft: !!u.aloft, stuck: status(u, 'stop') || status(u, 'sleep'), wait: 0 }));
  const ps = b.pending.map((p) => ({ unit: p.unit, ability: p.ability, left: p.left, song: !!ability(p.ability).song }));
  const act = b.active ? us.find((u) => u.id === b.active) : undefined;
  if (act) {
    out.push({ kind: 'unit', id: act.id, tick: 0 });
    const u = unit(b, act.id);
    act.ct = Math.max(0, act.ct - (plan ? plan.spend : u.moved || u.acted ? 100 : 100));
    if (plan) { const a = ability(plan.ability); const c = chargeOf(u, a); if (c) ps.push({ unit: u.id, ability: a.id, left: c, song: !!a.song }); if (a.special === 'vault') act.aloft = true; }
  }
  for (let tick = 1; tick < 200 && out.length < n; tick++) {
    for (const p of ps) p.left--;
    for (const u of us) if (!u.aloft) u.ct += u.sp;
    for (const p of [...ps]) {
      if (p.left > 0) continue;
      out.push({ kind: 'cast', id: p.unit, ability: p.ability, tick });
      const u = us.find((q) => q.id === p.unit);
      if (u) u.aloft = false;
      if (p.song) p.left = 9; else ps.splice(ps.indexOf(p), 1);
    }
    for (const u of us.filter((q) => q.ct >= 100 && !q.aloft).sort((p, q) => q.ct - p.ct)) {
      if (ps.some((p) => p.unit === u.id && !p.song)) { u.ct = 99.9; continue; }
      if (!u.down && !u.stuck) out.push({ kind: 'unit', id: u.id, tick });
      u.stuck = false;
      u.ct -= 100;
    }
  }
  return out.slice(0, n);
}

/** Everything a unit can choose from the action menu. */
export function skillSets(u: Unit): { job: string; name: string; skills: string[] }[] {
  const out: { job: string; name: string; skills: string[] }[] = [];
  if (u.skills.length) out.push({ job: u.job, name: job(u.job).set, skills: u.skills });
  if (u.second && u.secondSkills?.length) out.push({ job: u.second, name: job(u.second).set, skills: u.secondSkills });
  return out;
}
export const jumpHeight = jumpOf;
