import { type Course, STATION_COUNT, TREE_SHAPES, type Tree, buildCourse } from './course';
import { type Bow, type BowEvent, BOW, arrowSpeed, newBow, stepBow, sway } from './bow';
import { type Circle, type Player, type PlayerEvent, PLAYER, eyeOf, newPlayer, stepPlayer } from './player';
import { type Target, hitTarget, scoreHit, supportPosts, targetCenter } from './targets';
import { HALF } from './terrain';
import { type Vec3, add, addScaled, clamp, copy, dirFromAngles, dist, len, norm, scale, sub, v3 } from './vec';

export const TICK = 1 / 120;
export const GRAVITY = 9.81;
export const START_TIME = 60;
export const STATION_BONUS = 10;
export const FINISH_POINTS_PER_SECOND = 20;
export const COUNTDOWN = 3;

export interface Input {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  jump: boolean;
  draw: boolean;
  cancel: boolean;
}

export const NO_INPUT: Input = { moveX: 0, moveZ: 0, sprint: false, jump: false, draw: false, cancel: false };

export interface Arrow {
  id: number;
  pos: Vec3;
  vel: Vec3;
  age: number;
  from: Vec3;
}

export type Surface = 'target' | 'back' | 'bell' | 'tree' | 'foliage' | 'ground' | 'rock' | 'lost';

export interface Stuck {
  id: number;
  /** Tip position (for arrows in targets: relative to the target centre). */
  pos: Vec3;
  dir: Vec3;
  targetId: number | null;
  surface: Surface;
}

export type GameEvent =
  | { type: 'countdown'; n: number }
  | { type: 'go' }
  | { type: 'bow'; e: BowEvent }
  | { type: 'move'; what: PlayerEvent }
  | { type: 'release'; id: number; from: Vec3; dir: Vec3; speed: number }
  | { type: 'arrowHit'; id: number; surface: Surface; point: Vec3; dir: Vec3; targetId: number | null; ring: number; points: number; time: number; distance: number; streak: number }
  | { type: 'stationActive'; station: number }
  | { type: 'stationClear'; station: number; bonus: number }
  | { type: 'warn'; seconds: number }
  | { type: 'timeUp' }
  | { type: 'finish'; bonusPoints: number; timeLeft: number };

export interface Stats {
  score: number;
  arrows: number;
  hits: number;
  golds: number;
  streak: number;
  bestStreak: number;
  stations: number;
  time: number;
  finishBonus: number;
}

export interface GameOptions {
  seed?: number;
  /** Seconds on the clock at the start. */
  time?: number;
  /** Clock doesn't run (testing). */
  freeze?: boolean;
  /** Skip the countdown (testing). */
  noCountdown?: boolean;
}

/** Spatial hash of solid things, for the player and for arrows. */
class Grid<T> {
  private cells = new Map<number, T[]>();
  constructor(private size: number) {}
  private key(cx: number, cz: number) {
    return (cx + 1000) * 4096 + (cz + 1000);
  }
  add(x: number, z: number, item: T) {
    const k = this.key(Math.floor(x / this.size), Math.floor(z / this.size));
    let c = this.cells.get(k);
    if (!c) this.cells.set(k, (c = []));
    c.push(item);
  }
  near(x: number, z: number): T[] {
    const cx = Math.floor(x / this.size);
    const cz = Math.floor(z / this.size);
    const out: T[] = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) out.push(...(this.cells.get(this.key(cx + dx, cz + dz)) ?? []));
    return out;
  }
}

export class Game {
  readonly course: Course;
  readonly player: Player;
  readonly bow: Bow = newBow();
  arrows: Arrow[] = [];
  stuck: Stuck[] = [];
  readonly stats: Stats = { score: 0, arrows: 0, hits: 0, golds: 0, streak: 0, bestStreak: 0, stations: 0, time: 0, finishBonus: 0 };
  /** Simulation clock, which drives moving targets. */
  time = 0;
  timeLeft: number;
  countdown: number;
  station = 0;
  over = false;
  finished = false;
  events: GameEvent[] = [];
  private nextId = 1;
  private solids = new Grid<Circle>(10);
  private treeGrid = new Grid<Tree>(10);
  private freeze: boolean;
  private lastWarn = 99;

  constructor(opts: GameOptions = {}) {
    this.course = buildCourse(opts.seed ?? 7);
    this.player = newPlayer(this.course.start, this.course.startYaw);
    this.timeLeft = opts.time ?? START_TIME;
    this.freeze = !!opts.freeze;
    this.countdown = opts.noCountdown ? 0 : COUNTDOWN;
    for (const t of this.course.trees) {
      this.treeGrid.add(t.x, t.z, t);
      this.solids.add(t.x, t.z, { x: t.x, z: t.z, r: TREE_SHAPES[t.kind].trunkRadius * t.scale + 0.05 });
    }
    for (const r of this.course.rocks) this.solids.add(r.x, r.z, { x: r.x, z: r.z, r: r.r * 0.9 });
    for (const l of this.course.logs) {
      const n = Math.ceil(l.length / 0.6);
      for (let i = 0; i <= n; i++) {
        const k = (i / n - 0.5) * l.length;
        const x = l.x + Math.cos(l.yaw) * k;
        const z = l.z - Math.sin(l.yaw) * k;
        this.solids.add(x, z, { x, z, r: l.r });
      }
    }
    for (const t of this.course.targets) for (const p of supportPosts(t)) this.solids.add(p.x, p.z, { x: p.x, z: p.z, r: t.kind === 'board' ? 0.55 : 0.18 });
    for (const s of this.course.stations) {
      const p = stationPost(this.course, s.index);
      this.solids.add(p.x, p.z, { x: p.x, z: p.z, r: 0.2 });
    }
    if (!opts.noCountdown) this.emit({ type: 'countdown', n: COUNTDOWN });
    else this.emit({ type: 'go' });
    this.emit({ type: 'stationActive', station: 0 });
  }

  get started(): boolean {
    return this.countdown <= 0;
  }

  activeTargets(): Target[] {
    return this.over ? [] : this.course.stations[this.station].targets;
  }

  look(dYaw: number, dPitch: number): void {
    if (this.over) return;
    this.player.yaw = (this.player.yaw + dYaw) % (Math.PI * 2);
    this.player.pitch = clamp(this.player.pitch + dPitch, -PLAYER.maxPitch, PLAYER.maxPitch);
  }

  /** The aim including the bow's sway: where an arrow loosed now would go. */
  aim(): { yaw: number; pitch: number } {
    const s = sway(this.bow, this.time, Math.min(1, Math.hypot(this.player.vel.x, this.player.vel.z) / PLAYER.walk));
    return { yaw: this.player.yaw + s.yaw, pitch: this.player.pitch + s.pitch };
  }

  wind(): Vec3 {
    return this.course.stations[this.station].wind;
  }

  drain(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  private emit(e: GameEvent): void {
    this.events.push(e);
  }

  step(input: Input, dt = TICK): void {
    this.time += dt;
    if (this.countdown > 0) {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      const now = Math.ceil(this.countdown);
      if (this.countdown <= 0) this.emit({ type: 'go' });
      else if (now < before) this.emit({ type: 'countdown', n: now });
      input = NO_INPUT;
    }
    if (!this.over && this.started) {
      this.stats.time += dt;
      if (!this.freeze) {
        this.timeLeft -= dt;
        const whole = Math.ceil(this.timeLeft);
        if (this.timeLeft <= 10 && whole < this.lastWarn && whole > 0) {
          this.lastWarn = whole;
          this.emit({ type: 'warn', seconds: whole });
        }
        if (this.timeLeft <= 0) {
          this.timeLeft = 0;
          this.over = true;
          this.emit({ type: 'timeUp' });
        }
      }
    }
    if (!this.over) {
      const p = this.player;
      const slow = this.bow.state === 'drawing' ? PLAYER.drawSlow : 1;
      for (const what of stepPlayer(p, input, dt, this.course.terrain, (x, z) => this.solids.near(x, z), slow)) this.emit({ type: 'move', what });
      for (const e of stepBow(this.bow, input.draw, input.cancel, dt)) {
        this.emit({ type: 'bow', e });
        if (e.type === 'release') this.loose(e.draw);
      }
    }
    this.stepArrows(dt);
  }

  private loose(draw: number): void {
    const a = this.aim();
    const dir = dirFromAngles(a.yaw, a.pitch);
    const from = eyeOf(this.player);
    const speed = arrowSpeed(draw);
    const arrow: Arrow = { id: this.nextId++, pos: addScaled(from, dir, 0.6), vel: add(scale(dir, speed), v3(this.player.vel.x * 0.5, 0, this.player.vel.z * 0.5)), age: 0, from };
    this.arrows.push(arrow);
    this.stats.arrows++;
    this.emit({ type: 'release', id: arrow.id, from: copy(arrow.pos), dir, speed });
  }

  // ---- Arrows ------------------------------------------------------------------------

  private stepArrows(dt: number): void {
    const wind = this.wind();
    const keep: Arrow[] = [];
    for (const a of this.arrows) {
      a.age += dt;
      a.vel.x += wind.x * dt;
      a.vel.z += wind.z * dt;
      a.vel.y -= GRAVITY * dt;
      const p0 = a.pos;
      const p1 = addScaled(p0, a.vel, dt);
      const hit = this.traceArrow(p0, p1);
      if (hit) {
        this.land(a, hit.surface, hit.point, hit.target, hit.ring, hit.offset);
        continue;
      }
      a.pos = p1;
      if (a.age > 8 || Math.abs(p1.x) > HALF || Math.abs(p1.z) > HALF || p1.y < -50) {
        this.land(a, 'lost', p1, null, -1, null);
        continue;
      }
      keep.push(a);
    }
    this.arrows = keep;
  }

  /** The first thing a segment of flight hits. */
  private traceArrow(p0: Vec3, p1: Vec3): { s: number; surface: Surface; point: Vec3; target: Target | null; ring: number; offset: Vec3 | null } | null {
    let best: ReturnType<Game['traceArrow']> = null;
    const consider = (h: NonNullable<ReturnType<Game['traceArrow']>>) => {
      if (!best || h.s < best.s) best = h;
    };
    const d = sub(p1, p0);

    for (const t of this.activeTargets()) {
      const h = hitTarget(t, p0, p1, this.time);
      if (h) consider({ s: h.s, surface: t.kind === 'bell' ? 'bell' : h.front ? 'target' : 'back', point: h.point, target: t, ring: h.ring, offset: h.offset });
    }
    for (const tree of this.treeGrid.near(p1.x, p1.z)) {
      const shape = TREE_SHAPES[tree.kind];
      // Trunk: a vertical cylinder.
      const r = shape.trunkRadius * tree.scale;
      const s = segCircle(p0, d, tree.x, tree.z, r);
      if (s !== null) {
        const y = p0.y + d.y * s;
        if (y >= tree.y && y <= tree.y + shape.trunkHeight * tree.scale) consider({ s, surface: 'tree', point: addScaled(p0, d, s), target: null, ring: -1, offset: null });
      }
      for (const c of shape.canopy) {
        const s2 = segSphere(p0, d, v3(tree.x, tree.y + c.y * tree.scale, tree.z), c.r * tree.scale * 0.92);
        if (s2 !== null) consider({ s: s2, surface: 'foliage', point: addScaled(p0, d, s2), target: null, ring: -1, offset: null });
      }
    }
    for (const rock of this.course.rocks) {
      if (Math.abs(rock.x - p1.x) > 4 || Math.abs(rock.z - p1.z) > 4) continue;
      const s = segSphere(p0, d, v3(rock.x, rock.y + rock.r * 0.3, rock.z), rock.r * 0.95);
      if (s !== null) consider({ s, surface: 'rock', point: addScaled(p0, d, s), target: null, ring: -1, offset: null });
    }
    // Ground: find where the segment crosses below the surface.
    const terrain = this.course.terrain;
    if (p1.y < terrain.height(p1.x, p1.z)) {
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 12; i++) {
        const m = (lo + hi) / 2;
        const q = addScaled(p0, d, m);
        if (q.y < terrain.height(q.x, q.z)) hi = m;
        else lo = m;
      }
      consider({ s: hi, surface: 'ground', point: addScaled(p0, d, hi), target: null, ring: -1, offset: null });
    }
    return best;
  }

  private land(a: Arrow, surface: Surface, point: Vec3, target: Target | null, ring: number, offset: Vec3 | null): void {
    const dir = norm(a.vel);
    let points = 0;
    let time = 0;
    const distance = dist(a.from, point);
    const scored = !!target && !target.hit && (surface === 'target' || surface === 'bell');
    if (scored && target) {
      const s = scoreHit(target, ring, distance, this.stats.streak);
      points = s.points;
      time = s.time;
      target.hit = true;
      this.stats.score += points;
      this.stats.hits++;
      if (ring === 0) this.stats.golds++;
      this.stats.streak++;
      this.stats.bestStreak = Math.max(this.stats.bestStreak, this.stats.streak);
      if (!this.over) this.timeLeft += time;
    } else if (!(target && target.hit && (surface === 'target' || surface === 'bell'))) {
      // Hitting a target you've already hit neither scores nor breaks the streak.
      this.stats.streak = 0;
    }
    if (surface !== 'foliage' && surface !== 'lost' && surface !== 'bell') {
      const embed = surface === 'ground' ? 0.25 : surface === 'rock' ? 0.02 : 0.14;
      const tip = addScaled(point, dir, embed);
      const isTarget = surface === 'target' || surface === 'back';
      this.stuck.push({ id: a.id, pos: isTarget && target && offset ? addScaled(offset, dir, embed) : tip, dir, targetId: isTarget && target ? target.id : null, surface });
      if (this.stuck.length > 80) this.stuck.shift();
    }
    this.emit({ type: 'arrowHit', id: a.id, surface, point: copy(point), dir, targetId: target?.id ?? null, ring, points, time, distance, streak: this.stats.streak });
    if (scored && target) this.checkStation(target.station);
  }

  private checkStation(index: number): void {
    const s = this.course.stations[index];
    if (index !== this.station || this.over || !s.targets.every((t) => t.hit)) return;
    this.stats.stations++;
    this.timeLeft += STATION_BONUS;
    this.emit({ type: 'stationClear', station: index, bonus: STATION_BONUS });
    if (index === STATION_COUNT - 1) {
      this.over = true;
      this.finished = true;
      const bonusPoints = Math.round(this.timeLeft * FINISH_POINTS_PER_SECOND);
      this.stats.finishBonus = bonusPoints;
      this.stats.score += bonusPoints;
      this.emit({ type: 'finish', bonusPoints, timeLeft: this.timeLeft });
    } else {
      this.station = index + 1;
      this.lastWarn = 99;
      this.emit({ type: 'stationActive', station: this.station });
    }
  }

  /** How many of the current station's targets are still up. */
  remaining(): number {
    return this.course.stations[this.station].targets.filter((t) => !t.hit).length;
  }

  eye(): Vec3 {
    return eyeOf(this.player);
  }
}

/** Where a station's numbered signpost stands: beside the shooting spot, away from the targets. */
export function stationPost(course: Course, index: number): Vec3 {
  const s = course.stations[index];
  const x = s.pos.x - Math.sin(s.facing) * 2.2 + Math.cos(s.facing) * 2.4;
  const z = s.pos.z - Math.cos(s.facing) * 2.2 - Math.sin(s.facing) * 2.4;
  return v3(x, course.terrain.height(x, z), z);
}

/** Segment (p0 + d*s) against a vertical cylinder, in the xz plane. */
function segCircle(p0: Vec3, d: Vec3, cx: number, cz: number, r: number): number | null {
  const fx = p0.x - cx;
  const fz = p0.z - cz;
  const a = d.x * d.x + d.z * d.z;
  if (a < 1e-12) return null;
  const b = fx * d.x + fz * d.z;
  const c = fx * fx + fz * fz - r * r;
  const disc = b * b - a * c;
  if (disc < 0) return null;
  const s = (-b - Math.sqrt(disc)) / a;
  return s >= 0 && s <= 1 ? s : null;
}

function segSphere(p0: Vec3, d: Vec3, c: Vec3, r: number): number | null {
  const f = sub(p0, c);
  const a = d.x * d.x + d.y * d.y + d.z * d.z;
  const b = f.x * d.x + f.y * d.y + f.z * d.z;
  const cc = f.x * f.x + f.y * f.y + f.z * f.z - r * r;
  const disc = b * b - a * cc;
  if (disc < 0) return null;
  const s = (-b - Math.sqrt(disc)) / a;
  return s >= 0 && s <= 1 ? s : null;
}

/**
 * Yaw and pitch that put an arrow of a given speed on a target, allowing for gravity,
 * wind and the target's motion. Used by tests (and handy for checking the course).
 */
export function solveAim(game: Game, target: Target, speed = BOW.maxSpeed): { yaw: number; pitch: number } {
  const from = game.eye();
  const w = game.wind();
  const acc = v3(w.x, -GRAVITY, w.z);
  let T = dist(from, targetCenter(target, game.time)) / speed;
  let dir = v3(0, 0, 1);
  for (let i = 0; i < 30; i++) {
    // The arrow leaves 0.6 m ahead of the eye, so it gets there a little sooner.
    const c = targetCenter(target, game.time + T - 0.6 / speed);
    const need = sub(sub(c, from), scale(acc, 0.5 * T * T));
    dir = norm(need);
    T = len(need) / speed;
  }
  return { yaw: Math.atan2(dir.x, dir.z), pitch: -Math.asin(clamp(dir.y, -1, 1)) };
}
