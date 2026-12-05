import type { DroneKind } from './drones';

// Each wave is a list of drones to spawn, released a few at a time so the room never
// holds more than `maxAlive`. Later waves bring seekers (kamikaze) and sentinels (heavy).

export interface WavePlan {
  number: number;
  queue: DroneKind[];
  maxAlive: number;
  /** Seconds between spawns. */
  interval: number;
}

export function planWave(n: number, random: () => number): WavePlan {
  const wasps = 3 + n;
  const seekers = n >= 3 ? Math.floor((n - 1) * 0.9) : 0;
  const sentinels = n >= 4 ? Math.floor((n - 2) / 2) : 0;
  const queue: DroneKind[] = [];
  for (let i = 0; i < wasps; i++) queue.push('wasp');
  for (let i = 0; i < seekers; i++) queue.push('seeker');
  for (let i = 0; i < sentinels; i++) queue.push('sentinel');
  // Shuffle, but keep the first two as wasps so every wave opens the same way.
  for (let i = queue.length - 1; i > 2; i--) {
    const j = 2 + Math.floor(random() * (i - 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  return { number: n, queue, maxAlive: Math.min(4 + n, 12), interval: Math.max(0.5, 1.4 - n * 0.08) };
}

export const WAVE_BREAK = 5;

export function waveBonus(n: number): number {
  return 250 * n;
}
