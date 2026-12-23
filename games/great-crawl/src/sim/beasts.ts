import type { Body, Solid } from './world';
import type { Built, Game, Input } from './game';
import { clamp, damp, dist, turn } from './util';
import { solid } from './world';

export interface Foe extends Body {
  n: number; k: 'bunny' | 'lop' | 'fizz' | 'dust'; yaw: number; vx: number; vz: number; hp: number; st: 'idle' | 'chase' | 'wind' | 'leap' | 'rest' | 'stun' | 'dizzy' | 'raid' | 'nibble' | 'flee' | 'puffed' | 'gone'; t: number;
  hx: number; hz: number; squash: number; loot: number; size: number; pet?: boolean; calm?: boolean; raid?: boolean; guard?: number; white: boolean; cross?: boolean; stuck?: number; stuckOn?: number; side?: number;
}
const G = 26;

export function stepFoes(g: Game, dt: number): void {
  const p = g.p, lamps = g.s.built.filter((b) => b.id === 'lamp' || b.id === 'stand'), nest = g.standAt() && g.hold ? g.standAt() : g.nest();
  // Raids: from the second night on
  if (!g.hold && g.night && nest && g.s.step > 6 && g.s.mode !== 'cozy' && !g.s.flags.clean && g.s.day > 1 && dist(p.x, p.z, nest.x, nest.z) < 60) {
    g.raidT -= dt; if (g.raidT <= 0 && g.foes.filter((f) => f.raid).length < Math.min(6, 1 + Math.floor(g.s.day / 2))) { g.raidT = 14; const n = Math.min(3, 1 + Math.floor(g.s.day / 3)); for (let i = 0; i < n; i++) g.spawnRound(nest, g.s.day > 4 && g.rnd() < 0.2 ? 'lop' : 'bunny'); g.emit('raid', nest.x, 1, nest.z); }
  }
  for (const f of g.foes) {
    f.squash = Math.max(0, f.squash - dt * 4); if (f.calm) { f.yaw = turn(f.yaw, dist(f.x, f.z, p.x, p.z) < 26 ? Math.atan2(p.x - f.x, p.z - f.z) : Math.PI, dt); f.vx = f.vz = f.vy = 0; f.y = 0; continue; }
    const d = dist(f.x, f.z, p.x, p.z);
    if (d > 80 && !f.raid && !f.pet) continue;
    f.t -= dt;
    let slow = 1; if (!f.pet && f.k !== 'dust') for (const l of lamps) if (dist(l.x, l.z, f.x, f.z) < 10) slow = 0.45;
    const hidden = p.pose === 'peek' || p.pose === 'cry' || p.pose === 'nap', seen = !hidden && d < (f.cross ? 26 : 13 + p.noise * 6) && Math.abs(p.y - f.y) < 4 && !(f.white && !f.cross);
    /** Hop towards somewhere. */
    const hopTo = (x: number, z: number, v: number): void => {
      if (f.grounded && f.t <= 0) { let a = Math.atan2(x - f.x, z - f.z); if ((f.stuck ?? 0) > 1) { a += (f.side ??= g.rnd() < 0.5 ? -1.2 : 1.2); if (f.stuck! > 4) { f.stuck = 0; f.side = undefined; } } f.yaw = a; f.vx = Math.sin(a) * v * slow; f.vz = Math.cos(a) * v * slow; f.vy = 5.5 + f.size * 0.4; f.grounded = false; f.t = (0.16 + g.rnd() * 0.12) / slow; }
    };
    const back = () => { f.st = f.raid ? 'raid' : 'idle'; f.t = 0.3; };
    switch (f.st) {
      case 'idle':
        if (f.pet) { if (d > 40 || Math.abs(p.y - f.y) > 7) { const q = g.w.ground(p.x, p.z, 0.4, p.y + 0.3); f.x = p.x - Math.sin(p.yaw) * 2; f.z = p.z - Math.cos(p.yaw) * 2; f.y = q.y + 3; f.grounded = false; g.emit('puff', f.x, f.y, f.z); } else if (d > 4) hopTo(p.x, p.z, d > 12 ? 15 : 9); else f.yaw = turn(f.yaw, Math.atan2(p.x - f.x, p.z - f.z), dt * 5); break; }
        if (seen && f.k !== 'dust') { f.st = 'chase'; f.t = 0.2; g.emit('notice', f.x, f.y + f.h, f.z); } else if (f.t <= -1.2 && g.rnd() < dt * 1.2) hopTo(f.hx + (g.rnd() - 0.5) * 16, f.hz + (g.rnd() - 0.5) * 16, 6);
        break;
      case 'chase':
        if (!seen) { if (f.t < -2.5 || hidden) back(); break; }
        if (d < (f.k === 'fizz' ? 7 : 3.6 + f.size) && f.grounded) { f.st = 'wind'; f.t = f.k === 'lop' ? 0.75 : 0.5; f.yaw = Math.atan2(p.x - f.x, p.z - f.z); g.emit('windup', f.x, f.y, f.z, f.size); } else hopTo(p.x, p.z, f.k === 'lop' ? 6.5 : f.k === 'fizz' ? 10 : 8);
        break;
      case 'wind':
        f.squash = Math.max(f.squash, 0.6); if (f.t > 0.15) f.yaw = turn(f.yaw, Math.atan2(p.x - f.x, p.z - f.z), dt * 5);
        if (f.t <= 0) { f.st = 'leap'; f.t = f.k === 'fizz' ? 0.55 : 0.5; const v = f.k === 'fizz' ? 21 : 13; f.vx = Math.sin(f.yaw) * v; f.vz = Math.cos(f.yaw) * v; f.vy = f.k === 'fizz' ? 2 : 6; f.grounded = false; }
        break;
      case 'leap':
        if (d < f.r + p.r + 0.35 && Math.abs(p.y - f.y) < 1.8 && !hidden) { g.upset(f.k === 'lop' ? 2 : 1, f.x, f.z, f.k === 'lop' ? 14 : 9); f.st = 'rest'; f.t = 1.2; } else if (f.t <= 0) { f.st = 'rest'; f.t = f.k === 'lop' ? 1.5 : 1.1; }
        break;
      case 'rest': if (f.t <= 0) back(); break;
      case 'stun': if (f.t <= 0) { f.st = f.raid && g.rnd() < 0.5 ? 'raid' : 'chase'; f.t = 0.3; } break;
      case 'dizzy': if (f.t <= 0) g.poof(f); break;
      case 'raid': {
        if (f.k === 'dust') { oldDust(g, f, dt, nest); break; }
        if (seen && d < 5 && g.rnd() < dt * 2) { f.st = 'chase'; f.t = 0; break; }
        if (!nest) { back(); f.raid = false; break; }
        const q = dist(f.x, f.z, nest.x, nest.z);
        if (q < 2.9 + f.r) { f.st = 'nibble'; f.t = 1; break; }
        hopTo(nest.x, nest.z, f.k === 'lop' ? 6 : 8); break;
      }
      case 'nibble': {
        if (f.t > 0) { f.squash = 0.5 + 0.5 * Math.sin(g.t * 20); break; }
        const near = f.stuckOn !== undefined ? g.s.built.find((b) => b.n === f.stuckOn) : null;
        if (near) { near.hp -= f.k === 'lop' ? 3 : 1; near.t = 0.3; g.emit('nibble', f.x, f.y + 1, f.z); if (near.hp <= 0) { g.dropPiece(near); g.emit('broke', near.x, near.y + 2, near.z); f.stuckOn = undefined; } f.st = 'raid'; f.t = 0.5; break; }
        if (g.hold) { g.hold.charge = Math.max(0, g.hold.charge - 1.6); g.emit('dim', f.x, f.y + 1, f.z); f.vx = -Math.sin(f.yaw) * 8; f.vz = -Math.cos(f.yaw) * 8; f.vy = 6; f.grounded = false; f.st = 'rest'; f.t = 2.2; break; }
        const take = Math.min(4, g.s.inv.fluff); g.s.inv.fluff -= take; f.loot = take; f.st = 'flee'; f.t = 9; g.emit('stolen', f.x, f.y, f.z, take); break;
      }
      case 'flee': if (f.t <= 0) f.st = 'gone'; else if (f.grounded) { const a = Math.atan2(f.x - p.x, f.z - p.z); f.vx = Math.sin(a) * 11; f.vz = Math.cos(a) * 11; f.vy = 5; f.grounded = false; f.yaw = a; } break;
      case 'puffed': f.squash = 0.4; if (f.t <= 0) f.st = 'raid'; break;
    }
    if (f.st === 'gone') continue;
    // Moving
    if (f.grounded) { f.vx = damp(f.vx, 0, 10, dt); f.vz = damp(f.vz, 0, 10, dt); }
    const hit = g.w.slide(f, f.vx * dt, f.vz * dt, 0.5, true);
    if (hit) { f.stuck = (f.stuck ?? 0) + dt; if (hit.s.piece !== undefined && f.raid && f.st === 'raid' && f.k !== 'dust') { const b = g.s.built.find((q) => q.n === hit.s.piece); if (b && b.id !== 'nest' && b.id !== 'stand') { f.stuckOn = b.n; f.st = 'nibble'; f.t = 0.9; } else if (b) { f.stuckOn = undefined; f.st = 'nibble'; f.t = 1; } } } else if (f.stuck) f.stuck = Math.max(0, f.stuck - dt * 0.3);
    g.w.fall(f, dt, f.k === 'fizz' ? 12 : G, 0.5, true);
    for (const o of g.foes) if (o !== f && o.n > f.n && !o.pet && !f.pet) { const q = dist(o.x, o.z, f.x, f.z), m = (o.r + f.r) * 0.9; if (q < m && q > 0.01) { const k = ((m - q) / q) * 0.25; o.x += (o.x - f.x) * k; o.z += (o.z - f.z) * k; f.x -= (o.x - f.x) * k; f.z -= (o.z - f.z) * k; } }
    if (g.w.waterAt(f.x, f.z) && f.y < 0) { f.x = f.hx; f.z = f.hz; f.y = 0; }
  }
  g.foes = g.foes.filter((f) => f.st !== 'gone');
}

/** Grandfather Dust: a slow roll in, a huge breath, a charge, then he has to sit down. */
function oldDust(g: Game, f: Foe, dt: number, nest: Built | null): void {
  const p = g.p, d = dist(f.x, f.z, p.x, p.z); f.side ??= 0; f.stuck ??= 0;
  if (f.side === 0) { const tx = nest && d > 26 ? nest.x : p.x, tz = nest && d > 26 ? nest.z : p.z; f.yaw = turn(f.yaw, Math.atan2(tx - f.x, tz - f.z), dt * 1.6); f.vx = Math.sin(f.yaw) * 5; f.vz = Math.cos(f.yaw) * 5; if (f.t <= -3.2) { f.side = 1; f.t = 1.2; g.emit('inhale', f.x, 4, f.z); } }
  else if (f.side === 1) { f.vx = f.vz = 0; f.squash = 1; f.yaw = turn(f.yaw, Math.atan2(p.x - f.x, p.z - f.z), dt * 3); if (f.t <= 0) { f.side = 2; f.t = 1.3; g.emit('charge', f.x, 3, f.z); } }
  else if (f.side === 2) { f.vx = Math.sin(f.yaw) * 19; f.vz = Math.cos(f.yaw) * 19; if (d < f.r + 1.4 && Math.abs(p.y - f.y) < 6) g.upset(2, f.x, f.z, 18); for (const b of [...g.s.built]) if (b.id !== 'nest' && b.id !== 'stand' && dist(b.x, b.z, f.x, f.z) < f.r + 1) { b.hp -= dt * 10; b.t = 0.3; if (b.hp <= 0) { g.dropPiece(b); g.emit('broke', b.x, b.y + 2, b.z); } } if (f.t <= 0) { f.side = 0; f.st = 'puffed'; f.t = 4.2; f.vx = f.vz = 0; g.emit('puffed', f.x, 5, f.z); } }
  f.grounded = false; f.vy = 0;
}

// ---- Marble
export interface Cat { x: number; y: number; z: number; yaw: number; st: 'sleep' | 'stir' | 'walk' | 'sit' | 'stalk' | 'wiggle' | 'pounce' | 'play' | 'swat' | 'sulk'; t: number; path: number[]; to: number; spd: number; see: number; phase: number; head: number; cool: number }
const WAY: [number, number][] = [[146, 246], [118, 246], [46, 246], [46, 198], [62, 184], [122, 184], [140, 214], [60, 160], [60, 130], [170, 130], [250, 130], [302, 130], [302, 162], [302, 258], [217, 250], [212, 186], [196, 220], [170, 220]];
let LINKS: number[][] | null = null;
export function links(g: Game): number[][] {
  if (LINKS) return LINKS;
  return (LINKS = WAY.map((a, i) => WAY.map((_, j) => j).filter((j) => { if (i === j) return false; const b = WAY[j], d = dist(a[0], a[1], b[0], b[1]); if (d > 150) return false; for (let t = 0; t <= 1; t += 2 / d) for (const s of g.w.near(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 3)) if (s.piece === undefined && s.y0 < 8 && s.y1 > 3.3 && !s.only) { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; if (Math.hypot(Math.max(0, Math.abs(x - s.x) - (s.k === 'cyl' ? s.hx * 0.8 : Math.abs(s.c) * s.hx + Math.abs(s.s) * s.hz)), Math.max(0, Math.abs(z - s.z) - (s.k === 'cyl' ? s.hx * 0.8 : Math.abs(s.s) * s.hx + Math.abs(s.c) * s.hz))) < 2.5) return false; } return true; })));
}
export function route(g: Game, x: number, z: number, tx: number, tz: number): number[] {
  const L = links(g), near = (a: number, b: number) => WAY.map((w, i) => [dist(a, b, w[0], w[1]) + (g.w.clear(a, 4, b, w[0], 4, w[1], 2) ? 0 : 200), i]).sort((p, q) => p[0] - q[0])[0][1];
  const s = near(x, z), e = near(tx, tz), D = WAY.map(() => 1e9), P = WAY.map(() => -1), open = new Set(WAY.keys()); D[s] = 0;
  while (open.size) { let u = -1; for (const i of open) if (u < 0 || D[i] < D[u]) u = i; if (u === e || D[u] > 1e8) break; open.delete(u); for (const v of L[u]) { const d = D[u] + dist(WAY[u][0], WAY[u][1], WAY[v][0], WAY[v][1]); if (d < D[v]) { D[v] = d; P[v] = u; } } }
  const out = [e]; let c = e; while (P[c] >= 0) { c = P[c]; out.unshift(c); } return out;
}
export const wayPoint = (i: number) => WAY[i];
export function newCat(g: Game): Cat { const m = g.h.spots.marble; return { x: m.x, y: m.y, z: m.z, yaw: 2.6, st: 'sleep', t: 3, path: [], to: 0, spd: 0, see: 0, phase: 0, head: 0, cool: 0 }; }

export function stepCat(g: Game, dt: number): void {
  const c = g.cat, p = g.p, s = g.s, bed = g.h.spots.marble; c.t -= dt; c.cool -= dt; c.phase += c.spd * dt * 0.42;
  const d = dist(c.x, c.z, p.x, p.z), pinned = s.step <= 11 || !!g.hold, wantSleep = pinned || (s.time > 9 && s.time < 11.5) || (s.time > 13 && s.time < 16.5) || s.time > 23 || s.time < 4.5;
  const walk = (x: number, z: number, v: number, k = 4): number => { const q = dist(x, z, c.x, c.z); c.yaw = turn(c.yaw, Math.atan2(x - c.x, z - c.z), dt * k); c.spd = damp(c.spd, v, 5, dt); const b: Body = { x: c.x, y: 0.4, z: c.z, r: 2.6, h: 6, vy: 0, grounded: true, on: null }; g.w.slide(b, Math.sin(c.yaw) * c.spd * dt, Math.cos(c.yaw) * c.spd * dt, 2.4); c.x = b.x; c.z = b.z; return q; };
  const yarn = c.st !== 'sleep' && c.st !== 'stir' ? g.shots.find((q) => q.k === 'yarn' && dist(q.x, q.z, c.x, c.z) < 55) : undefined;
  if (yarn && c.st !== 'play') { c.st = 'play'; c.t = 14; g.emit('chirp', c.x, 6, c.z); }
  const hide = p.pose === 'peek' || p.pose === 'cry' || p.pose === 'nap' || g.covered() || g.gus.ride || g.duck.on || p.y > 12;
  let sees = false;
  if (!hide && d < 46 && Math.abs(p.y - c.y) < 12) { const a = ((p.x - c.x) * Math.sin(c.yaw) + (p.z - c.z) * Math.cos(c.yaw)) / d; const ears = (p.noise * 24 * (1 - 0.3 * g.mile('quiet'))); sees = ((a > 0.45 && d < 42) || d < ears || d < 6) && g.w.clear(c.x, 7, c.z, p.x, p.y + 1, p.z, 1.5); }
  c.see = clamp(c.see + (sees ? dt * (d < 18 ? 1.3 : 0.6) : -dt * 0.7), 0, 1);
  switch (c.st) {
    case 'sleep': c.spd = 0; c.y = bed.y; if (s.step === 11 && d < 16) { if (c.t <= 0) { c.st = 'stir'; c.t = 1.9; g.emit('ear', c.x, 6, c.z); } } else if (c.t <= 0) { c.t = 2; if (!wantSleep) { c.st = 'walk'; c.y = 0; c.path = []; g.emit('yawn', c.x, 6, c.z); } } break;
    case 'stir': if (c.t <= 0) { c.st = 'sleep'; c.t = 1.5 + g.rnd() * 1.9; } break; // the first .6 s is only the ear; then her eyes are open
    case 'swat': if (c.t <= 0) { c.st = 'sleep'; c.t = 4; } break;
    case 'walk': {
      c.y = 0; if (c.see >= 1 && c.cool <= 0) { c.st = 'stalk'; c.t = 7; g.emit('spotted', c.x, 7, c.z); break; }
      if (!c.path.length) { if (wantSleep) { c.path = route(g, c.x, c.z, bed.x, bed.z); c.to = 1; } else { const w = WAY[Math.floor(g.rnd() * WAY.length)]; c.path = route(g, c.x, c.z, w[0], w[1]); c.to = 0; } }
      const w = WAY[c.path[0]]; if (walk(w[0], w[1], 7.5) < 4) { c.path.shift(); if (!c.path.length) { if (c.to) { c.st = 'sleep'; c.x = bed.x; c.z = bed.z; c.yaw = 2.6; c.t = 5; } else { c.st = 'sit'; c.t = 4 + g.rnd() * 6; } } } break;
    }
    case 'sit': c.spd = 0; if (sees) c.yaw = turn(c.yaw, Math.atan2(p.x - c.x, p.z - c.z), dt * 2); if (c.see >= 1 && c.cool <= 0) { c.st = 'stalk'; c.t = 7; g.emit('spotted', c.x, 7, c.z); } else if (c.t <= 0) c.st = 'walk'; break;
    case 'stalk': if (hide || c.t <= 0) { c.st = 'sulk'; c.t = 2.5; g.emit('lost', c.x, 7, c.z); break; } if (walk(p.x, p.z, 6, 5) < 17) { c.st = 'wiggle'; c.t = 1.25; g.emit('wiggle', c.x, 5, c.z); } break;
    case 'wiggle': c.spd = 0; c.yaw = turn(c.yaw, Math.atan2(p.x - c.x, p.z - c.z), dt * 4); if (hide) { c.st = 'sulk'; c.t = 2.5; g.emit('lost', c.x, 7, c.z); } else if (c.t <= 0) { c.st = 'pounce'; c.t = 0.55; c.head = 0; c.spd = Math.min(d + 3, 22) / 0.55; g.emit('pounce', c.x, 5, c.z); } break;
    case 'pounce': { const b: Body = { x: c.x, y: 2, z: c.z, r: 2.4, h: 5, vy: 0, grounded: true, on: null }; g.w.slide(b, Math.sin(c.yaw) * c.spd * dt, Math.cos(c.yaw) * c.spd * dt, 2); c.x = b.x; c.z = b.z; c.y = Math.sin(clamp(1 - c.t / 0.55, 0, 1) * Math.PI) * 5; if (c.t < 0.2 && d < 6 && p.y < c.y + 5 && !hide) { g.upset(2, c.x, c.z, 15); c.t = 0; } if (c.t <= 0) { c.y = 0; c.st = 'sulk'; c.t = 3.2; c.cool = 14; c.see = 0; g.emit('landcat', c.x, 0, c.z); } break; }
    case 'sulk': c.spd = 0; if (c.t <= 0) { c.st = 'walk'; c.path = []; c.see = 0; c.cool = Math.max(c.cool, 6); } break;
    case 'play': if (!yarn || c.t <= 0) { c.st = 'sit'; c.t = 6; c.cool = 20; c.see = 0; break; } if (walk(yarn.x, yarn.z, 14, 6) < 5.5 && c.phase % 1 < 0.05) { const a = g.rnd() * 6.28; yarn.vx = Math.cos(a) * 12; yarn.vz = Math.sin(a) * 12; yarn.vy = 6; g.emit('bat', yarn.x, 1, yarn.z); } c.see = 0; break;
  }
}

// ---- Gus
export interface Gus { x: number; y: number; z: number; yaw: number; st: 'off' | 'patrol' | 'dock' | 'aim' | 'charge' | 'dazed' | 'jammed' | 'spin' | 'parked' | 'cavalry'; i: number; t: number; v: number; hits: number; ride: boolean; scripted: boolean; done: number; body: Solid; piles: boolean[]; ate: number }
export const GUS_R = 6.4, GUS_H = 2.5;
const ROUND: [number, number][] = [[305, 118], [304, 130], [24, 130], [60, 131], [60, 168], [128, 186], [128, 236], [42, 245], [42, 196], [60, 168], [60, 130], [303, 130], [303, 166], [214, 172], [218, 250], [300, 258], [303, 166], [303, 131], [305, 118]];
export function newGus(g: Game): Gus {
  if (g.gus) g.w.remove(g.gus.body);
  const k = g.h.spots.dock, friend = !!g.s.flags.gus; const at = friend && g.s.flags.gx ? { x: g.s.flags.gx, z: g.s.flags.gz } : friend ? { x: 262, z: 98 } : k;
  const body = solid('cyl', at.x, 0, at.z, GUS_R * 2, GUS_H, GUS_R * 2, 0, { off: !friend, ghost: true });
  return { x: at.x, y: 0, z: at.z, yaw: friend ? 0 : -Math.PI / 2, st: friend ? 'parked' : g.s.step === 19 ? 'dock' : 'off', i: 0, t: 2.5, v: 0, hits: 0, ride: false, scripted: false, done: 0, body, piles: [true, true, true], ate: 0 };
}
/** Move him and the solid that is him. */
function shift(g: Game, u: Gus, x: number, z: number): void { g.w.remove(u.body); u.body.x = u.x = x; u.body.z = u.z = z; u.body.off = false; g.w.add(u.body); }
const PILE_R = 5;
export function pile(g: Game, i: number) { return g.h.spots[`pile${i}`]; }

export function stepGus(g: Game, dt: number, inp: Input): void {
  const u = g.gus, p = g.p, s = g.s; u.t -= dt;
  const on = p.on === u.body && p.grounded;
  if (u.st === 'off') {
    if (u.body.off === false) { g.w.remove(u.body); u.body.off = true; }
    if (!g.hold && !s.flags.gus && s.step > 8 && s.step < 19) for (const h of [11, 16]) if (s.time >= h && s.time < h + 0.5 && u.done !== h) { u.done = h; u.st = 'patrol'; u.i = 0; u.x = ROUND[0][0]; u.z = ROUND[0][1]; g.emit('rumble'); }
    return;
  }
  /** Catch Alex if he is on the floor in front of the brushes. */
  const d = dist(u.x, u.z, p.x, p.z);
  const suck = () => {
    if (p.y > 1.15 || p.pose === 'nap' || on) return; const a = d > 0.1 ? ((p.x - u.x) * Math.sin(u.yaw) + (p.z - u.z) * Math.cos(u.yaw)) / d : 1;
    if (d < 17 && a > 0.55 && g.w.clear(u.x, 1, u.z, p.x, 1, p.z)) { const k = ((17 - d) / 17) * 26 * dt; p.vx -= ((p.x - u.x) / d) * k * 3; p.vz -= ((p.z - u.z) / d) * k * 3; if (g.rnd() < dt * 20) g.emit('suck', p.x, 0.5, p.z); }
    if (d < GUS_R + 1.1 && a > 0.2 && p.inv <= 0) { g.upset(2, u.x, u.z, 20); if (s.mode !== 'cozy') { const f = Math.min(3, s.inv.fluff); s.inv.fluff -= f; } g.emit('gulp', p.x, 1, p.z); }
  };
  if (u.st === 'patrol') {
    // The first time, he waits out of sight until Alex has had a chance to climb
    const w = ROUND[u.i], q = dist(w[0], w[1], u.x, u.z); if (u.i === 0 && u.scripted) { shift(g, u, 270, 130); u.i = 2; return; }
    u.yaw = turn(u.yaw, Math.atan2(w[0] - u.x, w[1] - u.z), dt * 2.4); const face = Math.cos(Math.atan2(w[0] - u.x, w[1] - u.z) - u.yaw); u.v = damp(u.v, face > 0.9 ? 12 : 1, 3, dt);
    const ox = u.x, oz = u.z; shift(g, u, u.x + Math.sin(u.yaw) * u.v * dt, u.z + Math.cos(u.yaw) * u.v * dt); if (on) { p.x += u.x - ox; p.z += u.z - oz; }
    suck(); for (const l of g.loose) if (l.k !== 'sock' && l.k !== 'star' && l.k !== 'bundle' && l.k !== 'note' && l.y < 1 && dist(l.x, l.z, u.x, u.z) < GUS_R + 1) { l.amount = 0; u.ate++; }
    g.loose = g.loose.filter((l) => l.amount > 0); for (const n of g.nodes) if (!n.gone && dist(n.x, n.z, u.x, u.z) < GUS_R + (n.solid ? 3 : 1)) { n.gone = true; if (n.solid) g.w.remove(n.solid); g.emit('puff', n.x, 1, n.z); } // he tidies
    if (u.scripted && s.step === 8 && u.x < Math.min(100, p.x - 22)) g.advance();
    if (q < 3) { u.i++; if (u.scripted && u.i === 3) u.i = 11; if (u.i >= ROUND.length || (u.scripted && u.i === 12)) { if (u.scripted && s.step === 8) g.advance(); u.st = 'off'; u.scripted = false; g.emit('beep', u.x, 2, u.z); } }
    return;
  }
  if (u.st === 'parked') {
    if (u.body.off) { shift(g, u, u.x, u.z); }
    if (!u.ride) return;
    const want = Math.min(1, Math.hypot(inp.x, inp.z)); if (want > 0.1) u.yaw = turn(u.yaw, Math.atan2(inp.x, inp.z), dt * 3.4); u.v = damp(u.v, want * (inp.scoot ? 30 : 20), 2, dt);
    const b: Body = { x: u.x, y: 0, z: u.z, r: GUS_R - 0.4, h: 2.4, vy: 0, grounded: true, on: null }; g.w.remove(u.body); const h = g.w.slide(b, Math.sin(u.yaw) * u.v * dt, Math.cos(u.yaw) * u.v * dt, 0.5); if (h) { if (u.v > 12) g.emit('thud', u.x, 1, u.z); u.v *= 0.6; } if (g.w.waterAt(b.x, b.z)) { b.x = u.x; b.z = u.z; }
    shift(g, u, b.x, b.z); p.x = u.x; p.z = u.z; p.y = GUS_H; p.vx = p.vz = p.vy = 0; p.yaw = u.yaw; s.flags.gx = u.x; s.flags.gz = u.z;
    if (u.v > 6) for (const n of g.nodes) if (n.solid && !n.gone && dist(n.x, n.z, u.x + Math.sin(u.yaw) * 2, u.z + Math.cos(u.yaw) * 2) < GUS_R + 3) { n.gone = true; g.w.remove(n.solid); g.emit('puff', n.x, 1, n.z); }
    for (const f of g.foes) if (!f.pet && f.st !== 'dizzy' && u.v > 8 && dist(f.x, f.z, u.x, u.z) < GUS_R + f.r) g.hurtFoe(f, 3, u.x, u.z, 14);
    return;
  }
  if (u.st === 'cavalry') { // he circles the star and eats what he meets
    const st = g.standAt(); if (!st || u.t <= 0) { u.st = 'parked'; return; } const a = Math.atan2(u.x - st.x, u.z - st.z) + 0.5, R = 13; u.yaw = turn(u.yaw, Math.atan2(st.x + Math.sin(a) * R - u.x, st.z + Math.cos(a) * R - u.z), dt * 4); const b: Body = { x: u.x, y: 0, z: u.z, r: 5, h: 2.4, vy: 0, grounded: true, on: null }; g.w.remove(u.body); g.w.slide(b, Math.sin(u.yaw) * 18 * dt, Math.cos(u.yaw) * 18 * dt, 0.6); shift(g, u, b.x, b.z);
    for (const f of [...g.foes]) if (!f.pet && dist(f.x, f.z, u.x, u.z) < GUS_R + f.r + 0.5) { if (f.k === 'dust') { if (f.squash <= 0) { f.hp -= 5; f.squash = 1; f.st = 'puffed'; f.t = 3; if (f.hp <= 0) g.poof(f); } } else g.poof(f); }
    return;
  }
  // ---- the fight in the laundry
  const speed = 27 + u.hits * 5; if (u.body.off) shift(g, u, u.x, u.z);
  const inRoom = p.z < 107 && p.x > 219;
  const spin = () => { if (on || (d < GUS_R && p.y > 1 && p.y < 3.4)) { p.y += 0.3; p.grounded = false; g.upset(1, u.x, u.z, 15); } };
  if (u.st === 'dock') { spin(); if (inRoom && u.t <= 0) { u.st = 'aim'; u.t = 1.7; g.emit('gusroar', u.x, 3, u.z); } }
  else if (u.st === 'aim') { spin(); u.yaw = turn(u.yaw, Math.atan2(p.x - u.x, p.z - u.z), dt * (2.6 + u.hits)); suck(); if (!inRoom) u.t = Math.max(u.t, 0.6); if (u.t <= 0) { u.st = 'charge'; u.t = 3.2; u.v = 6; g.emit('charge', u.x, 2, u.z); } }
  else if (u.st === 'charge') {
    u.v = damp(u.v, speed, 4, dt); if (d > 9) u.yaw = turn(u.yaw, Math.atan2(p.x - u.x, p.z - u.z), dt * 0.35); spin();
    const nx = u.x + Math.sin(u.yaw) * u.v * dt, nz = u.z + Math.cos(u.yaw) * u.v * dt; if (d < GUS_R + 1 && p.y < 1.6) { g.upset(2, u.x, u.z, 20); g.emit('gulp', p.x, 1, p.z); }
    for (let i = 0; i < 3; i++) { const q = pile(g, i); if (u.piles[i] && dist(nx, nz, q.x, q.z) < GUS_R + PILE_R - 1.5) { u.piles[i] = false; u.st = 'jammed'; u.t = 9; u.v = 0; g.emit('jam', q.x, 3, q.z); shift(g, u, nx, nz); return; } }
    if (nx < 226 || nx > 325 || nz < 34 || nz > 102 || u.t <= 0) { u.st = 'dazed'; u.t = 1.8 - u.hits * 0.35; u.v = 0; g.emit('crash', u.x, 2, u.z); if (u.hits > 0 && g.foes.filter((f) => !f.pet && dist(f.x, f.z, u.x, u.z) < 60).length < 3) { for (let i = 0; i < u.hits; i++) { const f = g.foe('bunny', u.x - Math.sin(u.yaw) * 9 + i * 3, u.z - Math.cos(u.yaw) * 9); f.cross = true; } } } else shift(g, u, nx, nz);
  }
  else if (u.st === 'dazed') { spin(); if (u.t <= 0) { u.st = 'aim'; u.t = 1.3 - u.hits * 0.25; } }
  else if (u.st === 'jammed') { if (on && dist(p.x, p.z, u.x, u.z) < 2.6) { u.hits++; g.emit('button', u.x, 3, u.z, u.hits); p.vy = 13; p.grounded = false; p.hops = 1; const a = g.rnd() * 6.28; p.vx = Math.sin(a) * 10; p.vz = Math.cos(a) * 10; p.air = 0.4; p.inv = 1.5; if (u.hits >= 3) { s.flags.gus = 1; u.st = 'parked'; g.advance(); g.dropStar5(u.x + Math.sin(u.yaw) * 9, u.z + Math.cos(u.yaw) * 9); for (const f of g.foes) if (!f.pet && dist(f.x, f.z, u.x, u.z) < 70) g.poof(f); return; } u.st = 'spin'; u.t = 2; u.piles = [true, true, true]; } else if (u.t <= 0) { u.st = 'spin'; u.t = 1.4; u.piles = [true, true, true]; } }
  else if (u.st === 'spin') { u.yaw += dt * 9; spin(); if (u.t <= 0) { u.st = 'aim'; u.t = 1.4 - u.hits * 0.2; } }
}
