import { type AABB, bodyBox, pushSphereOut, rayAABB, raycast, raySphere } from './collision';
import { BLAST_DAMAGE, BLAST_RADIUS, DRONES, type Drone, type DroneKind, SEEKER_TRIGGER, newDrone } from './drones';
import { type Level, buildLevel } from './level';
import { type Player, type PlayerEvent, PLAYER, chestPos, damagePlayer, eyePos, newPlayer, stepPlayer } from './player';
import { type FireMode, type Weapon, type WeaponEvent, WEAPON, canFire, coolWeapon, fire, newWeapon, spreadFor } from './weapon';
import { type WavePlan, WAVE_BREAK, planWave, waveBonus } from './waves';
import { type Vec3, addScaled, clamp, copy, dirFromAngles, dist, len, norm, rng, scale, sub, v3 } from './vec';

// The whole game state and its rules, with no rendering. The page feeds it input and
// a fixed time step, then draws from its state and plays effects from its events.

export const TICK = 1 / 120;

export interface Input {
  moveX: number;
  moveZ: number;
  jump: boolean;
  dash: boolean;
  firePulse: boolean;
  fireRail: boolean;
}

export const NO_INPUT: Input = { moveX: 0, moveZ: 0, jump: false, dash: false, firePulse: false, fireRail: false };

export interface Bolt {
  id: number;
  pos: Vec3;
  vel: Vec3;
  damage: number;
  heavy: boolean;
  life: number;
  source: Vec3;
}

export interface Pickup {
  id: number;
  pos: Vec3;
  vy: number;
  grounded: boolean;
  amount: number;
  life: number;
}

export type GameEvent =
  | { type: 'shot'; mode: FireMode; from: Vec3; to: Vec3; hitDrone: boolean; normal: Vec3 | null }
  | { type: 'droneHit'; id: number; point: Vec3; damage: number; killed: boolean }
  | { type: 'droneKilled'; id: number; kind: DroneKind; pos: Vec3; score: number }
  | { type: 'droneSpawn'; id: number; kind: DroneKind; pos: Vec3 }
  | { type: 'enemyFire'; id: number; kind: DroneKind; pos: Vec3 }
  | { type: 'boltImpact'; pos: Vec3; normal: Vec3 }
  | { type: 'explosion'; pos: Vec3; radius: number }
  | { type: 'playerHit'; from: Vec3; amount: number; shieldBroke: boolean; toHealth: number }
  | { type: 'playerDied' }
  | { type: 'pickup'; pos: Vec3; amount: number }
  | { type: 'waveIncoming'; wave: number; in: number }
  | { type: 'waveStart'; wave: number; count: number }
  | { type: 'waveClear'; wave: number; bonus: number }
  | { type: 'move'; what: PlayerEvent }
  | { type: 'weapon'; what: WeaponEvent };

export interface Stats {
  score: number;
  kills: number;
  shotsFired: number;
  shotsHit: number;
  damageTaken: number;
  time: number;
  wave: number;
}

export type WavePhase = 'break' | 'active';

export interface GameOptions {
  seed?: number;
  /** Takes no damage (for testing). */
  god?: boolean;
  /** Wave to begin at. */
  startWave?: number;
}

export class Game {
  readonly level: Level;
  readonly colliders: readonly AABB[];
  readonly player: Player;
  readonly weapon: Weapon = newWeapon();
  drones: Drone[] = [];
  bolts: Bolt[] = [];
  pickups: Pickup[] = [];
  readonly stats: Stats = { score: 0, kills: 0, shotsFired: 0, shotsHit: 0, damageTaken: 0, time: 0, wave: 0 };
  phase: WavePhase = 'break';
  phaseTimer = 2.5;
  plan: WavePlan | null = null;
  spawnTimer = 0;
  over = false;
  events: GameEvent[] = [];
  readonly random: () => number;
  private nextId = 1;
  private readonly god: boolean;
  private nextWave: number;
  private railWasHeld = false;

  constructor(opts: GameOptions = {}) {
    this.level = buildLevel();
    this.colliders = this.level.colliders;
    this.player = newPlayer(this.level.playerSpawn, this.level.playerYaw);
    this.random = rng(opts.seed ?? (Math.random() * 2 ** 32) >>> 0);
    this.god = !!opts.god;
    this.nextWave = Math.max(1, opts.startWave ?? 1);
    this.emit({ type: 'waveIncoming', wave: this.nextWave, in: this.phaseTimer });
  }

  /** Turns the view. Angles in radians. */
  look(dYaw: number, dPitch: number): void {
    if (this.over) return;
    this.player.yaw = (this.player.yaw + dYaw) % (Math.PI * 2);
    this.player.pitch = clamp(this.player.pitch + dPitch, -PLAYER.maxPitch, PLAYER.maxPitch);
  }

  aimDir(): Vec3 {
    return dirFromAngles(this.player.yaw, this.player.pitch);
  }

  /** Pops all events since the last call. */
  drain(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  private emit(e: GameEvent): void {
    this.events.push(e);
  }

  step(input: Input, dt = TICK): void {
    const p = this.player;
    if (!this.over) {
      this.stats.time += dt;
      for (const what of stepPlayer(p, input, dt, this.colliders, this.level.pads)) this.emit({ type: 'move', what });
      this.stepWeapon(input, dt);
    }
    this.stepWaves(dt);
    for (const d of this.drones) this.stepDrone(d, dt);
    this.stepBolts(dt);
    this.stepPickups(dt);
    this.drones = this.drones.filter((d) => d.alive);
  }

  // ---- Weapon ----------------------------------------------------------------------

  private stepWeapon(input: Input, dt: number): void {
    const w = this.weapon;
    const cooled = coolWeapon(w, dt);
    if (cooled) this.emit({ type: 'weapon', what: cooled });
    const railPressed = input.fireRail && !this.railWasHeld;
    this.railWasHeld = input.fireRail;
    if (railPressed) {
      if (canFire(w, 'rail')) this.shoot('rail');
      else this.emit({ type: 'weapon', what: 'denied' });
    } else if (input.firePulse && canFire(w, 'pulse')) {
      this.shoot('pulse');
    }
  }

  private shoot(mode: FireMode): void {
    const p = this.player;
    const w = this.weapon;
    const eye = eyePos(p);
    let dir = this.aimDir();
    if (mode === 'pulse') {
      const cone = spreadFor(w, Math.hypot(p.vel.x, p.vel.z), p.onGround);
      const a = this.random() * Math.PI * 2;
      const r = Math.sqrt(this.random()) * cone;
      dir = dirFromAngles(p.yaw + Math.cos(a) * r, p.pitch + Math.sin(a) * r);
    }
    const what = fire(w, mode);
    if (what) this.emit({ type: 'weapon', what });
    this.stats.shotsFired++;

    const range = WEAPON[mode].range;
    const wall = raycast(this.colliders, eye, dir, range);
    const limit = wall ? wall.t : range;
    // Drones along the ray, nearest first. Pulse stops at the first; rail goes through.
    const hits: { d: Drone; t: number }[] = [];
    for (const d of this.drones) {
      if (!d.alive) continue;
      const t = raySphere(eye, dir, d.pos, DRONES[d.kind].radius, limit);
      if (t !== null) hits.push({ d, t });
    }
    hits.sort((a, b) => a.t - b.t);
    const struck = mode === 'rail' ? hits : hits.slice(0, 1);
    if (struck.length) this.stats.shotsHit++;
    for (const { d, t } of struck) this.hurtDrone(d, WEAPON[mode].damage, addScaled(eye, dir, t));

    const endT = mode === 'rail' || !struck.length ? limit : struck[0].t;
    this.emit({
      type: 'shot',
      mode,
      from: eye,
      to: addScaled(eye, dir, endT),
      hitDrone: struck.length > 0,
      normal: (mode === 'rail' || !struck.length) && wall ? wall.normal : null,
    });
  }

  private hurtDrone(d: Drone, damage: number, point: Vec3): void {
    if (!d.alive) return;
    d.hp -= damage;
    d.sinceHit = 0;
    const killed = d.hp <= 0;
    this.emit({ type: 'droneHit', id: d.id, point, damage, killed });
    if (killed) this.killDrone(d, true);
  }

  private killDrone(d: Drone, byPlayer: boolean): void {
    d.alive = false;
    const s = DRONES[d.kind];
    if (byPlayer) {
      this.stats.kills++;
      this.stats.score += s.score;
      if (this.random() < s.dropChance) this.spawnPickup(d.pos, d.kind === 'sentinel' ? 40 : 25);
    }
    this.emit({ type: 'droneKilled', id: d.id, kind: d.kind, pos: copy(d.pos), score: byPlayer ? s.score : 0 });
    if (d.kind === 'seeker') this.blast(d.pos);
  }

  /** A seeker's explosion: hurts you and any drones nearby (chain reactions welcome). */
  private blast(at: Vec3): void {
    this.emit({ type: 'explosion', pos: copy(at), radius: BLAST_RADIUS });
    const chest = chestPos(this.player);
    const dp = dist(at, chest);
    if (dp < BLAST_RADIUS && this.lineOfSight(at, chest)) {
      this.hurtPlayer(BLAST_DAMAGE * (1 - (dp / BLAST_RADIUS) * 0.6), at);
    }
    for (const o of this.drones) {
      if (!o.alive) continue;
      const dd = dist(at, o.pos);
      if (dd < BLAST_RADIUS) this.hurtDrone(o, 45 * (1 - dd / BLAST_RADIUS) + 10, o.pos);
    }
  }

  private lineOfSight(a: Vec3, b: Vec3): boolean {
    const d = sub(b, a);
    const l = len(d);
    const hit = raycast(this.colliders, a, scale(d, 1 / l), l);
    return !hit || hit.t >= l - 0.05;
  }

  private hurtPlayer(amount: number, from: Vec3): void {
    const p = this.player;
    if (this.over || this.god) {
      this.emit({ type: 'playerHit', from: copy(from), amount: 0, shieldBroke: false, toHealth: 0 });
      return;
    }
    const scaled = amount * (1 + 0.04 * (this.stats.wave - 1));
    const r = damagePlayer(p, scaled);
    this.stats.damageTaken += r.toShield + r.toHealth;
    this.emit({ type: 'playerHit', from: copy(from), amount: scaled, shieldBroke: r.shieldBroke, toHealth: r.toHealth });
    if (!p.alive) {
      this.over = true;
      this.emit({ type: 'playerDied' });
    }
  }

  // ---- Waves -----------------------------------------------------------------------

  private stepWaves(dt: number): void {
    if (this.over) return;
    if (this.phase === 'break') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.plan = planWave(this.nextWave, this.random);
        this.stats.wave = this.nextWave;
        this.phase = 'active';
        this.spawnTimer = 0;
        this.emit({ type: 'waveStart', wave: this.nextWave, count: this.plan.queue.length });
      }
      return;
    }
    const plan = this.plan!;
    this.spawnTimer -= dt;
    if (plan.queue.length && this.spawnTimer <= 0 && this.drones.length < plan.maxAlive) {
      this.spawnDrone(plan.queue.shift()!);
      this.spawnTimer = plan.interval;
    }
    if (!plan.queue.length && !this.drones.some((d) => d.alive)) {
      const bonus = waveBonus(plan.number);
      this.stats.score += bonus;
      this.emit({ type: 'waveClear', wave: plan.number, bonus });
      this.nextWave = plan.number + 1;
      this.phase = 'break';
      this.phaseTimer = WAVE_BREAK;
      this.emit({ type: 'waveIncoming', wave: this.nextWave, in: WAVE_BREAK });
    }
  }

  spawnDrone(kind: DroneKind, at?: Vec3): Drone {
    let pos = at;
    if (!pos) {
      const feet = this.player.feet;
      const far = this.level.spawns.filter((s) => Math.hypot(s.x - feet.x, s.z - feet.z) > 16);
      const pool = far.length ? far : this.level.spawns;
      const s = pool[Math.floor(this.random() * pool.length)];
      const door = this.level.doors[this.level.spawns.indexOf(s)];
      // Spread along the wall and in height so several arrivals don't stack.
      const along = (this.random() - 0.5) * 6;
      pos = v3(s.x + door.normal.z * along, s.y + (this.random() - 0.5) * 3, s.z + door.normal.x * along);
    }
    const d = newDrone(this.nextId++, kind, pos, this.random);
    this.drones.push(d);
    this.emit({ type: 'droneSpawn', id: d.id, kind, pos: copy(pos) });
    return d;
  }

  // ---- Drones ----------------------------------------------------------------------

  private stepDrone(d: Drone, dt: number): void {
    if (!d.alive) return;
    const s = DRONES[d.kind];
    d.sinceHit += dt;
    if (d.warp > 0) {
      d.warp -= dt;
      return;
    }
    const p = this.player;
    const chest = chestPos(p);
    const toPlayer = sub(chest, d.pos);
    const range = len(toPlayer);

    let desired: Vec3;
    if (d.kind === 'seeker' && !this.over) {
      desired = chest;
      if (range < SEEKER_TRIGGER) {
        this.killDrone(d, false);
        return;
      }
    } else {
      d.retarget -= dt;
      if (d.retarget <= 0) {
        d.retarget = 2.5 + this.random() * 3;
        if (this.random() < 0.35) d.orbitDir *= -1;
        d.prefDist = s.range[0] + (s.range[1] - s.range[0]) * this.random();
        d.prefHeight = s.height[0] + (s.height[1] - s.height[0]) * this.random();
      }
      d.orbit += (d.orbitDir * s.speed * 0.3 * dt) / Math.max(4, d.prefDist);
      const r = this.over ? 10 : d.prefDist;
      desired = v3(p.feet.x + Math.sin(d.orbit) * r, p.feet.y + d.prefHeight, p.feet.z + Math.cos(d.orbit) * r);
    }

    const toward = sub(desired, d.pos);
    const tl = len(toward);
    let want = scale(norm(toward), s.speed * Math.min(1, tl / 2.5));

    // Keep apart from other drones.
    for (const o of this.drones) {
      if (o === d || !o.alive) continue;
      const away = sub(d.pos, o.pos);
      const gap = len(away) - s.radius - DRONES[o.kind].radius;
      if (gap < 2) want = addScaled(want, norm(away), (2 - gap) * 3);
    }
    // Look a little ahead and slide off walls.
    const speed = len(d.vel);
    if (speed > 0.5) {
      const ahead = raycast(this.colliders, d.pos, scale(d.vel, 1 / speed), s.radius + 2.2);
      if (ahead) want = addScaled(want, ahead.normal, s.speed * 1.2);
    }

    const dv = sub(want, d.vel);
    const dvl = len(dv);
    const maxDv = s.accel * dt;
    d.vel = dvl > maxDv ? addScaled(d.vel, dv, maxDv / dvl) : want;
    d.pos = addScaled(d.pos, d.vel, dt);
    pushSphereOut(this.colliders, d.pos, s.radius);
    const f = this.level.flight;
    d.pos.x = clamp(d.pos.x, f.min.x, f.max.x);
    d.pos.y = clamp(d.pos.y, f.min.y, f.max.y);
    d.pos.z = clamp(d.pos.z, f.min.z, f.max.z);

    if (s.burst === 0 || this.over) return;
    if (d.burstLeft > 0) {
      d.burstTimer -= dt;
      if (d.burstTimer <= 0) {
        this.fireBolt(d);
        d.burstLeft--;
        d.burstTimer = s.burstGap;
      }
      return;
    }
    d.fireTimer -= dt;
    if (d.fireTimer <= 0) {
      if (range < 48 && this.lineOfSight(d.pos, chest)) {
        d.burstLeft = s.burst;
        d.burstTimer = 0;
        d.fireTimer = s.fireEvery[0] + (s.fireEvery[1] - s.fireEvery[0]) * this.random();
      } else {
        d.fireTimer = 0.35;
      }
    }
  }

  private fireBolt(d: Drone): void {
    const s = DRONES[d.kind];
    const p = this.player;
    const chest = chestPos(p);
    const flight = dist(d.pos, chest) / s.boltSpeed;
    // Lead the target by about half its movement, with some scatter.
    const lead = addScaled(chest, p.vel, flight * 0.5);
    lead.y = chest.y + (lead.y - chest.y) * 0.3;
    const jitter = dist(d.pos, chest) * 0.025;
    lead.x += (this.random() - 0.5) * 2 * jitter;
    lead.y += (this.random() - 0.5) * 2 * jitter;
    lead.z += (this.random() - 0.5) * 2 * jitter;
    const from = addScaled(d.pos, norm(sub(lead, d.pos)), s.radius + 0.1);
    this.bolts.push({
      id: this.nextId++,
      pos: from,
      vel: scale(norm(sub(lead, from)), s.boltSpeed),
      damage: s.boltDamage,
      heavy: d.kind === 'sentinel',
      life: 4,
      source: copy(d.pos),
    });
    this.emit({ type: 'enemyFire', id: d.id, kind: d.kind, pos: copy(d.pos) });
  }

  // ---- Bolts and pickups -----------------------------------------------------------

  private stepBolts(dt: number): void {
    const p = this.player;
    const body = bodyBox(p.feet, PLAYER.halfWidth + 0.1, PLAYER.height);
    const keep: Bolt[] = [];
    for (const b of this.bolts) {
      b.life -= dt;
      const speed = len(b.vel);
      const dir = scale(b.vel, 1 / speed);
      const step = speed * dt;
      const wall = raycast(this.colliders, b.pos, dir, step);
      const me = p.alive ? rayAABB(b.pos, dir, body, step) : null;
      if (me && (!wall || me.t <= wall.t)) {
        this.hurtPlayer(b.damage, b.source);
        continue;
      }
      if (wall) {
        this.emit({ type: 'boltImpact', pos: wall.point, normal: wall.normal });
        continue;
      }
      if (b.life <= 0) continue;
      b.pos = addScaled(b.pos, dir, step);
      keep.push(b);
    }
    this.bolts = keep;
  }

  private spawnPickup(at: Vec3, amount: number): void {
    this.pickups.push({ id: this.nextId++, pos: copy(at), vy: 2, grounded: false, amount, life: 25 });
  }

  private stepPickups(dt: number): void {
    const p = this.player;
    const chest = chestPos(p);
    this.pickups = this.pickups.filter((k) => {
      k.life -= dt;
      if (k.life <= 0) return false;
      if (!k.grounded) {
        k.vy -= 14 * dt;
        const fall = -k.vy * dt;
        const hover = 0.7;
        const below = raycast(this.colliders, k.pos, v3(0, -1, 0), Math.max(0, fall) + hover);
        if (below && k.vy < 0) {
          k.pos.y = below.point.y + hover;
          k.grounded = true;
        } else {
          k.pos.y -= fall;
        }
      }
      if (p.alive && !this.over && p.health < PLAYER.maxHealth && dist(k.pos, chest) < 1.7) {
        p.health = Math.min(PLAYER.maxHealth, p.health + k.amount);
        this.emit({ type: 'pickup', pos: copy(k.pos), amount: k.amount });
        return false;
      }
      return true;
    });
  }

  /** How many drones are left in the current wave, alive or still to come. */
  remaining(): number {
    return this.drones.filter((d) => d.alive).length + (this.phase === 'active' && this.plan ? this.plan.queue.length : 0);
  }
}
