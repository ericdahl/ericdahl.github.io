import { describe, expect, it } from 'vitest';
import { FistDetector, assignRoles, coverTransform, palmCenter, pinchAmount, reach, type Point } from '../src/gestures';

/**
 * A rough right hand, palm facing the camera, fingers up. `curl` 0..1 folds the four fingers
 * back toward the palm; `pinch` 0..1 brings the thumb tip to the index tip.
 */
function hand({ x = 0.5, y = 0.6, size = 0.15, curl = 0, pinch = 0 } = {}): Point[] {
  const p = (dx: number, dy: number): Point => ({ x: x + dx * size, y: y + dy * size });
  const pts: Point[] = new Array(21);
  pts[0] = p(0, 0); // wrist
  // thumb
  pts[1] = p(-0.35, -0.2);
  pts[2] = p(-0.6, -0.45);
  pts[3] = p(-0.8, -0.7);
  // fingers: MCP at y -1, tips reach to -1.9 when straight, back to -0.9 when curled
  const fingerX = [-0.3, 0, 0.25, 0.5];
  fingerX.forEach((fx, f) => {
    const base = 5 + f * 4;
    const len = f === 3 ? 0.7 : 0.9;
    pts[base] = p(fx, -1);
    pts[base + 1] = p(fx, -1 - len * 0.4 * (1 - curl));
    pts[base + 2] = p(fx, -1 - len * 0.7 * (1 - curl) + curl * 0.3);
    pts[base + 3] = p(fx, -1 - len * (1 - curl) + curl * 0.15);
  });
  const open = p(-1, -0.95);
  pts[4] = { x: open.x + (pts[8].x - open.x) * pinch, y: open.y + (pts[8].y - open.y) * pinch };
  return pts;
}

describe('hand geometry', () => {
  it('finds the palm centre between wrist and knuckles', () => {
    const c = palmCenter(hand({ x: 0.5, y: 0.6, size: 0.2 }));
    expect(c.x).toBeCloseTo(0.5 + (0 - 0.3 + 0 + 0.5) / 4 * 0.2);
    expect(c.y).toBeCloseTo(0.6 - 0.15);
  });

  it('measures the pinch, whatever the hand size', () => {
    expect(pinchAmount(hand({ pinch: 0 }))).toBe(0);
    expect(pinchAmount(hand({ pinch: 1 }))).toBe(1);
    const half = pinchAmount(hand({ pinch: 0.5 }));
    expect(half).toBeGreaterThan(0.2);
    expect(half).toBeLessThan(0.8);
    expect(pinchAmount(hand({ pinch: 0.5, size: 0.05 }))).toBeCloseTo(half);
  });

  it('accounts for the frame aspect ratio', () => {
    // The same hand squeezed horizontally in a 16:9 frame's normalized coordinates.
    const squeezed = hand({ pinch: 0.5 }).map((p) => ({ x: 0.5 + (p.x - 0.5) * (9 / 16), y: p.y }));
    expect(pinchAmount(squeezed, 16 / 9)).toBeCloseTo(pinchAmount(hand({ pinch: 0.5 })));
  });

  it('tells an open hand from a fist', () => {
    expect(reach(hand({ curl: 0 }))).toBeGreaterThan(1.6);
    expect(reach(hand({ curl: 1 }))).toBeLessThan(1.2);
  });

  it('detects a fist with hysteresis', () => {
    const f = new FistDetector();
    expect(f.update(hand({ curl: 0 }))).toBe(false);
    expect(f.update(hand({ curl: 1 }))).toBe(true);
    // Opening a little isn't enough to unmute...
    const between = hand({ curl: 0.52 });
    expect(reach(between)).toBeGreaterThan(f.enter);
    expect(reach(between)).toBeLessThan(f.exit);
    expect(f.update(between)).toBe(true);
    // ...opening fully is.
    expect(f.update(hand({ curl: 0 }))).toBe(false);
    // And from open, the in-between hand stays open.
    expect(f.update(between)).toBe(false);
  });
});

describe('assignRoles', () => {
  it('gives pitch to the hand on the right, volume to the left', () => {
    expect(assignRoles([0.2, 0.8])).toEqual({ pitch: 1, volume: 0 });
    expect(assignRoles([0.8, 0.2])).toEqual({ pitch: 0, volume: 1 });
  });

  it('swaps for left-handed players', () => {
    expect(assignRoles([0.2, 0.8], true)).toEqual({ pitch: 0, volume: 1 });
  });

  it('decides a lone hand by its side of the screen', () => {
    expect(assignRoles([0.7])).toEqual({ pitch: 0, volume: null });
    expect(assignRoles([0.3])).toEqual({ pitch: null, volume: 0 });
    expect(assignRoles([0.3], true)).toEqual({ pitch: 0, volume: null });
    expect(assignRoles([])).toEqual({ pitch: null, volume: null });
  });

  it('still splits two hands that are on the same side', () => {
    expect(assignRoles([0.9, 0.6])).toEqual({ pitch: 0, volume: 1 });
    expect(assignRoles([0.5, 0.5])).toEqual({ pitch: 1, volume: 0 });
  });
});

describe('coverTransform', () => {
  it('fills a portrait screen from a landscape camera, cropping the sides', () => {
    const t = coverTransform(640, 480, 390, 844, false);
    expect(t.scale).toBeCloseTo(844 / 480);
    expect(t.h).toBeCloseTo(844);
    expect(t.oy).toBeCloseTo(0);
    const mid = t.map({ x: 0.5, y: 0.5 });
    expect(mid.x).toBeCloseTo(195);
    expect(mid.y).toBeCloseTo(422);
  });

  it('mirrors, so moving your right hand right moves it right on screen', () => {
    const t = coverTransform(640, 480, 1280, 960, true);
    // In the raw frame your right hand is on the left (low x).
    expect(t.map({ x: 0.1, y: 0 }).x).toBeCloseTo(1280 * 0.9);
    expect(t.map({ x: 0.9, y: 1 })).toEqual({ x: expect.closeTo(1280 * 0.1), y: expect.closeTo(960) });
  });
});
