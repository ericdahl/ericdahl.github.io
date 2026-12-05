import { describe, expect, it } from 'vitest';
import { RepMachine, Tracker, type Frame, type RepEvent } from '../src/counter';
import { EXERCISES, exercise, type ExerciseId } from '../src/exercises';
import { idx, type Joint, type Pt } from '../src/geometry';
import { exercisePose, repSequence, rng, synthLandmarks, type SeqFrame } from '../src/synth';

const ids = EXERCISES.map((e) => e.id);

/** Feed a value series at 30 fps, collecting events. */
function feed(m: RepMachine, values: (number | null)[], t0 = 0): RepEvent[] {
  return values.flatMap((v, i) => m.update(t0 + (i * 1000) / 30, v));
}

/** Linear ramps between levels, n frames each, pausing 6 frames at each level. */
function ramp(levels: number[], n = 20): number[] {
  const out: number[] = [];
  for (let i = 0; i < levels.length; i++) {
    for (let k = 0; k < 6; k++) out.push(levels[i]);
    if (i + 1 < levels.length) for (let k = 1; k < n; k++) out.push(levels[i] + ((levels[i + 1] - levels[i]) * k) / n);
  }
  return out;
}

const squatCfg = { rest: 160, peak: 100, partial: 140, minRepMs: 500 };

describe('RepMachine', () => {
  it('counts clean reps, once each', () => {
    const m = new RepMachine(squatCfg);
    const ev = feed(m, ramp([175, 80, 175, 80, 175, 80, 175]));
    expect(m.count).toBe(3);
    expect(m.partials).toBe(0);
    expect(ev.filter((e) => e.type === 'ready')).toHaveLength(1);
    expect(ev.filter((e) => e.type === 'rep').map((e) => (e as { count: number }).count)).toEqual([1, 2, 3]);
  });

  it('needs the rest position before counting anything', () => {
    const m = new RepMachine(squatCfg);
    // starts at the bottom: coming up is not a rep
    feed(m, ramp([80, 175]));
    expect(m.count).toBe(0);
    expect(m.phase).toBe('rest');
  });

  it('counts a shallow rep as a half rep, not a rep', () => {
    const m = new RepMachine(squatCfg);
    const ev = feed(m, ramp([175, 120, 175, 85, 175]));
    expect(m.count).toBe(1);
    expect(m.partials).toBe(1);
    expect(ev.map((e) => e.type)).toEqual(['ready', 'partial', 'rep']);
  });

  it('hovering at the half-rep line is one half rep at most', () => {
    const m = new RepMachine(squatCfg);
    const vals = [...ramp([175, 140]), ...Array.from({ length: 90 }, (_, i) => 140 + (i % 2 ? 5 : -5)), ...ramp([140, 175])];
    feed(m, vals);
    expect(m.count).toBe(0);
    expect(m.partials).toBeLessThanOrEqual(1);
  });

  it('ignores small dips that never pass the half-rep line', () => {
    const m = new RepMachine(squatCfg);
    feed(m, ramp([175, 150, 175, 145, 175]));
    expect(m.count).toBe(0);
    expect(m.partials).toBe(0);
  });

  it('jitter around the bottom threshold is still one rep', () => {
    const m = new RepMachine(squatCfg);
    const vals = [...ramp([175, 100]), ...Array.from({ length: 60 }, (_, i) => 96 + (i % 2 ? 6 : -6)), ...ramp([100, 175])];
    feed(m, vals);
    expect(m.count).toBe(1);
  });

  it('jitter around the top threshold after a rep does not add reps', () => {
    const m = new RepMachine(squatCfg);
    const vals = [...ramp([175, 80, 160]), ...Array.from({ length: 90 }, (_, i) => 160 + (i % 3 ? 7 : -7))];
    feed(m, vals);
    expect(m.count).toBe(1);
    expect(m.partials).toBe(0);
  });

  it('one wild frame at rest cannot make a rep', () => {
    const m = new RepMachine(squatCfg);
    const vals = ramp([175, 175], 30);
    vals[15] = 40; // a misdetected frame
    vals[25] = 30;
    feed(m, vals);
    expect(m.count).toBe(0);
    expect(m.partials).toBe(0);
  });

  it('a lost stretch mid-rep drops the rep, then counting resumes', () => {
    const m = new RepMachine(squatCfg);
    const down = ramp([175, 80]);
    const gap = Array.from({ length: 40 }, () => null); // 1.3 s with nothing
    const ev = feed(m, [...down, ...gap, ...ramp([80, 175, 80, 175])]);
    expect(ev.some((e) => e.type === 'lost')).toBe(true);
    expect(m.count).toBe(1);
  });

  it('a short dropout (a few frames) does not interrupt a rep', () => {
    const m = new RepMachine(squatCfg);
    const vals: (number | null)[] = ramp([175, 80, 175]);
    for (let i = 18; i < 24; i++) vals[i] = null;
    feed(m, vals);
    expect(m.count).toBe(1);
  });

  it('a rep faster than minRepMs is a glitch', () => {
    const m = new RepMachine({ ...squatCfg, minRepMs: 2000 });
    feed(m, ramp([175, 80, 175], 10));
    expect(m.count).toBe(0);
  });

  it('works for values that rise to the peak (jumping jacks)', () => {
    const m = new RepMachine({ rest: 50, peak: 135, partial: 90, minRepMs: 300 });
    feed(m, ramp([20, 170, 20, 110, 20, 170, 20], 8));
    expect(m.count).toBe(2);
    expect(m.partials).toBe(1);
  });

  it('flags form: hold checks need a run of bad frames, reach checks need one good one', () => {
    const m = new RepMachine({
      ...squatCfg,
      checks: [
        { id: 'back', ok: { min: 150 }, mode: 'hold', frames: 3 },
        { id: 'wide', ok: { min: 1.4 }, mode: 'reach' },
      ],
    });
    const ev: RepEvent[] = [];
    let t = 0;
    for (let rep = 0; rep < 3; rep++) {
      const vals = ramp([175, 80, 175]);
      vals.forEach((v, i) => {
        // rep 0: fine; rep 1: back bad for a long stretch, feet never wide; rep 2: one bad frame only
        const back = rep === 1 && i > 15 && i < 35 ? 130 : rep === 2 && i === 25 ? 130 : 175;
        const wide = rep === 1 ? 1.1 : i > 20 && i < 30 ? 1.6 : 1.0;
        ev.push(...m.update(t, v, [back, wide]));
        t += 1000 / 30;
      });
    }
    const reps = ev.filter((e): e is Extract<RepEvent, { type: 'rep' }> => e.type === 'rep');
    expect(reps.map((r) => r.flags)).toEqual([[], ['back', 'wide'], []]);
    expect(ev.filter((e) => e.type === 'form')).toHaveLength(1);
  });

  it('reset starts over', () => {
    const m = new RepMachine(squatCfg);
    feed(m, ramp([175, 80, 175]));
    m.reset();
    expect(m.count).toBe(0);
    expect(m.phase).toBe('unknown');
  });
});

function run(id: ExerciseId, frames: SeqFrame[], tweak?: (lm: Pt[], f: SeqFrame, i: number) => Pt[] | null) {
  const tr = new Tracker(exercise(id));
  const out: Frame[] = [];
  frames.forEach((f, i) => out.push(tr.update(tweak ? tweak(f.landmarks, f, i) : f.landmarks, f.t, f.aspect)));
  const events = out.flatMap((o) => o.events);
  const reps = events.filter((e): e is Extract<RepEvent, { type: 'rep' }> => e.type === 'rep');
  return { tr, out, events, reps };
}

describe.each(ids)('Tracker: %s', (id) => {
  const ex = exercise(id);

  it('counts clean reps', () => {
    const { tr, reps } = run(id, repSequence(id, [1, 1, 1, 1, 1]));
    expect(tr.count).toBe(5);
    expect(tr.partials).toBe(0);
    expect(reps.every((r) => r.flags.length === 0)).toBe(true);
  });

  it('counts shallow reps as half reps', () => {
    const { tr, events } = run(id, repSequence(id, [1, 0.55, 1, 0.55]));
    expect(tr.count).toBe(2);
    expect(tr.partials).toBe(2);
    expect(events.filter((e) => e.type === 'partial')).toHaveLength(2);
  });

  it('is not fooled by landmark jitter', () => {
    for (const seed of [1, 2, 3]) {
      const { tr } = run(id, repSequence(id, [1, 1, 1, 1, 1, 1], { noise: 0.004, seed }));
      expect(tr.count).toBe(6);
      expect(tr.partials).toBe(0);
    }
  });

  it('holding still at rest, with jitter, counts nothing', () => {
    const { tr } = run(id, repSequence(id, [], { pauseMs: 8000, noise: 0.006, seed: 9 }));
    expect(tr.count).toBe(0);
    expect(tr.partials).toBe(0);
  });

  it('flags bad form', () => {
    const { tr, reps } = run(id, repSequence(id, [1, 1, 1], { bad: [false, true, false] }));
    expect(tr.count).toBe(3);
    expect(reps.map((r) => r.flags)).toEqual([[], [ex.form[0].id], []]);
  });

  it('skips frames with joints out of view, and says which', () => {
    const frames = repSequence(id, [1, 1, 1]);
    const needed = new Set<Joint>(['knee', 'ankle', 'wrist', 'shoulder', 'hip', 'elbow']);
    // the second rep happens with the joints the exercise needs hidden (stepping out of frame)
    const hideFrom = Math.round((600 + 2000 + 300) / (1000 / 30));
    const hideTo = hideFrom + 60;
    const { tr, out } = run(id, frames, (lm, _f, i) => {
      if (i < hideFrom || i >= hideTo) return lm;
      return lm.map((p, k) => ([...needed].some((j) => idx(j, 'left') === k || idx(j, 'right') === k) ? { ...p, visibility: 0.1 } : p));
    });
    expect(tr.count).toBe(2);
    const hidden = out.slice(hideFrom, hideTo);
    expect(hidden.every((f) => f.status === 'frame' && f.missing.length > 0)).toBe(true);
  });

  it('no person at all: status nobody, no reps', () => {
    const { tr, out } = run(id, repSequence(id, [1, 1]), () => null);
    expect(tr.count).toBe(0);
    expect(out.every((f) => f.status === 'nobody')).toBe(true);
  });
});

describe('Tracker specifics', () => {
  it('squat: hidden ankles are reported as missing', () => {
    const { pose, view } = exercisePose('squat', 0);
    const lm = synthLandmarks(pose, view).map((p, i) => (i === 27 || i === 28 ? { ...p, visibility: 0.05 } : p));
    const f = new Tracker(exercise('squat')).update(lm, 0, view.width / view.height);
    expect(f.status).toBe('frame');
    expect(f.missing).toEqual(['ankle']);
  });

  it('squat: counts on the far side when the near side is hidden', () => {
    const frames = repSequence('squat', [1, 1, 1]);
    const { tr } = run('squat', frames, (lm) => lm.map((p, i) => (i >= 11 && i % 2 === 1 ? { ...p, visibility: 0.2 } : p.visibility != null && i >= 11 ? { ...p, visibility: 0.9 } : p)));
    expect(tr.count).toBe(3);
    expect(tr.side).toBe('right');
  });

  it('push-ups: standing up is not a plank, so arm bends while standing do not count', () => {
    // curl motion seen by the push-up tracker: elbows bend, but the torso is upright
    const frames = repSequence('curl', [1, 1, 1]);
    const { tr, out } = run('pushup', frames);
    expect(tr.count).toBe(0);
    expect(out.every((f) => f.status === 'position')).toBe(true);
  });

  it('jumping jacks: missing one wrist (out of the top of the frame) pauses counting', () => {
    const frames = repSequence('jack', [1, 1, 1]);
    const { tr } = run('jack', frames, (lm, _f, i) => (i > 40 && i < 75 ? lm.map((p, k) => (k === 16 ? { ...p, y: -0.1 } : p)) : lm));
    expect(tr.count).toBe(2);
  });

  it('every exercise has thresholds in a sane order', () => {
    for (const ex of EXERCISES) {
      const dec = ex.peak < ex.rest;
      if (dec) expect(ex.rest > ex.partial && ex.partial > ex.peak).toBe(true);
      else expect(ex.rest < ex.partial && ex.partial < ex.peak).toBe(true);
    }
  });

  it('random noise sweeps never double count', () => {
    const rand = rng(42);
    for (const id of ids) {
      for (let k = 0; k < 4; k++) {
        const n = 3 + Math.floor(rand() * 4);
        const frames = repSequence(id, Array.from({ length: n }, () => 1), { noise: 0.003 + rand() * 0.003, seed: 100 + k, repMs: 1400 + rand() * 1200 });
        const { tr } = run(id, frames);
        expect(tr.count, `${id} run ${k}`).toBe(n);
      }
    }
  });
});
