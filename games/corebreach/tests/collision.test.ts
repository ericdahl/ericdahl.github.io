import { describe, expect, it } from 'vitest';
import { box, moveBody, pushSphereOut, rayAABB, raycast, raySphere } from '../src/sim/collision';
import { v3 } from '../src/sim/vec';

describe('rayAABB', () => {
  const b = box(-1, -1, -1, 1, 1, 1);
  it('hits a box face on and reports the face normal', () => {
    const h = rayAABB(v3(0, 0, -5), v3(0, 0, 1), b, 100)!;
    expect(h.t).toBeCloseTo(4);
    expect(h.normal).toEqual({ x: 0, y: 0, z: -1 });
    expect(h.point.z).toBeCloseTo(-1);
  });
  it('misses beside the box and beyond the max distance', () => {
    expect(rayAABB(v3(3, 0, -5), v3(0, 0, 1), b, 100)).toBeNull();
    expect(rayAABB(v3(0, 0, -5), v3(0, 0, 1), b, 3)).toBeNull();
  });
  it('reports the top face when coming from above', () => {
    expect(rayAABB(v3(0.2, 9, 0.3), v3(0, -1, 0), b, 100)!.normal).toEqual({ x: 0, y: 1, z: 0 });
  });
  it('picks the nearest of several boxes', () => {
    const near = box(-1, -1, 4, 1, 1, 5);
    const far = box(-1, -1, 9, 1, 1, 10);
    expect(raycast([far, near], v3(), v3(0, 0, 1), 50)!.t).toBeCloseTo(4);
  });
});

describe('raySphere', () => {
  it('hits the near surface', () => {
    expect(raySphere(v3(0, 0, 0), v3(1, 0, 0), v3(10, 0, 0), 1, 100)).toBeCloseTo(9);
  });
  it('misses spheres behind or beside the ray', () => {
    expect(raySphere(v3(0, 0, 0), v3(1, 0, 0), v3(-10, 0, 0), 1, 100)).toBeNull();
    expect(raySphere(v3(0, 0, 0), v3(1, 0, 0), v3(10, 2, 0), 1, 100)).toBeNull();
  });
});

describe('moveBody', () => {
  const floor = box(-50, -1, -50, 50, 0, 50);
  it('lands on the floor and stays grounded', () => {
    const feet = v3(0, 1, 0);
    const r = moveBody([floor], feet, 0.35, 1.8, v3(0, -2, 0), 0.5, false);
    expect(r.onGround).toBe(true);
    expect(feet.y).toBeCloseTo(0, 3);
    expect(moveBody([floor], feet, 0.35, 1.8, v3(0.1, 0, 0), 0.5, true).onGround).toBe(true);
  });
  it('stops at a wall', () => {
    const wall = box(2, 0, -5, 3, 3, 5);
    const feet = v3(0, 0.001, 0);
    const r = moveBody([floor, wall], feet, 0.35, 1.8, v3(5, 0, 0), 0.5, true);
    expect(r.hitWall).toBe(true);
    expect(feet.x).toBeCloseTo(2 - 0.35, 2);
  });
  it('climbs a low step but not a tall ledge', () => {
    const step = box(1, 0, -5, 4, 0.4, 5);
    const feet = v3(0, 0.001, 0);
    const r = moveBody([floor, step], feet, 0.35, 1.8, v3(1, 0, 0), 0.5, true);
    expect(r.stepped).toBeCloseTo(0.4, 2);
    expect(feet.y).toBeCloseTo(0.4, 2);

    const ledge = box(1, 0, -5, 4, 1, 5);
    const feet2 = v3(0, 0.001, 0);
    moveBody([floor, ledge], feet2, 0.35, 1.8, v3(1, 0, 0), 0.5, true);
    expect(feet2.y).toBeCloseTo(0, 2);
    expect(feet2.x).toBeLessThan(1);
  });
  it('bumps its head on a ceiling', () => {
    const ceil = box(-5, 2, -5, 5, 3, 5);
    const feet = v3(0, 0.001, 0);
    const r = moveBody([floor, ceil], feet, 0.35, 1.8, v3(0, 1, 0), 0.5, true);
    expect(r.hitCeiling).toBe(true);
    expect(feet.y + 1.8).toBeLessThanOrEqual(2);
  });
});

describe('pushSphereOut', () => {
  it('pushes a sphere out of a box surface', () => {
    const c = v3(0, 1.3, 0);
    expect(pushSphereOut([box(-1, 0, -1, 1, 1, 1)], c, 0.5)).toBe(true);
    expect(c.y).toBeCloseTo(1.5);
  });
  it('gets a buried centre out by the nearest face', () => {
    const c = v3(0.9, 0, 0);
    pushSphereOut([box(-1, -1, -1, 1, 1, 1)], c, 0.5);
    expect(c.x).toBeCloseTo(1.5);
  });
});
