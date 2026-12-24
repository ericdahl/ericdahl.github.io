// Small things that fly about in a fight.
import { Rig, sprite } from '../core/raster.js';
import { tools } from '../art/people.js';
import { PROPS } from '../art/props.js';
const kept = new Map();
const MAKE = {
  bone: g => tools.bone(g), stack: g => PROPS.cart.draw(g, {}), slice: g => { g.box([0, 0, 0], [0.05, 0.22, 0.2], 0xc8843c, { bev: 0.04 }); g.box([0.02, 0, 0], [0.045, 0.18, 0.16], 0xf4dcae); g.box([0.07, 0, 0.02], [0.02, 0.09, 0.07], 0xffe27a); },
  stamp: g => tools.stamp(g), tray: g => g.tube([0, 0, 0], 0.26, 0.02, 0xd5dce6, { gloss: 0.8 }), moth: g => { g.ball([0, 0, 0], [0.09, 0.05, 0.05], 0xf0e2c4); for (const s of [-1, 1]) g.ball([0, s * 0.12, 0.03], [0.08, 0.11, 0.015], 0xc79a62, { rot: [s * 0.6, 0, 0] }); }, shear: g => tools.shears(g, undefined, 0.3),
};
export function thrown(kind, t) { const n = 12, f = Math.floor((((t % 1) + 1) % 1) * n), key = kind + f; let s = kept.get(key); if (!s) { const g = new Rig(), a = f / n * Math.PI * 2; g.at(0, 0, 0, kind === 'moth' || kind === 'stack' || kind === 'stamp' ? 0 : a, kind === 'stamp' ? Math.PI : 0, kind === 'moth' ? a : 0.6, () => (MAKE[kind] ?? MAKE.bone)(g), kind === 'stack' ? 0.8 : 1); s = sprite(g.p, 26); kept.set(key, s); } return s; }
