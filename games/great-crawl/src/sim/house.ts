import { World, solid, type Solid } from './world';
import { rng, type Rng } from './util';

// The house, as one list of parts. Each part is drawn, and most can be bumped into or stood on.
export type Mat = 'plain' | 'wood' | 'fabric' | 'knit' | 'tile' | 'check' | 'boards' | 'paper' | 'metal' | 'glow' | 'foam';
export type RoomId = 'nursery' | 'hall' | 'living' | 'kitchen' | 'bath' | 'laundry';
export interface Part {
  sh: 'box' | 'cyl' | 'ball' | 'cone' | 'cushion' | 'ring';
  x: number; y: number; z: number; w: number; h: number; d: number; // y is the bottom
  yaw: number; tx: number; tz: number;
  col: number; col2?: number; mat: Mat; room: RoomId; bev: number; cast: boolean;
}
export interface Room { id: RoomId; name: string; x0: number; z0: number; x1: number; z1: number; wall: number; trim: number; floor: number; mat: Mat }
export interface Rug { round: boolean; x: number; z: number; hx: number; hz: number; pal: [number, number, number, number]; kind: number; fuzz: number }
export interface Decal { text: string; x: number; y: number; z: number; yaw: number; flat?: boolean; w: number; h: number; col: string; bg?: string; pic?: string; room: RoomId }
export interface Lamp { x: number; y: number; z: number; col: number; r: number; power: number; night: boolean }
export interface Window { x: number; z: number; y: number; w: number; h: number; nx: number; nz: number }
export interface Spot { x: number; z: number; y: number }

export const ROOMS: Room[] = [
  { id: 'nursery', name: 'The Nursery', x0: 0, z0: 0, x1: 120, z1: 110, wall: 0x9cc9c0, trim: 0xf6efdf, floor: 0xe0b483, mat: 'boards' },
  { id: 'bath', name: 'The Great Flood', x0: 123, z0: 0, x1: 215, z1: 110, wall: 0x8fc3dc, trim: 0xf4f7f7, floor: 0xd9ecee, mat: 'tile' },
  { id: 'laundry', name: 'The Laundry', x0: 218, z0: 0, x1: 340, z1: 110, wall: 0x9a8fb0, trim: 0xe4dcec, floor: 0xa9a3b5, mat: 'tile' },
  { id: 'hall', name: 'The Long Hall', x0: 0, z0: 113, x1: 340, z1: 147, wall: 0xb9c39a, trim: 0xf7f1de, floor: 0xcf9a68, mat: 'boards' },
  { id: 'living', name: 'The Rug Lands', x0: 0, z0: 150, x1: 185, z1: 290, wall: 0xe0b48c, trim: 0xfaf0e0, floor: 0xd6a273, mat: 'boards' },
  { id: 'kitchen', name: 'The Kitchen', x0: 188, z0: 150, x1: 340, z1: 290, wall: 0xf0d489, trim: 0xfffaf0, floor: 0xf1e6d2, mat: 'check' },
];
export const roomAt = (x: number, z: number): Room => {
  let best = ROOMS[0], bd = 1e9;
  for (const r of ROOMS) { const d = Math.max(r.x0 - x, x - r.x1, 0) + Math.max(r.z0 - z, z - r.z1, 0); if (d < bd) { bd = d; best = r; } }
  return best;
};
export const CEIL = 62;
const WHITE = 0xfbf6ec, OAK = 0xcf9a5f, WALNUT = 0x8a5a3a, CORAL = 0xe8745c, TEAL = 0x3f9c97, SUN = 0xf3b843, PLUM = 0x8b5b8f, SKY = 0x6fb1dc, LEAF = 0x7fae58, ROSE = 0xe79aa6, NAVY = 0x35507d, CREAM = 0xf3e3c3;
export const TOYS = [CORAL, TEAL, SUN, PLUM, SKY, LEAF, ROSE];

type Opt = Partial<Omit<Part, 'sh' | 'room'>> & { solid?: boolean; climb?: boolean; bounce?: number; ghost?: boolean };

export class House {
  parts: Part[] = []; rugs: Rug[] = []; decals: Decal[] = []; lamps: Lamp[] = []; windows: Window[] = [];
  world = new World();
  rnd: Rng = rng(4);
  lint!: Solid; // the wall of lint at the laundry door
  spots: Record<string, Spot> = {};
  socks: Spot[] = [];
  private room: RoomId = 'nursery';

  constructor(public festive = false) {
    this.shell(); this.nursery(); this.hall(); this.living(); this.kitchen(); this.bath(); this.laundry();
    this.hideSocks();
  }

  part(sh: Part['sh'], x: number, y: number, z: number, w: number, h: number, d: number, col: number, mat: Mat = 'plain', o: Opt = {}): Part {
    const p: Part = { sh, x, y, z, w, h, d, yaw: o.yaw ?? 0, tx: o.tx ?? 0, tz: o.tz ?? 0, col, col2: o.col2, mat, room: this.room, bev: o.bev ?? Math.min(0.35, Math.min(w, h, d) * 0.3), cast: o.cast ?? true };
    this.parts.push(p);
    if (o.solid !== false) this.world.add(solid(sh === 'cyl' || sh === 'ball' || sh === 'cone' || sh === 'ring' ? 'cyl' : 'box', x, y, z, w, h, d, p.yaw, { climb: o.climb, bounce: o.bounce, ghost: o.ghost }));
    return p;
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: number, mat: Mat = 'plain', o: Opt = {}): Part { return this.part('box', x, y, z, w, h, d, col, mat, o); }
  cyl(x: number, y: number, z: number, r: number, h: number, col: number, mat: Mat = 'plain', o: Opt = {}): Part { return this.part('cyl', x, y, z, r * 2, h, r * 2, col, mat, o); }
  ball(x: number, y: number, z: number, r: number, col: number, mat: Mat = 'plain', o: Opt = {}): Part { return this.part('ball', x, y - r, z, r * 2, r * 2, r * 2, col, mat, { solid: false, ...o }); }
  /** Solid with nothing drawn. */
  wall(x: number, y: number, z: number, w: number, h: number, d: number, o: Partial<Solid> = {}, yaw = 0): Solid { return this.world.add(solid('box', x, y, z, w, h, d, yaw, o)); }
  at(name: string, x: number, z: number, y = 0): void { this.spots[name] = { x, z, y }; }
  book(x: number, z: number, y: number, w: number, d: number, h: number, col: number, yaw = 0): void {
    this.box(x, y, z, w, h, d, col, 'paper', { yaw, bev: 0.12 });
    this.parts.push({ sh: 'box', x: x + Math.cos(yaw) * 0.25, y: y + h * 0.14, z: z - Math.sin(yaw) * 0.25, w: w, h: h * 0.72, d: d * 0.94, yaw, tx: 0, tz: 0, col: 0xfaf3df, mat: 'paper', room: this.room, bev: 0.02, cast: false });
  }
  table(x: number, z: number, w: number, d: number, top: number, th: number, leg: number, col: number, mat: Mat = 'wood', legCol = col): void {
    this.box(x, top - th, z, w, th, d, col, mat, { bev: 0.5 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) this.box(x + a * (w / 2 - leg), 0, z + b * (d / 2 - leg), leg, top - th, leg, legCol, mat);
  }
  /** A cloth hanging down that Alex can climb. */
  cloth(x: number, y: number, z: number, w: number, h: number, d: number, col: number, col2: number): void {
    this.box(x, y, z, w, h, d, col, 'knit', { climb: true, col2, bev: 0.2 });
    const wide = w > d, n = Math.floor((wide ? w : d) / 1.1);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; this.box(x + (wide ? t * w : 0), y - 0.7, z + (wide ? 0 : t * d), 0.3, 0.9, 0.3, col2, 'knit', { solid: false, bev: 0.08 }); }
  }

  private shell(): void {
    const T = 3, E = 20;
    // Outer walls. Drawn by the renderer from ROOMS; here they only stop people.
    this.wall(-E / 2, 0, 145, E, CEIL, 340, { ghost: true }); this.wall(340 + E / 2, 0, 145, E, CEIL, 340, { ghost: true });
    this.wall(170, 0, -E / 2, 380, CEIL, E, { ghost: true }); this.wall(170, 0, 290 + E / 2, 380, CEIL, E, { ghost: true });
    const span = (a: number, b: number, z: number, top = CEIL, y = 0) => this.wall((a + b) / 2, y, z, b - a, top, T);
    // Between the top rooms and the hall
    for (const [a, b] of [[0, 80], [104, 160], [184, 260], [284, 340]]) span(a, b, 111.5);
    for (const [a, b] of [[80, 104], [160, 184], [260, 284]]) span(a, b, 111.5, CEIL, 50);
    for (const [a, b] of [[0, 40], [80, 290], [314, 340]]) span(a, b, 148.5);
    span(40, 80, 148.5, CEIL, 50); span(290, 314, 148.5, CEIL, 50);
    this.wall(121.5, 0, 55, T, CEIL, 113); this.wall(216.5, 0, 55, T, CEIL, 113);
    this.wall(186.5, 0, 174, T, CEIL, 52); this.wall(186.5, 0, 265, T, CEIL, 50); this.wall(186.5, 50, 220, T, 20, 40);
  }

  private nursery(): void {
    this.room = 'nursery';
    this.rugs.push({ round: true, x: 58, z: 58, hx: 31, hz: 31, pal: [0xf4e3c1, 0xf0b65a, 0xe9806a, 0x74b7ad], kind: 0, fuzz: 1 });
    // Crib
    const cx = 15, cz = 32;
    for (const a of [-1, 1]) for (const b of [-1, 1]) { this.box(cx + a * 10, 0, cz + b * 19.5, 2, 25, 2, WHITE, 'wood'); this.ball(cx + a * 10, 25.6, cz + b * 19.5, 1.3, SUN, 'wood'); }
    this.box(cx, 8.4, cz, 20, 1.6, 39, WHITE, 'wood'); this.box(cx, 10, cz, 18.4, 3, 37, 0xeaf2f0, 'fabric', { bounce: 8, bev: 1 });
    for (const b of [-1, 1]) { this.box(cx, 21, cz + b * 19.5, 18, 1.5, 1.4, WHITE, 'wood', { solid: false }); for (let i = 0; i < 6; i++) this.box(cx - 7.5 + i * 3, 10, cz + b * 19.5, 0.8, 11, 0.8, WHITE, 'wood', { solid: false }); this.wall(cx, 10, cz + b * 19.5, 18, 12.5, 1.2, { ghost: true }); }
    this.box(cx - 10, 21, cz, 1.4, 1.5, 37, WHITE, 'wood', { solid: false }); for (let i = 0; i < 12; i++) this.box(cx - 10, 10, cz - 16.5 + i * 3, 0.8, 11, 0.8, WHITE, 'wood', { solid: false });
    this.wall(cx - 10, 10, cz, 1.2, 12.5, 37, { ghost: true });
    this.box(cx + 10, 10, cz, 1.4, 4.2, 37, WHITE, 'wood');
    this.cloth(cx + 11.4, 0.8, cz + 4, 1.3, 13.6, 11, CORAL, CREAM);
    this.box(cx + 9.5, 14.2, cz + 4, 5, 0.6, 11, CORAL, 'knit', { col2: CREAM });
    this.part('cushion', cx - 2, 13, cz - 13, 12, 3, 8, 0xfdf4e3, 'fabric', { bounce: 9 });
    // Drawers pulled out into a staircase
    const dz = 12;
    this.box(75, 0, 6.5, 30, 17.8, 11, 0xf0e2c8, 'wood', { bev: 0.4 });
    ([[67.7, 4.6, 12], [82.3, 6.8, 10], [67.7, 9, 8], [82.3, 11.2, 6], [67.7, 13.4, 4], [82.3, 15.6, 2.6]] as const).forEach(([x, top, out], i) => {
      const c = [TEAL, SUN, CORAL, SKY, LEAF, ROSE][i];
      this.box(x, top - 3.7, dz + out / 2 - 0.3, 13.8, 3.7, out, c, 'wood', { bev: 0.3 });
      this.ball(x, top - 1.8, dz + out + 0.3, 0.8, WHITE, 'wood');
      this.part('box', x, top - 0.02, dz + out / 2 - 0.6, 12.4, 0.12, Math.max(1, out - 1.4), 0xe8d9c0, 'fabric', { solid: false, bev: 0.02, cast: false });
    });
    this.cyl(84, 17.8, 6, 2.4, 1, WALNUT, 'wood'); this.cyl(84, 18.8, 6, 0.6, 5, WALNUT, 'wood'); this.part('cone', 84, 23.4, 6, 8, 5, 8, CREAM, 'glow', { solid: false });
    this.lamps.push({ x: 84, y: 25, z: 7, col: 0xffc27a, r: 60, power: 1.3, night: true });
    this.book(75, 5, 17.8, 7, 5, 1.2, NAVY, 0.2);
    this.at('star1', 65.5, 7, 17.8);
    // Toy shelf with a scarf to climb
    const sx = 115.4;
    for (const y of [0, 7, 14, 21]) this.box(sx, y, 55, 8, 0.8, 36, WHITE, 'wood');
    for (const z of [37.4, 49, 61, 72.6]) this.box(sx, 0.8, z, 8, 20.2, 0.8, WHITE, 'wood');
    this.wall(119.2, 0, 55, 1, 21.8, 36);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const z = 43 + c * 12, y = r * 7 + 0.8, k = (r * 3 + c) % 5, col = TOYS[(r * 2 + c) % 7];
      if (k === 0) { this.box(116, y, z, 5, 4, 8, 0xd9b98a, 'fabric'); this.ball(115.5, y + 4.6, z + 1.5, 1.5, col, 'knit'); this.ball(116, y + 4.5, z - 2, 1.3, TOYS[(r + c + 3) % 7], 'plain'); }
      if (k === 1) for (let i = 0; i < 4; i++) this.box(116.2, y, z - 3 + i * 1.7, 4.4, 4.6 - (i % 2) * 0.7, 1.4, TOYS[(i + r) % 7], 'paper', { bev: 0.1 });
      if (k === 2) this.ball(115.8, y + 2.4, z, 2.4, col, 'plain');
      if (k === 3) { this.cyl(116, y, z, 2.2, 1.2, col); this.cyl(116, y + 1.2, z, 1.7, 1.1, TOYS[(c + 1) % 7]); this.cyl(116, y + 2.3, z, 1.2, 1, TOYS[(c + 4) % 7]); }
      if (k === 4) { this.box(116, y, z, 4, 2, 6, col, 'wood'); for (const a of [-1, 1]) this.ball(114.3, y + 0.8, z + a * 2, 0.8, WALNUT, 'wood'); }
    }
    this.cloth(110.9, 1, 40.5, 0.8, 20.8, 5, PLUM, SUN); this.box(112.6, 21.8, 40.5, 4, 0.4, 5, PLUM, 'knit', { col2: SUN, bev: 0.1 });
    // Toy chest
    this.box(106, 0, 12, 20, 8, 13, OAK, 'wood', { bev: 0.5 }); this.box(106, 8, 4.4, 20, 11, 1.2, OAK, 'wood', { solid: false, tx: -0.2 });
    for (let i = 0; i < 9; i++) this.ball(98.5 + i * 1.9, 8.2 + (i % 3) * 0.5, 9 + (i % 4) * 2, 1.6 + (i % 2) * 0.4, TOYS[i % 7], i % 2 ? 'knit' : 'plain');
    this.toyBlock(94.5, 0, 15, 4, 'B', CORAL, 0.2); this.toyBlock(94, 0, 9, 4, 'C', TEAL, -0.15); this.toyBlock(94.2, 4, 9.2, 3, '3', SUN, 0.4);
    // The big bear in the corner
    const bear = 0xc79261;
    this.ball(14, 7, 94, 7.6, bear, 'fabric'); this.ball(14, 17.5, 94.4, 6, bear, 'fabric'); this.ball(16.3, 16.2, 89.6, 2.6, 0xe7c79d, 'fabric'); this.ball(17.2, 16.9, 87.4, 0.8, 0x4a3226);
    for (const a of [-1, 1]) { this.ball(14 + a * 4.6, 22.6, 95, 2.3, bear, 'fabric'); this.ball(14.9 + a * 2.4, 19, 89.4, 0.6, 0x2d211b); this.ball(15 + a * 6.5, 3, 85, 3.4, bear, 'fabric'); this.ball(15 + a * 6.8, 3, 82, 2.6, 0xe7c79d, 'fabric'); this.ball(14 + a * 7.6, 10, 91, 2.9, bear, 'fabric'); }
    this.world.add(solid('cyl', 14, 0, 94, 15, 13, 15, 0, { climb: true })); this.world.add(solid('cyl', 14, 13, 94.4, 11, 10, 11, 0, { climb: true }));
    for (const a of [-1, 1]) this.world.add(solid('cyl', 15 + a * 6.5, 0, 84.4, 6, 5.6, 6, 0, { bounce: 7 }));
    // Loose toys on the floor
    this.toyBlock(59.4, 0, 96, 5, 'A', CORAL, 0.15); this.toyBlock(53, 0, 97, 5, 'L', TEAL, -0.1); this.toyBlock(46.5, 0, 95.6, 5, 'E', SUN, 0.08); this.toyBlock(40, 0, 96.8, 5, 'X', SKY, -0.22);
    this.cyl(30, 0, 70, 4, 1.8, CORAL, 'plain'); this.cyl(30, 1.8, 70, 3.2, 1.7, SUN, 'plain'); this.cyl(30, 3.5, 70, 2.4, 1.6, TEAL, 'plain'); this.ball(30, 6.3, 70, 1.4, SKY);
    this.part('cushion', 102, 0, 92, 13, 3.4, 13, SKY, 'fabric', { bounce: 12, yaw: 0.3 }); this.part('cushion', 108, 0, 80, 11, 3, 11, SUN, 'fabric', { bounce: 11, yaw: -0.2 });
    this.ball(74, 5, 88, 5, ROSE, 'plain', { solid: true, col2: WHITE });
    // The sleeping draft snake across the door
    for (let i = 0; i < 9; i++) this.ball(80.6 + i * 2.9, 1.9, 107.6, 2.05, i % 2 ? LEAF : SUN, 'knit');
    this.ball(78, 2.1, 107, 2.5, LEAF, 'knit'); this.ball(77.4, 3.7, 105.6, 0.5, 0x2d211b);
    this.wall(92, 0, 107.6, 32, 3.8, 3.6, { climb: true });
    this.windows.push({ x: 0, z: 76, y: 24, w: 30, h: 26, nx: 1, nz: 0 });
    this.decals.push({ text: '', pic: 'moon', x: 75, y: 34, z: 0.3, yaw: 0, w: 14, h: 14, col: '#fff', room: 'nursery' }, { text: '', pic: 'whale', x: 42, y: 30, z: 0.3, yaw: 0, w: 16, h: 12, col: '#fff', room: 'nursery' });
    this.at('start', 36, 33); this.at('moss', 42, 44); this.at('snake', 92, 104); this.at('shelf', 62, 30);
  }

  toyBlock(x: number, y: number, z: number, s: number, t: string, col: number, yaw = 0): void {
    this.box(x, y, z, s, s, s, col, 'wood', { yaw, bev: s * 0.09 });
    const hex = `#${col.toString(16).padStart(6, '0')}`;
    for (let i = 0; i < 4; i++) { const a = yaw + (i * Math.PI) / 2; this.decals.push({ text: t, x: x + Math.sin(a) * (s / 2 + 0.03), y: y + s / 2, z: z + Math.cos(a) * (s / 2 + 0.03), yaw: a, w: s * 0.78, h: s * 0.78, col: hex, bg: '#fbf3df', room: this.room }); }
  }

  private hall(): void {
    this.room = 'hall';
    this.rugs.push({ round: false, x: 170, z: 130, hx: 140, hz: 7.5, pal: [0x9c4a4a, 0xe8c98a, 0x3f6470, 0xf3e3c3], kind: 1, fuzz: 0.6 });
    this.table(150, 117.2, 38, 7, 19, 1.4, 1.6, WALNUT); this.box(150, 4, 117.2, 35, 0.9, 6, WALNUT, 'wood');
    this.cyl(140, 19, 117, 2.4, 6, TEAL, 'plain'); for (let i = 0; i < 6; i++) { const a = i * 1.05; this.box(140 + Math.cos(a) * 1.2, 24, 117 + Math.sin(a), 0.25, 8, 0.25, LEAF, 'plain', { solid: false, tx: Math.sin(a) * 0.25, tz: -Math.cos(a) * 0.25 }); this.ball(140 + Math.cos(a) * 3.2, 32, 117 + Math.sin(a) * 3, 1.5, [ROSE, SUN, CORAL][i % 3], 'fabric'); }
    this.cloth(163, 1, 121.2, 5, 18.6, 0.8, ROSE, WHITE);
    // Shoes
    const shoe = (x: number, z: number, yaw: number, c: number) => {
      this.box(x, 0, z, 5.2, 1, 14, 0xf4efe4, 'plain', { yaw, bev: 0.4 }); this.box(x, 1, z, 4.8, 2.4, 13, c, 'fabric', { yaw, bev: 0.9 });
      const f = (k: number) => [x - Math.sin(yaw) * k, z - Math.cos(yaw) * k] as const, [bx, bz] = f(3.4);
      this.box(bx, 3.4, bz, 4.8, 2.4, 6, c, 'fabric', { yaw, bev: 0.8 });
      for (let i = 0; i < 4; i++) { const [lx, lz] = f(-0.4 - i * 1.3); this.box(lx, 3.3, lz, 3.2, 0.3, 0.5, WHITE, 'plain', { yaw, solid: false, bev: 0.1 }); }
    };
    shoe(226, 143.4, 1.52, NAVY); shoe(241, 143, 1.66, NAVY); shoe(256, 143.2, -1.5, CORAL); shoe(270.5, 143, -1.64, CORAL);
    this.box(110, 0, 143, 22, 13, 7, WHITE, 'wood', { bev: 0.4 }); this.part('cushion', 110, 13, 143, 21, 2, 7, SUN, 'fabric', { bounce: 9 });
    this.cloth(104, 1, 138.9, 6, 13, 0.9, TEAL, CREAM);
    for (const [x, z, c, a] of [[30, 120, NAVY, 0.3], [66, 139, CORAL, -0.2], [128, 140.5, LEAF, 0.1], [196, 120, PLUM, -0.25], [212, 141, TEAL, 0.2], [262, 120.5, SUN, 0.35], [282, 139.5, CORAL, 0.15], [321, 121, SKY, 0]] as const) this.book(x, z, 0, 8, 6, 1.7, c, a);
    this.cyl(12, 0, 119, 3.5, 13, 0x6f8f9c, 'metal'); this.box(11, 6, 119, 0.7, 19, 0.7, CORAL, 'fabric', { solid: false, tz: 0.12 }); this.box(13.4, 6, 120, 0.7, 17, 0.7, NAVY, 'fabric', { solid: false, tz: -0.15 });
    this.box(338.4, 0, 130, 2.4, 48, 24, 0x5c7f8c, 'wood', { bev: 0.4 }); this.ball(336.4, 23, 121, 1.2, SUN, 'metal'); this.rugs.push({ round: false, x: 324, z: 130, hx: 8, hz: 10, pal: [0x8a6a44, 0x6f5333, 0x8a6a44, 0xd9b98a], kind: 2, fuzz: 1.1 });
    // Gus's flap
    this.box(305, 0, 113.5, 18, 8, 0.8, 0x4b4660, 'plain', { solid: false }); this.box(305, 0.3, 113.9, 15.4, 6.6, 0.4, 0x2c2838, 'fabric', { solid: false });
    this.decals.push({ text: 'GUS', x: 305, y: 9.4, z: 113.4, yaw: 0, w: 7, h: 2.6, col: '#f3b843', room: 'hall' });
    for (const [x, p] of [[60, 'hills'], [215, 'boat'], [240, 'moon'], [190, 'whale']] as const) this.decals.push({ text: '', pic: p, x, y: 32, z: x === 60 ? 146.7 : 113.3, yaw: x === 60 ? Math.PI : 0, w: 15, h: 12, col: '#fff', room: 'hall' });
    this.lamps.push({ x: 60, y: 44, z: 130, col: 0xffd9a0, r: 70, power: 0.8, night: true }, { x: 250, y: 44, z: 130, col: 0xffd9a0, r: 70, power: 0.8, night: true });
    this.at('hall', 92, 126); this.at('hallbook', 128, 140.5, 1.7);
  }

  private living(): void {
    this.room = 'living';
    this.rugs.push({ round: false, x: 86, z: 220, hx: 54, hz: 34, pal: [0x31506f, 0xe3b264, 0xc4563f, 0xf1dfbd], kind: 3, fuzz: 1.5 });
    // Sofa
    const S = 0x3f7f86, S2 = 0x4d929a;
    this.box(86, 5, 273, 88, 4, 28, S, 'fabric', { bev: 0.8 }); this.box(86, 9, 284.5, 88, 20, 6, S, 'fabric', { bev: 1.6 });
    for (const a of [-1, 1]) this.box(86 + a * 42, 5, 273, 7, 14, 28, S, 'fabric', { bev: 1.8 });
    for (let i = 0; i < 3; i++) { this.part('cushion', 60 + i * 26, 9, 270, 25.4, 4.6, 22, S2, 'fabric', { bounce: 13 }); this.part('cushion', 60 + i * 26, 13, 281, 24, 15, 5, S2, 'fabric'); }
    for (const x of [46, 126]) for (const z of [261, 285]) this.cyl(x, 0, z, 1.6, 5, WALNUT, 'wood');
    this.part('cushion', 54, 13.4, 274, 12, 11, 5, SUN, 'fabric', { tx: -0.3, solid: false }); this.part('cushion', 119, 13.4, 274, 12, 11, 5, CORAL, 'fabric', { tx: -0.35, solid: false });
    this.cloth(66, 0.8, 258.4, 12, 12.4, 1, SUN, WHITE); this.box(66, 13.2, 263, 12, 0.5, 10, SUN, 'knit', { col2: WHITE, bev: 0.15 });
    this.at('flop', 86, 276); this.at('sofa', 86, 254);
    // Low table, with books to climb
    this.table(86, 222, 44, 24, 13.4, 1.5, 2, OAK);
    [[58, 210, 2], [55, 215, 4], [57.5, 220.5, 6], [55.5, 226, 8.2], [59, 231, 10.6]].forEach(([x, z, h], i) => { for (let y = 0, k = 0; y < h - 0.1; k++) { const th = Math.min(2, h - y); this.book(x + ((k * 7) % 3) * 0.3, z, y, 8, 6, th, TOYS[(i + k) % 7], ((k % 3) - 1) * 0.12 + 1.57); y += th; } });
    this.cyl(76, 13.4, 220, 2.6, 4, WHITE, 'plain'); this.part('ring', 79.2, 14.2, 220, 3, 3, 1, WHITE, 'plain', { solid: false, tx: 0 }); this.cyl(76, 17.2, 220, 2.2, 0.2, 0x6a4630, 'plain', { solid: false });
    this.book(98, 224, 13.4, 9, 7, 1.4, NAVY, 0.4); this.box(90, 13.4, 215, 2.2, 1, 7, 0x2f2b35, 'plain', { yaw: 0.6 });
    // TV bench
    this.box(112, 1.4, 157, 60, 12, 12, OAK, 'wood', { bev: 0.5 }); for (const x of [86, 138]) this.box(x, 0, 157, 2, 1.4, 10, WALNUT, 'wood');
    this.box(112, 17, 153.5, 54, 29, 1.8, 0x23232b, 'plain', { bev: 0.4 }); this.box(112, 13.4, 154, 16, 4, 3, 0x23232b, 'plain');
    this.decals.push({ text: '', pic: 'tv', x: 112, y: 31.5, z: 154.5, yaw: 0, w: 51, h: 26, col: '#fff', room: 'living' });
    this.cloth(132, 1, 163.5, 6, 12.6, 0.9, CORAL, CREAM);
    // Armchair
    this.box(18, 4, 226, 26, 5, 24, 0xc06a4b, 'fabric', { bev: 1 }); this.part('cushion', 20, 9, 226, 20, 4, 17, 0xd17f5e, 'fabric', { bounce: 12 }); this.box(7, 9, 226, 5, 19, 24, 0xc06a4b, 'fabric', { bev: 1.6 });
    for (const a of [-1, 1]) { this.box(19, 9, 226 + a * 10.4, 23, 7, 4.4, 0xc06a4b, 'fabric', { bev: 1.4 }); for (const x of [8, 28]) this.cyl(x, 0, 226 + a * 9, 1.1, 4, WALNUT, 'wood'); }
    this.cloth(31.6, 0.8, 226, 0.9, 12, 7, LEAF, CREAM);
    // Bookcase
    for (const y of [0, 9, 18, 27, 36]) this.box(5.4, y, 186, 10, 1, 40, WALNUT, 'wood'); for (const z of [166.5, 205.5]) this.box(5.4, 0, z, 10, 37, 1, WALNUT, 'wood'); this.wall(0.6, 0, 186, 1, 37, 40);
    for (let r = 0; r < 4; r++) { let z = 169; let i = r; while (z < 200) { const t = 1.6 + this.rnd() * 1.6, h = 5 + this.rnd() * 2.6; if (z > 178 + r * 5 && z < 186 + r * 5) { z += 9; continue; } this.box(3.8, r * 9 + 1, z, 6, h, t, TOYS[(i++ * 3 + r) % 7], 'paper', { bev: 0.12 }); z += t + 0.1; } }
    this.cloth(11, 1, 195, 0.9, 36, 6, NAVY, SUN); this.box(8, 37, 195, 6, 0.4, 6, NAVY, 'knit', { col2: SUN, bev: 0.1 });
    // Marble's bed
    this.part('cushion', 146, 0, 256, 30, 2.4, 26, 0xb9a2c4, 'fabric', { bounce: 0 }); this.part('ring', 146, 0.4, 256, 34, 4, 30, 0x957ba5, 'knit', { solid: false });
    this.at('marble', 146, 256, 2.4);
    this.ball(172, 4, 240, 4, 0xd9534a, 'knit', { solid: true }); this.at('yarnball', 172, 240);
    // A tree in December, a big plant the rest of the year
    const tx = 164, tz = 172;
    if (this.festive) {
      this.cyl(tx, 0, tz, 5, 5, WALNUT, 'wood'); this.cyl(tx, 5, tz, 1.4, 6, 0x6b4a30, 'wood');
      for (let i = 0; i < 6; i++) this.part('cone', tx, 8 + i * 6.4, tz, 34 - i * 5, 11, 34 - i * 5, i % 2 ? 0x2f7a55 : 0x37885f, 'fabric', { solid: false });
      const L = [0xff6a5a, 0xffd166, 0x6fd3ff, 0xb48cff, 0x8be08b];
      for (let i = 0; i < 46; i++) { const t = i / 46, a = i * 2.4, r = (1 - t) * 15.6 + 1.2; this.ball(tx + Math.cos(a) * r, 10 + t * 36, tz + Math.sin(a) * r, i % 3 ? 0.45 : 1.25, L[i % 5], i % 3 ? 'glow' : 'plain', { cast: false }); }
      this.part('ball', tx, 47.5, tz, 4, 4, 4, SUN, 'glow', { solid: false });
      const gift = (x: number, z: number, w: number, h: number, c: number, r: number, a: number) => { this.box(x, 0, z, w, h, w, c, 'paper', { yaw: a, bev: 0.2 }); for (const k of [0, 1]) this.box(x, -0.02, z, k ? w + 0.1 : 1.2, h + 0.1, k ? 1.2 : w + 0.1, r, 'fabric', { yaw: a, solid: false, bev: 0.05 }); this.ball(x, h + 0.6, z, 1, r, 'fabric'); };
      gift(150, 164, 8, 6, CORAL, WHITE, 0.2); gift(148, 173, 7, 4, TEAL, SUN, -0.3); gift(154, 184, 9, 8, NAVY, CORAL, 0.1); gift(172, 188, 7, 5, SUN, PLUM, 0.5);
    } else {
      this.cyl(tx, 0, tz, 8, 11, 0xd98c63, 'plain'); this.cyl(tx, 10.4, tz, 7.2, 0.8, 0x5b4332, 'fabric', { solid: false }); this.cyl(tx, 11, tz, 0.9, 16, 0x7a6040, 'wood');
      for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 16 + i * 1.6, r = 6 + (i % 4) * 2.4; this.ball(tx + Math.cos(a) * r, y, tz + Math.sin(a) * r, 4.4, i % 2 ? LEAF : 0x5f9650, 'fabric').h = 1.6; }
      this.box(150, 0, 164, 8, 6, 8, CORAL, 'paper', { yaw: 0.2 }); this.box(148, 0, 173, 7, 4, 7, TEAL, 'paper', { yaw: -0.3 }); this.box(154, 0, 184, 9, 8, 9, NAVY, 'paper', { yaw: 0.1 }); this.box(172, 0, 188, 7, 5, 7, SUN, 'paper', { yaw: 0.5 });
    }
    this.cyl(30, 0, 270, 4.5, 1, WALNUT, 'wood'); this.cyl(30, 1, 270, 0.7, 38, WALNUT, 'wood'); this.part('cone', 30, 37, 270, 18, 10, 18, CREAM, 'glow', { solid: false });
    this.lamps.push({ x: 30, y: 40, z: 268, col: 0xffb869, r: 90, power: 1.7, night: true }); if (this.festive) this.lamps.push({ x: 158, y: 22, z: 182, col: 0xff9f80, r: 60, power: 1, night: true });
    this.toyBlock(150, 0, 204, 4, '1', LEAF, 0.4); this.toyBlock(155, 0, 207, 4, '2', ROSE, 0.1);
    this.windows.push({ x: 148, z: 290, y: 16, w: 40, h: 34, nx: 0, nz: -1 }, { x: 0, z: 250, y: 20, w: 26, h: 28, nx: 1, nz: 0 });
    for (const [x, p] of [[150, 'hills'], [30, 'boat']] as const) this.decals.push({ text: '', pic: p, x, y: 33, z: 150.3, yaw: 0, w: 18, h: 14, col: '#fff', room: 'living' });
  }

  private kitchen(): void {
    this.room = 'kitchen';
    const C = 0x86aa95, TOP = 0xf5efe2;
    // Units along the far wall and the bottom wall
    this.box(333, 2, 232, 14, 32, 86, C, 'wood', { bev: 0.3 }); this.box(332, 34, 232, 17, 1.6, 86, TOP, 'plain'); this.wall(334.5, 0, 232, 10, 2, 86);
    for (let i = 0; i < 6; i++) { const z = 196 + i * 14.3; if (i === 2) { this.box(325.6, 5, z, 1, 26, 13, 0x2f3138, 'metal'); this.box(325, 9, z, 0.5, 14, 10, 0x59391f, 'glow', { solid: false }); this.box(324.4, 27, z, 0.7, 0.7, 10, 0xd6d9dc, 'metal', { solid: false }); continue; } this.box(325.7, 4, z, 0.7, 28, 13, 0x92b7a1, 'wood', { solid: false }); this.ball(325, 26, z + 4.6, 0.7, SUN, 'metal'); }
    this.box(279, 2, 283, 86, 32, 14, C, 'wood', { bev: 0.3 }); this.box(279, 34, 282, 86, 1.6, 17, TOP, 'plain'); this.wall(279, 0, 284.5, 86, 2, 10);
    for (let i = 0; i < 6; i++) { this.box(243 + i * 14.3, 4, 275.7, 13, 28, 0.7, 0x92b7a1, 'wood', { solid: false }); this.ball(247.6 + i * 14.3, 26, 275, 0.7, SUN, 'metal'); }
    this.cloth(262, 2, 274.4, 6, 33.8, 0.9, CORAL, WHITE); this.box(262, 35.6, 277.5, 6, 0.4, 6, CORAL, 'knit', { col2: WHITE, bev: 0.1 });
    this.cyl(300, 35.6, 283, 4, 9, SUN, 'plain'); this.ball(300, 45.5, 283, 1.2, WALNUT, 'wood'); this.cyl(290, 35.6, 284, 3, 7, TEAL, 'plain'); this.box(240, 35.6, 284, 10, 7, 7, 0xc7ccd1, 'metal', { bev: 1 });
    this.box(330, 0, 163, 19, 52, 20, 0xe9eef0, 'metal', { bev: 1 }); this.box(320.2, 20, 156, 0.8, 14, 0.8, 0xb9c0c5, 'metal', { solid: false });
    this.decals.push({ text: '', pic: 'drawing', x: 320.3, y: 24, z: 164, yaw: -Math.PI / 2, w: 8, h: 8, col: '#fff', room: 'kitchen' }, { text: '', pic: 'hills', x: 320.3, y: 13, z: 162, yaw: -Math.PI / 2, w: 7, h: 6, col: '#fff', room: 'kitchen' });
    // Table and chairs
    this.table(250, 215, 46, 32, 20, 1.6, 2.4, OAK);
    this.box(250, 20, 215, 47.4, 0.35, 33.4, CORAL, 'check', { col2: WHITE, bev: 0.1, solid: false }); this.wall(250, 20, 215, 47, 0.35, 33);
    this.cloth(226.2, 1, 215, 0.9, 19.3, 20, CORAL, WHITE); for (const b of [-1, 1]) this.box(250, 15.5, 215 + b * 16.8, 47.4, 4.8, 0.5, CORAL, 'check', { col2: WHITE, solid: false, bev: 0.1 });
    const chair = (x: number, z: number, yaw: number) => {
      const s = Math.sin(yaw), c = Math.cos(yaw), L = (a: number, b: number): [number, number] => [x + a * c + b * s, z - a * s + b * c];
      this.box(x, 10, z, 14, 1.4, 14, WALNUT, 'wood', { yaw }); this.part('cushion', x, 11.3, z, 13, 1.4, 13, LEAF, 'fabric', { yaw, bounce: 8 });
      for (const a of [-1, 1]) for (const b of [-1, 1]) { const [lx, lz] = L(a * 6, b * 6); this.box(lx, 0, lz, 1.4, b < 0 ? 28 : 10, 1.4, WALNUT, 'wood', { yaw }); }
      const [bx, bz] = L(0, -6); this.box(bx, 21, bz, 12, 5, 1, WALNUT, 'wood', { yaw });
    };
    chair(250, 192, 0); chair(250, 238, Math.PI); chair(281, 215, -Math.PI / 2);
    this.cyl(240, 20.3, 209, 5.4, 0.5, WHITE, 'plain'); for (let i = 0; i < 5; i++) this.ball(238.6 + (i % 3) * 1.7, 21.8 + (i > 2 ? 1 : 0), 208 + (i % 2) * 1.8, 1.2, 0x7d5fa8);
    this.cyl(255, 20.3, 222, 2.6, 6.4, SKY, 'plain'); this.box(247, 20.3, 224, 1.2, 0.4, 9, 0xd6d9dc, 'metal', { yaw: 0.5 });
    this.cyl(258, 20.3, 206, 3.2, 4.4, 0xe9c178, 'plain'); this.cyl(258, 24.7, 206, 3.4, 0.8, CORAL, 'plain');
    this.at('cookie', 268, 217, 20.35); this.at('six', 296, 236); this.at('table', 232, 215); this.at('anthole', 192, 284);
    // High chair, bin, bowls
    for (const a of [-1, 1]) for (const b of [-1, 1]) this.box(204 + a * 6, 0, 266 + b * 6, 1.2, 20, 1.2, WHITE, 'wood', { solid: false, tx: b * 0.06, tz: -a * 0.06 }), this.wall(204 + a * 6.4, 0, 266 + b * 6.4, 1.6, 18, 1.6);
    this.box(204, 18.6, 266, 12, 1.4, 12, WHITE, 'wood'); this.box(204, 20, 271, 12, 11, 1.4, SUN, 'fabric'); this.box(204, 26, 260, 15, 1, 7, WHITE, 'plain', { bev: 0.4 });
    this.cloth(197.4, 1, 266, 0.8, 19, 5, SKY, WHITE);
    this.cyl(200, 0, 160, 6, 17, 0x8a949c, 'metal'); this.part('cone', 200, 17, 160, 12.4, 2.4, 12.4, 0x6b757d, 'metal', { solid: false });
    this.cyl(222, 0, 283, 5, 1.7, 0xd9d2f0, 'plain'); this.cyl(222, 1.5, 283, 4.2, 0.3, 0x9b6a3f, 'fabric', { solid: false }); this.cyl(210, 0, 284, 4.4, 1.6, SKY, 'plain'); this.cyl(210, 1.45, 284, 3.7, 0.2, 0xbfe6f5, 'plain', { solid: false });
    this.decals.push({ text: 'MARBLE', x: 222, y: 1, z: 277.95, yaw: Math.PI, w: 5, h: 1.3, col: '#6a4d86', room: 'kitchen' });
    this.box(317, 0, 181, 13, 19, 6, 0xf2c14e, 'paper', { yaw: 0.35, bev: 0.15 }); this.decals.push({ text: 'LOOPS', x: 317 + Math.sin(0.35) * 3.06, y: 13, z: 181 + Math.cos(0.35) * 3.06, yaw: 0.35, w: 11, h: 4, col: '#c4473a', room: 'kitchen' });
    this.lamps.push({ x: 250, y: 44, z: 215, col: 0xffdf9e, r: 85, power: 1.3, night: true });
    this.windows.push({ x: 340, z: 260, y: 40, w: 30, h: 16, nx: -1, nz: 0 });
    this.book(214, 200, 0, 9, 7, 1.7, TEAL, 0.4); this.book(312, 262, 0, 9, 7, 1.7, PLUM, 0.2);
    this.at('kitchen', 206, 218);
  }

  private bath(): void {
    this.room = 'bath';
    this.world.water.push({ x0: 123, z0: 0, x1: 215, z1: 90, y: -0.5, bed: -6 });
    this.cloth(172, 0, 107.4, 25, 5, 3.4, SKY, WHITE); // the rolled towel at the door
    this.box(172, 0, 98, 60, 0.35, 10, 0xe9c9d0, 'knit', { solid: false, bev: 0.1, col2: WHITE });
    // Tub full of foam
    this.box(162, -6, 26, 64, 21, 2, WHITE, 'plain', { bev: 0.8 }); this.box(162, 14, 25.4, 66, 1.4, 4, WHITE, 'plain', { bev: 0.6 }); for (const x of [130.4, 193.6]) { this.box(x, -6, 14, 2, 21, 26, WHITE, 'plain', { bev: 0.8 }); this.box(x, 14, 14, 4, 1.4, 27, WHITE, 'plain', { bev: 0.6 }); }
    this.box(162, -6, 13.5, 61, 18.6, 24, 0xf2f8ff, 'foam', { bounce: 11 }); for (let i = 0; i < 40; i++) this.ball(134 + this.rnd() * 56, 12.4 + this.rnd() * 0.5, 3 + this.rnd() * 20, 1.2 + this.rnd() * 2, 0xffffff, 'foam', { cast: false });
    this.cyl(188, 15, 8, 1, 6, 0xcfd6da, 'metal'); this.box(185, 20, 8, 8, 1.4, 1.8, 0xcfd6da, 'metal'); this.at('tap', 181.6, 8, 19);
    // Stepping stones: sponge, soap, stool
    this.box(146, -1.4, 66, 14, 3.4, 11, SUN, 'foam', { bounce: 11, bev: 0.8, yaw: 0.2 });
    this.box(138, -2, 52, 12, 4.6, 9, ROSE, 'plain', { bev: 1.4, yaw: -0.3 }); this.box(137.5, 2.6, 51.2, 10, 2.4, 7, LEAF, 'plain', { bev: 1, yaw: 0.25 });
    this.cloth(137, 0, 41.4, 10, 8.4, 0.9, TEAL, WHITE); this.box(137, -6, 35.6, 16, 14.6, 11, OAK, 'wood', { bev: 0.5 });
    this.cyl(141.4, 8.6, 33.8, 2, 2.3, CORAL, 'plain'); this.cyl(137, 8.6, 32.6, 2.6, 4.5, SKY, 'plain');
    this.at('bubble', 150, 14, 19.5); this.at('squeak', 172, 86, -0.5); this.at('soap', 146, 72); this.at('bathdoor', 172, 100);
    // Things standing in the water
    this.cyl(203, -6, 36, 5, 12, WHITE, 'plain'); this.cyl(203, 5, 35, 7, 3.6, WHITE, 'plain'); this.box(203, 5, 25, 14, 18, 8, WHITE, 'plain', { bev: 1 });
    this.box(206, -6, 72, 16, 34, 18, 0xdfeaf0, 'wood', { bev: 0.5 }); this.box(205, 28, 72, 19, 2, 21, WHITE, 'plain', { bev: 0.8 }); this.cloth(195, 0.5, 66, 0.9, 29.7, 6, CORAL, WHITE);
    this.cyl(178, -1.6, 50, 4.6, 5, WHITE, 'paper', { bounce: 6 }); this.cyl(178, 3.4, 50, 1.6, 0.05, 0xb58d5e, 'paper', { solid: false });
    this.box(190, -1, 64, 9, 2, 6, CORAL, 'plain', { yaw: 0.5, bev: 0.4 }); this.box(190.4, 1, 63.6, 4, 2.2, 3.4, WHITE, 'plain', { yaw: 0.5 }); this.cyl(191, 3, 63, 0.8, 2.6, SUN, 'plain', { solid: false });
    this.box(158, -0.9, 46, 3.4, 1.6, 22, 0x56b4a4, 'plain', { yaw: 1.1, bev: 0.5 }); for (let i = 0; i < 6; i++) { const k = 6 + i * 0.8; this.box(158 + Math.sin(1.1) * k, 0.5, 46 + Math.cos(1.1) * k, 2.6, 1.5, 0.5, WHITE, 'plain', { yaw: 1.1, solid: false }); }
    this.windows.push({ x: 0 + 175, z: 0, y: 30, w: 26, h: 20, nx: 0, nz: 1 });
    this.lamps.push({ x: 170, y: 46, z: 60, col: 0xbfe3ff, r: 70, power: 0.8, night: true });
  }

  private laundry(): void {
    this.room = 'laundry';
    this.lint = this.wall(272, 0, 109.4, 26, 26, 6);
    for (const [x, c] of [[236, 0xeef1f4], [263, 0xe2e6ec]] as const) {
      this.box(x, 0, 12, 25, 34, 23, c, 'metal', { bev: 0.9 }); this.box(x, 28, 23.8, 24, 5, 0.6, 0xc9ced8, 'plain', { solid: false });
      this.part('ring', x, 7, 24, 19, 19, 3, 0x9aa3b2, 'metal', { solid: false }); this.box(x, 9.4, 23.4, 13, 13, 0.8, 0x4a6b8a, 'plain', { solid: false, bev: 0.3 }); this.ball(x - 8, 30.4, 24, 1.1, 0x59606e, 'metal');
    }
    const basket = (x: number, z: number, r: number, h: number, c: number) => { this.cyl(x, 0, z, r, h, 0xdcc08e, 'knit'); this.part('ring', x, h - 1, z, r * 2 + 1.4, 1.6, r * 2 + 1.4, 0xb8935c, 'knit', { solid: false }); for (let i = 0; i < 8; i++) { const a = i * 2.4; this.ball(x + Math.cos(a) * r * 0.5, h + 0.6 + (i % 3) * 0.7, z + Math.sin(a) * r * 0.5, r * 0.42, TOYS[(i + c) % 7], 'fabric'); } };
    basket(300, 14, 9, 13, 0); basket(228, 96, 7.5, 11, 2);
    this.box(333, 0, 86, 12, 18, 30, 0xc9a06a, 'paper', { bev: 0.3 }); this.box(331, 18, 80, 9, 10, 14, 0xd9b27e, 'paper', { yaw: 0.2, bev: 0.3 }); this.decals.push({ text: 'ODD SOCKS', x: 326.9, y: 10, z: 86, yaw: -Math.PI / 2, w: 18, h: 5, col: '#7a5228', room: 'laundry' });
    this.cloth(326.4, 1, 98, 0.9, 17.4, 5, TEAL, CREAM);
    // The dock
    this.box(336, 0, 52, 5, 5, 12, 0x4b4660, 'plain', { bev: 0.5 }); this.box(333.2, 1.4, 52, 0.6, 1.2, 7, 0x7ee0c0, 'glow', { solid: false });
    this.at('dock', 324, 52); this.at('pile0', 246, 48); this.at('pile1', 288, 40); this.at('pile2', 268, 78); this.at('laundry', 272, 100);
    this.lamps.push({ x: 280, y: 46, z: 55, col: 0xd9c4ff, r: 90, power: 1.2, night: false });
    this.at('lint', 272, 113.5);
  }

  private hideSocks(): void {
    const S: [number, number, number][] = [ // x, z, from what height to drop
      [15, 20, 17], [115, 66, 23], [14, 94, 30], [106, 12, 10], [20, 6, 1], [84, 9, 19],
      [150, 116, 6], [160, 117, 21], [116, 143, 16], [330, 144, 1], [12, 144, 1],
      [6, 180, 40], [126, 276, 20], [98, 216, 15], [8, 283, 1], [110, 156, 15], [177, 163, 1],
      [204, 262, 22], [275, 281, 38], [250, 238, 13], [336, 181, 1],
      [178, 50, 6], [205, 66, 32], [331, 100, 20],
    ];
    this.socks = S.map(([x, z, y]) => ({ x, z, y: Math.max(0, this.world.ground(x, z, 0.4, y).y) }));
  }

  /** Is there clear floor here? */
  free(x: number, z: number, r: number): boolean {
    if (this.world.waterAt(x, z)) return false;
    for (const s of this.world.near(x, z, r)) if (s.y0 < 2 && World.top(s, x, z, r) !== null) return false;
    return true;
  }
}
