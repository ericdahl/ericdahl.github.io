import { ability } from '../data/abilities';
import { STATUS } from '../data/statuses';
import {
  alive, assess, at, blockedBy, canParley, canStand, chargeOf, dirTo, dist, flank, heightAt, hazardTiles, hostile, moveTiles, mpCost, offWeapon, pushHarm, reach, reaches, rangeOf, skillSets, speedOf, status, targetsAt, terrAt, validAim, weaponOf, weaponPower,
} from './battle';
import { next } from './rng';
import { DX, DY, type Ability, type Battle, type Dir, type StatusId, type Unit } from './types';

export interface Plan {
  move?: { x: number; y: number };
  act?: { id: string; x: number; y: number };
  /** Act first, then move. */
  actFirst?: boolean;
  score: number;
}

const WORTH: Partial<Record<StatusId, number>> = {
  haste: 24, slow: 20, stop: 32, sleep: 26, poison: 15, burn: 12, bleed: 13, blind: 14, silence: 16, root: 11, daze: 22, regen: 14, guard: 15, ward: 10,
  veil: 8, rise: 24, doom: 30, fury: 14, charm: 34, taunt: 12, exposed: 13,
};

const caster = (u: Unit) => u.skills.concat(u.secondSkills ?? []).some((s) => ability(s).spell);

/** How much `u` likes what `a` does to `t`. */
function value(b: Battle, u: Unit, a: Ability, t: Unit, x: number, y: number, side?: 'back'): number {
  const o = assess(b, u, a, t, { x, y, quick: true, side });
  const foe = hostile(u, t);
  const p = o.hit / 100;
  let v = 0;
  if (o.dmg) {
    const share = Math.min(1, o.dmg / Math.max(1, t.hp));
    let d = 42 * share + 18 * Math.min(1, o.dmg / t.base.hp);
    if (o.ko) d += 42;
    if (caster(t)) d *= 1.12;
    if (b.protect.includes(t.id)) d *= 1.18;
    if (t.ai === 'idle') d *= 0.75;
    v += (foe ? 1 : -1.5) * d * p;
  }
  if (o.heal && !t.undead) {
    const miss = t.base.hp - t.hp;
    const h = Math.min(miss, o.heal) / t.base.hp;
    v += (foe ? -1 : 1) * h * (t.hp < t.base.hp * 0.35 ? 120 : 70) * (miss < o.heal * 0.35 ? 0.3 : 1);
  }
  if (o.raise) v += foe ? -60 : 68 + (t.boss ? 40 : 0);
  if (o.mp < 0) v += foe && t.mp > 8 && caster(t) ? 12 : 0;
  else if (o.mp > 0) v += !foe && t.base.mp - t.mp > 15 && caster(t) ? 12 : 0;
  for (const s of o.st) {
    if (status(t, s.id)) continue;
    let w = WORTH[s.id] ?? 8;
    if (s.id === 'silence' && !caster(t)) w = 0;
    if (s.id === 'blind' && caster(t)) w = 2;
    if (s.id === 'root' && dist(x, y, t.x, t.y) <= 1) w = 3;
    if (s.id === 'daze' && t.acted) w = 5;
    if ((s.id === 'guard' || s.id === 'ward' || s.id === 'veil' || s.id === 'regen') && !nearFoe(b, t, 6)) w *= 0.25;
    if (s.id === 'rise' && t.hp > t.base.hp * 0.8) w *= 0.6;
    const good = STATUS[s.id].good;
    v += ((good !== foe ? 1 : -1) * w * s.chance * p) / 100;
  }
  for (const e of a.eff) {
    if (e.t === 'stat') { const k = { pa: 5, ma: 5, sp: 13, nerve: 0.35, kindle: 0.12 }[e.s]; const room = e.s === 'nerve' ? (e.amt > 0 ? t.nerve < 85 : t.nerve > 25) : e.s === 'kindle' ? (t.kindle < 80) : Math.abs(t.mod[e.s]) < (e.s === 'sp' ? 2 : 4); if (room) v += (foe ? -1 : 1) * e.amt * k * p; }
    if (e.t === 'ct') v += (foe ? -1 : 1) * e.amt * 0.24 * p * (t === u ? 0.3 : 1);
    if (e.t === 'push' && foe && o.dmg) v += pushWorth(b, t, x, y, e.n) * p;
    if (e.t === 'cure') v += t.st.filter((s) => e.ids.includes(s.id)).reduce((q, s) => q + (WORTH[s.id] ?? 8) * 0.8, 0) * (foe ? -1 : 1);
    if (e.t === 'dispel') v += t.st.filter((s) => STATUS[s.id].good && s.left < 90).length * 12 * (foe ? 1 : -1);
    if (e.t === 'steal' && foe) v += e.what === 'weapon' ? (t.eq.weapon ? 22 * p : 0) : e.what === 'item' ? 8 * p : 3 * p;
    if (e.t === 'kill' && foe && !t.boss && !t.named) v += 60 * p * (e.chance / 100);
    if (e.t === 'take' && !t.st.some((s) => !STATUS[s.id].good)) v -= 1;
  }
  if (a.special === 'follow') v += 14 * b.units.filter((n) => n !== u && alive(n) && !hostile(n, u) && reaches(b, n, ability('attack'), n.x, n.y, t.x, t.y)).length;
  // Allies about to be hit by their own side's slow spell can step out; foes can too.
  return v;
}

function pushWorth(b: Battle, t: Unit, x: number, y: number, n: number): number {
  const harm = pushHarm(b, t, n, dirTo(x, y, t.x, t.y));
  return harm ? 34 * Math.min(1, harm / Math.max(1, t.hp)) + (harm >= t.hp ? 26 : 0) : 0;
}
const nearFoe = (b: Battle, u: Unit, r: number) => b.units.some((t) => alive(t) && hostile(u, t) && dist(u.x, u.y, t.x, t.y) <= r);

/** Rough damage each foe could do to someone standing here before their next turn. */
function danger(u: Unit, x: number, y: number, foes: Unit[]): number {
  let v = 0;
  for (const f of foes) {
    const d = dist(x, y, f.x, f.y);
    const w = weaponOf(f);
    const r = w?.range?.[1] ?? 1;
    const near = f.base.mv + r;
    if (d > near) continue;
    const share = Math.min(1.2, (weaponPower(f, w) * (offWeapon(f) ? 1.6 : 1)) / Math.max(1, u.hp));
    v += share * (d <= r ? 1 : 0.8);
  }
  return v;
}

/** Aims worth trying for an ability from a tile. */
function aims(b: Battle, u: Unit, a: Ability, x: number, y: number): { x: number; y: number }[] {
  if (a.who === 'self' || (a.range !== 'weapon' && a.range[1] === 0)) return [{ x, y }];
  const [, hi] = rangeOf(u, a);
  const out: { x: number; y: number }[] = [];
  const seen = new Set<number>();
  const add = (px: number, py: number) => {
    const k = py * 100 + px;
    if (seen.has(k)) return;
    seen.add(k);
    if (px >= 0 && py >= 0 && px < b.map.w && py < b.map.h && validAim(b, u, a, x, y, px, py)) out.push({ x: px, y: py });
  };
  const r = a.area?.shape === 'diamond' ? a.area.r : 0;
  for (const t of b.units) {
    if (t.gone || t.aloft) continue;
    const tx = t === u ? x : t.x, ty = t === u ? y : t.y;
    if (dist(x, y, tx, ty) > hi + r + 4) continue;
    if (a.area?.shape === 'line') { const d = dirTo(x, y, tx, ty); add(x + DX[d], y + DY[d]); continue; }
    if (a.area?.shape === 'front') { for (let d = 0; d < 4; d++) add(x + DX[d], y + DY[d]); continue; }
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dy) <= r) add(tx + dx, ty + dy);
  }
  return out;
}

function usable(b: Battle, u: Unit): Ability[] {
  const ids = ['attack', ...skillSets(u).flatMap((s) => s.skills)];
  return ids.map(ability).filter((a) => !blockedBy(b, u, a) && !['heave', 'sink', 'mire', 'blink'].includes(a.special ?? '') && !(u.team !== 0 && a.marks) && !(u.team === 0 && a.marks));
}

/** Pick a whole turn for a unit. */
export function think(b: Battle, u: Unit): Plan {
  // Nobody stands off for ever: late in the day everyone closes in
  if (u.team !== 0 && ['steady', 'hold'].includes(u.ai) && b.tick > 12 * 14 && b.goal.t !== 'hold') u.ai = 'charge';
  const foes = b.units.filter((t) => alive(t) && !t.aloft && hostile(u, t));
  const seen = foes.filter((t) => !status(t, 'veil'));
  const mv = moveTiles(b, u);
  const here = at(b.map, u.x, u.y);
  const singing = b.pending.some((p) => p.unit === u.id);
  let acts = u.acted ? [] : usable(b, u);
  if (status(u, 'fury')) acts = acts.filter((a) => a.id === 'attack');
  if (singing) acts = acts.filter((a) => !a.song);
  const taunt = u.st.find((s) => s.id === 'taunt')?.by;
  const ranged = (weaponOf(u)?.range?.[1] ?? 1) > 2 || caster(u);
  const wounded = u.hp < u.base.hp * 0.3;
  const wake = u.ai === 'hold' ? foes.some((f) => dist(u.x, u.y, f.x, f.y) <= u.base.mv + (weaponOf(u)?.range?.[1] ?? 1) + 3) || u.hp < u.base.hp : true;
  const flood = foes.length ? floodFrom(b, u, seen.length ? seen : foes, taunt) : null;

  const place = new Map<number, number>();
  const spot = (i: number): number => {
    let v = place.get(i);
    if (v !== undefined) return v;
    const x = i % b.map.w, y = (i / b.map.w) | 0;
    v = 0;
    const near = foes.length ? Math.min(...foes.map((f) => dist(x, y, f.x, f.y))) : 9;
    const way = flood ? Math.min(40, flood[i]) : near;
    if (u.ai === 'flee') v += near * 3;
    else if (!wake) v -= dist(x, y, u.x, u.y) * 3;
    else if (u.ai === 'support' || (ranged && u.ai !== 'charge')) v -= Math.abs(way - 4) * 1.6;
    else v -= way * 1.9;
    v += heightAt(b.map, x, y) * (ranged ? 0.9 : 0.45);
    v -= danger(u, x, y, foes) * (u.ai === 'support' || ranged ? 13 : wounded ? 12 : 3.5);
    if (wounded && ranged) v += near * 0.8;
    const t = terrAt(b.map, x, y);
    if (t === 'water' || t === 'marsh') v -= 1.5;
    const mates = b.units.filter((q) => q !== u && alive(q) && !hostile(q, u) && dist(q.x, q.y, x, y) === 1).length;
    v -= mates > 2 ? 2 : 0;
    for (const d of b.drops) if (d.x === x && d.y === y && u.team === 0) v += 6;
    for (const p of b.pending) {
      const pa = ability(p.ability);
      const by = b.units.find((q) => q.id === p.unit);
      if (!by || pa.who !== 'foe' || !hostile(by, u) || p.target === u.id) continue;
      const tgt = p.target ? b.units.find((q) => q.id === p.target) : undefined;
      const cx = tgt?.x ?? p.x, cy = tgt?.y ?? p.y;
      if (pa.area?.shape === 'diamond' && dist(cx, cy, x, y) <= pa.area.r) v -= 16;
    }
    for (const h of b.hazards ?? []) if (h.warned && h.spare !== u.team && hazardTiles(h).some(([hx, hy]) => hx === x && hy === y)) v -= 15;
    if (b.goal.t === 'touch' && u.team === 0 && b.goal.left.length) { const d = Math.min(...b.goal.left.map(([gx, gy]) => dist(gx, gy, x, y))); v += d === 0 ? 16 : -d * 1.4; }
    if (b.goal.t === 'parley' && b.goal.by === u.id && canParley(b)) { const g = b.goal, t2 = b.units.find((q) => q.id === g.id)!; const d = dist(x, y, t2.x, t2.y); v += d === 1 ? 60 : -d * 3; }
    if (b.goal.t === 'reach' && b.goal.id === u.id) { const g = b.goal.tiles; v -= Math.min(...g.map(([gx, gy]) => dist(gx, gy, x, y))) * 3; }
    place.set(i, v);
    return v;
  };

  let best: Plan = { score: -Infinity };
  const jitter = () => next(b) * (b.easy && u.team === 1 ? 14 : 2.5);
  const tiles = u.moved ? [here] : mv.tiles;
  const stay = u.ai === 'idle';
  // Waiting somewhere sensible
  for (const i of stay ? [here] : tiles) {
    const s = spot(i) + jitter() * 0.3 + (i === here ? 0.6 : 0);
    if (s > best.score) best = { score: s, ...(i !== here ? { move: { x: i % b.map.w, y: (i / b.map.w) | 0 } } : {}) };
  }
  if (stay || !acts.length) return best;
  const bestSpot = tiles.reduce((m, i) => Math.max(m, spot(i)), -Infinity);
  const bestTile = tiles.find((i) => spot(i) === bestSpot) ?? here;

  for (const a of acts) {
    const charge = chargeOf(u, a);
    const wait = charge ? Math.max(0.35, 1 - charge * 0.055) : 1;
    const cost = mpCost(u, a);
    for (const i of tiles) {
      if (singing && a.song) continue;
      const x = i % b.map.w, y = (i / b.map.w) | 0;
      const first = i === here && !u.moved;
      for (const p of aims(b, u, a, x, y)) {
        const ts = targetsAt(b, u, a, x, y, p.x, p.y);
        if (!ts.length && a.special !== 'snare') continue;
        let v = 0;
        for (const t of ts) {
          if (taunt && a.who === 'foe' && !a.area && t.id !== taunt) { v -= 100; continue; }
          if (status(t, 'veil') && hostile(u, t) && !a.area) { v -= 100; continue; }
          const behind = a.special === 'behind' && canStand(b, t.x - DX[t.dir], t.y - DY[t.dir], u) ? 'back' as const : undefined;
          v += value(b, u, a, t, x, y, behind);
        }
        if (a.special === 'snare') v = foes.some((f) => dist(f.x, f.y, p.x, p.y) <= 3) ? 9 : 0;
        if (a.item && u.team !== 0) v *= 0.9;
        if (a.song) v = v * 1.6;
        v = v * wait - cost * 0.28 - (a.special === 'vault' ? -4 : 0);
        if (v < 2.5) continue;
        // After acting on the spot there is still a move to make
        const s = v + (first && !stay ? spot(i) * 0.3 + bestSpot * 0.7 : spot(i)) + jitter();
        if (s > best.score) {
          const far = bestTile !== here && first && bestSpot > spot(here) + 2;
          best = { score: s, act: { id: a.id, x: p.x, y: p.y }, ...(first ? (far ? { move: { x: bestTile % b.map.w, y: (bestTile / b.map.w) | 0 }, actFirst: true } : {}) : { move: { x, y } }) };
        }
      }
    }
  }
  return best;
}

/** Walking distance from the nearest target to every tile, ignoring who is in the way. */
function floodFrom(b: Battle, u: Unit, foes: Unit[], taunt?: string): Float64Array {
  const out = new Float64Array(b.map.w * b.map.h).fill(Infinity);
  const list = taunt ? foes.filter((f) => f.id === taunt) : foes;
  for (const f of (list.length ? list : foes).slice().sort((p, q) => dist(p.x, p.y, u.x, u.y) - dist(q.x, q.y, u.x, u.y)).slice(0, 4)) {
    const r = reach(b, { ...u, base: { ...u.base, jump: u.base.jump + 1 } }, 60, true, f);
    const lean = f.hp < f.base.hp * 0.4 ? -1 : 0;
    for (let i = 0; i < out.length; i++) out[i] = Math.min(out[i], r.cost[i] + lean);
  }
  for (let i = 0; i < out.length; i++) if (out[i] === Infinity) { const x = i % b.map.w, y = (i / b.map.w) | 0; out[i] = 14 + Math.min(...foes.map((f) => dist(x, y, f.x, f.y))); }
  return out;
}

/** The facing that shows foes the least of your back. */
export function bestFacing(b: Battle, u: Unit): Dir {
  const foes = b.units.filter((t) => alive(t) && hostile(u, t));
  let best: Dir = u.dir, bs = Infinity;
  for (const d of [u.dir, 0, 1, 2, 3] as Dir[]) {
    let s = 0;
    const v = { ...u, dir: d };
    for (const f of foes) {
      const q = dist(u.x, u.y, f.x, f.y);
      const w = 1 / (q * q) * Math.min(2, speedOf(f) / 8);
      const side = flank(v, f.x, f.y);
      s += w * (side === 'back' ? 3 : side === 'side' ? 1 : 0);
    }
    if (s < bs - 1e-9) { bs = s; best = d; }
  }
  return best;
}

