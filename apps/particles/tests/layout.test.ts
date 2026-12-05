import { describe, expect, it } from 'vitest';
import { activeCount, coverTransform, MAX_POINTERS, packSim, PARTICLE, PTR_OFFSET, RESET, renderScale, SIM_BYTES, SIM_FIELDS, SIM_FLOATS, SIM_OFFSET, type FrameState } from '../src/layout';
import { getPreset, hexToRgb, PALETTES, settingsFor, SPAWN } from '../src/presets';
import { DRAW_VS, UPDATE_VS } from '../src/shaders/glsl';
import { COMPUTE, DRAW } from '../src/shaders/wgsl';

const frame: FrameState = { time: 12.5, dt: 1 / 60, frame: 750, widthPx: 1200, heightPx: 800, pxScale: 2, count: 1 << 20, reset: RESET.none, camGain: 0, camAspect: 4 / 3 };

describe('particle layout', () => {
  it('is 8 floats, 32 bytes, with vec2s on 8-byte boundaries', () => {
    expect(PARTICLE.floats * 4).toBe(PARTICLE.bytes);
    expect(PARTICLE.bytes % 16).toBe(0);
    expect(PARTICLE.pos % 2).toBe(0);
    expect(PARTICLE.vel % 2).toBe(0);
    expect([PARTICLE.age, PARTICLE.life, PARTICLE.seed]).toEqual([4, 5, 6]);
  });

  it('matches the WGSL struct and the WebGL attribute split (pos+vel | age life seed spare)', () => {
    expect(COMPUTE).toContain('struct Particle { pos: vec2f, vel: vec2f, age: f32, life: f32, seed: f32, spare: f32 }');
    expect(UPDATE_VS).toContain('in vec4 a_pv;   // pos.xy, vel.xy');
    expect(UPDATE_VS).toContain('in vec4 a_meta; // age, life, seed, spare');
  });

  it('a million particles fit in the default WebGPU storage binding limit (128 MiB)', () => {
    expect((1 << 20) * PARTICLE.bytes).toBeLessThanOrEqual(128 * 1024 * 1024);
  });
});

describe('simulation uniforms', () => {
  it('are whole vec4s, so WGSL and std140 agree, and include 8 pointer slots', () => {
    expect(SIM_FLOATS % 4).toBe(0);
    expect(SIM_BYTES).toBe(SIM_FLOATS * 4);
    expect(PTR_OFFSET).toBe(SIM_FIELDS.length * 4);
    expect(SIM_FLOATS - PTR_OFFSET).toBe(MAX_POINTERS * 8);
  });

  it('list their fields in the same order as both shader declarations', () => {
    const wgsl = /struct Sim \{([\s\S]*?)\n\}/.exec(DRAW)![1];
    const wgslFields = [...wgsl.matchAll(/(\w+): (?:vec4f|array<vec4f, (\d+)>)/g)].map((m) => m[1]);
    expect(wgslFields).toEqual([...SIM_FIELDS, 'ptr']);
    expect(wgsl).toContain(`ptr: array<vec4f, ${MAX_POINTERS * 2}>`);

    const glsl = /uniform Sim \{([\s\S]*?)\} sim;/.exec(DRAW_VS)![1];
    const glslFields = [...glsl.matchAll(/vec4 (\w+)(?:\[(\d+)\])?;/g)].map((m) => m[1]);
    expect(glslFields).toEqual([...SIM_FIELDS, 'ptr']);
    expect(glsl).toContain(`vec4 ptr[${MAX_POINTERS * 2}];`);
  });

  it('pack the frame, preset and settings into the right slots', () => {
    const out = new Float32Array(SIM_FLOATS);
    const ptr = new Float32Array(64).map((_, i) => i + 0.5);
    const s = settingsFor('aurora');
    const p = getPreset('aurora');
    packSim(out, s, p, frame, ptr, 3);
    const at = (f: (typeof SIM_FIELDS)[number], i = 0) => out[SIM_OFFSET[f] + i];
    expect(at('view', 0)).toBeCloseTo(1.5); // aspect
    expect(at('view', 1)).toBe(12.5);
    expect(at('view', 3)).toBe(1 << 20);
    expect(at('viewport', 0)).toBe(1200);
    expect(at('viewport', 2)).toBe(2);
    expect(at('flow', 0)).toBeCloseTo(s.flow);
    expect(at('flow', 1)).toBeCloseTo(s.noise);
    expect(at('field', 1)).toBeCloseTo(p.wind[1]);
    expect(at('spawn', 2)).toBe(SPAWN.aurora);
    expect(at('spawn', 3)).toBe(750);
    expect(at('look', 0)).toBeCloseTo(s.size * 2);
    expect(at('look', 1)).toBeGreaterThan(0);
    expect(at('misc', 0)).toBe(3);
    const [r, g, b] = hexToRgb(PALETTES.aurora.stops[2]);
    expect([at('pal2', 0), at('pal2', 1), at('pal2', 2)].map((v) => +v.toFixed(5))).toEqual([r, g, b].map((v) => +v.toFixed(5)));
    expect(Array.from(out.subarray(PTR_OFFSET, PTR_OFFSET + 64))).toEqual(Array.from(ptr));
  });

  it('only show the camera ghost while the camera is live, and only if wanted', () => {
    const out = new Float32Array(SIM_FLOATS);
    const p = getPreset('galaxy');
    packSim(out, { ...settingsFor('galaxy'), ghost: true }, p, frame, new Float32Array(64), 0);
    expect(out[SIM_OFFSET.cam + 1]).toBe(0);
    packSim(out, { ...settingsFor('galaxy'), ghost: true }, p, { ...frame, camGain: 6 }, new Float32Array(64), 0);
    expect(out[SIM_OFFSET.cam]).toBe(6);
    expect(out[SIM_OFFSET.cam + 1]).toBeGreaterThan(0);
    packSim(out, { ...settingsFor('galaxy'), ghost: false }, p, { ...frame, camGain: 6 }, new Float32Array(64), 0);
    expect(out[SIM_OFFSET.cam + 1]).toBe(0);
  });
});

describe('activeCount', () => {
  it('uses the preset fraction of the budget', () => {
    expect(activeCount(1 << 20, getPreset('galaxy'))).toBe(1 << 20);
    expect(activeCount(1 << 20, getPreset('fireflies'))).toBe(Math.round((1 << 20) * getPreset('fireflies').active));
    expect(activeCount(10, getPreset('fireflies'))).toBe(1);
  });
});

describe('coverTransform', () => {
  const map = (t: number[], u: number, v: number) => [u * t[0] + t[2], v * t[1] + t[3]];
  it('crops a 4:3 camera top and bottom on a wide screen', () => {
    const t = coverTransform(16 / 9, 4 / 3);
    expect(map(t, 0, 0)[0]).toBeCloseTo(0);
    expect(map(t, 1, 0)[0]).toBeCloseTo(1);
    expect(map(t, 0, 0)[1]).toBeGreaterThan(0);
    expect(map(t, 0, 1)[1]).toBeLessThan(1);
    expect(map(t, 0.5, 0.5)[1]).toBeCloseTo(0.5);
  });
  it('crops the sides on a tall phone screen', () => {
    const t = coverTransform(390 / 844, 4 / 3);
    expect(map(t, 0, 0)[1]).toBeCloseTo(0);
    expect(map(t, 0, 1)[1]).toBeCloseTo(1);
    const [l] = map(t, 0, 0);
    const [r] = map(t, 1, 0);
    expect(l).toBeGreaterThan(0);
    expect(r).toBeLessThan(1);
    expect((r - l) / 1).toBeCloseTo((390 / 844) / (4 / 3));
  });
  it('passes through for bad input', () => {
    expect(coverTransform(1, 0)).toEqual([1, 1, 0, 0]);
  });
});

describe('renderScale', () => {
  it('uses the device pixel ratio up to 2', () => {
    expect(renderScale(390, 844, 3)).toBe(2);
    expect(renderScale(390, 844, 1)).toBe(1);
    expect(renderScale(390, 844, 0)).toBe(1);
  });
  it('keeps big screens to about 4 megapixels', () => {
    const s = renderScale(2560, 1440, 2);
    expect(2560 * 1440 * s * s).toBeLessThanOrEqual(4.2e6 + 1);
    expect(s).toBeGreaterThan(0.5);
  });
});
