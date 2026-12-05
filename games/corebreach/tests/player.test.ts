import { describe, expect, it } from 'vitest';
import { buildLevel } from '../src/sim/level';
import { PLAYER, damagePlayer, newPlayer, stepPlayer, type PlayerInput } from '../src/sim/player';
import { v3 } from '../src/sim/vec';

const level = buildLevel();
const idle: PlayerInput = { moveX: 0, moveZ: 0, jump: false, dash: false };
const dt = 1 / 120;
function run(p: ReturnType<typeof newPlayer>, input: PlayerInput, seconds: number) {
  const events: string[] = [];
  for (let t = 0; t < seconds; t += dt) {
    events.push(...stepPlayer(p, input, dt, level.colliders, level.pads));
    input = { ...input, jump: false, dash: false };
  }
  return events;
}

describe('player movement', () => {
  it('walks forward along its yaw at max speed', () => {
    const p = newPlayer(v3(0, 0.01, -25), 0);
    run(p, { ...idle, moveZ: 1 }, 1);
    expect(p.feet.z).toBeGreaterThan(-25 + 6);
    expect(Math.abs(p.feet.x)).toBeLessThan(0.01);
    expect(Math.hypot(p.vel.x, p.vel.z)).toBeCloseTo(PLAYER.maxSpeed, 0);
  });
  it('strafes right (+x) when facing +z', () => {
    const p = newPlayer(v3(0, 0.01, -25), 0);
    run(p, { ...idle, moveX: 1 }, 0.5);
    expect(p.feet.x).toBeGreaterThan(2);
  });
  it('stops quickly when the keys are released', () => {
    const p = newPlayer(v3(0, 0.01, -25), 0);
    run(p, { ...idle, moveZ: 1 }, 0.5);
    run(p, idle, 0.4);
    expect(Math.hypot(p.vel.x, p.vel.z)).toBeLessThan(0.2);
  });
  it('jumps about 1.3 m and lands', () => {
    const p = newPlayer(v3(0, 0.01, -25), 0);
    run(p, idle, 0.1);
    let top = 0;
    stepPlayer(p, { ...idle, jump: true }, dt, level.colliders, level.pads);
    for (let i = 0; i < 120; i++) {
      stepPlayer(p, idle, dt, level.colliders, level.pads);
      top = Math.max(top, p.feet.y);
    }
    expect(top).toBeGreaterThan(1.1);
    expect(top).toBeLessThan(1.6);
    expect(p.onGround).toBe(true);
  });
  it('dashes and then has to wait for the cooldown', () => {
    const p = newPlayer(v3(0, 0.01, -25), 0);
    const e = run(p, { ...idle, dash: true }, 0.4);
    expect(e).toContain('dash');
    expect(p.feet.z).toBeGreaterThan(-25 + 2.5);
    expect(run(p, { ...idle, dash: true }, 0.1)).not.toContain('dash');
  });
  it('is launched onto a corner deck by a jump pad', () => {
    for (const pad of level.pads) {
      const p = newPlayer(v3(pad.pos.x, 0.01, pad.pos.z), 0);
      const e = run(p, idle, 2.5);
      expect(e).toContain('pad');
      expect(p.onGround).toBe(true);
      expect(p.feet.y).toBeCloseTo(3.6, 1);
    }
  });
  it('can step up onto the reactor plinth', () => {
    const p = newPlayer(v3(0, 0.01, -8), 0);
    run(p, { ...idle, moveZ: 1 }, 0.6);
    expect(p.feet.y).toBeCloseTo(0.35, 2);
  });
  it('cannot walk through the reactor core', () => {
    const p = newPlayer(v3(0, 0.01, -8), 0);
    run(p, { ...idle, moveZ: 1 }, 3);
    expect(p.feet.z).toBeLessThan(-2.4);
  });
});

describe('damage', () => {
  it('takes shields first, then health, and regenerates shields only', () => {
    const p = newPlayer(v3(0, 0.01, -25), 0);
    const r = damagePlayer(p, 60);
    expect(r).toEqual({ toShield: 50, toHealth: 10, shieldBroke: true });
    expect(p.health).toBe(90);
    run(p, idle, PLAYER.shieldDelay + 3);
    expect(p.shield).toBe(PLAYER.maxShield);
    expect(p.health).toBe(90);
  });
  it('dies at zero health', () => {
    const p = newPlayer(v3(0, 0.01, -25), 0);
    damagePlayer(p, 500);
    expect(p.alive).toBe(false);
    expect(p.health).toBe(0);
  });
});
