import { Game, NOTHING, newSave, type Input, type Save } from '../src/sim/game';
import { World } from '../src/sim/world';
import { build } from '../src/sim/fort';
import { dist } from '../src/sim/util';
import type { PieceId, Res } from '../src/sim/data';

/** Plays by pressing the same buttons a person has. Finds its own way across floors; climbs are spelled out in the test. */
export class Bot {
  g: Game; t = 0; log: string[] = []; slow = false; private grid: Uint8Array | null = null; private gridFor = -1; near2 = false; ouch = 0; cries = 0; seen = new Set<string>();
  constructor(o: Partial<Save> = {}, g?: Game) { this.g = g ?? new Game({ ...newSave(), ...o }, true); }
  tick(i: Partial<Input> = {}): void { const g = this.g; g.update(1 / 60, { ...NOTHING, ...i }); while (g.talk) g.nextLine(); for (const e of g.ev) { this.seen.add(e.t); if (e.t === 'ouch') this.ouch++; if (e.t === 'cry') this.cries++; if (e.t === 'step') this.log.push(`${this.t.toFixed(0)}s step ${e.n}`); } g.ev = []; this.t += 1 / 60; }
  wait(s: number, i: Partial<Input> = {}): void { for (let k = 0; k < s * 60; k++) this.tick(i); }
  until(f: () => boolean, max: number, i: () => Partial<Input> = () => ({})): boolean { for (let k = 0; k < max * 60; k++) { if (f()) return true; this.tick(i()); } return f(); }
  private W = 170; private H = 145;
  private map(): Uint8Array { const key = this.g.s.built.length + (this.g.h.lint.off ? 1000 : 0) + this.g.nodes.filter((n) => n.solid && !n.gone).length * 10000; if (this.grid && this.gridFor === key) return this.grid; this.gridFor = key; const m = new Uint8Array(this.W * this.H); for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) { const x = i * 2 + 1, z = j * 2 + 1; let ok = !this.g.w.waterAt(x, z); for (const s of this.g.w.near(x, z, 1)) if (!s.only && s !== this.g.gus.body && s.y0 < 1.5 && s.y1 > 0.55 && World.top(s, x, z, 0.95) !== null) ok = false; m[j * this.W + i] = ok ? 0 : 1; } return (this.grid = m); }
  path(tx: number, tz: number): [number, number][] {
    const m = this.map(), W = this.W, H = this.H, q = (x: number, z: number) => { let b = -1, bd = 1e9; const ci = Math.floor(x / 2), cj = Math.floor(z / 2); for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) { const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= W || j >= H || m[j * W + i]) continue; const d = di * di + dj * dj; if (d < bd) { bd = d; b = j * W + i; } } return b; };
    const s = q(this.g.p.x, this.g.p.z), e = q(tx, tz); if (s < 0 || e < 0) return []; const from = new Int32Array(W * H).fill(-1), D = new Float32Array(W * H).fill(1e9); D[s] = 0; from[s] = s; const h = (n: number) => Math.hypot((n % W) - (e % W), Math.floor(n / W) - Math.floor(e / W));
    const bucket: number[][] = []; const push = (n: number, f: number) => { (bucket[Math.floor(f * 2)] ??= []).push(n); }; push(s, h(s)); for (let f = 0; f < bucket.length || bucket[f]; f++) while (bucket[f]?.length) { const n = bucket[f].pop()!; if (n === e) { f = 1e6; break; } const i = n % W, j = Math.floor(n / W); for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= W || b >= H) continue; const k = b * W + a; if (m[k] || (di && dj && (m[j * W + a] || m[b * W + i]))) continue; const d = D[n] + Math.hypot(di, dj); if (d < D[k] - 1e-4) { D[k] = d; from[k] = n; push(k, d + h(k)); } } }
    if (from[e] < 0) return []; const out: [number, number][] = []; for (let n = e; n !== s; n = from[n]) out.unshift([(n % W) * 2 + 1, Math.floor(n / W) * 2 + 1]); return out;
  }
  dir(x: number, z: number): { x: number; z: number } { const p = this.g.p, d = dist(x, z, p.x, p.z) || 1; return { x: (x - p.x) / d, z: (z - p.z) / d }; }
  /** Crawl to a place on the floor, bonking whatever gets in the way. */
  go(x: number, z: number, near = 1.6, max = 60): boolean {
    const p = this.g.p, end = this.t + max; let path = this.path(x, z), i = 0, last = this.t, lx = p.x, lz = p.z;
    while (this.t < end) {
      if (dist(p.x, p.z, x, z) < near) return true; if (p.pose === 'cry') { this.tick(); path = []; continue; } if (!path.length || i >= path.length) { path = this.path(x, z); i = 0; if (!path.length) { path = [[x, z]]; } }
      while (i < path.length - 1 && dist(p.x, p.z, path[i][0], path[i][1]) < 1.7) i++; const w = i >= path.length - 1 ? [x, z] : path[i]; if (this.t - last > 1.2) { if (dist(lx, lz, p.x, p.z) < 0.8) { this.tick({ ...this.dir(w[0], w[1]), jump: true, jumpHeld: true }); this.wait(0.5, { ...this.dir(w[0], w[1]), jumpHeld: true }); path = this.path(x, z); i = 0; } last = this.t; lx = p.x; lz = p.z; }
      if (this.fight()) continue; this.tick({ ...this.dir(w[0], w[1]), scoot: !p.tired && p.energy > 25 });
    }
    return dist(p.x, p.z, x, z) < near;
  }
  /** Turn on anything that means trouble nearby. */
  fight(r = 4.2): boolean { const p = this.g.p; const f = this.g.foes.filter((q) => !q.pet && q.st !== 'dizzy' && q.st !== 'idle' && Math.abs(q.y - p.y) < 3).sort((a, b) => dist(a.x, a.z, p.x, p.z) - dist(b.x, b.z, p.x, p.z))[0]; if (!f || dist(f.x, f.z, p.x, p.z) > r + f.r) return false; this.tick({ ...this.dir(f.x, f.z), act: p.swing <= 0 }); if (p.giggleT <= 0 && this.g.can('giggle')) this.tick({ giggle: true }); return true; }
  jump(x: number, z: number, max = 2.5): boolean { const p = this.g.p; this.tick({ ...this.dir(x, z), jump: true, jumpHeld: true }); for (let k = 0; k < max * 60; k++) { const d = dist(x, z, p.x, p.z), v = d > 0.5 ? this.dir(x, z) : { x: 0, z: 0 }; this.tick({ ...v, jumpHeld: true }); if (p.grounded && k > 8 && d < 0.8) return true; if (p.grounded && k > 50) return d < 1.6; } return false; }
  walk(x: number, z: number, max = 6): boolean { return this.until(() => dist(this.g.p.x, this.g.p.z, x, z) < 0.5, max, () => { const d = dist(this.g.p.x, this.g.p.z, x, z), v = this.dir(x, z), k = d < 1.2 ? 0.4 : 1; return { x: v.x * k, z: v.z * k }; }); }
  climb(dx: number, dz: number, top: number, max = 14): boolean { const p = this.g.p; return this.until(() => p.y >= top - 0.6 && p.grounded, max, () => ({ x: dx, z: dz })); }
  /** Out of the tub, into the water, and back on the tiles where a splash puts you. */
  leaveBath(i: (n: number) => Partial<Input> = (n) => ({ jump: n % 30 === 0, jumpHeld: n % 30 < 6 })): boolean { const p = this.g.p; let n = 0; return this.until(() => p.z > 90 && p.y < 1 && p.grounded, 25, () => ({ ...this.dir(172, 100), ...i(n++) })); }
  talk(x: number, z: number): boolean { if (!this.go(x, z, 3.2)) return false; return this.until(() => !!this.g.hint, 3, () => this.dir(x, z)) && (this.tick({ act: true }), true); }
  /** Gather until there is enough. */
  gather(need: Partial<Record<Res, number>>, max = 260, room?: string): boolean {
    const g = this.g, s = g.s, end = this.t + max, short = () => Object.entries(need).filter(([k, n]) => s.inv[k as Res] < n!).map(([k]) => k as Res), from: Record<string, Res[]> = { tuft: ['strand'], crayon: ['stick'], stack: ['block'], mound: ['crumb', 'button', 'spark', 'loop'], clump: ['fluff'] }; const bad = new Set<number>();
    while (this.t < end) { const w = short(); if (!w.length) return true; const p = g.p, can = (k: string) => (k === 'tuft' ? g.has('snips') : k === 'clump' ? true : k === 'mound' ? g.has('scoop') : g.has('rattle')); const L = [...g.loose.filter((l) => w.includes(l.k as Res) && l.y < 1).map((l) => ({ x: l.x, z: l.z, n: l.n, q: null as null | (typeof g.nodes)[0] })), ...g.nodes.filter((n) => !n.gone && can(n.k) && from[n.k].some((k) => w.includes(k))).map((n) => ({ x: n.x, z: n.z, n: n.n, q: n }))].filter((o) => !bad.has(o.n) && (!room || g.room.id !== room || this.inRoom(o.x, o.z, room))).sort((a, b) => dist(a.x, a.z, p.x, p.z) - dist(b.x, b.z, p.x, p.z)); const o = L[0]; if (!o) return false;
      if (!this.go(o.x, o.z, o.q ? 2.4 : 1.3, 18)) { bad.add(o.n); continue; } if (o.q) { for (let k = 0; k < 6 && !o.q.gone; k++) { this.until(() => p.swing <= 0.1, 1); this.tick({ ...this.dir(o.x, o.z), act: true }); this.wait(0.3); } if (!o.q.gone) bad.add(o.n); this.wait(0.5); } else this.wait(0.1); }
    return !short().length;
  }
  inRoom(x: number, z: number, id: string): boolean { const R = { nursery: [0, 0, 120, 110], hall: [0, 113, 340, 147], living: [0, 150, 185, 290], kitchen: [188, 150, 340, 290], laundry: [218, 0, 340, 110], bath: [123, 90, 215, 110] }[id]!; return x > R[0] && z > R[1] && x < R[2] && z < R[3]; }
  put(id: PieceId, yaw: number, rot = 0): boolean { this.g.p.yaw = yaw; return !!build(this.g, id, rot, yaw); }
}

/** What closing the page and coming back does. */
export const reload = (b: Bot): Bot => { const c = new Bot({}, new Game(JSON.parse(JSON.stringify(b.g.s)), true)); c.near2 = false; return c; };
