import { World, solid, type Solid } from './world';
import type { Built, Game } from './game';
import { PIECE, type PieceId } from './data';
import { dist } from './util';

export const CELL = 4, STOREY = 4;
export interface Ghost { ok: boolean; why: string; b: Built; over: Built | null }

export function pieceSolids(b: Built): Solid[] {
  const o = { piece: b.n }, a = (b.rot * Math.PI) / 2, B = (w: number, h: number, d: number, y = 0, e: Partial<Solid> = {}) => solid('box', b.x, b.y + y, b.z, w, h, d, a, { ...o, ...e });
  switch (b.id) {
    case 'wall': case 'window': return [B(4.5, 3.6, 0.8)];
    case 'door': return [B(4.5, 3.6, 0.7, 0, { only: 'critter' })];
    case 'fence': return [B(4.4, 2, 0.6)];
    case 'floor': return [B(4, 0.45, 4)];
    case 'roof': return [B(4.2, 0.4, 4.2, 3.6)];
    case 'steps': return [solid('ramp', b.x, b.y, b.z, 4, 4, 4, a, { ...o, lo: b.y })];
    case 'nest': return [solid('cyl', b.x, b.y, b.z, 4, 0.7, 4, 0, o)];
    case 'bowl': return [solid('cyl', b.x, b.y, b.z, 2.4, 1, 2.4, 0, o)];
    case 'springer': return [B(3, 1, 3, 0, { bounce: 23 })];
    case 'popper': return [solid('cyl', b.x, b.y, b.z, 2, 2.4, 2, 0, o)];
    case 'lamp': case 'flag': case 'mobile': return [solid('cyl', b.x, b.y, b.z, 1, 3, 1, 0, o)];
    case 'stand': return [solid('cyl', b.x, b.y, b.z, 4.6, 1.2, 4.6, 0, o)];
    default: return [];
  }
}
/** Two pieces with the same slot cannot both be there. */
function slot(b: { id: PieceId; x: number; y: number; z: number; rot: number }): string {
  const k = PIECE[b.id].kind, hang = b.id === 'bunting' || b.id === 'picture', lay = b.id === 'rug' ? 'rug' : k; return `${hang ? 'hang' : lay}:${Math.round(b.x)},${Math.round(b.z)},${Math.round(b.y / 1.5)}${k === 'edge' ? `:${b.rot % 2}` : ''}`;
}

/** Where the piece in hand would go. */
export function ghost(g: Game, id: PieceId, rot: number, yaw = g.p.yaw): Ghost {
  const p = g.p, def = PIECE[id], face = ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4, r = (face + rot) % 4, fx = Math.sin(yaw), fz = Math.cos(yaw);
  const reach = def.kind === 'edge' ? 2.6 : id === 'steps' ? 4.2 : 4, cx = (Math.floor((p.x + fx * reach) / CELL) + 0.5) * CELL, cz = (Math.floor((p.z + fz * reach) / CELL) + 0.5) * CELL;
  const b: Built = { n: 0, id, x: cx, y: 0, z: cz, rot: r, hp: def.hp, t: 0 };
  if (def.kind === 'edge') { b.x += Math.round(Math.sin((r * Math.PI) / 2)) * 2; b.z += Math.round(Math.cos((r * Math.PI) / 2)) * 2; }
  let why = '';
  const ground = g.w.ground(cx, cz, 0.2, p.y + 1.2); b.y = ground.y;
  if (ground.s?.piece !== undefined) { const u = g.s.built.find((q) => q.n === ground.s!.piece); if (u && (u.id === 'floor') && def.kind !== 'slab') b.y = u.y + (def.kind === 'edge' || def.kind === 'roof' ? 0 : 0.45); else if (u && u.id !== 'roof' && u.id !== 'floor') b.y = u.y; }
  if (def.kind === 'roof') {
    const up = g.s.built.find((q) => q.id === 'roof' && Math.abs(q.x - cx) + Math.abs(q.z - cz) < 4.1 && Math.abs(q.x - cx) + Math.abs(q.z - cz) > 1 && Math.abs(q.y + STOREY - p.y) < 0.8);
    if (up) b.y = up.y;
    const held = g.s.built.some((q) => (['wall', 'door', 'window'].includes(q.id) && Math.abs(q.y - b.y) < 0.7 && ((Math.abs(q.x - cx) < 2.1 && Math.abs(q.z - cz) < 0.1) || (Math.abs(q.z - cz) < 2.1 && Math.abs(q.x - cx) < 0.1))) || (q.id === 'roof' && Math.abs(q.y - b.y) < 0.7 && Math.abs(q.x - cx) + Math.abs(q.z - cz) < 4.1 && Math.abs(q.x - cx) + Math.abs(q.z - cz) > 1));
    if (!held) why = 'A roof needs a wall or another roof beside it';
  }
  if (g.w.waterAt(b.x, b.z)) why = 'Too wet';
  if (b.y > 34) why = 'That is high enough';
  if (ground.s?.bounce && ground.s.piece === undefined) why = 'Too wobbly here';
  if (Math.abs(ground.y - p.y) > 4.6) why = 'Too far down';
  if (dist(b.x, b.z, g.gus.x, g.gus.z) < 9 && !g.gus.body.off) why = 'Gus is in the way';
  // Furniture in the way?
  if (!why) { const w = def.kind === 'edge' ? 1.7 : 1.5, y0 = b.y + (def.kind === 'roof' ? 3.7 : 0.5), hi = def.kind === 'roof' ? 0.2 : def.kind === 'slab' ? 0.1 : 2.6, c = Math.cos((r * Math.PI) / 2), s = Math.sin((r * Math.PI) / 2);
    for (const a of [-1, 0, 1]) for (const e of def.kind === 'edge' ? [0] : [-1, 0, 1]) for (const h of [0, 0.5, 1]) { const q = g.w.inside(b.x + a * w * c + e * w * s, y0 + h * hi, b.z - a * w * s + e * w * c); if (q && q.piece === undefined && q !== g.gus.body) why = 'Something is in the way'; }
    if (g.nodes.some((n) => !n.gone && n.solid && dist(n.x, n.z, b.x, b.z) < 3)) why = 'Something is in the way'; }
  if (id === 'stand' && g.standAt()) why = 'There is only one star';
  if (!why && g.s.built.some((q) => slot(q) === slot(b))) why = 'There is one there already';
  if (!why && !g.afford(g.pieceCost(id))) why = 'Not enough bits';
  if (!why && def.kind === 'body' && id !== 'steps' && dist(p.x, p.z, b.x, b.z) < 1.8) why = 'You are sitting there';
  return { ok: !why, why, b, over: aimed(g) };
}
export function build(g: Game, id: PieceId, rot: number, yaw?: number): Built | null {
  const h = ghost(g, id, rot, yaw); if (!h.ok) { g.emit('nope', 0, 0, 0, 0, h.why); return null; }
  g.pay(g.pieceCost(id)); const b = h.b; b.n = g.s.next++; b.t = 0.35; g.s.built.push(b); g.setSolids(b);
  for (const n of g.nodes) if (!n.gone && !n.solid && dist(n.x, n.z, b.x, b.z) < 2.4) n.gone = true;
  g.emit('build', b.x, b.y, b.z, 0, id); g.gain(3); if (id === 'bowl') b.full = 3;
  // Do not leave Alex stuck inside it
  const t = g.w.ground(g.p.x, g.p.z, 0.4, g.p.y + 1.1); if (t.y > g.p.y) g.p.y = t.y;
  return b;
}
/** The piece Alex is looking at, for taking down. */
export function aimed(g: Game): Built | null {
  const p = g.p, x = p.x + Math.sin(p.yaw) * 2.6, z = p.z + Math.cos(p.yaw) * 2.6; let best: Built | null = null, bd = 3.4;
  for (const b of g.s.built) { const d = Math.hypot(b.x - x, b.z - z) + Math.abs(b.y - p.y) * 0.5; if (d < bd) { bd = d; best = b; } }
  return best;
}
export function unbuild(g: Game): boolean { const b = aimed(g); if (!b || (b.id === 'stand' && g.hold)) return false; g.give(g.pieceCost(b.id)); g.dropPiece(b); g.s.next++; g.emit('unbuild', b.x, b.y + 1, b.z, 0, b.id); return true; }

export function stepFort(g: Game, dt: number): void {
  const calm = !g.foes.some((f) => f.raid);
  for (const b of g.s.built) {
    if (b.t > 0) b.t -= dt;
    if (calm && b.hp < PIECE[b.id].hp) b.hp = Math.min(PIECE[b.id].hp, b.hp + dt * 0.4);
    if (b.id === 'popper') { b.full = (b.full ?? 0) - dt; if (b.full <= 0) { let t = null, td = 24; for (const f of g.foes) if (!f.pet && f.st !== 'dizzy' && (f.raid || f.cross || f.st === 'chase')) { const d = dist(f.x, f.z, b.x, b.z); if (d < td && g.w.clear(b.x + ((f.x - b.x) / d) * 1.6, b.y + 3, b.z + ((f.z - b.z) / d) * 1.6, f.x, f.y + f.h * 0.6, f.z)) { td = d; t = f; } } if (t) { b.full = 1.3; b.rot = Math.atan2(t.x - b.x, t.z - b.z) / (Math.PI / 2); const v = 30, d = Math.max(1, td), dy = (t.y + t.h * 0.5 - b.y - 3) / d + (9 * d) / (2 * v * v); g.shots.push({ k: 'pom', x: b.x + ((t.x - b.x) / d) * 1.4, y: b.y + 3, z: b.z + ((t.z - b.z) / d) * 1.4, vx: ((t.x - b.x) / d) * v, vy: dy * v, vz: ((t.z - b.z) / d) * v, age: 0, mine: false }); g.emit('popper', b.x, b.y + 3, b.z); } else b.full = 0.3; } }
  }
  // Friends lend a hand on the long night
  if (g.hold && g.s.step > 11) { g.helpT -= dt; if (g.helpT <= 0) { const a = g.friend('flop')!; const t = g.foes.filter((f) => !f.pet && f.st !== 'dizzy' && dist(f.x, f.z, a.x, a.z) < 22)[0]; g.helpT = t ? 2.4 : 0.5; if (t) { const d = dist(t.x, t.z, a.x, a.z) || 1, v = 26; g.shots.push({ k: 'pom', x: a.x, y: a.y + 3.4, z: a.z, vx: ((t.x - a.x) / d) * v, vy: ((t.y + 1 - a.y - 3) / d + (9 * d) / (2 * v * v)) * v, vz: ((t.z - a.z) / d) * v, age: 0, mine: false }); g.emit('fling', a.x, a.y, a.z); } } }
}
export { World };
