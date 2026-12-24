import { advance, alive, endTurn, moveUnit, unit, useAbility } from './battle';
import { bestFacing, think } from './ai';
import type { Battle, Ev, Unit } from './types';

/** One full AI turn, as separate steps so a player can watch them. */
export function* aiTurn(b: Battle, u: Unit): Generator<Ev[]> {
  const p = think(b, u);
  const act = () => (p.act && alive(u) && !b.over ? useAbility(b, u, p.act.id, p.act.x, p.act.y) : []);
  const move = () => (p.move && alive(u) && !b.over ? moveUnit(b, u, p.move.x, p.move.y) : []);
  if (p.actFirst) {
    yield act();
    if (alive(u) && !b.over && b.active === u.id) {
      // Look again: the act may have changed the board
      const q = think(b, u);
      if (q.move) yield moveUnit(b, u, q.move.x, q.move.y);
    }
  } else { yield move(); yield act(); }
  if (b.active === u.id) yield endTurn(b, u, bestFacing(b, u));
}

/** Play a battle out with the AI on every side. */
export function autoplay(b: Battle, maxTurns = 600): Ev[] {
  const log: Ev[] = [];
  for (let i = 0; i < maxTurns && !b.over; i++) {
    log.push(...advance(b));
    if (b.over || !b.active) continue;
    for (const ev of aiTurn(b, unit(b, b.active))) log.push(...ev);
  }
  return log;
}
