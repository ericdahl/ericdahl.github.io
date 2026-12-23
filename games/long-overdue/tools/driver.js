// Plays the real game without a browser: presses its buttons, reads its picture.
import { Game } from '../src/game/app.js';
import { png } from './png.js';
export function game(w = 480, h = 270, keep = {}) { const mem = new Map(Object.entries(keep)); const g = new Game({ getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) }); g.size(w, h, 4); g.mem = mem; return g; }
let seen = null, k = 0;
/** Moves time on. Draws whenever the screen changes hands, and now and then, so a picture that would fall over does so here. */
export const step = (g, n = 1) => { for (let i = 0; i < n; i++) { g.update(1 / 60); const w = g.over ?? g.battle?.talk ?? g.battle?.menu ?? g.battle?.result ?? g.battle ?? g.field; if (w !== seen || k++ % 45 === 0) { seen = w; g.draw(); } } };
export const tap = (g, k) => { g.input.press(k); step(g); g.input.lift(k); };
export const shot = (g, file, k = 2) => { g.draw(); png(file, g.scr.w, g.scr.h, g.scr.px, k); };
