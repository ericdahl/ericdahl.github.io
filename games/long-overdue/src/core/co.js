// Scenes are written as generators: each yield waits one frame.
export function* wait(s) { for (let t = 0; t < s; t += 1 / 60) yield; }
export function* until(fn) { while (!fn()) yield; }
/** Run several at once and wait for all of them. */
export function* all(...g) { let live = g.filter(Boolean); while (live.length) { live = live.filter(q => !q.next().done); if (live.length) yield; } }
export function* tween(s, fn) { for (let t = 0; t < s; t += 1 / 60) { fn(t / s); yield; } fn(1); }
export const inOut = t => t * t * (3 - 2 * t), out = t => 1 - (1 - t) * (1 - t), inn = t => t * t;
