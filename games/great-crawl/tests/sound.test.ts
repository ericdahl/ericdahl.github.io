import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { Sound } from '../src/audio/sound';
import { TUNES } from '../src/audio/tunes';

/** An audio context that makes no noise but complains about anything a real one would refuse. */
function ear() {
  let nodes = 0; const ok = (v: number, up = false) => { if (!Number.isFinite(v) || (up && v <= 0)) throw new Error(`bad number ${v}`); };
  const param = (v = 0) => ({ value: v, setValueAtTime: (a: number, t: number) => { ok(a); ok(t); }, linearRampToValueAtTime: (a: number, t: number) => { ok(a); ok(t); }, exponentialRampToValueAtTime: (a: number, t: number) => { ok(a, true); ok(t); }, setTargetAtTime: (a: number, t: number, k: number) => { ok(a); ok(t); ok(k, true); } });
  const node = (o = {}) => { nodes++; return { connect: (n: unknown) => n, start: (t = 0) => ok(t), stop: (t = 0) => ok(t), gain: param(1), frequency: param(440), Q: param(), pan: param(), delayTime: param(), threshold: param(), ratio: param(), ...o }; };
  const c = { currentTime: 1, sampleRate: 8000, state: 'running', destination: node(), createGain: node, createOscillator: node, createBiquadFilter: node, createDelay: node, createDynamicsCompressor: node, createStereoPanner: node, createConvolver: node, createBufferSource: node, createBuffer: (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) }) };
  return { c, count: () => nodes };
}
test('every sound the game asks for exists and uses sane numbers', () => {
  const src = ['app.ts', 'sim/game.ts', 'sim/beasts.ts', 'sim/fort.ts', 'sim/extra.ts'].map((f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')).join('\n'), ids = new Set([...src.matchAll(/(?:emit|play)\('([a-z0-9]+)'/g)].map((m) => m[1])); expect(ids.size).toBeGreaterThan(50);
  const quiet = new Set(['got', 'save', 'room', 'unlock', 'need', 'stolen', 'spawn', 'ending', 'puffed', 'suck', 'dizzy', 'found']), e = ear(), s = new Sound(e.c as never), dumb: string[] = []; for (const id of ids) { e.c.currentTime += 3; const n = e.count(); s.play(id, { v: 0.7, pan: 0.3, n: 2 }); if (e.count() === n && !quiet.has(id)) dumb.push(id); } expect(dumb).toEqual([]);
});
test('every tune plays right through, by day and by night', () => { for (const id of Object.keys(TUNES)) for (const night of [0, 1]) { const e = ear(), s = new Sound(e.c as never); s.music(id); const n = e.count(); for (let i = 0; i < 400; i++) { e.c.currentTime += 0.1; s.update({ night, danger: i % 50 > 25 ? 1 : 0, rumble: i % 40 > 30 ? 0.6 : 0, pan: 0.2, room: ['', 'nursery', 'hall', 'living', 'kitchen', 'bath', 'laundry'][Math.floor(i / 58) % 7] }); } expect(e.count() - n, id).toBeGreaterThan(200); } });
