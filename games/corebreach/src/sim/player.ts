import { type AABB, moveBody } from './collision';
import type { JumpPad } from './level';
import { type Vec3, clamp, copy, v3 } from './vec';

export const PLAYER = {
  halfWidth: 0.35,
  height: 1.8,
  eye: 1.62,
  stepHeight: 0.5,
  gravity: 22,
  maxSpeed: 8.5,
  groundAccel: 75,
  airAccel: 22,
  friction: 11,
  jumpSpeed: 7.6,
  /** Seconds after walking off a ledge in which a jump still works. */
  coyote: 0.1,
  /** Seconds a jump press is remembered before landing. */
  jumpBuffer: 0.12,
  dashSpeed: 17,
  dashTime: 0.17,
  dashCooldown: 1.1,
  maxHealth: 100,
  maxShield: 50,
  shieldDelay: 2.8,
  shieldRegen: 22,
  maxPitch: 1.5,
};

export interface PlayerInput {
  /** Strafe right (+1) / left (-1). */
  moveX: number;
  /** Forward (+1) / back (-1). */
  moveZ: number;
  jump: boolean;
  dash: boolean;
}

export interface Player {
  feet: Vec3;
  vel: Vec3;
  yaw: number;
  pitch: number;
  onGround: boolean;
  airTime: number;
  jumpQueued: number;
  dashTimer: number;
  dashCooldown: number;
  health: number;
  shield: number;
  sinceDamage: number;
  /** Camera offset that decays to zero after stepping up a ledge, so steps are smooth. */
  stepSmooth: number;
  alive: boolean;
}

export function newPlayer(at: Vec3, yaw: number): Player {
  return {
    feet: copy(at),
    vel: v3(),
    yaw,
    pitch: 0,
    onGround: true,
    airTime: 0,
    jumpQueued: 0,
    dashTimer: 0,
    dashCooldown: 0,
    health: PLAYER.maxHealth,
    shield: PLAYER.maxShield,
    sinceDamage: 99,
    stepSmooth: 0,
    alive: true,
  };
}

export type PlayerEvent = 'jump' | 'land' | 'dash' | 'pad';

export function eyePos(p: Player): Vec3 {
  return v3(p.feet.x, p.feet.y + PLAYER.eye - p.stepSmooth, p.feet.z);
}

/** The point drones aim at. */
export function chestPos(p: Player): Vec3 {
  return v3(p.feet.x, p.feet.y + 1.2, p.feet.z);
}

/** Advances the player one tick. Returns movement events for sound and effects. */
export function stepPlayer(p: Player, input: PlayerInput, dt: number, colliders: readonly AABB[], pads: readonly JumpPad[]): PlayerEvent[] {
  const events: PlayerEvent[] = [];
  const P = PLAYER;

  // Wish direction in the world from the input and yaw.
  let ix = clamp(input.moveX, -1, 1);
  let iz = clamp(input.moveZ, -1, 1);
  const il = Math.hypot(ix, iz);
  if (il > 1) {
    ix /= il;
    iz /= il;
  }
  const sin = Math.sin(p.yaw);
  const cos = Math.cos(p.yaw);
  const wx = ix * cos + iz * sin;
  const wz = -ix * sin + iz * cos;
  const wishLen = Math.hypot(wx, wz);

  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  if (input.dash && p.dashCooldown <= 0) {
    // Dash along the movement input, or forward with none.
    const dx = wishLen > 0.1 ? wx / wishLen : sin;
    const dz = wishLen > 0.1 ? wz / wishLen : cos;
    p.vel.x = dx * P.dashSpeed;
    p.vel.z = dz * P.dashSpeed;
    if (p.vel.y < 0) p.vel.y = 0;
    p.dashTimer = P.dashTime;
    p.dashCooldown = P.dashCooldown;
    events.push('dash');
  }

  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
  } else {
    // Quake-style acceleration: accelerate toward the wish direction, up to max speed.
    if (p.onGround) {
      const speed = Math.hypot(p.vel.x, p.vel.z);
      if (speed > 0) {
        const drop = speed * P.friction * dt;
        const k = Math.max(0, speed - drop) / speed;
        p.vel.x *= k;
        p.vel.z *= k;
      }
    }
    if (wishLen > 0) {
      const ux = wx / wishLen;
      const uz = wz / wishLen;
      const target = P.maxSpeed * Math.min(1, wishLen);
      const current = p.vel.x * ux + p.vel.z * uz;
      const addSpeed = target - current;
      if (addSpeed > 0) {
        const accel = Math.min(addSpeed, (p.onGround ? P.groundAccel : P.airAccel) * dt * target);
        p.vel.x += ux * accel;
        p.vel.z += uz * accel;
      }
    }
  }

  if (input.jump) p.jumpQueued = P.jumpBuffer;
  else p.jumpQueued = Math.max(0, p.jumpQueued - dt);

  if (p.onGround) {
    for (const pad of pads) {
      if (Math.hypot(p.feet.x - pad.pos.x, p.feet.z - pad.pos.z) < pad.radius && p.feet.y - pad.pos.y < 0.3) {
        p.vel = copy(pad.launch);
        p.onGround = false;
        p.airTime = P.coyote;
        p.jumpQueued = 0;
        events.push('pad');
        break;
      }
    }
  }

  if (p.jumpQueued > 0 && (p.onGround || p.airTime < P.coyote) && p.vel.y <= 0.01) {
    p.vel.y = P.jumpSpeed;
    p.jumpQueued = 0;
    p.onGround = false;
    p.airTime = P.coyote;
    events.push('jump');
  }

  p.vel.y -= P.gravity * dt;
  if (p.dashTimer > 0 && p.vel.y < 0) p.vel.y *= 0.5;

  const wasGround = p.onGround;
  const fallSpeed = -p.vel.y;
  const res = moveBody(colliders, p.feet, P.halfWidth, P.height, v3(p.vel.x * dt, p.vel.y * dt, p.vel.z * dt), P.stepHeight, p.onGround);
  if (res.onGround && p.vel.y <= 0) {
    p.vel.y = 0;
    if (!wasGround && fallSpeed > 4) events.push('land');
  }
  if (res.hitCeiling && p.vel.y > 0) p.vel.y = 0;
  p.onGround = res.onGround;
  p.airTime = p.onGround ? 0 : p.airTime + dt;
  p.stepSmooth = Math.max(0, p.stepSmooth + res.stepped - dt * 4);
  p.stepSmooth = Math.min(p.stepSmooth, 0.5);

  // Shields come back after a few seconds without being hit.
  p.sinceDamage += dt;
  if (p.sinceDamage > P.shieldDelay) p.shield = Math.min(P.maxShield, p.shield + P.shieldRegen * dt);

  return events;
}

/** Applies damage, shields first. Returns how much reached health. */
export function damagePlayer(p: Player, amount: number): { toShield: number; toHealth: number; shieldBroke: boolean } {
  if (!p.alive) return { toShield: 0, toHealth: 0, shieldBroke: false };
  p.sinceDamage = 0;
  const hadShield = p.shield > 0;
  const toShield = Math.min(p.shield, amount);
  p.shield -= toShield;
  const toHealth = amount - toShield;
  p.health = Math.max(0, p.health - toHealth);
  if (p.health <= 0) p.alive = false;
  return { toShield, toHealth, shieldBroke: hadShield && p.shield <= 0 };
}
