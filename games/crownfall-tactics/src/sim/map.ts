import { DX, DY, type Battle, type BattleMap, type Dir, type Unit } from './types';

export const at = (m: BattleMap, x: number, y: number) => y * m.w + x;
export const inside = (m: BattleMap, x: number, y: number) => x >= 0 && y >= 0 && x < m.w && y < m.h;
export const heightAt = (m: BattleMap, x: number, y: number) => m.height[y * m.w + x];
export const terrAt = (m: BattleMap, x: number, y: number) => m.terr[y * m.w + x];
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.abs(ax - bx) + Math.abs(ay - by);
export const passive = (u: Unit, id: string) => u.passives.includes(id);
export const status = (u: Unit, id: string) => u.st.some((s) => s.id === id);

/** Whoever holds a tile, standing or fallen. Units in the air hold nothing. */
export const unitAt = (b: Battle, x: number, y: number): Unit | undefined => b.units.find((u) => !u.gone && !u.aloft && u.x === x && u.y === y);

export function walkable(m: BattleMap, x: number, y: number, u?: Unit): boolean {
  if (!inside(m, x, y)) return false;
  const i = at(m, x, y);
  if (m.block[i] > 0) return false;
  const t = m.terr[i];
  if (t === 'void') return false;
  if (t === 'deep') return !!u && (passive(u, 'reed') || u.look.body === 'wisp' || u.look.body === 'harpy');
  if (t === 'lava') return !!u && u.look.body === 'wisp';
  return true;
}
export const canStand = (b: Battle, x: number, y: number, u?: Unit) => walkable(b.map, x, y, u) && !unitAt(b, x, y);

export const jumpOf = (u: Unit) => u.base.jump;
export function moveOf(u: Unit): number {
  if (status(u, 'root') || status(u, 'stop') || status(u, 'sleep')) return 0;
  return Math.max(0, u.base.mv);
}
const flies = (u: Unit) => u.look.body === 'harpy' || u.look.body === 'wisp';

export interface Reach { cost: Float64Array; prev: Int32Array }

/** Cheapest way to every tile. `limit` caps the cost; `ghost` walks through everyone. */
export function reach(b: Battle, u: Unit, limit: number, ghost = false, from?: { x: number; y: number }): Reach {
  const m = b.map;
  const n = m.w * m.h;
  const cost = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const s = at(m, from?.x ?? u.x, from?.y ?? u.y);
  cost[s] = 0;
  const open: number[] = [s];
  const jump = jumpOf(u);
  const sure = passive(u, 'surefoot') || passive(u, 'reed') || flies(u);
  const fly = flies(u);
  const blocked = new Uint8Array(n);
  if (!ghost) for (const o of b.units) if (o !== u && !o.gone && !o.aloft && o.down === undefined && sideOf(o) !== sideOf(u)) blocked[at(m, o.x, o.y)] = 1;
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[bi]]) bi = i;
    const c = open.splice(bi, 1)[0];
    const cx = c % m.w, cy = (c / m.w) | 0, h = m.height[c];
    for (let d = 0; d < 4; d++) {
      const x = cx + DX[d], y = cy + DY[d];
      if (!inside(m, x, y)) continue;
      const i = at(m, x, y);
      const dh = m.height[i] - h;
      const open1 = walkable(m, x, y, u) && !blocked[i];
      if (open1 && (fly ? dh <= 8 : dh <= jump && dh >= -(jump + 2))) {
        const t = m.terr[i];
        const c2 = cost[c] + (!sure && (t === 'marsh' || t === 'water') ? 2 : 1);
        if (c2 <= limit && c2 < cost[i]) { cost[i] = c2; prev[i] = c; open.push(i); }
      }
      // A running leap over one tile that is lower, or that nobody can stand on.
      if (jump >= 4 || fly) {
        const x2 = x + DX[d], y2 = y + DY[d];
        if (!walkable(m, x2, y2, u)) continue;
        const k = at(m, x2, y2);
        const t = m.terr[i];
        const gap = m.block[i] === 0 && (t === 'void' || t === 'deep' || t === 'lava' || dh <= -3);
        const dh2 = m.height[k] - h;
        const c2 = cost[c] + 2;
        if (gap && !blocked[k] && dh2 <= 1 && dh2 >= -(jump + 2) && c2 <= limit && c2 < cost[k]) { cost[k] = c2; prev[k] = c; open.push(k); }
      }
    }
  }
  return { cost, prev };
}

/** Tiles the unit could end a move on, its own included. */
export function moveTiles(b: Battle, u: Unit): Reach & { tiles: number[] } {
  const m = b.map;
  const mv = moveOf(u);
  if (passive(u, 'blinker') && mv > 0) {
    const cost = new Float64Array(m.w * m.h).fill(Infinity);
    const prev = new Int32Array(m.w * m.h).fill(-1);
    const tiles: number[] = [];
    for (let i = 0; i < cost.length; i++) {
      const x = i % m.w, y = (i / m.w) | 0;
      const d = dist(x, y, u.x, u.y);
      if (d <= mv + 1 && (d === 0 || canStand(b, x, y, u))) { cost[i] = d; prev[i] = at(m, u.x, u.y); tiles.push(i); }
    }
    return { cost, prev, tiles };
  }
  const r = reach(b, u, mv);
  const tiles: number[] = [];
  for (let i = 0; i < r.cost.length; i++) {
    if (r.cost[i] === Infinity) continue;
    const x = i % m.w, y = (i / m.w) | 0;
    if ((x === u.x && y === u.y) || !unitAt(b, x, y)) tiles.push(i);
  }
  return { ...r, tiles };
}

export function pathTo(b: Battle, u: Unit, r: Reach, x: number, y: number): { x: number; y: number }[] {
  const m = b.map;
  const out: { x: number; y: number }[] = [];
  let i = at(m, x, y);
  const s = at(m, u.x, u.y);
  while (i !== s && i >= 0) { out.push({ x: i % m.w, y: (i / m.w) | 0 }); i = r.prev[i]; }
  return out.reverse();
}

/** Which side a unit fights for right now. Charm turns it. */
export function sideOf(u: Unit): number {
  const s = u.team === 2 ? 0 : u.team;
  if (status(u, 'charm')) return s === 0 ? 1 : 0;
  return s;
}
export const hostile = (a: Unit, b: Unit) => sideOf(a) !== sideOf(b);

export function dirTo(ax: number, ay: number, bx: number, by: number): Dir {
  const dx = bx - ax, dy = by - ay;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 3 : 1;
  return dy >= 0 ? 0 : 2;
}

export type Side = 'front' | 'side' | 'back';
/** Which side of `t` an attack from (x, y) lands on. */
export function flank(t: Unit, x: number, y: number): Side {
  const dx = x - t.x, dy = y - t.y;
  if (!dx && !dy) return 'front';
  const f = dx * DX[t.dir] + dy * DY[t.dir];
  const s = Math.abs(dx * DY[t.dir]) + Math.abs(dy * DX[t.dir]);
  if (f >= s) return 'front';
  if (-f >= s) return 'back';
  return 'side';
}

/** Is there a clear straight line, over ground and props, between two tiles? */
export function sight(m: BattleMap, ax: number, ay: number, bx: number, by: number): boolean {
  const ha = heightAt(m, ax, ay) + 2.2, hb = heightAt(m, bx, by) + 1.6;
  const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 4;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = Math.round(ax + (bx - ax) * t), y = Math.round(ay + (by - ay) * t);
    if ((x === ax && y === ay) || (x === bx && y === by) || !inside(m, x, y)) continue;
    const k = at(m, x, y);
    if (m.terr[k] === 'void') continue;
    if (m.height[k] + m.block[k] > ha + (hb - ha) * t) return false;
  }
  return true;
}
