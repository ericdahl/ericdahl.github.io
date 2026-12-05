import { describe, expect, it } from 'vitest';
import { BOW, arrowSpeed, drawAmount, newBow, stepBow, sway } from '../src/sim/bow';
import { TREE_SHAPES } from '../src/sim/course';
import { Game, NO_INPUT, START_TIME, STATION_BONUS, TICK, solveAim, type GameEvent, type Input } from '../src/sim/game';
import { PLAYER } from '../src/sim/player';
import { RINGS, hitTarget, scoreHit, targetCenter } from '../src/sim/targets';
import { v3 } from '../src/sim/vec';

const dt = 1 / 120;

describe('bow', () => {
  it('reaches full draw after about a second of holding', () => {
    const b = newBow();
    const events = [];
    for (let t = 0; t < 0.5; t += dt) events.push(...stepBow(b, true, false, dt));
    expect(b.state).toBe('drawing');
    expect(drawAmount(b)).toBeGreaterThan(0.6);
    expect(drawAmount(b)).toBeLessThan(1);
    for (let t = 0; t < 0.6; t += dt) events.push(...stepBow(b, true, false, dt));
    expect(drawAmount(b)).toBe(1);
    expect(events.map((e) => e.type)).toEqual(['drawStart', 'fullDraw']);
  });
  it('looses on release, harder for a longer draw, then nocks the next arrow', () => {
    const b = newBow();
    for (let t = 0; t < 1.2; t += dt) stepBow(b, true, false, dt);
    const [rel] = stepBow(b, false, false, dt);
    expect(rel).toEqual({ type: 'release', draw: 1 });
    expect(arrowSpeed(1)).toBe(BOW.maxSpeed);
    expect(b.state).toBe('nocking');
    // Holding again while nocking doesn't start a draw until the arrow is on the string.
    let all = [];
    for (let t = 0; t < BOW.nockTime + 0.05; t += dt) all.push(...stepBow(b, true, false, dt));
    expect(all.map((e) => e.type)).toEqual(['nocked', 'drawStart']);
  });
  it('a quick tap just lowers the bow; right click lets down a draw', () => {
    const b = newBow();
    stepBow(b, true, false, dt);
    stepBow(b, true, false, dt);
    expect(stepBow(b, false, false, dt)).toEqual([{ type: 'letDown' }]);
    for (let t = 0; t < 0.8; t += dt) stepBow(b, true, false, dt);
    expect(stepBow(b, true, true, dt)).toEqual([{ type: 'letDown' }]);
    expect(b.state).toBe('ready');
  });
  it('steady at full draw for a couple of seconds, then the aim wanders', () => {
    const b = newBow();
    for (let t = 0; t < 1.5; t += dt) stepBow(b, true, false, dt);
    const steady = sway(b, 3, 0).amount;
    for (let t = 0; t < 4; t += dt) stepBow(b, true, false, dt);
    expect(sway(b, 3, 0).amount).toBeGreaterThan(steady * 5);
  });
});

describe('targets and scoring', () => {
  const g = new Game({ seed: 7, noCountdown: true });
  const board = g.course.targets.find((t) => t.kind === 'board')!;
  const c = targetCenter(board, 0);
  const from = (dy: number) => [v3(c.x + board.normal.x * 2, c.y + dy, c.z + board.normal.z * 2), v3(c.x - board.normal.x * 2, c.y + dy, c.z - board.normal.z * 2)] as const;
  it('scores the ring the arrow lands in', () => {
    expect(hitTarget(board, ...from(0), 0)!.ring).toBe(0);
    expect(hitTarget(board, ...from(board.radius * 0.3), 0)!.ring).toBe(1);
    expect(hitTarget(board, ...from(board.radius * 0.9), 0)!.ring).toBe(4);
    expect(hitTarget(board, ...from(board.radius * 1.1), 0)).toBeNull();
  });
  it('a hit from behind is not on the face', () => {
    const [a, b] = from(0);
    const h = hitTarget(board, b, a, 0)!;
    expect(h.front).toBe(false);
    expect(h.ring).toBe(-1);
  });
  it('pays more for distance, moving targets and a streak', () => {
    expect(scoreHit(board, 0, 10, 0).points).toBe(RINGS[0].points);
    expect(scoreHit(board, 0, 32, 0).points).toBe(20);
    expect(scoreHit(board, 0, 10, 5).points).toBe(15);
    const swing = g.course.targets.find((t) => t.kind === 'swing')!;
    expect(scoreHit(swing, 0, 10, 0).points).toBe(15);
  });
});

function shootAt(g: Game, targetId: number, events: GameEvent[]) {
  const t = g.course.targets[targetId];
  for (let i = 0; i < 125; i++) g.step({ ...NO_INPUT, draw: true });
  const a = solveAim(g, t);
  const sw = g.aim();
  g.player.yaw = a.yaw - (sw.yaw - g.player.yaw);
  g.player.pitch = a.pitch - (sw.pitch - g.player.pitch);
  g.step(NO_INPUT);
  for (let i = 0; i < 300 && g.arrows.length; i++) g.step(NO_INPUT);
  for (let i = 0; i < 60; i++) g.step(NO_INPUT);
  events.push(...g.drain());
}

describe('game', () => {
  it('counts down, then the clock runs', () => {
    const g = new Game({ seed: 7 });
    const e = g.drain();
    expect(e[0]).toEqual({ type: 'countdown', n: 3 });
    for (let t = 0; t < 2.9; t += TICK) g.step({ ...NO_INPUT, moveZ: 1 });
    expect(g.timeLeft).toBe(START_TIME);
    expect(g.player.vel.z).toBe(0); // can't move during the countdown
    for (let t = 0; t < 1.2; t += TICK) g.step(NO_INPUT);
    expect(g.timeLeft).toBeLessThan(START_TIME);
    expect(g.drain().map((x) => x.type)).toContain('go');
  });

  it('runs out of time', () => {
    const g = new Game({ seed: 7, noCountdown: true, time: 2 });
    const e: GameEvent[] = [];
    for (let t = 0; t < 2.5; t += TICK) {
      g.step(NO_INPUT);
      e.push(...g.drain());
    }
    expect(g.over).toBe(true);
    expect(g.finished).toBe(false);
    expect(e.filter((x) => x.type === 'warn').map((x) => (x.type === 'warn' ? x.seconds : 0))).toEqual([2, 1]);
    expect(e.some((x) => x.type === 'timeUp')).toBe(true);
  });

  it('hitting targets adds time and points; clearing a station opens the next', () => {
    const g = new Game({ seed: 7, noCountdown: true, freeze: true });
    g.player.pos = { ...g.course.stations[0].pos };
    const e: GameEvent[] = [];
    const ids = g.course.stations[0].targets.map((t) => t.id);
    shootAt(g, ids[0], e);
    const hit = e.find((x) => x.type === 'arrowHit')!;
    expect(hit).toMatchObject({ surface: 'target', ring: 0 });
    expect(g.timeLeft).toBe(START_TIME + RINGS[0].time);
    expect(g.stats.score).toBeGreaterThan(0);
    for (const id of ids.slice(1)) shootAt(g, id, e);
    expect(e.find((x) => x.type === 'stationClear')).toMatchObject({ station: 0, bonus: STATION_BONUS });
    expect(e.filter((x) => x.type === 'stationActive').map((x) => (x.type === 'stationActive' ? x.station : -1))).toEqual([0, 1]);
    expect(g.station).toBe(1);
    expect(g.stats.streak).toBe(3);
    expect(g.stats.golds).toBe(3);
  });

  it('a miss breaks the streak, and arrows stick where they land', () => {
    const g = new Game({ seed: 7, noCountdown: true, freeze: true });
    g.player.pos = { ...g.course.stations[0].pos };
    const e: GameEvent[] = [];
    shootAt(g, g.course.stations[0].targets[0].id, e);
    expect(g.stats.streak).toBe(1);
    // Shoot at the ground.
    g.player.pitch = 0.8;
    for (let i = 0; i < 125; i++) g.step({ ...NO_INPUT, draw: true });
    g.step(NO_INPUT);
    for (let i = 0; i < 120; i++) g.step(NO_INPUT);
    const all = [...e, ...g.drain()];
    expect(all.filter((x) => x.type === 'arrowHit').map((x) => (x.type === 'arrowHit' ? x.surface : ''))).toEqual(['target', 'ground']);
    expect(g.stats.streak).toBe(0);
    expect(g.stuck.map((s) => s.surface)).toEqual(['target', 'ground']);
    expect(g.stuck[0].targetId).toBe(g.course.stations[0].targets[0].id);
  });

  it('trees stop arrows', () => {
    const g = new Game({ seed: 7, noCountdown: true, freeze: true });
    const tree = g.course.trees.find((t) => t.kind === 'oak')!;
    const shape = TREE_SHAPES.oak;
    // Stand 8 m from an oak and shoot level at its trunk.
    g.player.pos = { x: tree.x - 8, y: g.course.terrain.height(tree.x - 8, tree.z), z: tree.z };
    const eye = g.eye();
    g.player.yaw = Math.PI / 2;
    g.player.pitch = -Math.atan2(tree.y + 1.2 - eye.y, 8) ;
    for (let i = 0; i < 125; i++) g.step({ ...NO_INPUT, draw: true });
    g.step(NO_INPUT);
    for (let i = 0; i < 60; i++) g.step(NO_INPUT);
    const hit = g.drain().find((x) => x.type === 'arrowHit');
    expect(hit && hit.type === 'arrowHit' && ['tree', 'rock', 'foliage'].includes(hit.surface)).toBe(true);
    expect(shape.trunkRadius).toBeGreaterThan(0);
  });

  it('the player walks, sprints, and is blocked by tree trunks', () => {
    const g = new Game({ seed: 7, noCountdown: true, freeze: true });
    const p = g.player;
    const z0 = p.pos.z;
    const fwd: Input = { ...NO_INPUT, moveZ: 1 };
    const start = { ...p.pos };
    for (let t = 0; t < 1; t += TICK) g.step(fwd);
    const walked = Math.hypot(p.pos.x - start.x, p.pos.z - start.z);
    expect(walked).toBeGreaterThan(PLAYER.walk * 0.8);
    const s2 = { ...p.pos };
    for (let t = 0; t < 1; t += TICK) g.step({ ...fwd, sprint: true });
    expect(Math.hypot(p.pos.x - s2.x, p.pos.z - s2.z)).toBeGreaterThan(walked * 1.4);
    expect(p.pos.z).not.toBe(z0);
    // Walk straight into a trunk.
    const tree = g.course.trees.find((t) => t.kind === 'pine')!;
    p.pos = { x: tree.x, y: tree.y, z: tree.z - 4 };
    p.yaw = 0;
    for (let t = 0; t < 2; t += TICK) g.step(fwd);
    expect(Math.hypot(p.pos.x - tree.x, p.pos.z - tree.z)).toBeGreaterThan(TREE_SHAPES.pine.trunkRadius * tree.scale + PLAYER.radius - 0.01);
    // Feet stay on the ground.
    expect(p.pos.y).toBeCloseTo(g.course.terrain.height(p.pos.x, p.pos.z), 1);
  });

  it('a perfect run finishes with a time bonus', () => {
    const g = new Game({ seed: 7, noCountdown: true });
    const e: GameEvent[] = [];
    for (const s of g.course.stations) {
      g.player.pos = { ...s.pos };
      for (const t of s.targets) shootAt(g, t.id, e);
    }
    const fin = e.find((x) => x.type === 'finish');
    expect(fin).toBeTruthy();
    expect(g.stats.finishBonus).toBeGreaterThan(0);
    expect(g.over && g.finished).toBe(true);
  });
});
