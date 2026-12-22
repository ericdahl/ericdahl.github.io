import type { BattleMap, Prop } from '../sim/types';
import { hash2, mix, shade } from './canvas';
import type { Shape } from './shape';
import { floorY } from './terrain';

export interface Glow { x: number; y: number; z: number; color: string; power: number; range: number; flame?: number }
export interface Spin { x: number; y: number; z: number; kind: 'sails' }
export interface PropOut { solid: Shape; sway: Shape; glows: Glow[]; spins: Spin[]; banner: { c1: string; c2: string } }

type Put = (o: PropOut, x: number, y: number, z: number, p: Prop, s: number, snowy: boolean) => void;

const BARK = '#5a4030';
function trunk(o: PropOut, x: number, y: number, z: number, h: number, r: number, c = BARK, lean = 0) { o.solid.cyl(r * 1.25, r * 0.8, h, x + lean * h * 0.4, y + h / 2, z, c, 6, [0, 0, -lean]); }
const leafy = (c: string[]): Put => (o, x, y, z, _p, s, snowy) => {
  const h = 1.0 + hash2(s, 1) * 0.35;
  trunk(o, x, y, z, h, 0.1);
  const col = (k: number) => (snowy && k > 1 ? '#e8eef6' : c[k % c.length]);
  o.sway.lump(0.62, 0.48, 0.62, x, y + h + 0.18, z, col(0), s, 0.2, 2);
  o.sway.lump(0.42, 0.36, 0.42, x + 0.32, y + h + 0.02, z + 0.2, col(1), s + 1, 0.22, 1);
  o.sway.lump(0.4, 0.36, 0.42, x - 0.32, y + h + 0.08, z - 0.12, col(0), s + 2, 0.22, 1);
  o.sway.lump(0.42, 0.34, 0.4, x + 0.06, y + h + 0.52, z - 0.04, col(2), s + 3, 0.2, 1);
};

const P: Record<string, Put> = {
  oak: leafy(['#4c7a35', '#5e8f3e', '#76a548']),
  birch: (o, x, y, z, _p, s, snowy) => {
    trunk(o, x, y, z, 1.5, 0.07, '#d9d4c4', 0.06);
    for (let i = 0; i < 5; i++) o.solid.box(0.12, 0.03, 0.12, x + 0.02, y + 0.25 + i * 0.25, z, '#4a443d');
    for (let i = 0; i < 4; i++) o.sway.lump(0.34, 0.3, 0.34, x + (hash2(i, s) - 0.5) * 0.6, y + 1.35 + i * 0.16, z + (hash2(i, s, 2) - 0.5) * 0.6, snowy ? '#e8eef6' : ['#b9a43c', '#cdb648', '#a59034'][i % 3], s + i, 0.25);
  },
  willow: (o, x, y, z, _p, s) => {
    trunk(o, x, y, z, 1.25, 0.12, '#5d4b38', 0.08);
    o.sway.lump(0.6, 0.38, 0.6, x + 0.05, y + 1.45, z, '#7d9a4a', s, 0.18, 2);
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2, r = 0.5 + hash2(i, s) * 0.14, l = 0.65 + hash2(i, s, 1) * 0.5; o.sway.taper(0.07, 0.07, 0.2, 0.2, l, x + Math.cos(a) * r, y + 1.42 - l / 2, z + Math.sin(a) * r, i % 2 ? '#8dab55' : '#718e42', [0, a, 0]); }
  },
  pine: (o, x, y, z, _p, s, snowy) => {
    trunk(o, x, y, z, 0.6, 0.09);
    const h = 0.9 + hash2(s, 4) * 0.3;
    for (let i = 0; i < 4; i++) {
      const r = 0.58 - i * 0.13, yy = y + 0.45 + i * 0.36 * h;
      o.sway.cyl(r, 0.04, 0.55, x, yy + 0.2, z, i % 2 ? '#2f5a45' : '#27503f', 7, [0, s + i, 0], 0, 0.09);
      if (snowy) o.sway.cyl(r * 0.72, 0.03, 0.36, x, yy + 0.33, z, '#eaf0f7', 7, [0, s + i, 0], 0, 0.03);
    }
  },
  dead: (o, x, y, z, _p, s) => {
    trunk(o, x, y, z, 1.3, 0.1, '#4a4038', 0.12);
    for (let i = 0; i < 4; i++) { const a = hash2(i, s) * 6.3, l = 0.5 + hash2(i, s, 3) * 0.3; o.solid.cyl(0.045, 0.015, l, x + Math.cos(a) * l * 0.4 + 0.1, y + 0.8 + i * 0.17, z + Math.sin(a) * l * 0.4, '#51463c', 4, [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9]); }
  },
  bush: (o, x, y, z, _p, s, snowy) => {
    const c = snowy ? ['#dfe7f0', '#6d8a72'] : ['#557f3a', '#6c9a45'];
    o.sway.lump(0.34, 0.27, 0.34, x, y + 0.2, z, c[0], s, 0.22, 2);
    o.sway.lump(0.22, 0.2, 0.22, x + 0.2, y + 0.15, z + 0.12, c[1], s + 1, 0.22);
    o.sway.lump(0.2, 0.18, 0.2, x - 0.18, y + 0.14, z + 0.14, c[1], s + 2, 0.22);
    if (!snowy) for (let i = 0; i < 5; i++) o.sway.ball(0.03, 0.03, 0.03, x + (hash2(i, s) - 0.5) * 0.55, y + 0.24 + hash2(i, s, 2) * 0.18, z + 0.18 + hash2(i, s, 3) * 0.14, '#c8413c', 0);
  },
  rock: (o, x, y, z, _p, s, snowy) => { o.solid.lump(0.36, 0.34, 0.34, x, y + 0.18, z, '#7d7a80', s, 0.22, 1); o.solid.lump(0.2, 0.17, 0.2, x + 0.25, y + 0.08, z + 0.18, '#6a676e', s + 1, 0.2); if (snowy) o.solid.lump(0.28, 0.1, 0.26, x, y + 0.46, z, '#f1f5fa', s, 0.12); },
  boulder: (o, x, y, z, _p, s, snowy) => { o.solid.lump(0.46, 0.55, 0.44, x, y + 0.3, z, '#77747b', s, 0.2, 2); if (snowy) o.solid.lump(0.34, 0.12, 0.32, x, y + 0.78, z, '#f1f5fa', s, 0.12); else o.solid.lump(0.3, 0.07, 0.3, x, y + 0.8, z, '#5f7a42', s, 0.2); },
  stump: (o, x, y, z) => { o.solid.cyl(0.24, 0.2, 0.28, x, y + 0.14, z, BARK, 8); o.solid.cyl(0.18, 0.18, 0.02, x, y + 0.29, z, '#b08c5c', 8); },
  barrel: (o, x, y, z) => { o.solid.cyl(0.21, 0.24, 0.28, x, y + 0.14, z, '#8a5c35', 10); o.solid.cyl(0.24, 0.21, 0.28, x, y + 0.42, z, '#94643a', 10); for (const h of [0.1, 0.46]) o.solid.cyl(0.235, 0.235, 0.05, x, y + h, z, '#4b4a50', 10); o.solid.cyl(0.18, 0.18, 0.02, x, y + 0.565, z, '#6b4527', 10); },
  crate: (o, x, y, z, _p, s) => crate(o, x, y, z, 0.62, s),
  crates: (o, x, y, z, _p, s) => { crate(o, x - 0.08, y, z, 0.62, s); crate(o, x + 0.06, y + 0.62, z - 0.05, 0.46, s + 3); },
  stall: (o, x, y, z, p, s) => {
    const c = ['#b8433c', '#3f6f8f', '#c98a2e', '#5b8a4a'][s % 4];
    const side = p.r % 2;
    for (const [a, b] of [[-0.42, -0.32], [0.42, -0.32], [-0.42, 0.32], [0.42, 0.32]]) o.solid.cyl(0.03, 0.03, b < 0 ? 1.4 : 1.15, x + (side ? b : a), y + (b < 0 ? 0.7 : 0.57), z + (side ? a : b), '#6d4b30', 5);
    o.solid.box(side ? 0.66 : 0.92, 0.08, side ? 0.92 : 0.66, x, y + 0.5, z, '#8c6239');
    for (let i = 0; i < 6; i++) { const u = -0.42 + i * 0.17; o.solid.box(side ? 0.95 : 0.17, 0.035, side ? 0.17 : 0.95, x + (side ? 0 : u), y + 1.3, z + (side ? u : 0), i % 2 ? '#eadfc6' : c, side ? [0, 0, -0.26] : [0.26, 0, 0]); }
    for (let i = 0; i < 7; i++) o.solid.ball(0.07, 0.07, 0.07, x + (hash2(i, s) - 0.5) * 0.7 * (side ? 0.6 : 1), y + 0.6, z + (hash2(i, s, 1) - 0.5) * 0.7 * (side ? 1 : 0.6), ['#c8413c', '#d9a441', '#7fa045'][i % 3], 0);
  },
  cart: (o, x, y, z, p) => {
    const q = p.r % 2, W = q ? 0.6 : 0.95, D = q ? 0.95 : 0.6;
    o.solid.box(W, 0.08, D, x, y + 0.36, z, '#8a6038');
    o.solid.box(q ? 0.05 : W, 0.22, q ? D : 0.05, x + (q ? 0.29 : 0), y + 0.5, z + (q ? 0 : 0.29), '#7a5230'); o.solid.box(q ? 0.05 : W, 0.22, q ? D : 0.05, x - (q ? 0.29 : 0), y + 0.5, z - (q ? 0 : 0.29), '#7a5230');
    for (const sgn of [-1, 1]) { o.solid.ring(0.25, 0.04, x + (q ? sgn * 0.36 : 0.05), y + 0.28, z + (q ? 0.05 : sgn * 0.36), '#5a3d26', q ? [0, Math.PI / 2, 0] : [0, 0, 0]); o.solid.box(q ? 0.03 : 0.46, 0.04, q ? 0.46 : 0.03, x + (q ? sgn * 0.36 : 0.05), y + 0.28, z + (q ? 0.05 : sgn * 0.36), '#6b4a2e'); }
    o.solid.lump(0.24, 0.16, 0.24, x + 0.1, y + 0.52, z, '#c9b083', 4); o.solid.lump(0.2, 0.15, 0.2, x - 0.18, y + 0.5, z + 0.05, '#b39a6d', 7);
  },
  well: (o, x, y, z) => { o.solid.cyl(0.38, 0.36, 0.45, x, y + 0.22, z, '#8a8790', 10); o.solid.cyl(0.27, 0.27, 0.02, x, y + 0.45, z, '#1c2d3d', 10); for (const s of [-1, 1]) o.solid.box(0.06, 0.9, 0.06, x + s * 0.34, y + 0.7, z, '#6d4b30'); o.solid.taper(1, 0.8, 0.1, 0.1, 0.35, x, y + 1.3, z, '#8a3f34'); },
  fountain: (o, x, y, z) => {
    o.solid.cyl(0.49, 0.47, 0.3, x, y + 0.15, z, '#8f8c94', 12); o.solid.cyl(0.4, 0.4, 0.02, x, y + 0.3, z, '#5fb0c8', 12, [0, 0, 0], 0.3); o.solid.cyl(0.1, 0.08, 0.7, x, y + 0.5, z, '#9a97a0', 8);
    o.solid.cyl(0.12, 0.26, 0.12, x, y + 0.86, z, '#8f8c94', 10); o.solid.cyl(0.2, 0.2, 0.02, x, y + 0.925, z, '#7fd0e4', 10, [0, 0, 0], 0.35); o.solid.taper(0.12, 0.12, 0.08, 0.08, 0.4, x, y + 1.12, z, '#a5a2aa'); o.solid.ball(0.08, 0.09, 0.08, x, y + 1.4, z, '#a5a2aa', 1);
  },
  windmill: (o, x, y, z) => {
    o.solid.cyl(0.95, 0.62, 2.6, x, y + 1.3, z, '#d8ccb0', 8); o.solid.cyl(1.02, 0.98, 0.35, x, y + 0.17, z, '#8a8790', 8);
    o.solid.cyl(0.72, 0.08, 0.7, x, y + 2.95, z, '#8a3f34', 8); o.solid.box(0.4, 0.62, 0.1, x, y + 0.5, z + 0.88, '#5a3d26'); o.solid.box(0.26, 0.3, 0.1, x, y + 1.6, z + 0.72, '#ffcf7a', [0, 0, 0], 0.7);
    for (const h of [0.95, 1.9]) o.solid.cyl(0.9 - h * 0.11, 0.88 - h * 0.11, 0.07, x, y + h, z, '#6d4b30', 8);
    o.solid.cyl(0.07, 0.07, 0.5, x, y + 2.35, z + 0.75, '#4a3526', 6, [Math.PI / 2, 0, 0]);
    o.spins.push({ x, y: y + 2.35, z: z + 1.0, kind: 'sails' });
  },
  haystack: (o, x, y, z, _p, s, snowy) => { o.solid.cyl(0.42, 0.36, 0.45, x, y + 0.22, z, '#c79c42', 9, [0, 0, 0], 0, 0.12); o.solid.cyl(0.38, 0.05, 0.42, x, y + 0.64, z, snowy ? '#edf2f7' : '#dcb557', 9, [0, s, 0], 0, 0.12); },
  tomb: (o, x, y, z, _p, s) => { o.solid.box(0.42, 0.62, 0.14, x, y + 0.3, z, '#8a8892', [0, 0, (hash2(s, 1) - 0.5) * 0.2]); o.solid.cyl(0.21, 0.21, 0.14, x, y + 0.61, z, '#8a8892', 10, [Math.PI / 2, 0, 0]); o.solid.box(0.5, 0.08, 0.3, x, y + 0.04, z, '#6f6d78'); o.solid.box(0.04, 0.22, 0.02, x, y + 0.42, z + 0.08, '#5b5964'); o.solid.box(0.16, 0.04, 0.02, x, y + 0.46, z + 0.08, '#5b5964'); },
  statue: (o, x, y, z) => { const c = '#a3a0a8'; o.solid.box(0.72, 0.36, 0.72, x, y + 0.18, z, '#7f7c86'); o.solid.taper(0.46, 0.4, 0.26, 0.22, 1.0, x, y + 0.86, z, c); o.solid.ball(0.16, 0.18, 0.16, x, y + 1.5, z, c, 1); o.solid.taper(0.38, 0.38, 0.12, 0.12, 0.3, x, y + 1.62, z, shade(c, -0.12)); o.solid.box(0.1, 0.45, 0.1, x + 0.2, y + 1.1, z + 0.18, c, [-0.9, 0, 0]); o.solid.box(0.14, 0.2, 0.14, x + 0.2, y + 1.18, z + 0.42, '#ffcf7a', [0, 0, 0], 0.9); o.glows.push({ x: x + 0.2, y: y + 1.2, z: z + 0.45, color: '#ffb861', power: 1.2, range: 3 }); },
  pillar: (o, x, y, z) => { o.solid.box(0.7, 0.18, 0.7, x, y + 0.09, z, '#7d7a84'); o.solid.cyl(0.26, 0.23, 2.5, x, y + 1.4, z, '#9a97a0', 8); o.solid.box(0.66, 0.2, 0.66, x, y + 2.72, z, '#8a8791'); },
  broken: (o, x, y, z, _p, s) => { const h = 0.7 + hash2(s, 2) * 0.6; o.solid.box(0.66, 0.16, 0.66, x, y + 0.08, z, '#74717b'); o.solid.cyl(0.25, 0.24, h, x, y + h / 2 + 0.1, z, '#918e97', 8, [0, 0, 0.05]); o.solid.lump(0.23, 0.12, 0.23, x, y + h + 0.1, z, '#85828c', s, 0.4); o.solid.lump(0.16, 0.12, 0.16, x + 0.36, y + 0.07, z + 0.24, '#85828c', s + 2, 0.3); },
  lamp: (o, x, y, z) => { o.solid.cyl(0.09, 0.05, 0.16, x, y + 0.08, z, '#33313c', 6); o.solid.cyl(0.035, 0.03, 1.5, x, y + 0.8, z, '#3b3945', 6); o.solid.box(0.22, 0.28, 0.22, x, y + 1.66, z, '#ffd587', [0, 0, 0], 1.15); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) o.solid.box(0.03, 0.3, 0.03, x + a * 0.11, y + 1.66, z + b * 0.11, '#33313c'); o.solid.cyl(0.19, 0.03, 0.16, x, y + 1.88, z, '#33313c', 4, [0, Math.PI / 4, 0]); o.glows.push({ x, y: y + 1.66, z, color: '#ffb861', power: 3.6, range: 6 }); },
  brazier: (o, x, y, z) => { for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.28; o.solid.cyl(0.03, 0.03, 0.6, x + Math.cos(a) * 0.14, y + 0.28, z + Math.sin(a) * 0.14, '#3a3842', 5, [Math.sin(a) * -0.25, 0, Math.cos(a) * 0.25]); } o.solid.cyl(0.14, 0.27, 0.2, x, y + 0.62, z, '#45424e', 8); o.solid.cyl(0.22, 0.22, 0.03, x, y + 0.71, z, '#ff8a3a', 8, [0, 0, 0], 1.3); o.glows.push({ x, y: y + 0.95, z, color: '#ff9340', power: 4, range: 6, flame: 1 }); },
  tent: (o, x, y, z, p) => {
    const c1 = o.banner.c1, q = p.r % 2, L = 0.55, w = 0.48, h = 1.15;
    const v = (a: number, b: number, c: number) => (q ? [x + c, y + b, z + a] : [x + a, y + b, z + c]);
    const T = (a: number[], b: number[], c: number[], col: string) => { o.solid.tris([...a, ...b, ...c], col); o.solid.tris([...a, ...c, ...b], col); };
    const A = v(-w, 0, L), B = v(w, 0, L), C = v(0, h, L), D = v(-w, 0, -L), E = v(w, 0, -L), F = v(0, h, -L);
    T(A, C, F, c1); T(A, F, D, shade(c1, -0.08)); T(B, F, C, shade(c1, 0.1)); T(B, E, F, shade(c1, 0.06)); T(D, F, E, shade(c1, -0.2)); T(A, C, v(-0.12, 0, L), shade(c1, 0.18)); T(B, v(0.12, 0, L), C, shade(c1, 0.12)); T(v(-0.12, 0, L - 0.02), C, v(0.12, 0, L - 0.02), '#241a20');
    o.solid.cyl(0.025, 0.025, 0.3, x, y + h + 0.1, z + (q ? 0 : L), '#6d4b30', 4);
  },
  wall: (o, x, y, z, p) => { const q = p.r % 2; o.solid.box(q ? 0.34 : 1, 1.6, q ? 1 : 0.34, x, y + 0.8, z, '#83808a'); for (let i = 0; i < 3; i++) o.solid.box(q ? 0.4 : 0.24, 0.24, q ? 0.24 : 0.4, x + (q ? 0 : -0.36 + i * 0.36), y + 1.7, z + (q ? -0.36 + i * 0.36 : 0), '#8f8c96'); },
  fence: (o, x, y, z, p) => { const q = p.r % 2; for (const s of [-0.4, 0, 0.4]) o.solid.box(0.08, 0.58, 0.08, x + (q ? 0 : s), y + 0.28, z + (q ? s : 0), '#7a5a3b'); for (const h of [0.22, 0.44]) o.solid.box(q ? 0.05 : 1, 0.06, q ? 1 : 0.05, x, y + h, z, '#8d6a45'); },
  table: (o, x, y, z) => { o.solid.box(0.9, 0.07, 0.6, x, y + 0.48, z, '#85603c'); for (const [a, b] of [[-0.38, -0.22], [0.38, -0.22], [-0.38, 0.22], [0.38, 0.22]]) o.solid.box(0.07, 0.46, 0.07, x + a, y + 0.23, z + b, '#5f4229'); o.solid.cyl(0.05, 0.05, 0.12, x + 0.2, y + 0.57, z, '#c9a23a', 7); o.solid.box(0.22, 0.02, 0.16, x - 0.15, y + 0.53, z + 0.05, '#eadfc6'); },
  throne: (o, x, y, z) => { const c = '#4a3340'; o.solid.box(0.66, 0.4, 0.6, x, y + 0.2, z, c); o.solid.box(0.66, 1.5, 0.14, x, y + 0.75, z - 0.26, c); o.solid.box(0.5, 0.06, 0.44, x, y + 0.42, z + 0.03, '#8e2536'); o.solid.box(0.44, 0.9, 0.03, x, y + 0.92, z - 0.18, '#8e2536'); for (const s of [-1, 1]) { o.solid.box(0.1, 0.3, 0.52, x + s * 0.3, y + 0.55, z, '#5b4150'); o.solid.taper(0.12, 0.12, 0.01, 0.01, 0.3, x + s * 0.28, y + 1.62, z - 0.26, '#d9a441'); } o.solid.ball(0.1, 0.1, 0.1, x, y + 1.6, z - 0.26, '#d9a441', 0); },
  pew: (o, x, y, z, p) => { const q = p.r % 2; o.solid.box(q ? 0.34 : 0.96, 0.07, q ? 0.96 : 0.34, x, y + 0.3, z, '#6d4a2f'); o.solid.box(q ? 0.06 : 0.96, 0.4, q ? 0.96 : 0.06, x + (q ? -0.17 : 0), y + 0.46, z + (q ? 0 : 0.17), '#5f4028'); for (const s of [-0.44, 0.44]) o.solid.box(q ? 0.36 : 0.06, 0.3, q ? 0.06 : 0.36, x + (q ? 0 : s), y + 0.15, z + (q ? s : 0), '#54381f'); },
  altar: (o, x, y, z) => { o.solid.box(0.9, 0.66, 0.5, x, y + 0.33, z, '#a19ea8'); o.solid.box(1, 0.09, 0.6, x, y + 0.7, z, '#b5b2bb'); o.solid.box(0.4, 0.5, 0.52, x, y + 0.5, z, '#e6dfcf'); for (const s of [-0.34, 0.34]) { o.solid.cyl(0.035, 0.03, 0.2, x + s, y + 0.84, z, '#efe6cf', 6); o.solid.ball(0.03, 0.06, 0.03, x + s, y + 0.99, z, '#ffce6a', 0, 1.6); } o.glows.push({ x, y: y + 1.1, z, color: '#ffb861', power: 2.2, range: 4.5 }); },
  anvil: (o, x, y, z) => { o.solid.cyl(0.22, 0.2, 0.3, x, y + 0.15, z, BARK, 8); o.solid.box(0.2, 0.14, 0.2, x, y + 0.37, z, '#3e3c46'); o.solid.box(0.52, 0.13, 0.22, x, y + 0.5, z, '#55525e'); o.solid.taper(0.2, 0.2, 0.02, 0.02, 0.26, x + 0.36, y + 0.51, z, '#55525e', [0, 0, -Math.PI / 2]); },
  crucible: (o, x, y, z) => { o.solid.cyl(0.32, 0.45, 0.85, x, y + 0.5, z, '#3b3842', 10); o.solid.cyl(0.46, 0.46, 0.1, x, y + 0.95, z, '#524e5b', 10); o.solid.cyl(0.37, 0.37, 0.02, x, y + 1.0, z, '#ffb03a', 10, [0, 0, 0], 1.7); for (const s of [-1, 1]) o.solid.box(0.1, 1.3, 0.14, x + s * 0.52, y + 0.65, z, '#2d2b35'); o.glows.push({ x, y: y + 1.3, z, color: '#ff8a2a', power: 5, range: 6, flame: 0.5 }); },
  press: (o, x, y, z) => { o.solid.box(0.8, 0.4, 0.7, x, y + 0.2, z, '#4b4853'); for (const s of [-1, 1]) o.solid.box(0.12, 1.4, 0.2, x + s * 0.32, y + 0.95, z, '#5b5764'); o.solid.box(0.86, 0.18, 0.3, x, y + 1.62, z, '#6a6673'); o.solid.cyl(0.09, 0.09, 0.8, x, y + 1.2, z, '#8c8895', 8); o.solid.box(0.3, 0.14, 0.3, x, y + 0.8, z, '#3a3741'); for (let i = 0; i < 6; i++) o.solid.cyl(0.06, 0.06, 0.02, x - 0.2 + hash2(i, 1) * 0.4, y + 0.42 + i * 0.012, z + 0.2 + hash2(i, 2) * 0.12, '#e8c35a', 8, [0, 0, 0], 0.25); },
  greatlamp: (o, x, y, z) => {
    o.solid.cyl(1.35, 1.15, 0.5, x, y + 0.25, z, '#9a948a', 12); o.solid.cyl(0.95, 0.8, 0.4, x, y + 0.7, z, '#b9b09c', 12); o.solid.cyl(0.6, 0.95, 0.3, x, y + 1.05, z, '#c99a3a', 12);
    o.solid.ball(0.72, 1.05, 0.72, x, y + 2.15, z, '#ffe2a0', 2, 1.5, 0.02);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; o.solid.box(0.07, 2.3, 0.07, x + Math.cos(a) * 0.86, y + 2.2, z + Math.sin(a) * 0.86, '#a87d2c', [0, -a, 0]); }
    o.solid.cyl(1.0, 0.9, 0.18, x, y + 3.35, z, '#c99a3a', 12); o.solid.cyl(0.9, 0.1, 0.8, x, y + 3.8, z, '#8a6d2f', 12); o.solid.ball(0.12, 0.2, 0.12, x, y + 4.3, z, '#ffd56a', 1, 0.8);
    o.glows.push({ x, y: y + 2.4, z, color: '#ffd18a', power: 16, range: 14, flame: 2 });
  },
  darklamp: (o, x, y, z) => {
    o.solid.cyl(1.35, 1.15, 0.5, x, y + 0.25, z, '#9a948a', 12); o.solid.cyl(0.95, 0.8, 0.4, x, y + 0.7, z, '#b9b09c', 12); o.solid.cyl(0.6, 0.95, 0.3, x, y + 1.05, z, '#c99a3a', 12);
    o.solid.ball(0.72, 1.05, 0.72, x, y + 2.15, z, '#8d9bb0', 2, 0, 0.05);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; o.solid.box(0.07, 2.3, 0.07, x + Math.cos(a) * 0.86, y + 2.2, z + Math.sin(a) * 0.86, '#a87d2c', [0, -a, 0]); }
    o.solid.cyl(1.0, 0.9, 0.18, x, y + 3.35, z, '#c99a3a', 12); o.solid.cyl(0.9, 0.1, 0.8, x, y + 3.8, z, '#8a6d2f', 12); o.solid.ball(0.12, 0.2, 0.12, x, y + 4.3, z, '#c99a3a', 1);
  },
  bell: (o, x, y, z) => { for (const s of [-1, 1]) o.solid.box(0.12, 1.8, 0.12, x + s * 0.44, y + 0.9, z, '#5f4229'); o.solid.box(1.1, 0.14, 0.16, x, y + 1.84, z, '#6d4b30'); o.solid.cyl(0.36, 0.16, 0.5, x, y + 1.42, z, '#b98a3a', 10); o.solid.cyl(0.39, 0.37, 0.08, x, y + 1.15, z, '#a0752f', 10); o.solid.ball(0.07, 0.09, 0.07, x, y + 1.06, z, '#5b4420', 0); },
  mast: (o, x, y, z) => { o.solid.cyl(0.11, 0.07, 3.6, x, y + 1.8, z, '#7a5738', 7); o.solid.box(1.7, 0.08, 0.08, x, y + 2.8, z, '#6b4a2e'); o.solid.box(1.5, 0.22, 0.2, x, y + 2.66, z, '#d9cdb0'); o.solid.cyl(0.22, 0.24, 0.26, x, y + 3.2, z, '#6b4a2e', 8); },
  crane: (o, x, y, z) => { o.solid.box(0.6, 0.24, 0.6, x, y + 0.12, z, '#6b4a2e'); o.solid.box(0.18, 2.4, 0.18, x, y + 1.3, z, '#7a5738'); o.solid.box(1.5, 0.13, 0.13, x + 0.5, y + 2.4, z, '#7a5738', [0, 0, 0.15]); o.solid.box(0.1, 1.1, 0.1, x + 0.36, y + 2.0, z, '#6b4a2e', [0, 0, -0.75]); o.solid.box(0.02, 1.0, 0.02, x + 1.15, y + 2.0, z, '#c9b083'); o.solid.box(0.3, 0.26, 0.3, x + 1.15, y + 1.4, z, '#8a6038'); },
  boat: (o, x, y, z, p) => { const q = p.r % 2; const B = (w: number, h: number, d: number, a: number, b: number, c: number, col: string) => o.solid.box(q ? d : w, h, q ? w : d, x + (q ? c : a), y + b, z + (q ? a : c), col); B(1.1, 0.08, 0.42, 0, 0.12, 0, '#6b4a2e'); B(1.15, 0.24, 0.06, 0, 0.24, 0.25, '#85603c'); B(1.15, 0.24, 0.06, 0, 0.24, -0.25, '#85603c'); B(0.08, 0.3, 0.42, 0.58, 0.28, 0, '#7a5230'); B(0.08, 0.26, 0.42, -0.58, 0.26, 0, '#7a5230'); B(0.16, 0.04, 0.44, 0.1, 0.28, 0, '#9a7347'); },
  sarcophagus: (o, x, y, z, p) => { const q = p.r % 2; o.solid.box(q ? 0.56 : 0.96, 0.5, q ? 0.96 : 0.56, x, y + 0.25, z, '#85828c'); o.solid.box(q ? 0.62 : 1, 0.12, q ? 1 : 0.62, x, y + 0.56, z, '#9a97a1'); o.solid.box(q ? 0.2 : 0.6, 0.12, q ? 0.6 : 0.2, x, y + 0.66, z, '#a8a5ae'); o.solid.ball(0.11, 0.09, 0.11, x + (q ? 0 : -0.36), y + 0.68, z + (q ? -0.36 : 0), '#a8a5ae', 1); },
  shelf: (o, x, y, z, p, s) => { const q = p.r % 2; o.solid.box(q ? 0.34 : 0.96, 1.7, q ? 0.96 : 0.34, x, y + 0.85, z, '#54381f'); for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) { const u = -0.38 + i * 0.125, h = 0.24 + hash2(i, r, s) * 0.08; o.solid.box(q ? 0.1 : 0.09, h, q ? 0.09 : 0.1, x + (q ? 0.15 : u), y + 0.12 + r * 0.4 + h / 2, z + (q ? u : 0.15), ['#8e2536', '#3f6f8f', '#5b7a45', '#c9a23a', '#6d5a80'][Math.floor(hash2(i, r, s + 2) * 5)]); } },
  wreck: (o, x, y, z) => { o.solid.box(0.9, 0.08, 0.5, x, y + 0.2, z, '#5b4530', [0.3, 0.4, 0.2]); o.solid.ring(0.26, 0.04, x + 0.3, y + 0.24, z + 0.2, '#4a3726', [0.6, 0.4, 0]); o.solid.box(0.1, 0.9, 0.1, x - 0.3, y + 0.4, z, '#4a3726', [0.2, 0, 0.5]); },
  cage: (o, x, y, z) => { o.solid.box(0.7, 0.08, 0.7, x, y + 0.04, z, '#3b3842'); o.solid.box(0.7, 0.08, 0.7, x, y + 1.5, z, '#3b3842'); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { o.solid.box(0.04, 1.45, 0.04, x - 0.3 + i * 0.2, y + 0.77, z + s * 0.32, '#4d4a56'); o.solid.box(0.04, 1.45, 0.04, x + s * 0.32, y + 0.77, z - 0.3 + i * 0.2, '#4d4a56'); } },
  stack: (o, x, y, z) => { o.solid.cyl(0.42, 0.3, 2.2, x, y + 1.1, z, '#6f4a40', 8, [0, 0, 0], 0, 0.1); o.solid.cyl(0.36, 0.36, 0.16, x, y + 2.2, z, '#55382f', 8); o.solid.box(0.34, 0.3, 0.1, x, y + 0.35, z + 0.38, '#ff8a3a', [0, 0, 0], 1.4); o.glows.push({ x, y: y + 0.5, z: z + 0.6, color: '#ff8a3a', power: 3, range: 4 }); },

  // ---- scenery
  grass: (o, x, y, z, _p, s, snowy) => { for (let i = 0; i < 7; i++) { const a = hash2(i, s) * 0.7 - 0.35, b = hash2(i, s, 1) * 0.7 - 0.35, h = 0.12 + hash2(i, s, 2) * 0.16; o.sway.taper(0.05, 0.03, 0.01, 0.01, h, x + a, y + h / 2, z + b, snowy ? '#9fb0a8' : ['#6d9640', '#86ab4c', '#557f38'][i % 3], [a * 0.6, i, b * -0.6]); } },
  wheat: (o, x, y, z, _p, s) => { for (let i = 0; i < 14; i++) { const a = (i % 4) * 0.24 - 0.36 + hash2(i, s) * 0.1, b = Math.floor(i / 4) * 0.24 - 0.36 + hash2(i, s, 1) * 0.1, h = 0.34 + hash2(i, s, 2) * 0.12; o.sway.box(0.025, h, 0.025, x + a, y + h / 2, z + b, '#b8923f', [0.06, 0, 0.05]); o.sway.box(0.05, 0.13, 0.05, x + a, y + h + 0.03, z + b, i % 3 ? '#e6c25e' : '#f0d582'); } },
  flowers: (o, x, y, z, _p, s) => { for (let i = 0; i < 6; i++) { const a = hash2(i, s) * 0.7 - 0.35, b = hash2(i, s, 1) * 0.7 - 0.35, h = 0.13 + hash2(i, s, 2) * 0.08; o.sway.box(0.02, h, 0.02, x + a, y + h / 2, z + b, '#557f38'); o.sway.ball(0.045, 0.035, 0.045, x + a, y + h, z + b, ['#f2e9d8', '#e8c35a', '#c65b7c', '#7f8fd6'][Math.floor(hash2(s, 5) * 4)], 0, 0.15); } },
  reeds: (o, x, y, z, _p, s) => { for (let i = 0; i < 9; i++) { const a = hash2(i, s) * 0.7 - 0.35, b = hash2(i, s, 1) * 0.7 - 0.35, h = 0.4 + hash2(i, s, 2) * 0.35; o.sway.box(0.025, h, 0.025, x + a, y + h / 2 - 0.05, z + b, '#7a8a4a', [a * 0.2, 0, b * 0.2]); if (i % 3 === 0) o.sway.cyl(0.035, 0.03, 0.13, x + a, y + h - 0.02, z + b, '#5d3b22', 5); } },
  lily: (o, x, y, z, _p, s) => { for (let i = 0; i < 3; i++) { const a = hash2(i, s) * 0.6 - 0.3, b = hash2(i, s, 1) * 0.6 - 0.3; o.solid.cyl(0.11, 0.11, 0.015, x + a, y + 0.11, z + b, '#5a8a45', 7); if (i === 0) o.solid.ball(0.05, 0.05, 0.05, x + a, y + 0.15, z + b, '#f3d9e2', 0, 0.2); } },
  banner: (o, x, y, z, p) => { const { c1, c2 } = p.c ? { c1: p.c, c2: '#e8dcc0' } : o.banner; o.solid.cyl(0.035, 0.03, 1.9, x - 0.3, y + 0.95, z - 0.36, '#6d4b30', 5); o.solid.box(0.6, 0.04, 0.04, x - 0.02, y + 1.8, z - 0.36, '#6d4b30'); o.sway.box(0.5, 0.85, 0.025, x, y + 1.36, z - 0.35, c1); o.sway.box(0.5, 0.07, 0.03, x, y + 1.0, z - 0.35, c2); o.sway.box(0.18, 0.18, 0.035, x, y + 1.42, z - 0.35, c2, [0, 0, Math.PI / 4]); o.solid.ball(0.05, 0.05, 0.05, x - 0.3, y + 1.92, z - 0.36, c2, 0); },
  torch: (o, x, y, z) => { o.solid.cyl(0.03, 0.045, 0.8, x + 0.36, y + 0.4, z - 0.36, '#5a3d26', 5); o.solid.cyl(0.05, 0.07, 0.1, x + 0.36, y + 0.82, z - 0.36, '#3a3842', 6); o.solid.ball(0.05, 0.08, 0.05, x + 0.36, y + 0.92, z - 0.36, '#ffb347', 0, 1.6); o.glows.push({ x: x + 0.36, y: y + 1.0, z: z - 0.36, color: '#ff9a45', power: 2.4, range: 4.5, flame: 0.6 }); },
  candle: (o, x, y, z, _p, s) => { for (let i = 0; i < 5; i++) { const a = hash2(i, s) * 0.7 - 0.35, b = hash2(i, s, 1) * 0.7 - 0.35, h = 0.08 + hash2(i, s, 2) * 0.14; o.solid.cyl(0.035, 0.03, h, x + a, y + h / 2, z + b, '#efe6cf', 6); o.solid.ball(0.02, 0.045, 0.02, x + a, y + h + 0.05, z + b, '#ffce6a', 0, 1.7); } o.glows.push({ x, y: y + 0.4, z, color: '#ffb861', power: 1.1, range: 3 }); },
  bones: (o, x, y, z, _p, s) => { o.solid.ball(0.09, 0.08, 0.1, x + 0.12, y + 0.07, z - 0.08, '#d9d2bd', 1); for (let i = 0; i < 4; i++) o.solid.box(0.26, 0.035, 0.035, x + hash2(i, s) * 0.4 - 0.25, y + 0.03, z + hash2(i, s, 1) * 0.5 - 0.2, '#cfc7b0', [0, hash2(i, s, 2) * 3, 0]); },
  puddle: (o, x, y, z, _p, s) => { o.solid.cyl(0.34, 0.34, 0.01, x, y + 0.008, z, '#4a6a88', 9, [0, s, 0], 0.25); o.solid.cyl(0.18, 0.18, 0.01, x + 0.25, y + 0.009, z + 0.12, '#4a6a88', 8, [0, 0, 0], 0.25); },
  rug: (o, x, y, z) => { o.solid.box(0.9, 0.02, 0.9, x, y + 0.01, z, '#8e2536'); o.solid.box(0.7, 0.02, 0.7, x, y + 0.015, z, '#d6a24a'); o.solid.box(0.6, 0.02, 0.6, x, y + 0.02, z, '#76202e'); },
  mushrooms: (o, x, y, z, _p, s) => { for (let i = 0; i < 4; i++) { const a = hash2(i, s) * 0.6 - 0.3, b = hash2(i, s, 1) * 0.6 - 0.3, h = 0.08 + hash2(i, s, 2) * 0.1; o.solid.cyl(0.025, 0.02, h, x + a, y + h / 2, z + b, '#e4dccb', 5); o.solid.cyl(0.08, 0.01, 0.07, x + a, y + h + 0.02, z + b, '#7fc6b8', 7, [0, 0, 0], 0.55); } },
  pebbles: (o, x, y, z, _p, s) => { for (let i = 0; i < 6; i++) o.solid.lump(0.05 + hash2(i, s, 2) * 0.04, 0.035, 0.05, x + hash2(i, s) * 0.8 - 0.4, y + 0.02, z + hash2(i, s, 1) * 0.8 - 0.4, i % 2 ? '#8b8890' : '#74717a', s + i); },
  snowdrift: (o, x, y, z, _p, s) => { o.solid.lump(0.42, 0.13, 0.36, x, y + 0.02, z, '#f4f7fb', s, 0.12, 2, 0.02); },
  leaves: (o, x, y, z, _p, s) => { for (let i = 0; i < 8; i++) o.solid.box(0.07, 0.012, 0.05, x + hash2(i, s) * 0.9 - 0.45, y + 0.012, z + hash2(i, s, 1) * 0.9 - 0.45, ['#b5672c', '#c98a2e', '#8a4a26'][i % 3], [0, i, 0]); },
  vines: (o, x, y, z, _p, s) => { for (let i = 0; i < 8; i++) { const l = 0.3 + hash2(i, s) * 0.6; o.sway.box(0.05, l, 0.04, x - 0.42 + i * 0.12, y - l / 2 + 0.06, z + 0.53, i % 2 ? '#4f7a35' : '#648f42'); } },
  chain: (o, x, y, z) => { for (let i = 0; i < 9; i++) o.solid.ring(0.05, 0.015, x, y + 0.2 + i * 0.13, z - 0.4, '#6d6a76', [0, i % 2 ? Math.PI / 2 : 0, 0], 0, 6); },
  web: (o, x, y, z) => { for (let i = 0; i < 5; i++) o.solid.box(0.7, 0.008, 0.008, x - 0.1, y + 0.3, z - 0.3, '#c9ccd6', [0, 0.6, i * 0.35 - 0.6]); },
  icicle: (o, x, y, z, _p, s) => { for (let i = 0; i < 6; i++) { const l = 0.15 + hash2(i, s) * 0.3; o.solid.cyl(0.001, 0.045, l, x - 0.4 + i * 0.16, y - l / 2, z + 0.53, '#cfe8f7', 5, [0, 0, 0], 0.15); } },
};

function crate(o: PropOut, x: number, y: number, z: number, w: number, s: number) {
  const r = (hash2(s, 8) - 0.5) * 0.3;
  o.solid.box(w * 0.94, w * 0.94, w * 0.94, x, y + w / 2, z, '#8f6a40', [0, r, 0]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const c = Math.cos(r), q = Math.sin(r), px = a * w * 0.46, pz = b * w * 0.46;
    o.solid.box(0.07, w, 0.07, x + px * c + pz * q, y + w / 2, z - px * q + pz * c, '#6b4a2b', [0, r, 0]);
  }
  o.solid.box(w, 0.07, w, x, y + 0.035, z, '#6b4a2b', [0, r, 0]); o.solid.box(w, 0.07, w, x, y + w - 0.035, z, '#7a5532', [0, r, 0]);
}

export function placeProps(m: BattleMap, o: PropOut): void {
  for (const p of m.props) {
    const i = p.y * m.w + p.x;
    const snowy = m.terr[i] === 'snow' || m.terr[i] === 'ice';
    const f = P[p.k];
    if (!f) throw new Error(`No model for ${p.k}`);
    f(o, p.x, floorY(m, p.x, p.y), p.y, p, (Math.floor(hash2(p.x, p.y, 77) * 1000) + p.x * 3) | 0, snowy);
  }
}
export { mix };
