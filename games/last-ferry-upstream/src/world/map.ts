// A place, before it is painted: ground, heights, things standing on it, people and ways out.
import { rng, seedOf } from '../art/px';
import type { Who } from '../art/cast';
import type { Dir } from '../art/people';

export const T = 16;
export const M = { void: 0, grass: 1, meadow: 2, dirt: 3, sand: 4, mud: 5, water: 6, shallow: 7, bed: 8, cobble: 9, flag: 10, plank: 11, snow: 12, crop: 13, brick: 14, dark: 15, stair: 16, rail: 17, grate: 18, rug: 19, fall: 20, moss: 21 } as const;
export type Mat = (typeof M)[keyof typeof M];
export type EraId = 'reed' | 'bell' | 'mill' | 'quiet' | 'sea';
/** The four ages of the valley. The fifth, where the river ends, is a place of its own (sea.ts). */
export const ERAS: Exclude<EraId, 'sea'>[] = ['reed', 'bell', 'mill', 'quiet'];

export interface PropAt { kind: string; x: number; y: number; o: Record<string, unknown>; id?: string }
export interface Exit { x: number; y: number; w: number; h: number; to: string; tx: number; ty: number; dir: Dir; id?: string }
export interface Npc { id: string; who: Who; x: number; y: number; dir: Dir; wander?: boolean; still?: boolean; sleep?: boolean; hidden?: boolean; name?: string; sit?: boolean }
export interface FoeAt { id: string; group: string; x: number; y: number; look: string; boss?: boolean }
export interface Spot { id: string; x: number; y: number; w: number; h: number; auto?: boolean; mark?: string }
export interface Light { x: number; y: number; r: number; c: string; flick?: boolean }
export interface Mood { mul: string; fog?: string; fogA?: number; air?: 'motes' | 'leaves' | 'soot' | 'ash' | 'rain' | 'embers' | 'spray' | 'none'; clouds?: number; sat?: number }

export class Place {
  mat: Uint8Array; hgt: Uint8Array; solid: Uint8Array;
  props: PropAt[] = []; exits: Exit[] = []; npcs: Npc[] = []; foes: FoeAt[] = []; spots: Spot[] = []; lights: Light[] = [];
  mood: Mood = { mul: '#ffffff' };
  name = ''; theme = 'bell'; music = ''; face = 'rock'; seed: number; indoor = false; wild = false; back = '';
  rnd: () => number;
  constructor(public id: string, public era: EraId, public w: number, public h: number, base: Mat) {
    this.mat = new Uint8Array(w * h).fill(base); this.hgt = new Uint8Array(w * h); this.solid = new Uint8Array(w * h);
    this.theme = era; this.seed = seedOf(id.replace(/^\w+:/, '')); this.rnd = rng(this.seed);
  }
  at(x: number, y: number): Mat { return (x < 0 || y < 0 || x >= this.w || y >= this.h ? M.void : this.mat[y * this.w + x]) as Mat; }
  hat(x: number, y: number) { x = Math.max(0, Math.min(this.w - 1, x)); y = Math.max(0, Math.min(this.h - 1, y)); return this.hgt[y * this.w + x]!; }
  /** Is this cell the front of a drop? Gives how far down the face, or 0. */
  face1(x: number, y: number) { const h = this.hat(x, y); for (let k = 1; k <= 4; k++) if (this.hat(x, y - k) - h >= k) return k; return 0; }
  set(x: number, y: number, m: Mat) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.mat[y * this.w + x] = m; }
  rect(x: number, y: number, w: number, h: number, m: Mat) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, m); return this; }
  blob(cx: number, cy: number, rx: number, ry: number, m: Mat, only?: Mat[]) {
    for (let j = Math.floor(cy - ry); j <= cy + ry; j++) for (let i = Math.floor(cx - rx); i <= cx + rx; i++)
      if (((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2 <= 1 && (!only || only.includes(this.at(i, j)))) this.set(i, j, m);
    return this;
  }
  line(pts: [number, number][], width: number, m: Mat, only?: Mat[]) {
    for (let k = 0; k + 1 < pts.length; k++) {
      const [ax, ay] = pts[k]!, [bx, by] = pts[k + 1]!, n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
      for (let i = 0; i <= n; i++) {
        const cx = ax + (bx - ax) * i / n, cy = ay + (by - ay) * i / n, r = width / 2;
        for (let y = Math.floor(cy - r + 0.5); y < cy + r; y++) for (let x = Math.floor(cx - r + 0.5); x < cx + r; x++) if (!only || only.includes(this.at(x, y))) this.set(x, y, m);
      }
    }
    return this;
  }
  raise(x: number, y: number, w: number, h: number, lv = 1) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.hgt[j * this.w + i] = lv; return this; }
  raiseBlob(cx: number, cy: number, rx: number, ry: number, lv = 1) {
    for (let j = Math.floor(cy - ry); j <= cy + ry; j++) for (let i = Math.floor(cx - rx); i <= cx + rx; i++)
      if (((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2 <= 1 && i >= 0 && j >= 0 && i < this.w && j < this.h) this.hgt[j * this.w + i] = lv;
    return this;
  }
  /** Steps up a south face, `n` cells tall. */
  stairs(x: number, y: number, w: number, n: number) { return this.rect(x, y, w, n, M.stair); }
  block(x: number, y: number, w = 1, h = 1, v = 1) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.solid[j * this.w + i] = v; return this; }
  /** Stand something at a cell. x and y are the middle of its foot, in cells. `b` is the footprint [w,h] in cells. */
  prop(kind: string, x: number, y: number, o: Record<string, unknown> & { b?: [number, number]; id?: string } = {}) {
    this.props.push({ kind, x, y, o, id: o.id });
    const b = o.b ?? SOLID[kind];
    if (b) this.block(Math.round(x - b[0] / 2), Math.round(y - b[1]), b[0], b[1]);
    return this;
  }
  /** Scatter things over open ground, off paths and away from people. */
  scatter(kinds: [string, Record<string, unknown>?][], n: number, x: number, y: number, w: number, h: number, on: Mat[] = [M.grass, M.meadow, M.snow, M.moss], gap = 1.6) {
    for (let t = 0, k = 0; t < n * 14 && k < n; t++) {
      const px = Math.floor(x + this.rnd() * w), py = Math.floor(y + this.rnd() * h) + 1, pick = kinds[Math.floor(this.rnd() * kinds.length)]!;
      const free = (i: number, j: number) => on.includes(this.at(i, j)) && !this.solid[j * this.w + i] && !this.face1(i, j) && this.hat(i, j) === this.hat(px, py - 1);
      if (!free(px, py - 1)) continue;
      const big = SOLID[pick[0]];
      if (big && !(free(px - 1, py - 1) && free(px + 1, py - 1) && free(px, py) && free(px, py - 2))) continue;
      if (this.props.some((p) => Math.abs(p.x - px - 0.5) < gap && Math.abs(p.y - py) < gap * 0.8)) continue;
      if (this.exits.some((e) => px >= e.x - 2 && px <= e.x + e.w + 1 && py >= e.y - 1 && py <= e.y + e.h + 2)) continue;
      if ([...this.npcs, ...this.foes].some((q) => Math.abs(q.x - px) < 2 && Math.abs(q.y - py) < 2)) continue;
      if (this.spots.some((q) => px >= q.x - 1 && px <= q.x + q.w && py >= q.y - 1 && py <= q.y + q.h + 1)) continue;
      this.prop(pick[0], px + 0.5, py, { ...pick[1], v: Math.floor(this.rnd() * 4) }); k++;
    }
    return this;
  }
  exit(x: number, y: number, w: number, h: number, to: string, tx: number, ty: number, dir: Dir) { this.exits.push({ x, y, w, h, to, tx, ty, dir }); return this; }
  npc(id: string, who: Who, x: number, y: number, dir: Dir = 0, o: Partial<Npc> = {}) { this.npcs.push({ id, who, x, y, dir, ...o }); return this; }
  foe(id: string, group: string, look: string, x: number, y: number, boss = false) { this.foes.push({ id, group, look, x, y, boss }); return this; }
  spot(id: string, x: number, y: number, w = 1, h = 1, o: Partial<Spot> = {}) { this.spots.push({ id, x, y, w, h, ...o }); return this; }
  light(x: number, y: number, r: number, c = '#ffb65c', flick = true) { this.lights.push({ x, y, r, c, flick }); return this; }
  chest(id: string, x: number, y: number) { this.spots.push({ id: `chest:${id}`, x, y, w: 1, h: 1 }); this.prop('chest', x + 0.5, y + 1, { id: `chest:${id}`, b: [1, 1] }); return this; }

  walkable(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false;
    const m = this.at(x, y);
    if (m === M.stair) return !this.solid[y * this.w + x];
    return !this.solid[y * this.w + x] && m !== M.water && m !== M.void && m !== M.dark && m !== M.fall && !this.face1(x, y);
  }
  /** Can you step between two neighbouring cells? */
  step(ax: number, ay: number, bx: number, by: number) {
    return this.walkable(bx, by) && (this.at(ax, ay) === M.stair || this.at(bx, by) === M.stair || this.hat(ax, ay) === this.hat(bx, by));
  }
}
/** Things you cannot walk through, and how many cells they cover. */
export const SOLID: Record<string, [number, number]> = {
  tree: [1, 1], greattree: [3, 2], rock: [1, 1], boulder: [2, 1], menhir: [1, 1], stump: [1, 1], log: [2, 1], well: [2, 1], stall: [3, 1], crate: [1, 1], barrel: [1, 1], sacks: [1, 1], lamp: [1, 1], cross: [1, 1], shrine: [1, 1], statue: [2, 1], bench: [2, 1], cart: [2, 1], sign: [1, 1], postbox: [1, 1], bell: [2, 1], grave: [1, 1], fire: [1, 1], rack: [2, 1], hay: [2, 1], peat: [1, 1], gear: [2, 1], boiler: [2, 2], loom: [2, 1], candles: [1, 1], pillar: [1, 1], table: [2, 1], bed: [1, 2], shelf: [2, 1], stove: [1, 1], heap: [2, 1], pine: [1, 1], anvil: [1, 1], planter: [2, 1], fountain: [3, 2], bush: [1, 1], shut: [1, 1], lever: [1, 1], pipe: [1, 1], truck: [2, 1], counter: [2, 1], engine: [4, 2], altar: [2, 1], stillwall: [1, 1], block: [1, 1],
  goldsign: [1, 1], bigbones: [5, 1], board: [2, 1], chalk: [2, 1], cords: [2, 1], case: [2, 1], net: [3, 1], buoy: [1, 1], tower: [4, 2], drift: [2, 1], lens: [2, 1],
};
