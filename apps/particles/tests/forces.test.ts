import { describe, expect, it } from 'vitest';
import { Forces, SLOT_FLOATS, toWorld } from '../src/forces';
import { MAX_POINTERS } from '../src/layout';

const slots = (f: Forces) => {
  const out = new Float32Array(MAX_POINTERS * SLOT_FLOATS);
  const n = f.pack(out);
  return Array.from({ length: n }, (_, i) => {
    const s = out.subarray(i * SLOT_FLOATS, (i + 1) * SLOT_FLOATS);
    return { x: s[0], y: s[1], vx: s[2], vy: s[3], attract: s[4], wake: s[5], radius: s[6] };
  });
};

describe('toWorld', () => {
  const rect = { left: 0, top: 0, width: 800, height: 400 };
  it('maps the screen to y-up world units, 2 tall', () => {
    expect(toWorld(400, 200, rect)).toEqual([0, 0]);
    expect(toWorld(0, 0, rect)).toEqual([-2, 1]);
    expect(toWorld(800, 400, rect)).toEqual([2, -1]);
  });
});

describe('Forces', () => {
  it('each finger down attracts; the Repel toggle or a repel pointer pushes', () => {
    const f = new Forces();
    f.down(1, 0, 0, 0);
    f.down(2, 0.5, 0.5, 0, true);
    expect(slots(f).map((s) => s.attract)).toEqual([1, -1]);
    f.repelAll = true;
    expect(slots(f).map((s) => s.attract)).toEqual([-1, 1]);
    expect(f.activeCount).toBe(2);
  });

  it('measures pointer velocity in world units per second', () => {
    const f = new Forces();
    f.down(1, 0, 0, 1000);
    for (let i = 1; i <= 10; i++) f.move(1, i * 0.02, 0, 1000 + i * 16); // 0.02 units per 16 ms
    const [s] = slots(f);
    expect(s.vx).toBeGreaterThan(1.0);
    expect(s.vx).toBeLessThan(1.35);
    expect(Math.abs(s.vy)).toBeLessThan(1e-6);
  });

  it('a resting finger loses its velocity', () => {
    const f = new Forces();
    f.down(1, 0, 0, 0);
    for (let i = 1; i <= 5; i++) f.move(1, i * 0.05, 0, i * 16);
    for (let t = 0; t < 30; t++) f.step(1 / 60, 200 + t * 16);
    expect(Math.abs(slots(f)[0].vx)).toBeLessThan(0.05);
  });

  it('a fast flick leaves a fading swirl; a slow lift does not', () => {
    const f = new Forces();
    f.down(1, 0, 0, 0);
    for (let i = 1; i <= 6; i++) f.move(1, i * 0.06, 0, i * 16);
    f.up(1, 100);
    let s = slots(f);
    expect(s).toHaveLength(1);
    expect(s[0].attract).toBe(0);
    expect(s[0].wake).toBe(1);
    expect(s[0].vx).toBeGreaterThan(1);
    const v0 = s[0].vx;
    f.step(0.3, 400);
    s = slots(f);
    expect(s[0].vx).toBeLessThan(v0);
    expect(s[0].radius).toBeGreaterThan(0.2);
    f.step(1, 1400);
    expect(slots(f)).toHaveLength(0);

    const g = new Forces();
    g.down(1, 0, 0, 0);
    g.move(1, 0.001, 0, 16);
    g.up(1, 500);
    expect(slots(g)).toHaveLength(0);
  });

  it('a hovering mouse only stirs, and keeps hovering after a click', () => {
    const f = new Forces();
    f.move(1, 0.1, 0.1, 0);
    const [hover] = slots(f);
    expect(slots(f)).toHaveLength(1);
    expect(hover.attract).toBe(0);
    expect(hover.wake).toBeCloseTo(0.6);
    f.down(1, 0.1, 0.1, 10);
    expect(slots(f)[0].attract).toBe(1);
    f.up(1, 20, true);
    expect(slots(f)[0].attract).toBe(0);
    f.remove(1);
    expect(slots(f)).toHaveLength(0);
  });

  it('never packs more than the shader’s slots, fingers first', () => {
    const f = new Forces();
    for (let id = 0; id < 12; id++) f.down(id, id * 0.1, 0, 0);
    const s = slots(f);
    expect(s).toHaveLength(MAX_POINTERS);
    expect(s.every((x) => x.attract === 1)).toBe(true);
  });

  it('clear() drops everything', () => {
    const f = new Forces();
    f.down(1, 0, 0, 0);
    f.clear();
    expect(slots(f)).toHaveLength(0);
  });
});
