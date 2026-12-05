import { describe, expect, it } from 'vitest';
import { getPreset, hexToRgb, PALETTE_IDS, PALETTES, paletteAt, particleIntensity, PRESETS, randomSettings, sanitizeSettings, settingsFor, SLIDERS, SPAWN, spriteSoftness, trailKeep } from '../src/presets';

function seeded(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

describe('presets', () => {
  it('are the five promised, each with its own palette and valid values', () => {
    expect(PRESETS.map((p) => p.id)).toEqual(['galaxy', 'ink', 'fireflies', 'aurora', 'sandstorm']);
    expect(new Set(PRESETS.map((p) => p.palette)).size).toBe(5);
    for (const p of PRESETS) {
      expect(PALETTES[p.palette]).toBeDefined();
      expect(SPAWN[p.spawn]).toBeTypeOf('number');
      expect(p.life[0]).toBeGreaterThan(0);
      expect(p.life[1]).toBeGreaterThanOrEqual(p.life[0]);
      expect(p.active).toBeGreaterThan(0);
      expect(p.active).toBeLessThanOrEqual(1);
      for (const s of SLIDERS) {
        expect(p[s.key]).toBeGreaterThanOrEqual(s.min);
        expect(p[s.key]).toBeLessThanOrEqual(s.max);
      }
    }
  });

  it('feel different: galaxy orbits, sandstorm blows and wraps, fireflies are sparse and blink, ink is dark on light', () => {
    expect(getPreset('galaxy').orbit).toBeGreaterThan(0);
    expect(getPreset('sandstorm').wind[0]).toBeGreaterThan(0.3);
    expect(getPreset('sandstorm').wrap).toBe(true);
    expect(getPreset('fireflies').active).toBeLessThan(0.1);
    expect(getPreset('fireflies').flicker).toBe(1);
    expect(getPreset('ink').invert).toBe(true);
    expect(getPreset('aurora').wind[1]).toBeGreaterThan(0);
    expect(PRESETS.filter((p) => p.invert)).toHaveLength(1);
  });

  it('unknown ids fall back to the first preset', () => {
    expect(getPreset('nope').id).toBe('galaxy');
  });
});

describe('palettes', () => {
  it('parse hex colours', () => {
    expect(hexToRgb('#ff8000')).toEqual([1, 128 / 255, 0]);
  });

  it('cycle smoothly through their four stops', () => {
    const stops = PALETTES.nebula.stops.map(hexToRgb);
    expect(paletteAt(stops, 0)).toEqual(stops[0]);
    expect(paletteAt(stops, 0.25)).toEqual(stops[1]);
    expect(paletteAt(stops, 1)).toEqual(stops[0]); // wraps
    expect(paletteAt(stops, -0.75)).toEqual(stops[1]);
    const mid = paletteAt(stops, 0.125);
    for (let c = 0; c < 3; c++) expect(mid[c]).toBeCloseTo((stops[0][c] + stops[1][c]) / 2);
  });
});

describe('settings', () => {
  it('reset the sliders to the preset’s own values', () => {
    const s = settingsFor('sandstorm', { ghost: false, stats: true });
    expect(s).toMatchObject({ preset: 'sandstorm', palette: 'sand', flow: getPreset('sandstorm').flow, ghost: false, stats: true });
  });

  it('survive junk from storage', () => {
    expect(sanitizeSettings(null)).toEqual(settingsFor('galaxy'));
    expect(sanitizeSettings('x')).toEqual(settingsFor('galaxy'));
    const s = sanitizeSettings({ preset: 'ink', palette: 'nope', flow: 99, noise: 'big', trail: -1, size: 3, ghost: false, stats: 1 });
    expect(s.preset).toBe('ink');
    expect(s.palette).toBe('ink');
    expect(s.flow).toBe(1);
    expect(s.noise).toBe(getPreset('ink').noise);
    expect(s.trail).toBe(0);
    expect(s.size).toBe(3);
    expect(s.ghost).toBe(false);
    expect(s.stats).toBe(false);
  });

  it('random settings stay within the sliders’ ranges and cover the presets and palettes', () => {
    const rand = seeded(42);
    const presets = new Set<string>();
    const palettes = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const s = randomSettings(rand, { ghost: true, stats: false });
      presets.add(s.preset);
      palettes.add(s.palette);
      for (const sl of SLIDERS) {
        expect(s[sl.key]).toBeGreaterThanOrEqual(sl.min);
        expect(s[sl.key]).toBeLessThanOrEqual(sl.max);
      }
      expect(sanitizeSettings(s)).toEqual(s);
    }
    expect(presets.size).toBe(PRESETS.length);
    expect(palettes.size).toBe(PALETTE_IDS.length);
  });
});

describe('trailKeep', () => {
  it('is 0 with trails off and grows with the trail setting', () => {
    expect(trailKeep(0, 1 / 60)).toBe(0);
    const a = trailKeep(0.2, 1 / 60);
    const b = trailKeep(0.6, 1 / 60);
    const c = trailKeep(0.98, 1 / 60);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
    expect(c).toBeLessThan(1);
  });

  it('fades the same per second at any frame rate', () => {
    const at60 = trailKeep(0.7, 1 / 60) ** 60;
    const at120 = trailKeep(0.7, 1 / 120) ** 120;
    const at30 = trailKeep(0.7, 1 / 30) ** 30;
    expect(at120).toBeCloseTo(at60, 6);
    expect(at30).toBeCloseTo(at60, 6);
  });
});

describe('particleIntensity', () => {
  const base = { count: 1 << 20, pixels: 1920 * 1080, sizePx: 2, keep: 0.9, brightness: 0.3, maxIntensity: 10 };

  it('keeps the mean brightness when the count halves (the adaptive step-down)', () => {
    const full = particleIntensity(base);
    const half = particleIntensity({ ...base, count: base.count / 2 });
    expect(half / full).toBeCloseTo(2);
  });

  it('dims each particle for longer trails and bigger screens per particle area', () => {
    expect(particleIntensity({ ...base, keep: 0.99 })).toBeLessThan(particleIntensity(base));
    expect(particleIntensity({ ...base, pixels: base.pixels * 2 })).toBeCloseTo(particleIntensity(base) * 2);
    expect(particleIntensity({ ...base, sizePx: 6 })).toBeLessThan(particleIntensity(base));
  });

  it('caps sparse presets so a few fireflies don’t blow out', () => {
    expect(particleIntensity({ ...base, count: 100, maxIntensity: 1.6 })).toBe(1.6);
  });

  it('treats tiny sprites as flat squares and big ones as soft discs', () => {
    expect(spriteSoftness(1)).toBe(0);
    expect(spriteSoftness(1.5)).toBe(0);
    expect(spriteSoftness(6)).toBe(1);
    expect(spriteSoftness(3)).toBeCloseTo(0.5);
  });
});
