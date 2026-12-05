import type { ExerciseId } from './exercises';

/**
 * The workout plan and its progress through sets and rests. No DOM and no clock of its own:
 * the screen feeds it reps and the time, and acts on what it returns.
 */

export type Goal = { kind: 'reps'; reps: number } | { kind: 'time'; seconds: number } | { kind: 'open' };

export interface Plan {
  exercise: ExerciseId;
  goal: Goal;
  sets: number;
  restSec: number;
}

export interface SetRecord {
  reps: number;
  /** Shallow reps that weren't counted. */
  half: number;
  /** Form check id (or "shallow") → reps flagged. */
  flags: Record<string, number>;
  durationSec: number;
}

export interface Session {
  id: string;
  exercise: ExerciseId;
  startedAt: string;
  endedAt: string;
  durationSec: number;
  goal: Goal;
  sets: SetRecord[];
  demo?: boolean;
}

export type Stage = 'ready' | 'active' | 'rest' | 'done';

/** What happened on a call, for sounds and speech. */
export type WorkoutEvent = 'start' | 'set-done' | 'rest-done' | 'done' | 'rest-tick';

export class Workout {
  stage: Stage = 'ready';
  setIndex = 0;
  sets: SetRecord[] = [];
  /** When the current set started counting (first rest position seen), ms. */
  setStart = 0;
  restEnd = 0;
  private lastTick = -1;
  readonly startedAt: Date;

  constructor(readonly plan: Plan, now = new Date()) {
    this.startedAt = now;
    this.sets.push(emptySet());
  }

  get current(): SetRecord {
    return this.sets[this.setIndex];
  }

  /** The person is in position and the set's clock starts. */
  ready(t: number): WorkoutEvent[] {
    if (this.stage !== 'ready') return [];
    this.stage = 'active';
    this.setStart = t;
    return ['start'];
  }

  rep(t: number, flags: string[]): WorkoutEvent[] {
    if (this.stage === 'ready') this.ready(t);
    if (this.stage !== 'active') return [];
    const s = this.current;
    s.reps++;
    for (const f of flags) s.flags[f] = (s.flags[f] ?? 0) + 1;
    const g = this.plan.goal;
    if (g.kind === 'reps' && s.reps >= g.reps) return this.endSet(t);
    return [];
  }

  half(t: number): WorkoutEvent[] {
    if (this.stage === 'ready') this.ready(t);
    if (this.stage !== 'active') return [];
    this.current.half++;
    this.current.flags.shallow = (this.current.flags.shallow ?? 0) + 1;
    return [];
  }

  /** Seconds left in a timed set or a rest; null when there's no countdown. */
  remaining(t: number): number | null {
    if (this.stage === 'rest') return Math.max(0, Math.ceil((this.restEnd - t) / 1000));
    const g = this.plan.goal;
    if (this.stage === 'active' && g.kind === 'time') return Math.max(0, Math.ceil(g.seconds - (t - this.setStart) / 1000));
    if (this.stage === 'ready' && g.kind === 'time') return g.seconds;
    return null;
  }

  /** Seconds since the set started counting. */
  elapsed(t: number): number {
    return this.stage === 'active' ? Math.max(0, (t - this.setStart) / 1000) : this.current.durationSec;
  }

  /** Call every frame or so: ends timed sets and rests. */
  tick(t: number): WorkoutEvent[] {
    const g = this.plan.goal;
    if (this.stage === 'active' && g.kind === 'time' && t - this.setStart >= g.seconds * 1000) return this.endSet(t);
    if (this.stage === 'rest') {
      if (t >= this.restEnd) return this.nextSet();
      const left = Math.ceil((this.restEnd - t) / 1000);
      if (left !== this.lastTick) {
        this.lastTick = left;
        if (left <= 3) return ['rest-tick'];
      }
    }
    return [];
  }

  endSet(t: number): WorkoutEvent[] {
    if (this.stage === 'done' || this.stage === 'rest') return [];
    const s = this.current;
    s.durationSec = this.stage === 'active' ? Math.round((t - this.setStart) / 1000) : 0;
    if (this.setIndex + 1 >= this.plan.sets) {
      this.stage = 'done';
      return ['set-done', 'done'];
    }
    this.stage = 'rest';
    this.restEnd = t + this.plan.restSec * 1000;
    this.lastTick = -1;
    return ['set-done'];
  }

  nextSet(): WorkoutEvent[] {
    if (this.stage !== 'rest') return [];
    this.setIndex++;
    this.sets.push(emptySet());
    this.stage = 'ready';
    return ['rest-done'];
  }

  addRest(sec: number): void {
    if (this.stage === 'rest') this.restEnd += sec * 1000;
  }

  /** Stop now. An unstarted set with nothing in it is dropped. */
  finish(t: number): WorkoutEvent[] {
    if (this.stage === 'done') return [];
    if (this.stage === 'active') this.endSet(t);
    this.stage = 'done';
    const last = this.sets[this.sets.length - 1];
    if (this.sets.length > 1 && last.reps === 0 && last.half === 0) this.sets.pop();
    return ['done'];
  }

  session(now = new Date(), opts: { demo?: boolean; id?: string } = {}): Session {
    return {
      id: opts.id ?? `s:${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      exercise: this.plan.exercise,
      startedAt: this.startedAt.toISOString(),
      endedAt: now.toISOString(),
      durationSec: Math.max(0, Math.round((now.getTime() - this.startedAt.getTime()) / 1000)),
      goal: this.plan.goal,
      sets: this.sets.map((s) => ({ ...s, flags: { ...s.flags } })),
      ...(opts.demo ? { demo: true } : {}),
    };
  }
}

function emptySet(): SetRecord {
  return { reps: 0, half: 0, flags: {}, durationSec: 0 };
}

export function totalReps(s: Session): number {
  return s.sets.reduce((a, x) => a + x.reps, 0);
}

export function totalFlags(s: Session): Record<string, number> {
  const out: Record<string, number> = {};
  for (const set of s.sets) for (const [k, v] of Object.entries(set.flags)) out[k] = (out[k] ?? 0) + v;
  return out;
}
