import type { Terrain } from './terrain';
import { HALF } from './terrain';
import { type Vec3, clamp, copy, v3 } from './vec';

export const PLAYER = {
  radius: 0.35,
  eye: 1.65,
  walk: 4.6,
  sprint: 7.6,
  /** Speed while drawing, as a fraction. */
  drawSlow: 0.45,
  accel: 30,
  airAccel: 6,
  gravity: 20,
  jump: 6.4,
  stride: 1.7,
  maxPitch: 1.45,
};

export interface Circle {
  x: number;
  z: number;
  r: number;
}

export interface MoveInput {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  jump: boolean;
}

export interface Player {
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  pitch: number;
  onGround: boolean;
  stride: number;
}

export type PlayerEvent = 'step' | 'jump' | 'land';

export function newPlayer(at: Vec3, yaw: number): Player {
  return { pos: copy(at), vel: v3(), yaw, pitch: 0, onGround: true, stride: 0 };
}

export const eyeOf = (p: Player): Vec3 => v3(p.pos.x, p.pos.y + PLAYER.eye, p.pos.z);

/** Moves the player over the ground, around solid things. `slow` scales speed (drawing). */
export function stepPlayer(p: Player, input: MoveInput, dt: number, terrain: Terrain, nearby: (x: number, z: number) => Circle[], slow: number): PlayerEvent[] {
  const out: PlayerEvent[] = [];
  let ix = clamp(input.moveX, -1, 1);
  let iz = clamp(input.moveZ, -1, 1);
  const il = Math.hypot(ix, iz);
  if (il > 1) {
    ix /= il;
    iz /= il;
  }
  const s = Math.sin(p.yaw);
  const c = Math.cos(p.yaw);
  const speed = (input.sprint && iz > 0 && slow >= 1 ? PLAYER.sprint : PLAYER.walk) * slow;
  const wx = (ix * c + iz * s) * speed;
  const wz = (-ix * s + iz * c) * speed;
  const k = Math.min(1, (p.onGround ? PLAYER.accel : PLAYER.airAccel) * dt / Math.max(1, speed));
  p.vel.x += (wx - p.vel.x) * Math.min(1, k * 4);
  p.vel.z += (wz - p.vel.z) * Math.min(1, k * 4);

  if (input.jump && p.onGround) {
    p.vel.y = PLAYER.jump;
    p.onGround = false;
    out.push('jump');
  }
  p.vel.y -= PLAYER.gravity * dt;

  const before = { x: p.pos.x, z: p.pos.z };
  p.pos.x += p.vel.x * dt;
  p.pos.z += p.vel.z * dt;
  // Push out of trunks, rocks and posts.
  for (let pass = 0; pass < 2; pass++) {
    for (const o of nearby(p.pos.x, p.pos.z)) {
      const dx = p.pos.x - o.x;
      const dz = p.pos.z - o.z;
      const d = Math.hypot(dx, dz);
      const min = o.r + PLAYER.radius;
      if (d < min && d > 1e-6) {
        p.pos.x = o.x + (dx / d) * min;
        p.pos.z = o.z + (dz / d) * min;
      }
    }
  }
  p.pos.x = clamp(p.pos.x, -HALF + 6, HALF - 6);
  p.pos.z = clamp(p.pos.z, -HALF + 6, HALF - 6);

  const ground = terrain.height(p.pos.x, p.pos.z);
  const wasGround = p.onGround;
  p.pos.y += p.vel.y * dt;
  // Stick to the ground walking downhill; land when falling onto it.
  if (p.pos.y <= ground || (wasGround && p.vel.y <= 0 && p.pos.y - ground < 0.45)) {
    if (!wasGround && p.vel.y < -3) out.push('land');
    p.pos.y = ground;
    p.vel.y = 0;
    p.onGround = true;
  } else {
    p.onGround = false;
  }

  if (p.onGround) {
    p.stride += Math.hypot(p.pos.x - before.x, p.pos.z - before.z);
    if (p.stride > PLAYER.stride) {
      p.stride = 0;
      out.push('step');
    }
  }
  return out;
}
