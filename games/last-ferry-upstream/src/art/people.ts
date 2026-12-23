// People: one description gives the walking sprite, the fighting sprite and the portrait.
import { Art, ramp, hex, hash, grey, mix, type Ramp, type Opt } from './px';

export type Hair = 'short' | 'bob' | 'long' | 'bun' | 'braid' | 'curly' | 'bald' | 'tuft' | 'wild' | 'tonsure';
export type Wear = 'tunic' | 'robe' | 'coat' | 'dress' | 'apron' | 'wrap';
export type Hat = 'cap' | 'postie' | 'hood' | 'topper' | 'reed' | 'bonnet' | 'band' | 'bandana' | 'mitre';
export type Tool = 'pole' | 'hammer' | 'sling' | 'satchel' | 'staff' | 'none';
export interface Person {
  skin: string; hair: string; style: Hair; wear: Wear; top: string; low: string; trim?: string;
  hat?: Hat; hatc?: string; scarf?: string; beard?: 'full' | 'short' | 'tache'; specs?: boolean; build?: number; tall?: number; tool?: Tool; old?: boolean; eye?: string; bag?: boolean;
}
export type Dir = 0 | 1 | 2 | 3; // down, left, right, up
export interface Pose {
  /** Leg swing, -1..1. */ leg?: number; arm?: number; bob?: number; lean?: number;
  /** Where the tool points, radians, and whether the arms hold it up. */ swing?: number; raise?: number;
  shut?: boolean; crouch?: number;
}
const BLACK: Ramp = [hex('#1d1430'), hex('#241a38'), hex('#2c2144')];

/** `s` is pixels per unit: a grown person is about 26 units tall. */
export function person(p: Person, dir: Dir, pose: Pose = {}, s = 1): Art {
  const W = Math.ceil((s > 1.3 ? 48 : 26) * s), H = Math.ceil((s > 1.3 ? 42 : 36) * s);
  const a = new Art(W, H, W / 2, H - 2 * s, s);
  const b = p.build ?? 1, T = p.tall ?? 1, side = dir === 1 || dir === 2, back = dir === 3;
  const skin = ramp(p.skin), hair = ramp(p.hair), top = ramp(p.top), low = ramp(p.low), trim = ramp(p.trim ?? p.top);
  const leg = pose.leg ?? 0, arm = pose.arm ?? -leg, bob = (pose.bob ?? 0) - (pose.crouch ?? 0) * 2, lean = pose.lean ?? 0;
  const hip = 7.2 * T + bob, sh = 13.4 * T + bob, hy = 19.2 * T + bob - (pose.crouch ?? 0);
  const X = (x: number, y: number) => x + lean * y * 0.12;
  const big = s >= 1.6;
  const boot = ramp('#4a3540');
  const long = p.wear === 'robe' || p.wear === 'dress';
  const E = (x: number, y: number, rx: number, ry: number, r: Ramp, o: Opt = {}, rot = 0) => a.ell(X(x, y), -y, rx, ry, r, o, rot);
  const C = (x1: number, y1: number, x2: number, y2: number, r1: number, r2: number, r: Ramp, o: Opt = {}) => a.cap(X(x1, y1), -y1, X(x2, y2), -y2, r1, r2, r, o);
  const P = (pts: [number, number][], r: Ramp, o: Opt = {}) => a.poly(pts.map(([x, y]) => [X(x, y), -y] as const), r, o);

  // hand positions
  const raise = pose.raise ?? 0;
  const hx = side ? arm * 3.6 + raise * 4.5 : 0, hyy = sh - 5.6 + raise * 4 + Math.abs(arm) * 0.6;

  const tool = () => {
    if (!p.tool || p.tool === 'none') return;
    const w = ramp('#8a5a36'), m = ramp('#9aa3b5');
    const px = side ? hx + 1 : 5.4 * b, py = hyy, ang = pose.swing ?? (p.tool === 'pole' || p.tool === 'staff' ? 0.12 : 0.5);
    const dx = Math.sin(ang), dy = Math.cos(ang);
    if (p.tool === 'pole' || p.tool === 'staff') {
      const L = p.tool === 'pole' ? 14 : 11;
      C(px - dx * 8, py - dy * 8, px + dx * L, py + dy * L, 0.75, 0.75, w);
      if (p.tool === 'pole') { C(px + dx * L, py + dy * L, px + dx * (L + 2), py + dy * (L + 2), 0.9, 0.5, m); C(px + dx * (L - 2), py + dy * (L - 2), px + dx * (L - 1) + dy * 2, py + dy * (L - 1) - dx * 2, 0.6, 0.5, m); }
      else E(px + dx * L, py + dy * L, 1.7, 1.7, ramp('#e8c15a'));
    } else if (p.tool === 'hammer') {
      C(px - dx * 3, py - dy * 3, px + dx * 9, py + dy * 9, 0.8, 0.8, w);
      const ex = px + dx * 9.5, ey = py + dy * 9.5;
      C(ex - dy * 3.4, ey + dx * 3.4, ex + dy * 3.4, ey - dx * 3.4, 2.5, 2.5, ramp('#b98a4a'));
      C(ex + dy * 3.2, ey - dx * 3.2, ex + dy * 3.9, ey - dx * 3.9, 2.6, 2.6, ramp('#8892a4'));
    } else if (p.tool === 'sling') {
      C(px, py, px + dx * 6, py + dy * 6, 0.45, 0.45, w); C(px, py, px + dx * 6 + 1.2, py + dy * 6, 0.45, 0.45, w);
      E(px + dx * 6.6, py + dy * 6.6, 1.5, 1.4, ramp('#8c93a6'));
    } else if (p.tool === 'satchel') {
      P([[px - 3, py + 1.5], [px + 3.2, py + 1.5], [px + 3.6, py - 4], [px - 3.4, py - 4]], ramp('#8d5b35'));
      P([[px - 3.2, py + 1.7], [px + 3.4, py + 1.7], [px + 2, py - 1.4], [px - 2, py - 1.4]], ramp('#a87144'));
      if (big) E(px, py - 1.2, 0.6, 0.6, ramp('#e8c15a'));
    }
  };

  // back hair behind the body
  if (!back && (p.style === 'long' || p.style === 'braid') && !side) P([[-5.4, hy + 1], [5.4, hy + 1], [5, sh - 3.5], [2, sh - 5], [-2, sh - 5], [-5, sh - 3.5]], hair, { lift: -0.18 });
  if (!back && p.hat === 'hood') E(side ? -0.8 : 0, hy - 0.2, 6.9, 7.1, ramp(p.hatc ?? p.top), { lift: -0.15 });
  if (!back && !side && (p.style === 'bob' || p.style === 'curly' || p.style === 'wild')) E(0, hy - 0.4, 6.7, 6.1, hair, { lift: -0.2 });
  if (side && p.style === 'long') P([[-4.5, hy + 1], [0, hy + 1], [-0.5, sh - 4], [-5.4, sh - 4.5]], hair, { lift: -0.1 });

  const armAt = (front: boolean) => {
    const sl = p.wear === 'wrap' || p.wear === 'apron' ? skin : top;
    if (side) {
      const k = front ? 1 : -1, xx = front ? hx : -hx * 0.8, yy = front ? hyy : sh - 5.6;
      C(0.2 * k, sh - 0.6, xx * 0.5, (sh + yy) / 2 - 0.4, 1.7 * b, 1.6, sl, front ? {} : { lift: -0.2 });
      C(xx * 0.5, (sh + yy) / 2 - 0.4, xx, yy, 1.6, 1.4, p.wear === 'apron' ? skin : sl, front ? {} : { lift: -0.2 });
      E(xx, yy - 0.6, 1.35, 1.35, skin, front ? {} : { lift: -0.15 });
    } else for (const k of [-1, 1]) {
      const sw = k * arm * 1.3, up = k === 1 ? raise : 0;
      C(k * 3.9 * b, sh - 0.7, k * 5 * b, sh - 5 + sw + up * 4, 1.65, 1.45, sl, { lift: k * 0.05 * (back ? -1 : 1) });
      E(k * 5.1 * b, sh - 5.9 + sw + up * 5, 1.35, 1.35, skin);
    }
  };

  if (side) armAt(false);
  if ((back || !side) && p.tool && p.tool !== 'satchel' && back) tool();

  // legs
  const fy = 1.1;
  if (side) {
    for (const k of [-1, 1]) {
      const fx = leg * 3.4 * k, lift = Math.max(0, leg * k) * 0.9;
      C(0, hip, fx * 0.7, fy + 2 + lift, 1.9 * b, 1.6, long ? low : low, { lift: k < 0 ? -0.22 : 0 });
      C(fx * 0.8, fy + 1 + lift, fx + 1.3, fy + lift, 1.6, 1.3, boot, { lift: k < 0 ? -0.15 : 0 });
    }
  } else for (const k of [-1, 1]) {
    const up = Math.max(0, leg * k) * 1.6;
    C(k * 1.9 * b, hip, k * 2 * b, fy + 2 + up, 1.95 * b, 1.6, low);
    C(k * 2 * b, fy + 1.4 + up, k * 2.1 * b, fy + up * 0.8, 1.7, 1.5, boot);
  }

  // body
  const w = (side ? 3.1 : 4.3) * b, sway = leg * 0.7;
  if (long) {
    P([[-w * 0.85, sh + 0.8], [w * 0.85, sh + 0.8], [w * 1.05, hip], [w * 1.3 + (side ? sway : 0), 2], [-w * 1.3 + (side ? sway : 0), 2]], top, { tex: (x, y) => (-y < hip && Math.abs(((x + 30 + sway * 0.4) % 2.6) - 1.3) < 0.45 ? -0.13 : 0) });
    P([[-w * 1.3 + (side ? sway : 0), 3], [w * 1.3 + (side ? sway : 0), 3], [w * 1.32 + (side ? sway : 0), 1.8], [-w * 1.32 + (side ? sway : 0), 1.8]], trim, { line: false });
  } else {
    const hem = p.wear === 'coat' ? 4.2 * T + bob : p.wear === 'wrap' ? 5.4 : 6 * T + bob;
    P([[-w * 0.92, sh + 0.8], [w * 0.92, sh + 0.8], [w * 0.92, hip + 0.8], [w * 1.12 + (side ? sway : 0), hem], [-w * 1.12 + (side ? sway : 0), hem]], top);
    if (p.wear === 'coat' && !side && !back) a.dot(X(0, sh - 3), -(sh - 4), top[0]!, Math.max(1, s * 0.5), Math.round(9 * s));
    if (p.wear === 'wrap') P([[-w * 0.92, sh + 0.8], [-w * 0.2, sh + 0.8], [w * 0.95, hip + 1.5], [w * 0.95, hip]], trim, { line: false });
    if (p.wear === 'apron' && !back) P([[-w * (side ? 0 : 0.7), sh - 0.6], [w * 0.8, sh - 0.6], [w * 1.05, 4 * T + bob], [-w * (side ? 0 : 0.95), 4 * T + bob]], trim);
  }
  // belt
  P([[-w * 0.97, hip + 1.6], [w * 0.97, hip + 1.6], [w * 0.99, hip + 0.4], [-w * 0.99, hip + 0.4]], ramp('#5a3a33'), { line: false });
  if (big && !back && !side) a.dot(X(0, hip + 1), -(hip + 1), hex('#e8c15a'), Math.round(1.6 * s * 0.8), Math.round(s));
  if (p.bag && !side) C(-3 * b, sh, 3.6 * b, hip + 0.4, 0.5, 0.5, ramp('#8d5b35'), { line: false });

  if (!side) armAt(true);
  if (side || !back) { if (!back) tool(); }
  if (side) armAt(true);

  // head
  if (side) {
    E(-0.6, hy, 5.2, 5.4, skin); E(3.7, hy - 1.7, 1.2, 0.95, skin, { line: false });
    E(0.2, hy - 1.4, 4.4, 3.8, skin, { line: false });
  } else E(0, hy - 0.2, 5.3, 5.3, skin, back ? { lift: -0.1 } : {});
  if (p.old && big && !back) for (const k of side ? [2.2] : [-2.6, 2.6]) a.dot(X(k, hy - 2.6), -(hy - 2.7), skin[1]!, Math.round(s), 1, 0.7);

  // face
  if (!back) {
    const dark = hex('#251a35'), ew = Math.max(1, Math.round(s * 0.8)), eh = Math.max(2, Math.round(s * 1.7));
    const eyes = side ? [2.6] : [-2.25, 2.25];
    for (const e of eyes) {
      const ex = X(e, hy - 0.9);
      if (pose.shut) { a.dot(ex, -(hy - 1.1), dark, ew + 1, Math.max(1, Math.round(s * 0.5))); continue; }
      a.dot(ex, -(hy - 0.9), dark, ew, eh);
      if (big) { a.dot(ex, -(hy - 1.3), hex(p.eye ?? '#4b6a8f'), ew, Math.max(1, Math.round(s * 0.6))); a.dot(ex - 0.2, -(hy - 0.3), [255, 255, 255], 1, 1); a.dot(ex, -(hy + 1), hair[0]!, ew + 1, 1); }
      a.dot(X(e * (side ? 0.8 : 1.35), 0) + X(0, hy) - X(0, 0), -(hy - 2.6), mix(skin[2]!, [230, 90, 80], 0.35), Math.max(1, Math.round(s * 0.9)), Math.max(1, Math.round(s * 0.5)), 0.7);
    }
    if (big) a.dot(X(side ? 3 : 0, hy - 3), -(hy - 3.2), mix(skin[1]!, [120, 40, 40], 0.35), Math.round(s * 1.1), 1);
    if (p.specs) for (const e of eyes) { const r = 1.5 * s; for (let i = 0; i < 14; i++) a.put(a.ox + X(e, hy - 0.9) * s + Math.cos(i / 14 * 6.283) * r, a.oy - (hy - 0.9) * s + Math.sin(i / 14 * 6.283) * r, hex('#e8d9a0')); }
    if (p.beard === 'full') P(side ? [[-1, hy - 1.8], [4, hy - 2.4], [4.2, hy - 4.5], [2, hy - 8], [-1.6, hy - 5]] : [[-4.8, hy - 1.4], [-2, hy - 2.6], [2, hy - 2.6], [4.8, hy - 1.4], [3.6, hy - 5.6], [0, hy - 8.4], [-3.6, hy - 5.6]], hair, { tex: (x, y) => (hash(x * 1.6, y * 0.8, 3) - 0.5) * 0.25 });
    if (p.beard === 'short') P(side ? [[-1, hy - 2], [4, hy - 3], [3.4, hy - 5.4], [0, hy - 5.8]] : [[-4.8, hy - 1.6], [-2.4, hy - 3.2], [2.4, hy - 3.2], [4.8, hy - 1.6], [3, hy - 5.4], [-3, hy - 5.4]], hair, { line: false });
    if (p.beard === 'tache') C(side ? 2 : -2, hy - 2.7, side ? 4.4 : 2, hy - 2.7, 0.9, 0.9, hair);
  }

  // scarf
  if (p.scarf) { const r = ramp(p.scarf); C(-2.6, sh + 0.9, 2.6, sh + 0.9, 1.5, 1.5, r); if (side) C(-2.6, sh + 0.6, -5.5 - Math.abs(leg) * 1.2, sh - 0.6 + leg, 1.2, 0.8, r); else if (!back) C(2, sh + 0.2, 2.7, sh - 3.4, 1.1, 0.9, r); }

  // hair
  const st = p.style, tex = (x: number, y: number) => (hash(Math.floor(x * 1.2 + y * 0.25), Math.floor(y * 0.3), 5) - 0.5) * 0.22;
  if (st !== 'bald' && p.hat !== 'hood') {
    if (back) {
      if (st === 'tonsure') { E(0, hy - 1, 5.6, 4.2, hair, { tex }); E(0, hy + 2.4, 3.8, 2.6, skin); }
      else {
        E(0, hy + 0.3, 5.9, 5.8, hair, { tex });
        if (st === 'bob' || st === 'curly' || st === 'wild') E(0, hy - 2, 6.1, 4.4, hair, { tex, line: false });
        if (st === 'long') P([[-5.6, hy], [5.6, hy], [4.6, sh - 5], [0, sh - 6], [-4.6, sh - 5]], hair, { tex, line: false });
        if (st === 'braid') { C(0, hy - 2, 0, sh - 5, 2, 1.3, hair, { tex: (_x, y) => (Math.sin(y * 2.4) > 0.4 ? -0.2 : 0.05) }); }
      }
    } else if (side) {
      if (st === 'tonsure') { E(-2, hy - 0.4, 4.4, 4, hair, { clip: (x) => x < 0.6 }); E(-0.8, hy + 3.2, 4, 2.2, skin); }
      else {
        const front = st === 'short' || st === 'tuft' ? 3 : 4;
        E(-0.9, hy + 0.9, 5.8, 5.5, hair, { tex, clip: (x, y) => -y > hy + 1.2 + (x > 2.6 ? (x - 2.6) * 0.2 : 0) || x < -1 + (-y - hy) * 0.35 });
        if (st !== 'short') E(front - 1.4, hy + 2.6, 2.8, 1.7, hair, { tex, line: false }, 0.35);
        if (st === 'bob' || st === 'curly' || st === 'wild') E(-2.6, hy - 2.2, 3.7, 4, hair, { tex });
        if (st === 'braid') C(-4, hy - 2, -5.2 - leg * 0.6, sh - 4, 1.9, 1.1, hair, { tex: (_x, y) => (Math.sin(y * 2.4) > 0.4 ? -0.2 : 0.05) });
      }
    } else if (st === 'tonsure') { E(0, hy + 0.6, 5.7, 4.6, hair, { clip: (x) => Math.abs(x) > 4.1 }); E(0, hy + 4, 3.8, 1.2, skin, { line: false }); }
    else {
      const fringe = (x: number) => hy + (st === 'short' ? 2.3 : 1.3) + Math.abs(((x + 20.6) % 2.6) - 1.3) * 0.9 - (Math.abs(x) > 4.2 ? 3.4 : 0) + (st === 'tuft' ? x * 0.22 + 0.4 : 0);
      E(0, hy + 0.8, 5.9, 5.6, hair, { tex, clip: (x, y) => -y > fringe(x) });
      if (st === 'long' || st === 'bob' || st === 'braid') for (const k of [-1, 1]) C(k * 5, hy + 1, k * 4.9, hy - (st === 'bob' ? 4.4 : 6.5), 1.15, 0.9, hair, { tex });
    }
    if (st === 'bun') E(side ? -3.4 : 0, hy + 5.6, 2.5, 2.3, hair, { tex });
    if (st === 'curly' || st === 'wild') for (let i = 0; i < 7; i++) { const t = (i / 6) * Math.PI; E(Math.cos(t) * 5.1 - (side ? 1 : 0), hy + 1 + Math.sin(t) * 4.7, st === 'wild' ? 1.6 : 1.9, st === 'wild' ? 2.3 : 1.9, hair, { tex }, st === 'wild' ? Math.cos(t) : 0); }
    if (st === 'tuft') { C(side ? 0 : 1, hy + 5, side ? 3 : 3.4, hy + 8, 1.5, 0.5, hair); C(side ? -1.4 : -0.4, hy + 5, side ? 0 : 0.4, hy + 8, 1.4, 0.5, hair); }
  }

  // hats
  if (p.hat) {
    const c = ramp(p.hatc ?? p.top), d = side ? 1 : 0;
    if (p.hat === 'cap' || p.hat === 'postie') {
      E(-d * 0.6, hy + 3.4, 6.2, p.hat === 'cap' ? 3.2 : 3.4, c, { clip: (_x, y) => -y > hy + 2 });
      if (p.hat === 'postie') P([[-6, hy + 3], [6, hy + 3], [5.8, hy + 1.8], [-5.8, hy + 1.8]], ramp('#8a2f35'));
      if (!back) C(side ? 2.6 : -3.2, hy + 1.9, side ? 7 : 3.2, hy + (side ? 1.5 : 1.7), 0.95, 0.8, side ? c : ramp('#32283f'));
      if (p.hat === 'postie' && !back && !side) E(0, hy + 3.7, 1, 1, ramp('#e8c15a'));
    } else if (p.hat === 'hood') {
      if (back) E(0, hy, 6.8, 7, c); else E(side ? -1.4 : 0, hy + 1.4, 6.8, 6, c, { clip: side ? (x, y) => x < 1.4 + (-y - hy) * 0.35 : (x, y) => (x / 4.7) ** 2 + ((-y - hy + 0.9) / 5) ** 2 > 1 });
    } else if (p.hat === 'topper') { P([[-4.4, hy + 9.6], [4.4, hy + 9.6], [4, hy + 3.4], [-4, hy + 3.4]], c); P([[-4.1, hy + 5], [4.1, hy + 5], [4, hy + 3.6], [-4, hy + 3.6]], ramp('#8a2f35'), { line: false }); E(0, hy + 3.2, 7, 1.2, c); }
    else if (p.hat === 'reed') { P([[0, hy + 7.4], [7.6, hy + 2], [6, hy + 1.2], [-6, hy + 1.2], [-7.6, hy + 2]], c, { tex: (x, y) => (Math.sin((x / (0.6 + Math.abs(-y - hy - 7.4) * 0.3)) * 3) > 0.2 ? -0.12 : 0.05) }); }
    else if (p.hat === 'bonnet') { E(-d * 1.6, hy + 1.8, 6.2, 5, c, { clip: side ? (x) => x < 1 : (_x, y) => -y > hy + 1.4 }); }
    else if (p.hat === 'band') P([[-5.8, hy + 3], [5.8, hy + 3], [5.8, hy + 1.7], [-5.8, hy + 1.7]], c, { line: false });
    else if (p.hat === 'bandana') { E(-d * 0.5, hy + 2.6, 6, 3.9, c, { clip: (_x, y) => -y > hy + 1.7 }); C(side ? -5 : 5, hy + 2.2, side ? -7.4 : 6.6, hy - 0.4, 1, 0.6, c); }
    else if (p.hat === 'mitre') P([[-4.4, hy + 2.6], [-4.8, hy + 7], [0, hy + 11], [4.8, hy + 7], [4.4, hy + 2.6]], c);
  }
  void BLACK;
  a.outline();
  if (dir === 1) a.flip();
  return a;
}

/** Somebody caught between one moment and the next. */
export const stilled = (p: Person, dir: Dir, pose: Pose = {}, s = 1) => grey(person(p, dir, pose, s), 0.94);

// ---- portraits -------------------------------------------------------------
export type Mood = 'calm' | 'glad' | 'sad' | 'cross' | 'awed' | 'shut';
/** Head and shoulders, 64 by 64. `f` is 1 with the mouth open, 2 with the eyes shut. */
export function portrait(p: Person, mood: Mood = 'calm', f = 0): Art {
  const a = new Art(64, 64, 32, 64, 1), b = p.build ?? 1;
  const skin = ramp(p.skin, 6), hair = ramp(p.hair, 6), top = ramp(p.top, 6), trim = ramp(p.trim ?? p.top, 6);
  const st = p.style, tex = (x: number, y: number) => (hash(Math.floor(x * 0.55 + Math.sin(y * 0.12) * 2), 1, 5) - 0.5) * 0.28;
  const cy = -34, fat = 0.94 + b * 0.06;
  // hair behind
  if (p.hat === 'hood') a.ell(0, cy - 1, 23, 25, ramp(p.hatc ?? p.top, 6), { lift: -0.2 });
  else if (st === 'long' || st === 'braid') a.poly([[-19, cy - 6], [19, cy - 6], [21, -4], [12, 2], [-12, 2], [-21, -4]], hair, { lift: -0.2, tex });
  else if (st === 'bob') a.ell(0, cy + 1, 21, 20, hair, { lift: -0.2, tex });
  else if (st === 'curly' || st === 'wild') for (let i = 0; i < 14; i++) { const t = i / 13 * Math.PI * 1.36 - 0.56; a.ell(Math.cos(t) * 17, cy - Math.sin(t) * 16, st === 'wild' ? 5.5 : 7, st === 'wild' ? 8 : 7, hair, { lift: -0.1, tex }, st === 'wild' ? -t + 1.57 : 0); }
  // shoulders
  a.poly([[-27 * b, 4], [-25 * b, -9], [-10, -15], [10, -15], [25 * b, -9], [27 * b, 4]], p.wear === 'apron' ? ramp(p.top, 6) : top);
  a.cap(0, -20, 0, -11, 6.4, 7.4, skin, { lift: -0.2 });
  if (p.wear === 'coat') { a.poly([[-10, -15], [-3, -8], [-7, 3], [-17, 3], [-15, -13]], top, { lift: 0.08 }); a.poly([[10, -15], [3, -8], [7, 3], [17, 3], [15, -13]], top, { lift: 0.08 }); a.poly([[-6, -12], [6, -12], [3, 2], [-3, 2]], trim); }
  else if (p.wear === 'apron') a.poly([[-13, -8], [13, -8], [15, 4], [-15, 4]], trim);
  else if (p.wear === 'wrap') a.poly([[-14, -15], [-6, -15], [16, 4], [2, 4]], trim, { tex: (x, y) => ((x + y) % 5 < 1.5 ? -0.15 : 0) });
  else a.poly([[-9, -15], [0, -7], [9, -15], [11, -12], [0, -2], [-11, -12]], trim);
  if (p.scarf) { const r = ramp(p.scarf, 6); a.cap(-10, -14, 10, -14, 5.5, 5.5, r, { tex: (x, y) => (Math.sin(x * 0.5 + y * 0.8) > 0.5 ? -0.14 : 0) }); a.cap(7, -12, 10, 3, 4.4, 4.8, r); }
  // ears
  if (p.hat !== 'hood') for (const k of [-1, 1]) if (st === 'short' || st === 'bun' || st === 'bald' || st === 'tuft' || st === 'tonsure') a.ell(k * 15.6 * fat, cy + 3, 3, 4.2, skin);
  // head
  a.poly([[-15.5 * fat, cy - 4], [-15 * fat, cy + 5], [-10.5 * fat, cy + 14.5], [-4, cy + 18.5], [4, cy + 18.5], [10.5 * fat, cy + 14.5], [15 * fat, cy + 5], [15.5 * fat, cy - 4], [10, cy - 14], [-10, cy - 14]], skin, { lift: 0.06, dither: 0.7 });
  a.ell(0, cy - 4, 15.4 * fat, 13, skin, { lift: 0.06, line: false, dither: 0.7 });
  // face
  const dk = hex('#2a1a38'), shut = mood === 'shut' || mood === 'glad', brow = mood === 'cross' ? 1.6 : mood === 'sad' ? -1.5 : mood === 'awed' ? -0.5 : 0;
  const lash = mix(hair[0]!, dk, 0.5), iris = ramp(p.eye ?? '#4b7aa5');
  for (const k of [-1, 1]) {
    const ex = k * 6.6, ey = cy + 4;
    a.ell(k * 9, cy + 10, 3.6, 2, [mix(skin[3]!, [232, 92, 84], 0.42)], { line: false, alpha: 0.4 });
    if (f === 2 || mood === 'shut' || (mood === 'glad' && shut)) {
      for (let i = -3; i <= 3; i++) a.dot(ex + i, ey + (mood === 'glad' ? Math.abs(i) * 0.6 - 1 : -Math.abs(i) * 0.5 + 1.2), dk, 1, 2);
    } else {
      const h = mood === 'awed' ? 4.2 : mood === 'cross' ? 2.7 : 3.4;
      a.ell(ex, ey, 3.7, h, [hex('#d5d9e4'), hex('#eef0f5')], { flat: 0.7 });
      a.ell(ex + 0.2, ey + 0.1, 2.9, Math.min(h, 3.6), iris, { line: false });
      a.dot(ex + 0.4, ey + 0.4, dk, 2, 3); a.dot(ex - 0.8, ey - 1.4, [255, 255, 255], 2, 2);
      for (let i = -4; i <= 4; i++) a.dot(ex + i, ey - h + (Math.abs(i) > 2 ? 1 : 0) + (mood === 'cross' ? -k * i * 0.25 : 0), lash, 1, 1 + (Math.abs(i) < 4 ? 1 : 0));
      if (p.old) for (let i = -2; i <= 2; i++) a.dot(ex + i, ey + h + 1.5, skin[2]!, 1, 1, 0.8);
    }
    const bc = p.old ? hair[3]! : mix(hair[1]!, dk, 0.3);
    for (let i = -4; i <= 3; i++) a.dot(ex + i * 1.02 * k, ey - 7.2 - (mood === 'awed' ? 1.6 : 0) - (i > 0 ? 0 : 0.4) + brow * -i * 0.42 * 1, bc, 2, p.beard || p.old ? 2 : 1);
  }
  a.dot(-0.5, cy + 9.4, skin[2]!, 1, 3); a.dot(0.6, cy + 11, skin[1]!, 3, 1); a.dot(-1, cy + 8, skin[5]!, 1, 2);
  const mc = mix(skin[1]!, [130, 40, 50], 0.5);
  if (p.beard === 'full') a.poly([[-15, cy + 4], [-12, cy + 9], [-6, cy + 11], [0, cy + 10], [6, cy + 11], [12, cy + 9], [15, cy + 4], [13, cy + 18], [6, cy + 28], [0, cy + 31], [-6, cy + 28], [-13, cy + 18]], hair, { tex, lift: 0.04 });
  if (p.beard === 'short') a.poly([[-14.6, cy + 5], [-10, cy + 11], [-5, cy + 12], [5, cy + 12], [10, cy + 11], [14.6, cy + 5], [11, cy + 16], [4, cy + 20], [-4, cy + 20], [-11, cy + 16]], hair, { tex });
  if (f === 1) { a.ell(0, cy + 14.6, mood === 'glad' ? 4.2 : 3, 2.7, [mix(mc, dk, 0.55)], { line: false }); a.ell(0, cy + 16, 1.9, 1, [mix(mc, [230, 110, 110], 0.6)], { line: false }); }
  else for (let i = -4; i <= 4; i++) {
    const c = mood === 'glad' ? -Math.abs(i) * 0.45 + 1 : mood === 'sad' || mood === 'cross' ? Math.abs(i) * 0.35 - 0.4 : mood === 'awed' ? 0 : -Math.abs(i) * 0.2 + 0.3;
    if (mood === 'awed' && Math.abs(i) > 2) continue;
    a.dot(i, cy + 14 + c, mc, 1, mood === 'awed' ? 3 : mood === 'glad' && Math.abs(i) < 3 ? 2 : 1);
  }
  if (p.beard === 'tache') { a.cap(-1, cy + 12, -8, cy + 13.4, 2, 1, hair, { tex }); a.cap(1, cy + 12, 8, cy + 13.4, 2, 1, hair, { tex }); }
  if (p.specs) for (const k of [-1, 1]) for (let i = 0; i < 30; i++) { const t = i / 30 * 6.283; a.dot(k * 6.7 + Math.cos(t) * 5.6, cy + 4 + Math.sin(t) * 5.6, hex('#d9b45a')); }
  if (p.specs) for (let i = -1; i <= 1; i++) a.dot(i, cy + 3, hex('#d9b45a'));
  // hair in front
  if (st !== 'bald' && p.hat !== 'hood') {
    if (st === 'tonsure') { for (const k of [-1, 1]) a.cap(k * 14.5, cy - 9, k * 15.6, cy + 1, 3.4, 2.4, hair, { tex }); }
    else {
      const line = (x: number) => cy - (st === 'short' ? 9 : 6.4) - Math.abs(((x + 60 + (st === 'tuft' ? 2 : 0)) % 9) - 4.5) * 0.9 + (Math.abs(x) > 12.6 ? (st === 'short' ? 9 : 11) : 0) + (st === 'tuft' ? -x * 0.2 : x * 0.1);
      a.ell(0, cy - 5, 17.6 * fat, 16, hair, { tex, clip: (x, y) => y < line(x) });
      if (st === 'long' || st === 'braid' || st === 'bob') for (const k of [-1, 1]) a.cap(k * 15.4, cy - 4, k * 15.6, cy + (st === 'bob' ? 13 : 24), 3.6, 2.4, hair, { tex });
      if (st === 'braid') { for (let i = 0; i < 5; i++) a.ell(15 - i * 0.6, cy + 20 + i * 5, 4.4 - i * 0.3, 3.4, hair, { tex }, 0.5); }
      if (st === 'bun') a.ell(0, cy - 22, 8, 6.5, hair, { tex });
      if (st === 'curly') for (let i = 0; i < 7; i++) a.ell(-13 + i * 4.4, cy - 13 - Math.sin(i / 6 * 3.14) * 4, 5, 4.6, hair, { tex });
      if (st === 'wild') for (let i = 0; i < 6; i++) a.poly([[-15 + i * 5, cy - 12], [-9 + i * 5, cy - 12], [-13 + i * 5.4 + (i - 2.5) * 1.6, cy - 25]], hair, { tex });
      if (st === 'tuft') { a.poly([[-4, cy - 17], [6, cy - 18], [12, cy - 29]], hair, { tex }); a.poly([[-8, cy - 16], [2, cy - 18], [1, cy - 27]], hair, { tex }); }
    }
  }
  if (p.hat) {
    const c = ramp(p.hatc ?? p.top, 6);
    if (p.hat === 'cap' || p.hat === 'postie') { a.ell(0, cy - 11, 19, p.hat === 'cap' ? 11.5 : 13, c, { clip: (_x, y) => y < cy - 9 }); if (p.hat === 'postie') { a.poly([[-18.6, cy - 13.5], [18.6, cy - 13.5], [18, cy - 8.5], [-18, cy - 8.5]], ramp('#8a2f35', 6)); a.ell(0, cy - 16, 3.4, 3.4, ramp('#e8c15a')); } a.ell(0, cy - 8, 15, 3.2, ramp(p.hat === 'postie' ? '#2d2740' : p.hatc ?? p.top, 6), { lift: -0.06 }); }
    if (p.hat === 'hood') a.ell(0, cy - 1, 22, 24, c, { clip: (x, y) => (x / 15.6) ** 2 + ((y - cy - 3) / 18) ** 2 > 1, tex: (x) => (hash(Math.floor(x / 3), 2, 1) - 0.5) * 0.12 });
    if (p.hat === 'topper') { a.poly([[-13, -66], [13, -66], [12.4, cy - 11], [-12.4, cy - 11]], c); a.poly([[-12.6, cy - 16], [12.6, cy - 16], [12.4, cy - 11], [-12.4, cy - 11]], ramp('#8a2f35', 6)); a.ell(0, cy - 11, 21, 3, c); }
    if (p.hat === 'reed') a.poly([[0, cy - 26], [24, cy - 9], [18, cy - 6], [-18, cy - 6], [-24, cy - 9]], c, { tex: (x, y) => (Math.sin(x / (0.6 + (y - cy + 26) * 0.12)) > 0.2 ? -0.14 : 0.04) });
    if (p.hat === 'bonnet') { a.ell(0, cy - 6, 19.5, 16, c, { clip: (x, y) => y < cy - 8 + (Math.abs(x) > 14 ? 14 : 0), tex: (x) => (hash(Math.floor(x / 3), 2, 1) - 0.5) * 0.12 }); }
    if (p.hat === 'band') a.poly([[-17, cy - 12], [17, cy - 12], [17, cy - 8.4], [-17, cy - 8.4]], c, { tex: (x) => (Math.floor(x / 4) % 2 ? 0.14 : -0.06) });
    if (p.hat === 'bandana') a.ell(0, cy - 7, 18.4, 14.5, c, { clip: (_x, y) => y < cy - 9, tex: (x, y) => ((Math.floor(x + 40) % 6 < 2 && Math.floor(y + 80) % 6 < 2) ? 0.25 : 0) });
    if (p.hat === 'mitre') a.poly([[-14, cy - 9], [-15, cy - 20], [0, cy - 32], [15, cy - 20], [14, cy - 9]], c);
  }
  return a.outline(0.25);
}
