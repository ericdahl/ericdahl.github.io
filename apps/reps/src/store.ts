import type { ExerciseId } from './exercises';
import type { Session } from './workout';

/** Everything lives in localStorage on this device. */

const SESSIONS = 'reps.sessions.v1';
const SETTINGS = 'reps.settings.v1';

export interface Settings {
  exercise: ExerciseId;
  goalKind: 'reps' | 'time' | 'open';
  reps: number;
  seconds: number;
  sets: number;
  restSec: number;
  voice: boolean;
  beep: boolean;
  facing: 'user' | 'environment';
}

export const DEFAULT_SETTINGS: Settings = {
  exercise: 'squat',
  goalKind: 'reps',
  reps: 10,
  seconds: 45,
  sets: 3,
  restSec: 60,
  voice: true,
  beep: true,
  facing: 'user',
};

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, v: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    // storage full or blocked (private mode): carry on without saving
  }
}

export function settings(): Settings {
  return { ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(SETTINGS, {}) };
}

export function saveSettings(s: Partial<Settings>): Settings {
  const next = { ...settings(), ...s };
  write(SETTINGS, next);
  return next;
}

/** Newest first. */
export function sessions(): Session[] {
  return read<Session[]>(SESSIONS, []).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export function saveSession(s: Session): void {
  write(SESSIONS, [...sessions().filter((x) => x.id !== s.id), s]);
}

export function deleteSession(id: string): void {
  write(SESSIONS, sessions().filter((x) => x.id !== id));
}

/** Adds sessions not already stored (by id). Returns how many were new. */
export function importSessions(list: Session[]): number {
  const have = sessions();
  const ids = new Set(have.map((s) => s.id));
  const fresh = list.filter((s) => !ids.has(s.id));
  write(SESSIONS, [...have, ...fresh]);
  return fresh.length;
}

export function clearAll(): void {
  localStorage.removeItem(SESSIONS);
}
