import { describe, expect, it } from 'vitest';
import { clock, describeCameraError, extensionFor, fileName, isAppleWebKit, pickRecorderMime } from '../src/media';
import { coverCrop, Quality, renderSize } from '../src/quality';
import { historySize, newRing, ringLayer, ringPush, type Ring } from '../src/ring';

describe('frame ring', () => {
  const push = (r: Ring, n: number) => {
    for (let i = 0; i < n; i++) r = ringPush(r);
    return r;
  };

  it('writes the first frame to layer 0 and wraps after depth frames', () => {
    let r = ringPush(newRing(4));
    expect(r).toEqual({ depth: 4, head: 0, filled: 1 });
    r = push(r, 3);
    expect(r).toEqual({ depth: 4, head: 3, filled: 4 });
    r = ringPush(r);
    expect(r).toEqual({ depth: 4, head: 0, filled: 4 });
  });

  it('finds the frame n frames back, across the wrap', () => {
    const r = push(newRing(4), 6); // frames 0..5 written; layers hold 4,5,2,3
    expect(r.head).toBe(1);
    expect(ringLayer(r, 0)).toBe(1); // frame 5
    expect(ringLayer(r, 1)).toBe(0); // frame 4
    expect(ringLayer(r, 2)).toBe(3); // frame 3
    expect(ringLayer(r, 3)).toBe(2); // frame 2
  });

  it('clamps requests past what has been recorded to the oldest frame', () => {
    const r = push(newRing(8), 3); // layers 0,1,2
    expect(ringLayer(r, 2)).toBe(0);
    expect(ringLayer(r, 7)).toBe(0);
    expect(ringLayer(r, -3)).toBe(2);
    expect(ringLayer(push(newRing(4), 9), 99)).toBe(ringLayer(push(newRing(4), 9), 3));
  });

  it('treats an empty ring as "the live frame"', () => {
    const r = newRing(4);
    expect(ringLayer(r, 5)).toBe(r.head);
  });

  it('sizes history layers to fit the long side', () => {
    expect(historySize(1600, 900, 480)).toEqual([480, 270]);
    expect(historySize(390, 844, 480)).toEqual([222, 480]);
    expect(historySize(300, 200, 480)).toEqual([300, 200]);
  });
});

describe('recording format', () => {
  const only = (...types: string[]) => (t: string) => types.includes(t);

  it('takes WebM on Chrome-like browsers even when MP4 is offered', () => {
    expect(pickRecorderMime(only('video/webm;codecs=vp9', 'video/webm', 'video/mp4'), false)).toBe('video/webm;codecs=vp9');
    expect(pickRecorderMime(only('video/webm;codecs=vp8', 'video/webm'), false)).toBe('video/webm;codecs=vp8');
  });

  it('takes MP4 on Apple browsers, WebM only as a fallback', () => {
    expect(pickRecorderMime(only('video/mp4', 'video/webm'), true)).toBe('video/mp4');
    expect(pickRecorderMime(only('video/mp4;codecs=avc1', 'video/mp4'), true)).toBe('video/mp4;codecs=avc1');
    expect(pickRecorderMime(only('video/webm'), true)).toBe('video/webm');
  });

  it('returns empty when nothing matches, or the check throws', () => {
    expect(pickRecorderMime(() => false, false)).toBe('');
    expect(
      pickRecorderMime(() => {
        throw new Error('nope');
      }, true),
    ).toBe('');
  });

  it('spots Apple WebKit, but not Chrome or Android', () => {
    expect(isAppleWebKit('Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1')).toBe(true);
    expect(isAppleWebKit('Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1')).toBe(true);
    expect(isAppleWebKit('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15')).toBe(true);
    expect(isAppleWebKit('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36')).toBe(false);
    expect(isAppleWebKit('Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36')).toBe(false);
  });

  it('names files by time and effect', () => {
    expect(extensionFor('video/mp4;codecs=avc1')).toBe('mp4');
    expect(extensionFor('video/webm;codecs=vp9')).toBe('webm');
    expect(extensionFor('image/png')).toBe('png');
    expect(fileName('comic', 'png', new Date(2026, 11, 5, 9, 3, 7))).toBe('mirror-2026-12-05-090307-comic.png');
    expect(clock(7.9)).toBe('0:07');
    expect(clock(75)).toBe('1:15');
  });
});

describe('camera errors', () => {
  it('explains the common failures in plain words', () => {
    expect(describeCameraError({ name: 'NotAllowedError' })).toMatch(/blocked/);
    expect(describeCameraError({ name: 'NotFoundError' })).toMatch(/No camera/);
    expect(describeCameraError({ name: 'NotReadableError' })).toMatch(/busy/);
    expect(describeCameraError({ name: 'Unsupported' })).toMatch(/HTTPS/);
    expect(describeCameraError(new Error('x'))).toMatch(/Error/);
    expect(describeCameraError(null)).toMatch(/couldn’t be started\./);
  });
});

describe('resolution', () => {
  it('drops the scale after a second of slow frames, and recovers slowly', () => {
    const q = new Quality({ min: 0.4, max: 1, down: 0.8, up: 1.12 });
    let changed = false;
    for (let i = 0; i < 40 && !changed; i++) changed = q.update(66, 33);
    expect(changed).toBe(true);
    expect(q.scale).toBe(0.8);
    // on time: nothing for a while, then one step up
    let ups = 0;
    for (let i = 0; i < 100; i++) if (q.update(33, 33)) ups++;
    expect(ups).toBe(0);
    for (let i = 0; i < 60; i++) if (q.update(33, 33)) ups++;
    expect(ups).toBe(1);
    expect(q.scale).toBe(0.9);
  });

  it('never goes below the floor, and ignores stalls', () => {
    const q = new Quality({ min: 0.5 });
    for (let i = 0; i < 2000; i++) q.update(100, 33);
    expect(q.scale).toBe(0.5);
    const r = new Quality();
    for (let i = 0; i < 100; i++) expect(r.update(5000, 33)).toBe(false);
    expect(r.scale).toBe(1);
  });

  it('caps device pixels and the long side', () => {
    expect(renderSize(390, 844, 3, 1)).toEqual([739, 1600]);
    expect(renderSize(390, 844, 3, 0.5)).toEqual([390, 844]);
    expect(renderSize(1280, 800, 1, 1)).toEqual([1280, 800]);
  });

  it('crops the camera like object-fit: cover', () => {
    // 16:9 video on a portrait phone: keep the middle columns
    const c = coverCrop(1280, 720, 390, 844);
    expect(c.sy).toBe(1);
    expect(c.sx).toBeCloseTo(390 / 844 / (16 / 9));
    expect(c.ox).toBeCloseTo((1 - c.sx) / 2);
    // 4:3 video on a 16:10 screen: keep the middle rows
    const d = coverCrop(640, 480, 1280, 800);
    expect(d.sx).toBe(1);
    expect(d.sy).toBeCloseTo(4 / 3 / 1.6);
    expect(coverCrop(0, 0, 10, 10)).toEqual({ sx: 1, sy: 1, ox: 0, oy: 0 });
  });
});
