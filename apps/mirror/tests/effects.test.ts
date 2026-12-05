import { describe, expect, it } from 'vitest';
import { clampParam, EFFECTS, effectIndex, formatParam, paramVector, wrapIndex } from '../src/effects';
import { pickRamp } from '../src/glyphs';

describe('effect registry', () => {
  it('has the effects asked for, with unique ids and names', () => {
    const ids = EFFECTS.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(EFFECTS.map((e) => e.name)).size).toBe(ids.length);
    for (const id of ['ascii', 'kaleidoscope', 'slitscan', 'thermal', 'comic', 'ghost', 'glitch', 'tunnel']) expect(ids).toContain(id);
  });

  it('gives every effect a main() and one or two sliders whose defaults are in range', () => {
    for (const e of EFFECTS) {
      expect(e.frag).toMatch(/void main\(\)/);
      expect(e.params.length).toBeGreaterThanOrEqual(1);
      expect(e.params.length).toBeLessThanOrEqual(2);
      for (const p of e.params) {
        expect(p.min).toBeLessThan(p.max);
        expect(p.value).toBeGreaterThanOrEqual(p.min);
        expect(p.value).toBeLessThanOrEqual(p.max);
        expect(clampParam(p, p.value)).toBe(p.value);
        if (p.options) expect(p.options.length).toBe(Math.round((p.max - p.min) / p.step) + 1);
      }
    }
  });

  it('flags the effects that need extra GPU state', () => {
    const by = Object.fromEntries(EFFECTS.map((e) => [e.id, e]));
    expect(by.slitscan.history).toBe(true);
    expect(by.echo.history).toBe(true);
    expect(by.ghost.feedback).toBe(true);
    expect(by.ascii.glyphs).toBe(true);
    // the shaders use the inputs their flags promise, and only those
    for (const e of EFFECTS) {
      expect(/past\(/.test(e.frag)).toBe(!!e.history);
      expect(/uPrev/.test(e.frag)).toBe(!!e.feedback);
      expect(/uGlyphs/.test(e.frag)).toBe(!!e.glyphs);
    }
  });

  it('wraps the carousel both ways', () => {
    expect(wrapIndex(-1, 11)).toBe(10);
    expect(wrapIndex(11, 11)).toBe(0);
    expect(wrapIndex(23, 11)).toBe(1);
    expect(wrapIndex(3, 11)).toBe(3);
  });

  it('finds effects by id, falling back to the first', () => {
    expect(effectIndex('thermal')).toBe(EFFECTS.findIndex((e) => e.id === 'thermal'));
    expect(effectIndex('nope')).toBe(0);
    expect(effectIndex(null)).toBe(0);
  });
});

describe('sliders', () => {
  const segments = EFFECTS.find((e) => e.id === 'kaleidoscope')!.params[0];
  const shape = EFFECTS.find((e) => e.id === 'slitscan')!.params[1];
  const trail = EFFECTS.find((e) => e.id === 'ghost')!.params[0];

  it('clamps and snaps to the step', () => {
    expect(clampParam(segments, 7.4)).toBe(7);
    expect(clampParam(segments, 99)).toBe(16);
    expect(clampParam(segments, -5)).toBe(3);
    expect(clampParam(trail, 0.333)).toBe(0.33);
    expect(clampParam(trail, Number.NaN)).toBe(trail.value);
  });

  it('formats values the way the slider shows them', () => {
    expect(formatParam(shape, 2)).toBe('Rings');
    expect(formatParam(segments, 8)).toBe('8');
    expect(formatParam(trail, 0.7)).toBe('70%');
    expect(formatParam(EFFECTS[0].params[0], -0.25)).toBe('-0.25');
  });

  it('builds uParam from saved values, ignoring junk and filling defaults', () => {
    const k = EFFECTS.find((e) => e.id === 'kaleidoscope')!;
    expect(paramVector(k, undefined)).toEqual([8, 0.3]);
    expect(paramVector(k, { segments: 12 })).toEqual([12, 0.3]);
    expect(paramVector(k, { segments: 400, spin: -0.5 })).toEqual([16, -0.5]);
    const echo = EFFECTS.find((e) => e.id === 'echo')!;
    expect(paramVector(echo, {})).toEqual([6, 0]);
  });
});

describe('ASCII glyph ramp', () => {
  it('spreads picks from faintest to darkest without repeats', () => {
    const measured = [...'abcdefghijklmnopqrstuvwxyz'].map((ch, i) => ({ ch, cov: (i * i) / 625 }));
    const ramp = pickRamp(measured, 8);
    expect(ramp).toHaveLength(8);
    expect(ramp[0]).toBe('a');
    expect(ramp[7]).toBe('z');
    expect(new Set(ramp).size).toBe(8);
    const covs = ramp.map((ch) => measured.find((m) => m.ch === ch)!.cov);
    expect([...covs].sort((x, y) => x - y)).toEqual(covs);
  });

  it('returns everything, sorted, when there are fewer candidates than slots', () => {
    expect(pickRamp([{ ch: '#', cov: 0.5 }, { ch: ' ', cov: 0 }], 16)).toEqual([' ', '#']);
  });
});
