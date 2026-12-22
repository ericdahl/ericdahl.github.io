import { expect, it } from 'vitest';
import { TUNES, score } from '../src/audio/tunes';

it('keeps every part of every tune the same length', () => {
  const bad: string[] = [];
  for (const [id, t] of Object.entries(TUNES)) { const s = score(t); s.ends.forEach((e, i) => { if (Math.abs(s.beats / e - Math.round(s.beats / e)) > 1e-6 || Math.abs(e - s.beats) > 1e-6) bad.push(`${id}: ${t.parts[i].inst} runs ${e} of ${s.beats}`); }); }
  expect(bad).toEqual([]);
});
