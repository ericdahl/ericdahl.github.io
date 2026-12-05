import { describe, expect, it } from 'vitest';
import { DRONES } from '../src/sim/drones';
import { Game, NO_INPUT, TICK, type GameEvent, type Input } from '../src/sim/game';
import { WEAPON, canFire, coolWeapon, fire, newWeapon } from '../src/sim/weapon';
import { planWave } from '../src/sim/waves';
import { anglesFromDir, rng, sub, v3 } from '../src/sim/vec';

function run(g: Game, seconds: number, input: Input = NO_INPUT): GameEvent[] {
  const out: GameEvent[] = [];
  for (let t = 0; t < seconds; t += TICK) {
    g.step(input);
    out.push(...g.drain());
  }
  return out;
}

/** Points the player's view at a world position. */
function aimAt(g: Game, x: number, y: number, z: number) {
  const eye = { x: g.player.feet.x, y: g.player.feet.y + 1.62, z: g.player.feet.z };
  const { yaw, pitch } = anglesFromDir(sub(v3(x, y, z), eye));
  g.player.yaw = yaw;
  g.player.pitch = pitch;
}

describe('weapon heat', () => {
  it('overheats after sustained fire and recovers after cooling', () => {
    const w = newWeapon();
    let shots = 0;
    let event = null;
    while (!event && shots < 100) {
      expect(canFire(w, 'pulse')).toBe(true);
      event = fire(w, 'pulse');
      shots++;
      coolWeapon(w, WEAPON.pulse.interval);
    }
    expect(event).toBe('overheat');
    expect(shots).toBeGreaterThan(12);
    expect(canFire(w, 'pulse')).toBe(false);
    let recovered = null;
    for (let i = 0; i < 400 && !recovered; i++) recovered = coolWeapon(w, 0.01);
    expect(recovered).toBe('recovered');
    expect(canFire(w, 'pulse')).toBe(true);
  });
  it('refuses the rail shot when too hot', () => {
    const w = newWeapon();
    w.heat = 0.7;
    expect(canFire(w, 'rail')).toBe(false);
    expect(canFire(w, 'pulse')).toBe(true);
  });
});

describe('waves', () => {
  it('grow over time and bring new drone kinds', () => {
    const r = rng(1);
    const w1 = planWave(1, r);
    const w6 = planWave(6, r);
    expect(w1.queue).toEqual(['wasp', 'wasp', 'wasp', 'wasp']);
    expect(w6.queue.length).toBeGreaterThan(w1.queue.length * 2);
    expect(w6.queue).toContain('seeker');
    expect(w6.queue).toContain('sentinel');
    expect(w6.queue.slice(0, 2)).toEqual(['wasp', 'wasp']);
  });
});

describe('game', () => {
  it('starts wave 1 after a short break and spawns drones away from the player', () => {
    const g = new Game({ seed: 3 });
    const e = run(g, 4);
    expect(e.find((x) => x.type === 'waveStart')).toMatchObject({ wave: 1, count: 4 });
    const spawns = e.filter((x) => x.type === 'droneSpawn');
    expect(spawns.length).toBeGreaterThan(0);
    for (const s of spawns) {
      if (s.type !== 'droneSpawn') continue;
      expect(Math.hypot(s.pos.x - g.player.feet.x, s.pos.z - g.player.feet.z)).toBeGreaterThan(14);
    }
  });

  it('kills a drone with pulse fire and scores it', () => {
    const g = new Game({ seed: 4 });
    const d = g.spawnDrone('wasp', v3(0, 3, -15));
    d.warp = 0;
    let killed = false;
    for (let i = 0; i < 240 && !killed; i++) {
      aimAt(g, d.pos.x, d.pos.y, d.pos.z);
      g.step({ ...NO_INPUT, firePulse: true });
      killed = g.drain().some((e) => e.type === 'droneKilled');
    }
    expect(killed).toBe(true);
    expect(g.stats.kills).toBe(1);
    expect(g.stats.score).toBe(DRONES.wasp.score);
    expect(g.stats.shotsHit).toBeGreaterThanOrEqual(Math.ceil(DRONES.wasp.hp / WEAPON.pulse.damage));
  });

  it('the rail shot pierces drones in a line', () => {
    const g = new Game({ seed: 5 });
    const a = g.spawnDrone('wasp', v3(0, 1.62, -18));
    const b = g.spawnDrone('wasp', v3(0, 1.62, -12));
    aimAt(g, 0, 1.62, -10);
    a.warp = b.warp = 99;
    g.step({ ...NO_INPUT, fireRail: true });
    const e = g.drain();
    expect(e.filter((x) => x.type === 'droneKilled')).toHaveLength(2);
  });

  it('walls block shots', () => {
    const g = new Game({ seed: 6 });
    // Behind the cover wall at z = -18 (it is 1.3 m tall), crouch-height target.
    const d = g.spawnDrone('wasp', v3(0, 0.6, -15));
    d.warp = 99;
    aimAt(g, 0, 0.6, -15);
    g.step({ ...NO_INPUT, fireRail: true });
    expect(g.drain().some((x) => x.type === 'droneHit')).toBe(false);
  });

  it('drones shoot back and hurt the player', () => {
    const g = new Game({ seed: 7 });
    g.phaseTimer = 999;
    g.spawnDrone('sentinel', v3(0, 6, -10));
    const e = run(g, 12);
    expect(e.some((x) => x.type === 'enemyFire')).toBe(true);
    expect(e.some((x) => x.type === 'playerHit')).toBe(true);
    expect(g.player.shield + g.player.health).toBeLessThan(150);
  });

  it('a seeker rushes the player and explodes', () => {
    const g = new Game({ seed: 8 });
    g.phaseTimer = 999;
    g.spawnDrone('seeker', v3(0, 2, -12));
    const e = run(g, 5);
    expect(e.some((x) => x.type === 'explosion')).toBe(true);
    expect(g.drones).toHaveLength(0);
    expect(g.player.shield).toBeLessThan(50);
    expect(g.stats.kills).toBe(0);
  });

  it('ends the game when the player dies, and god mode prevents it', () => {
    for (const god of [false, true]) {
      const g = new Game({ seed: 9, god });
      g.phaseTimer = 999;
      for (let i = 0; i < 6; i++) g.spawnDrone('sentinel', v3(-6 + i * 2.4, 6, -12));
      const e = run(g, 60);
      expect(e.some((x) => x.type === 'playerDied')).toBe(!god);
      expect(g.over).toBe(!god);
    }
  });

  it('clears a wave when every drone is dead and awards a bonus', () => {
    const g = new Game({ seed: 10, god: true });
    run(g, 3);
    expect(g.phase).toBe('active');
    const e: GameEvent[] = [];
    for (let i = 0; i < 120 * 60 && g.phase === 'active'; i++) {
      // Kill whatever is alive by aiming straight at it with the rail.
      const d = g.drones.find((x) => x.alive && x.warp <= 0);
      if (d) aimAt(g, d.pos.x, d.pos.y, d.pos.z);
      g.step({ ...NO_INPUT, firePulse: !!d });
      e.push(...g.drain());
    }
    expect(e.find((x) => x.type === 'waveClear')).toMatchObject({ wave: 1, bonus: 250 });
    expect(g.stats.kills).toBe(4);
    expect(g.phase).toBe('break');
  });

  it('health pickups heal when walked over', () => {
    const g = new Game({ seed: 11 });
    g.phaseTimer = 999;
    g.player.health = 50;
    g.pickups.push({ id: 999, pos: v3(0, 3, -25), vy: 0, grounded: false, amount: 25, life: 10 });
    const e = run(g, 1);
    expect(e.some((x) => x.type === 'pickup')).toBe(true);
    expect(g.player.health).toBe(75);
  });
});
