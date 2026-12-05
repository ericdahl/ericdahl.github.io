import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Tracker } from '../src/counter';
import { DEMO_HALF, DEMO_REPS, demoFrames } from '../src/demo';
import { exercise } from '../src/exercises';
import { exportJsonl, parseJsonl } from '../src/jsonl';
import { MP_VERSION } from '../src/pose';
import { weekStart, weeklyTotals } from '../src/stats';
import { totalFlags, totalReps, Workout, type Session } from '../src/workout';

describe('Workout flow', () => {
  it('reps goal: sets end at the target, rest counts down, then the next set', () => {
    const w = new Workout({ exercise: 'squat', goal: { kind: 'reps', reps: 3 }, sets: 2, restSec: 30 });
    expect(w.stage).toBe('ready');
    expect(w.ready(1000)).toEqual(['start']);
    expect(w.rep(2000, [])).toEqual([]);
    w.half(2500);
    w.rep(3000, ['chest']);
    expect(w.rep(4000, [])).toEqual(['set-done']);
    expect(w.stage).toBe('rest');
    expect(w.current.durationSec).toBe(3);
    // reps during rest are ignored
    expect(w.rep(4500, [])).toEqual([]);
    expect(w.remaining(4000)).toBe(30);
    expect(w.tick(20000)).toEqual([]);
    expect(w.tick(31500)).toEqual(['rest-tick']);
    expect(w.tick(31600)).toEqual([]);
    w.addRest(15);
    expect(w.tick(34001)).toEqual([]);
    expect(w.tick(49001)).toEqual(['rest-done']);
    expect(w.stage).toBe('ready');
    expect(w.setIndex).toBe(1);
    // the first rep of a set starts it if "ready" was missed
    w.rep(50000, []);
    expect(w.stage).toBe('active');
    w.rep(51000, []);
    expect(w.rep(52000, [])).toEqual(['set-done', 'done']);
    expect(w.stage).toBe('done');
    const s = w.session(new Date('2026-12-01T10:05:00Z'), { id: 'x' });
    expect(s.sets.map((x) => x.reps)).toEqual([3, 3]);
    expect(totalReps(s)).toBe(6);
    expect(totalFlags(s)).toEqual({ chest: 1, shallow: 1 });
  });

  it('timer goal: the set ends when time is up', () => {
    const w = new Workout({ exercise: 'jack', goal: { kind: 'time', seconds: 20 }, sets: 1, restSec: 0 });
    expect(w.remaining(0)).toBe(20);
    w.ready(1000);
    expect(w.remaining(6000)).toBe(15);
    w.rep(2000, []);
    expect(w.tick(20999)).toEqual([]);
    expect(w.tick(21000)).toEqual(['set-done', 'done']);
    expect(w.current.durationSec).toBe(20);
  });

  it('finish mid-workout keeps finished sets and drops an empty one', () => {
    const w = new Workout({ exercise: 'curl', goal: { kind: 'reps', reps: 2 }, sets: 3, restSec: 10 });
    w.rep(0, []);
    w.rep(1000, []);
    w.nextSet();
    expect(w.stage).toBe('ready');
    expect(w.finish(5000)).toEqual(['done']);
    expect(w.sets).toHaveLength(1);
  });

  it('end set early moves to rest', () => {
    const w = new Workout({ exercise: 'press', goal: { kind: 'open' }, sets: 2, restSec: 10 });
    w.rep(0, []);
    expect(w.endSet(4000)).toEqual(['set-done']);
    expect(w.stage).toBe('rest');
  });
});

describe('demo', () => {
  it('the bundled sequence counts 4 squats and 1 half rep through the real tracker', () => {
    const tr = new Tracker(exercise('squat'));
    for (const f of demoFrames()) tr.update(f.landmarks, f.t, f.aspect);
    expect(tr.count).toBe(DEMO_REPS);
    expect(tr.partials).toBe(DEMO_HALF);
  });
});

function session(id: string, start: string, exerciseId: Session['exercise'], reps: number[], flags: Record<string, number> = {}): Session {
  return {
    id,
    exercise: exerciseId,
    startedAt: start,
    endedAt: new Date(new Date(start).getTime() + 300_000).toISOString(),
    durationSec: 300,
    goal: { kind: 'reps', reps: 10 },
    sets: reps.map((r, i) => ({ reps: r, half: i === 0 ? 1 : 0, flags: i === 0 ? { shallow: 1, ...flags } : {}, durationSec: 40 })),
  };
}

describe('stats', () => {
  it('weeks start on Monday', () => {
    expect(weekStart(new Date(2026, 11, 6))).toBe('2026-11-30'); // Sunday
    expect(weekStart(new Date(2026, 10, 30))).toBe('2026-11-30'); // Monday
    expect(weekStart(new Date(2026, 11, 1, 23, 59))).toBe('2026-11-30');
  });

  it('weekly totals', () => {
    const list = [
      session('a', new Date(2026, 11, 1, 8).toISOString(), 'squat', [10, 10]),
      session('b', new Date(2026, 11, 3, 8).toISOString(), 'pushup', [12]),
      session('c', new Date(2026, 10, 25, 8).toISOString(), 'squat', [5]),
      session('old', new Date(2025, 0, 1).toISOString(), 'squat', [99]),
    ];
    const weeks = weeklyTotals(list, 3, new Date(2026, 11, 5, 12));
    expect(weeks.map((w) => w.start)).toEqual(['2026-11-16', '2026-11-23', '2026-11-30']);
    expect(weeks.map((w) => w.reps)).toEqual([0, 5, 32]);
    expect(weeks[2].byExercise).toEqual({ squat: 20, pushup: 12 });
    expect(weeks[2].sessions).toBe(2);
    expect(weeks[2].seconds).toBe(600);
  });
});

describe('JSONL', () => {
  const list = [session('s:1', '2026-12-01T16:00:00.000Z', 'squat', [10, 8], { chest: 2 }), session('s:2', '2026-12-03T16:00:00.000Z', 'jack', [30])];

  it('exports meta, weeks and sessions, one JSON object per line', () => {
    const text = exportJsonl(list, new Date('2026-12-05T12:00:00Z'));
    const lines = text.trim().split('\n').map((l) => JSON.parse(l));
    expect(lines[0]).toMatchObject({ type: 'meta', app: 'reps', format_version: 1, sessions: 2 });
    expect(lines[0].form_flag_labels.chest).toContain('squat');
    expect(lines.filter((l) => l.type === 'week')).toHaveLength(1);
    expect(lines.find((l) => l.type === 'week')).toMatchObject({ total_reps: 48, sessions: 2, reps_by_exercise: { squat: 18, jack: 30 } });
    const s = lines.find((l) => l.type === 'session' && l.id === 's:1');
    expect(s).toMatchObject({ exercise: 'squat', exercise_name: 'Squats', total_reps: 18, half_reps: 1, duration_s: 300, form_flags: { chest: 2, shallow: 1 } });
    expect(s.sets[0]).toEqual({ set: 1, reps: 10, half_reps: 1, duration_s: 40, form_flags: { shallow: 1, chest: 2 } });
  });

  it('round-trips through import', () => {
    const { sessions, skipped } = parseJsonl(exportJsonl(list));
    expect(skipped).toBe(0);
    expect(sessions).toEqual([...list].sort((a, b) => a.startedAt.localeCompare(b.startedAt)));
  });

  it('skips junk and tolerates code fences', () => {
    const text = '```jsonl\n{"type":"session","exercise":"squat","started_at":"2026-12-01T10:00:00Z","sets":[{"reps":5}]}\nnot json\n{"type":"session","exercise":"cartwheel","started_at":"2026-12-01T10:00:00Z","sets":[]}\n```';
    const { sessions, skipped } = parseJsonl(text);
    expect(skipped).toBe(2);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].sets[0]).toEqual({ reps: 5, half: 0, flags: {}, durationSec: 0 });
    expect(sessions[0].goal).toEqual({ kind: 'open' });
  });
});

describe('MediaPipe', () => {
  it('the WASM fileset URL matches the installed library version', () => {
    const pkg = JSON.parse(readFileSync(new URL('../node_modules/@mediapipe/tasks-vision/package.json', import.meta.url), 'utf8'));
    expect(MP_VERSION).toBe(pkg.version);
  });
});
