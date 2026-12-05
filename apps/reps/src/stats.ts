import type { ExerciseId } from './exercises';
import { totalFlags, totalReps, type Session } from './workout';

/** Local calendar date, YYYY-MM-DD. */
export function localDate(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** The Monday of the week a date falls in, as YYYY-MM-DD (local time). */
export function weekStart(d: Date): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return localDate(x);
}

export interface Week {
  start: string;
  reps: number;
  sessions: number;
  seconds: number;
  byExercise: Partial<Record<ExerciseId, number>>;
  flags: number;
}

/** The last `n` weeks, oldest first, the current week last; empty weeks included. */
export function weeklyTotals(list: Session[], n = 8, now = new Date()): Week[] {
  const weeks: Week[] = [];
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * (n - 1));
  for (let i = 0; i < n; i++) {
    weeks.push({ start: localDate(d), reps: 0, sessions: 0, seconds: 0, byExercise: {}, flags: 0 });
    d.setDate(d.getDate() + 7);
  }
  const byStart = new Map(weeks.map((w) => [w.start, w]));
  for (const s of list) {
    const w = byStart.get(weekStart(new Date(s.startedAt)));
    if (!w) continue;
    const reps = totalReps(s);
    w.reps += reps;
    w.sessions++;
    w.seconds += s.durationSec;
    w.byExercise[s.exercise] = (w.byExercise[s.exercise] ?? 0) + reps;
    w.flags += Object.values(totalFlags(s)).reduce((a, b) => a + b, 0);
  }
  return weeks;
}

export function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return s % 60 ? `${m}m ${s % 60}s` : `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
