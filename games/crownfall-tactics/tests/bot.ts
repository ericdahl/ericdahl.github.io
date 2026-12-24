import { Game } from '../src/game/game';
import type { App } from '../src/game/app';
import type { Unit } from '../src/sim/types';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Answers anything, does nothing: stands in for the parts of the board a rules check has no use for. */
function hush(own: Record<string, unknown> = {}): any {
  const f = () => 0;
  return new Proxy(f, {
    get: (_t, k) => (k in own ? own[k as string] : k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : hush()),
    set: (_t, k, v) => { own[k as string] = v; return true; },
    apply: () => 0,
  });
}

/** The whole game with nobody watching: real screens, scenes, rules and saves; no drawing and no waiting. */
export class Bot {
  mem = new Map<string, string>();
  heard: string[] = [];
  toasts: string[] = [];
  screen: any = null;
  game: Game;
  app: App;
  constructor(readonly pick: (ask: string, opts: string[]) => number = () => 0, readonly buff = 1) {
    this.app = this.fresh();
    this.game = new Game(this.app);
  }
  private fresh(): App {
    const actors = new Map<string, any>();
    const board = hush({
      actors, map: null, battle: null, tick: 1,
      spawn: (id: string, name: string, look: unknown, job: string, _e: unknown, team: number, x: number, y: number) => { const a = { id, name, look, job, team, x, y, h: 0, fig: hush({ scale: 1 }) }; actors.set(id, a); return a; },
      remove: (id: string) => actors.delete(id),
      addUnit(u: Unit) { const a = { id: u.id, name: u.name, team: u.team, x: u.x, y: u.y, h: 0, unit: u, fig: hush({ scale: 1 }) }; actors.set(u.id, a); return a; },
      setMap(m: unknown) { actors.clear(); board.map = m; },
      setBattle(b: any) { board.battle = b; for (const u of b.units) board.addUnit(u); },
      play: () => Promise.resolve(), walk: () => Promise.resolve(), at: (x: number, y: number) => ({ x, y: 0, z: y }),
      toast: (s: string) => { this.toasts.push(s); },
    });
    const store = { get: (k: string) => this.mem.get(k) ?? null, set: (k: string, v: string) => { this.mem.set(k, v); return true; }, del: (k: string) => { this.mem.delete(k); } };
    const app: any = {
      board, store, ui: hush(), time: 0, rush: 1, hurry: false, settings: { speed: 1, hints: false, music: 0, sfx: 0 }, sound: { play() {}, music() {}, volumes() {}, update() {} },
      wait: () => new Promise((go) => setImmediate(go)), applySettings() {},
      cut: async (f: () => unknown) => { await f(); },
      show: (s: any) => { this.screen?.leave?.(); this.screen = s; app.screen = s; },
    };
    return app as App;
  }
  /** Close the tab and open it again. */
  reload(): void { this.app = this.fresh(); this.game = new Game(this.app); this.game.loadFrom('auto'); }
  get save(): any { return JSON.parse(this.mem.get('crownfall.save.auto') ?? 'null')?.save; }
  get kind(): string { return this.screen?.constructor?.name ?? ''; }

  /** Move things along by one step. `until` says when to stop. */
  async run(until: () => boolean, max = 60000): Promise<void> {
    let idle = 0;
    for (let i = 0; i < max; i++) {
      if (until()) return;
      const s = this.screen, t = s?.talk;
      idle++;
      if (t?.line) { this.heard.push(`${t.line.who?.name ?? '>'}: ${t.line.text}`); const l = t.line; t.line = null; l.done(); idle = 0; } else if (t?.opts) { const o = t.opts; t.opts = null; o.done(this.pick(o.ask, o.list)); idle = 0; } else if (s?.mode === 'deploy' && s.goDeploy) {
        for (const u of s.b.units) if (u.team === 0) { if (!this.byHand) u.ai = 'steady'; u.base.hp = Math.round(u.base.hp * this.buff); u.hp = u.base.hp; u.base.pa *= this.buff; u.base.ma *= this.buff; }
        const g = s.goDeploy; s.goDeploy = null; g(); idle = 0;
      } else if (s?.b) { for (const u of s.b.units) if (u.team === 0 && u.ai === 'player' && !this.byHand) u.ai = 'steady'; if (s.goTurn && !this.byHand) { s.actor.ai = 'steady'; const g = s.goTurn; s.goTurn = null; s.actor = null; g(); } if (s.b.tick > 12 * 60) throw new Error(`${s.s.title} drags on`); idle = 0; } else if (this.kind === 'Reckoning' || this.kind === 'Card_') { idle = 0; const f = s.finish ? () => s.finish() : s.done; f(); } else if (this.kind === 'Beaten') { this.lost++; s.retry(); idle = 0; }
      if (idle > 3000) throw new Error(`Stuck on ${this.kind}`);
      await new Promise((go) => setImmediate(go));
    }
    throw new Error(`Never got there: ${this.kind}`);
  }
  lost = 0;
  /** Leave the company's turns alone, so the first one can be saved. */
  byHand = false;
  get map(): any { return this.kind === 'Paged' ? this.screen.under : null; }
}
