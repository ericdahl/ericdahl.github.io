import { EXERCISES, exercise, type ExerciseId } from './exercises';
import { localDate, weeklyTotals } from './stats';
import { totalFlags, totalReps, type Goal, type Session, type SetRecord } from './workout';

/**
 * JSON Lines export: one self-describing object per line, so an AI (or jq) can read it a line
 * at a time. Field names carry their units.
 *
 *   {"type":"meta", ...}      format notes, export time, time zone, what the form flags mean
 *   {"type":"week", ...}      weekly totals, Monday to Sunday
 *   {"type":"session", ...}   one per workout, with its sets
 *
 * Import reads the session lines back; ids are kept, so importing twice changes nothing.
 */

export const FORMAT_VERSION = 1;

export function flagLabels(): Record<string, string> {
  const out: Record<string, string> = { shallow: 'half rep: not deep or high enough, not counted' };
  for (const ex of EXERCISES) for (const f of ex.form) out[f.id] = `${ex.one}: ${f.label}`;
  return out;
}

export function sessionLine(s: Session) {
  const flags = totalFlags(s);
  return {
    type: 'session',
    id: s.id,
    exercise: s.exercise,
    exercise_name: exercise(s.exercise).name,
    date: localDate(new Date(s.startedAt)),
    started_at: s.startedAt,
    ended_at: s.endedAt,
    duration_s: s.durationSec,
    goal: goalOut(s.goal),
    total_reps: totalReps(s),
    half_reps: s.sets.reduce((a, x) => a + x.half, 0),
    sets: s.sets.map((x, i) => ({ set: i + 1, reps: x.reps, half_reps: x.half, duration_s: x.durationSec, form_flags: x.flags })),
    form_flags: flags,
    ...(s.demo ? { demo: true } : {}),
  };
}

function goalOut(g: Goal) {
  if (g.kind === 'reps') return { kind: 'reps', reps: g.reps };
  if (g.kind === 'time') return { kind: 'time', seconds: g.seconds };
  return { kind: 'open' };
}

export function exportJsonl(list: Session[], now = new Date()): string {
  const sorted = [...list].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const lines: unknown[] = [
    {
      type: 'meta',
      app: 'reps',
      format_version: FORMAT_VERSION,
      exported_at: now.toISOString(),
      time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      sessions: sorted.length,
      first_date: sorted.length ? localDate(new Date(sorted[0].startedAt)) : null,
      last_date: sorted.length ? localDate(new Date(sorted[sorted.length - 1].startedAt)) : null,
      notes:
        'Webcam rep counter log. "week" lines total each Monday-to-Sunday week; "session" lines are one workout each, with its sets. total_reps counts full reps only; half_reps were too shallow and not counted. form_flags counts reps flagged by each form check (see form_flag_labels).',
      form_flag_labels: flagLabels(),
    },
  ];
  if (sorted.length) {
    const first = new Date(sorted[0].startedAt);
    const weeksBack = Math.max(1, Math.ceil((now.getTime() - first.getTime()) / (7 * 864e5)) + 1);
    for (const w of weeklyTotals(sorted, weeksBack, now)) {
      if (!w.sessions) continue;
      lines.push({ type: 'week', week_start: w.start, total_reps: w.reps, sessions: w.sessions, duration_s: w.seconds, reps_by_exercise: w.byExercise, form_flags: w.flags });
    }
  }
  for (const s of sorted) lines.push(sessionLine(s));
  return lines.map((l) => JSON.stringify(l)).join('\n') + '\n';
}

const IDS = new Set<string>(EXERCISES.map((e) => e.id));
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

function goalIn(g: unknown): Goal {
  const o = (g ?? {}) as Record<string, unknown>;
  if (o.kind === 'reps' && num(o.reps) > 0) return { kind: 'reps', reps: num(o.reps) };
  if (o.kind === 'time' && num(o.seconds) > 0) return { kind: 'time', seconds: num(o.seconds) };
  return { kind: 'open' };
}

function flagsIn(f: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (f && typeof f === 'object') for (const [k, v] of Object.entries(f)) if (num(v) > 0) out[k] = num(v);
  return out;
}

/** Sessions from JSONL text; lines that aren't valid sessions are counted in `skipped`. */
export function parseJsonl(text: string): { sessions: Session[]; skipped: number } {
  const sessions: Session[] = [];
  let skipped = 0;
  for (const raw of text.replace(/```\w*/g, '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    let o: Record<string, unknown>;
    try {
      o = JSON.parse(line);
    } catch {
      skipped++;
      continue;
    }
    if (o.type === 'meta' || o.type === 'week') continue;
    const start = typeof o.started_at === 'string' ? new Date(o.started_at) : null;
    if (o.type !== 'session' || !IDS.has(String(o.exercise)) || !start || isNaN(start.getTime()) || !Array.isArray(o.sets)) {
      skipped++;
      continue;
    }
    const sets: SetRecord[] = (o.sets as Record<string, unknown>[]).map((x) => ({
      reps: Math.max(0, Math.round(num(x.reps))),
      half: Math.max(0, Math.round(num(x.half_reps))),
      flags: flagsIn(x.form_flags),
      durationSec: num(x.duration_s),
    }));
    const end = typeof o.ended_at === 'string' && !isNaN(new Date(o.ended_at).getTime()) ? new Date(o.ended_at) : start;
    sessions.push({
      id: typeof o.id === 'string' && o.id ? o.id : `s:${start.getTime().toString(36)}`,
      exercise: o.exercise as ExerciseId,
      startedAt: start.toISOString(),
      endedAt: end.toISOString(),
      durationSec: num(o.duration_s, Math.round((end.getTime() - start.getTime()) / 1000)),
      goal: goalIn(o.goal),
      sets,
      ...(o.demo === true ? { demo: true } : {}),
    });
  }
  return { sessions, skipped };
}
