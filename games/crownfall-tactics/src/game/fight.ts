import { ability } from '../data/abilities';
import { ITEMS } from '../data/items';
import { JOBS } from '../data/jobs';
import { CAST } from '../data/story/cast';
import { bestFacing, think } from '../sim/ai';
import {
  advance, alive, areaTiles, assess, at, blockedBy, canParley, canUndo, chargeOf, endTurn, hazardTiles, hostile, moveTiles, moveUnit, mpCost, pathTo, reaches, round, skillSets, status, targetsAt, timeline, undoMove, unit, unitAt, useAbility, validAim, moveOf, sight, clauseMet,
  type Outcome, type Reach,
} from '../sim/battle';
import { DX, DY, type Ability, type Battle, type Clause, type Dir, type Ev, type Goal, type Unit } from '../sim/types';
import { INK, type Gui, type Rect } from '../ui/gui';
import { icon } from '../ui/icons';
import { TEAM, abilityFoot, face, forecast, sheet, unitCard } from '../ui/panels';
import { Talk } from '../ui/talk';
import type { App, Screen } from './app';
import { castColor } from './board';

type Mode = 'busy' | 'menu' | 'move' | 'skills' | 'aim' | 'face' | 'deploy';
export interface Roster { id: string; name: string; make: (x: number, y: number) => Unit; must?: boolean; no?: string; unit?: Unit }
export interface FightSetup {
  battle: Battle;
  title: string;
  /** Tiles the company may start on, and how many may come. */
  deploy?: { tiles: [number, number][]; max: number; roster: Roster[]; dir: Dir };
  /** Story moments: before the first turn, and after every batch of events. */
  opening?: (f: Fight) => Promise<void>;
  watch?: (f: Fight, evs: Ev[]) => Promise<void>;
  onEnd: (won: boolean, b: Battle) => void;
  onQuit?: () => void;
  onRetry?: () => void;
  flee?: boolean;
  music?: string;
  hints?: boolean;
  /** Called at the start of each of the player's turns, to keep a mid-battle save. */
  keep?: (b: Battle) => void;
  resumed?: boolean;
}

export const goalText = (g: Goal, b: Battle): string => {
  const nm = (id: string) => b.units.find((u) => u.id === id)?.name ?? CAST[id]?.short ?? 'the leader';
  switch (g.t) {
    case 'rout': return 'Defeat every foe';
    case 'slay': return `Defeat ${nm(g.id).replace(/^The /, "the ")}`;
    case 'hold': return `Hold out for ${g.rounds} rounds`;
    case 'reach': return `Get ${nm(g.id)} to the marked ground`;
    case 'touch': return `${g.what}${g.left.length < g.n ? ` (${g.left.length} left)` : ''}`;
    case 'parley': return canParley(b) ? `End ${nm(g.by).split(' ')[0]}’s turn beside ${nm(g.id)}` : `Wear ${nm(g.id)} down, then talk to him`;
  }
};
export const clauseText = (c: Clause, b?: Battle): string => {
  const nm = (id: string) => b?.units.find((u) => u.id === id)?.name ?? 'them';
  switch (c.t) {
    case 'nofall': return 'Nobody falls';
    case 'rounds': return `Finish by round ${c.n}`;
    case 'keep': return c.ids.length > 1 ? 'Everyone in your care stands' : `${nm(c.ids[0])} never falls`;
    case 'chests': return c.n > 1 ? `Open ${c.n} chests` : 'Open the chest';
    case 'fell': return `Fell ${nm(c.id)}`;
  }
};
const HINTS: { id: string; when: (f: Fight) => boolean; text: string }[] = [
  { id: 'move', when: (f) => f.mode === 'menu' && !f.actor?.moved, text: 'Blue ground is where this soldier can walk. Pick a tile to go there. Undo is free until you act.' },
  { id: 'attack', when: (f) => f.mode === 'menu' && !!f.actor?.moved && !f.actor.acted, text: 'Now act. Attack reaches the next tile; skills are listed under their own names. The card shows exactly what will happen before you commit.' },
  { id: 'shove', when: (f) => f.mode === 'aim' && f.edge, text: 'That shove would send them off the ground they stand on. Deep water hurts and slows. A long drop is the end of most people.' },
  { id: 'back', when: (f) => f.mode === 'aim', text: 'Backs and sides cannot dodge well: +30% from behind, +10% from the side. Height helps too, 5% a step.' },
  { id: 'face', when: (f) => f.mode === 'face', text: 'Choose which way to face when done. Keep your back away from trouble.' },
  { id: 'order', when: (f) => f.mode === 'menu' && f.turns >= 3, text: 'The strip at the top is who acts next. Waiting instead of acting brings your next turn sooner.' },
  { id: 'hazard', when: (f) => f.mode === 'menu' && !!f.b.hazards?.some((h) => h.warned), text: 'The red ground is about to be a bad place to stand. It lands at the start of the next round, on them as well as you.' },
  { id: 'touch', when: (f) => f.mode === 'menu' && f.b.goal.t === 'touch', text: 'The pale gold tiles are the job here. End anyone’s turn on one to see to it. You need not beat everybody.' },
  { id: 'fallen', when: (f) => f.mode === 'menu' && f.b.units.some((u) => u.team === 0 && u.down !== undefined && !u.gone), text: 'Someone is down. The number is how many turns they have left. Smelling salts, Relight or a captain’s order will raise them.' },
  { id: 'charge', when: (f) => f.mode === 'skills' && !!f.peek?.charge, text: 'Some skills take time. The order strip shows where the spell will land, so aim at someone who will not have moved.' },
];

/** A battle on screen: whose turn, what they can do, what would happen, and playing it out. */
export class Fight implements Screen {
  b: Battle;
  mode: Mode = 'busy';
  actor: Unit | null = null;
  peek: Ability | null = null;
  talk = new Talk();
  turns = 0;
  done = false;
  private reach: (Reach & { tiles: number[] }) | null = null;
  private set = 0;
  private aim: Ability | null = null;
  private from: Mode = 'menu';
  private cur: { x: number; y: number } | null = null;
  private outs: Outcome[] = [];
  private main: Outcome | undefined;
  private dir: Dir = 0;
  private inspect: string | null = null;
  private threat = false;
  private paused = false;
  /** Which row of the pause menu the keyboard is on. */
  private held = 0;
  private confirmQuit = '';
  private goTurn: (() => void) | null = null;
  private goDeploy: (() => void) | null = null;
  private picked: Roster | null = null;
  private seen: Set<string>;
  private hint: { id: string; text: string } | null = null;
  private intro = 0;
  private touchAim = '';
  private hoverSlot = '';
  private lastCur = '';
  private skillAt = 0;

  constructor(private app: App, public s: FightSetup) {
    this.b = s.battle;
    this.talk.tick = (hz) => app.sound.play(hz ? 'voice' : 'type', 0, hz);
    let seen: string[] = [];
    try { seen = JSON.parse(app.store.get('crownfall.hints') ?? '[]') as string[]; } catch { /* none seen */ }
    this.seen = new Set(seen);
    const c = this.b.map;
    app.board.stage.zoom = app.board.stage.zoomTo = Math.min(12, 6.3 + Math.max(c.w, c.h) * 0.24);
    void this.run();
  }
  leave(): void { this.done = true; this.app.board.overlay.clear(); }
  private get board() { return this.app.board; }
  /** Is a shove being aimed that would send somebody over an edge? */
  get edge(): boolean { return !!this.main?.notes.some((n) => /^(Into the|Over the)/.test(n)); }

  // ---------------------------------------------------------------- the flow

  private async run(): Promise<void> {
    const { b, board } = this;
    board.setBattle(b);
    this.marks();
    this.app.sound.music(this.s.music ?? 'battle');
    if (!this.s.resumed) {
      this.intro = 2.6; board.stage.rise = 1;
      await this.app.wait(1.2);
      if (this.s.deploy) await this.deploy();
      if (this.s.opening) { await this.s.opening(this); this.talk.skipping = false; }
    }
    while (!this.done && !b.over) {
      if (!b.active) { const evs = advance(b); await this.show(evs); }
      if (this.done) return;
      if (b.over || !b.active) continue;
      const u = unit(b, b.active);
      board.stage.look(u.x, u.y);
      if (u.ai === 'player' && !status(u, 'charm') && !status(u, 'fury')) {
        this.turns++;
        if (!u.moved && !u.acted) this.s.keep?.(b);
        await this.myTurn(u);
      } else await this.theirTurn(u);
    }
    if (this.done) return;
    this.mode = 'busy';
    await this.app.wait(0.5);
    if (b.over === 'won') { for (const a of board.actors.values()) if (a.unit && a.team === 0 && alive(a.unit)) { a.fig.hold = 'cheer'; a.fig.play('cheer'); } this.app.sound.music('victory'); await this.app.wait(1.3); }
    this.s.onEnd(b.over === 'won', b);
  }
  async show(evs: Ev[]): Promise<void> {
    // Tides and slides are told as they come, one at a time
    for (let from = 0; from < evs.length;) {
      let k = evs.findIndex((e, i) => i >= from && (e.t === 'hazard' || e.t === 'goal'));
      if (k < 0) k = evs.length;
      if (k > from) await this.board.play(evs.slice(from, k));
      const e = evs[k];
      if (e) await this.news(e);
      from = k + 1;
    }
    if (this.s.watch && !this.done) { await this.s.watch(this, evs); this.talk.skipping = false; }
  }
  private async news(e: Ev): Promise<void> {
    if (e.t === 'goal') { this.marks(); if (e.left) this.board.toast(`${e.left} left`); this.app.sound.play('win_small'); return; }
    if (e.t !== 'hazard') return;
    const st = this.board.stage, n = e.tiles.length || 1;
    st.look(e.tiles.reduce((s, t) => s + t[0], 0) / n, e.tiles.reduce((s, t) => s + t[1], 0) / n);
    this.board.toast(e.text);
    this.marks();
    if (e.phase === 'warn') { this.app.sound.play('charge'); await this.app.wait(0.9); return; }
    st.shake = Math.max(st.shake, 1.1);
    const kind = this.b.hazards?.find((h) => h.id === e.id)?.kind;
    this.app.sound.play(kind === 'tide' ? 'fx_wave' : 'slam');
    const fx = { slide: 'frost1', tide: 'wave', pour: 'fire1', beam: 'light' }[kind ?? 'tide'];
    const pick = e.tiles.filter((_, i) => i % Math.max(1, Math.ceil(n / 6)) === 0);
    for (const [x, y] of pick) this.board.fx.play(fx, this.board.at(x, y), this.board.at(x, y), []);
    await this.app.wait(0.45);
  }
  /** Ground that matters: where to go, and where not to be. */
  private marks(): void {
    const { b, board } = this, g = b.goal, xy = (q: [number, number][]) => q.map(([x, y]) => ({ x, y }));
    board.overlay.set('goal', g.t === 'reach' ? xy(g.tiles) : g.t === 'touch' ? xy(g.left) : null);
    if (!this.threat) { const soon = (b.hazards ?? []).filter((h) => h.warned).flatMap(hazardTiles); board.overlay.set('danger', soon.length ? xy(soon) : null); }
  }
  private async theirTurn(u: Unit): Promise<void> {
    const { b, board } = this;
    this.mode = 'busy'; this.actor = u;
    await this.app.wait(0.22);
    const p = think(b, u);
    const go = async (x: number, y: number) => {
      if (!alive(u) || b.over || b.active !== u.id) return;
      const r = moveTiles(b, u);
      board.overlay.set('move', r.tiles.map((i) => ({ x: i % b.map.w, y: (i / b.map.w) | 0 })));
      board.overlay.setPath([{ x: u.x, y: u.y }, ...pathTo(b, u, r, x, y)]);
      await this.app.wait(0.34);
      board.overlay.set('move', null); board.overlay.setPath([]);
      await this.show(moveUnit(b, u, x, y));
    };
    const act = async () => {
      if (!p.act || !alive(u) || b.over || b.active !== u.id) return;
      const a = ability(p.act.id);
      if (!validAim(b, u, a, u.x, u.y, p.act.x, p.act.y)) return;
      board.stage.look((u.x + p.act.x) / 2, (u.y + p.act.y) / 2);
      board.overlay.set('aim', a.area && ['allies', 'foes'].includes(a.area.shape) ? [{ x: u.x, y: u.y }] : areaTiles(b, a, u.x, u.y, p.act.x, p.act.y));
      await this.app.wait(0.42);
      board.overlay.set('aim', null);
      await this.show(useAbility(b, u, p.act.id, p.act.x, p.act.y));
    };
    if (p.actFirst) {
      await act();
      if (alive(u) && !b.over && b.active === u.id) { const q = think(b, u); if (q.move) await go(q.move.x, q.move.y); }
    } else { if (p.move) await go(p.move.x, p.move.y); await act(); }
    if (b.active === u.id && !b.over) await this.show(endTurn(b, u, bestFacing(b, u)));
    else if (b.active === u.id) b.active = undefined;
    this.actor = null;
  }
  private myTurn(u: Unit): Promise<void> {
    this.actor = u; this.inspect = null; this.cur = { x: u.x, y: u.y };
    this.app.sound.play('turn');
    this.toMenu();
    return new Promise((go) => { this.goTurn = go; });
  }
  private toMenu(): void {
    const u = this.actor!;
    this.clearBoard();
    if (u.moved && u.acted) { this.toFace(); return; }
    this.mode = 'menu'; this.aim = null; this.peek = null; this.outs = []; this.main = undefined;
    this.app.ui.setFocus('cmd', u.moved ? 1 : 0);
    if (!u.moved && moveOf(u) > 0) { this.reach = moveTiles(this.b, u); this.board.overlay.set('move', this.reach.tiles.map((i) => ({ x: i % this.b.map.w, y: (i / this.b.map.w) | 0 }))); } else this.reach = null;
  }
  private clearBoard(): void { const o = this.board.overlay; o.set('move', null); o.set('range', null); o.set('aim', null); o.setPath([]); o.facing(null); }
  private toFace(): void {
    this.clearBoard();
    const u = this.actor!;
    this.mode = 'face'; this.dir = bestFacing(this.b, u);
    this.board.stage.look(u.x, u.y);
    this.board.overlay.facing(u, this.dir);
  }
  private startAim(a: Ability, from: Mode): void {
    const u = this.actor!;
    this.clearBoard();
    this.mode = 'aim'; this.aim = a; this.from = from; this.touchAim = '';
    const m = this.b.map, tiles: { x: number; y: number }[] = [];
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (reaches(this.b, u, a, u.x, u.y, x, y)) tiles.push({ x, y });
    this.board.overlay.set('range', tiles);
    // Start on the most useful target
    let best = -Infinity, spot = { x: u.x, y: u.y };
    for (const t of tiles) {
      if (!validAim(this.b, u, a, u.x, u.y, t.x, t.y)) continue;
      let v = 0;
      for (const q of targetsAt(this.b, u, a, u.x, u.y, t.x, t.y)) { const o = assess(this.b, u, a, q, { quick: true }); const s = hostile(u, q) ? 1 : -1; v += (s * (o.dmg / Math.max(1, q.hp)) * o.hit) / 100 - (s * o.heal) / q.base.hp + (o.raise ? 2 : 0) + (o.st.length ? 0.1 * (a.who === 'foe' ? s : -s) : 0) + 0.01; }
      if (v > best) { best = v; spot = t; }
    }
    this.cur = spot;
    this.preview();
  }
  private preview(): void {
    const a = this.aim, u = this.actor, c = this.cur, o = this.board.overlay;
    this.outs = []; this.main = undefined;
    if (!a || !u || !c) { o.set('aim', null); return; }
    if (!validAim(this.b, u, a, u.x, u.y, c.x, c.y)) { o.set('aim', null); return; }
    const ts = targetsAt(this.b, u, a, u.x, u.y, c.x, c.y);
    this.outs = ts.map((t) => assess(this.b, u, a, t));
    this.main = this.outs.find((q) => q.u.x === c.x && q.u.y === c.y) ?? this.outs.find((q) => hostile(u, q.u)) ?? this.outs[0];
    o.set('aim', a.area && ['allies', 'foes'].includes(a.area.shape) ? ts.map((t) => ({ x: t.x, y: t.y })) : areaTiles(this.b, a, u.x, u.y, c.x, c.y));
  }
  private async commitMove(x: number, y: number): Promise<void> {
    const u = this.actor!;
    if (x === u.x && y === u.y) return;
    if (!this.reach?.tiles.includes(at(this.b.map, x, y))) { this.app.sound.play('deny'); return; }
    this.clearBoard(); this.mode = 'busy'; this.inspect = null;
    this.app.sound.play('ok');
    await this.show(moveUnit(this.b, u, x, y));
    this.after();
  }
  private async commitAim(): Promise<void> {
    const u = this.actor!, a = this.aim!, c = this.cur!;
    if (!validAim(this.b, u, a, u.x, u.y, c.x, c.y)) {
      this.app.sound.play('deny');
      const w = a.range === 'weapon' ? ITEMS[u.eq.weapon ?? '']?.kind : '';
      if ((a.direct || w === 'crossbow') && !sight(this.b.map, u.x, u.y, c.x, c.y)) this.board.toast('No clear line');
      return;
    }
    const evs = useAbility(this.b, u, a.id, c.x, c.y);
    if (!evs.length) { this.app.sound.play('deny'); return; }
    this.clearBoard(); this.mode = 'busy'; this.inspect = null;
    await this.show(evs);
    this.after();
  }
  /** Back to the menu, unless the turn or the battle ended under us. */
  private after(): void {
    const u = this.actor!;
    if (this.done) return;
    if (this.b.over || this.b.active !== u.id || !alive(u)) { if (this.b.active === u.id) this.b.active = undefined; this.finish(); return; }
    if (status(u, 'charm') || status(u, 'fury')) { void this.endWith(bestFacing(this.b, u)); return; }
    this.cur = { x: u.x, y: u.y };
    this.toMenu();
  }
  private async endWith(d: Dir): Promise<void> {
    const u = this.actor!;
    this.clearBoard(); this.mode = 'busy';
    await this.show(endTurn(this.b, u, d));
    this.finish();
  }
  private finish(): void { this.mode = 'busy'; this.actor = null; this.inspect = null; const g = this.goTurn; this.goTurn = null; g?.(); }

  // ---------------------------------------------------------------- setting out

  private async deploy(): Promise<void> {
    const d = this.s.deploy!, b = this.b;
    const ready = d.roster.filter((r) => !r.no);
    ready.sort((p, q) => Number(!!q.must) - Number(!!p.must));
    ready.slice(0, d.max).forEach((r, i) => { if (d.tiles[i]) this.place(r, ...d.tiles[i]); });
    this.mode = 'deploy';
    const mid = d.tiles.reduce((s, t) => [s[0] + t[0] / d.tiles.length, s[1] + t[1] / d.tiles.length], [0, 0]);
    this.board.stage.look(mid[0], mid[1]);
    this.board.overlay.set('move', d.tiles.map(([x, y]) => ({ x, y })));
    await new Promise<void>((go) => { this.goDeploy = go; });
    this.clearBoard();
    this.mode = 'busy';
    b.units.forEach((u) => { if (u.team === 0) u.ct = Math.min(95, 34 + ((u.base.sp * 7 + u.x * 13 + u.y * 5) % 40)); });
  }
  private place(r: Roster, x: number, y: number): void {
    r.unit = r.unit ?? r.make(x, y);
    r.unit.x = x; r.unit.y = y; r.unit.dir = this.s.deploy!.dir;
    if (!this.b.units.includes(r.unit)) this.b.units.push(r.unit);
    this.board.addUnit(r.unit);
  }
  private unplace(r: Roster): void { if (!r.unit) return; this.b.units = this.b.units.filter((u) => u !== r.unit); this.board.remove(r.unit.id); r.unit = undefined; }
  private deployClick(x: number, y: number): void {
    const d = this.s.deploy!;
    const here = d.roster.find((r) => r.unit && r.unit.x === x && r.unit.y === y);
    if (!d.tiles.some(([a, c]) => a === x && c === y)) { this.picked = null; return; }
    if (this.picked) {
      const p = this.picked;
      if (here && here !== p) { if (p.unit) { const { x: ox, y: oy } = p.unit; this.place(here, ox, oy); } else this.unplace(here); }
      if (!p.unit && d.roster.filter((r) => r.unit).length >= d.max) { this.app.sound.play('deny'); return; }
      this.place(p, x, y); this.picked = null; this.app.sound.play('ok');
    } else if (here) { this.picked = here; this.app.sound.play('ok'); }
  }

  // ---------------------------------------------------------------- input on the board

  update(dt: number): void { this.intro = Math.max(0, this.intro - dt); }

  private steer(ui: Gui): void {
    const { stage, overlay } = this.board, p = ui.p, m = this.b.map;
    if (ui.key('q')) stage.turn(-1);
    if (ui.key('e')) stage.turn(1);
    if (p.wheel && !ui.over) stage.zoomTo = Math.max(6, Math.min(17, stage.zoomTo * (p.wheel > 0 ? 1.1 : 0.91)));
    if (p.dragging && p.down && !ui.over) {
      const k = (stage.zoom / ui.H), c = Math.cos(stage.yaw), s = Math.sin(stage.yaw);
      const dx = -p.dragX * k, dy = (-p.dragY * k) / Math.sin(stage.pitch);
      stage.targetTo.x += dx * c + dy * s; stage.targetTo.z += -dx * s + dy * c;
      stage.targetTo.x = Math.max(0, Math.min(m.w, stage.targetTo.x)); stage.targetTo.z = Math.max(0, Math.min(m.h, stage.targetTo.z));
      stage.target.copy(stage.targetTo);
    }
    if (this.mode === 'busy' && this.b.over) { overlay.cursorAt = null; return; }
    const tile = !ui.over && p.x >= 0 ? stage.pick(p.x * ui.s, p.y * ui.s) : null;
    if (tile && (p.moved || p.pressed || p.released) && !p.dragging) this.cur = tile;
    if (['move', 'aim', 'deploy'].includes(this.mode)) {
      for (const [keys, vx, vy] of [[['ArrowUp', 'w'], 0.35, -1], [['ArrowDown', 's'], -0.35, 1], [['ArrowLeft', 'a'], -1, -0.35], [['ArrowRight', 'd'], 1, 0.35]] as const) {
        if (!ui.key(...keys)) continue;
        const c = this.cur ?? { x: m.w >> 1, y: m.h >> 1 };
        const o = stage.project(c.x, 0, c.y);
        let best = 0, bv = -Infinity;
        for (let d = 0; d < 4; d++) { const q = stage.project(c.x + DX[d], 0, c.y + DY[d]); const v = (q.x - o.x) * vx + (q.y - o.y) * vy; if (v > bv) { bv = v; best = d; } }
        const nx = c.x + DX[best], ny = c.y + DY[best];
        if (nx >= 0 && ny >= 0 && nx < m.w && ny < m.h) { this.cur = { x: nx, y: ny }; stage.look(nx, ny); this.app.sound.play('hover'); }
      }
    }
    overlay.cursorAt = this.mode === 'face' ? null : this.cur;
    const key = this.cur ? `${this.cur.x},${this.cur.y},${this.mode}` : '';
    const changed = key !== this.lastCur;
    this.lastCur = key;
    const click = p.released && !p.dragging && !ui.over && !!tile;
    const enter = () => ui.key('Enter', ' ', 'z');
    const u = this.actor;
    const over = this.cur ? unitAt(this.b, this.cur.x, this.cur.y) : undefined;

    if (this.mode === 'deploy') { if (this.cur && (click || enter())) this.deployClick(this.cur.x, this.cur.y); return; }
    if (this.mode === 'menu' || this.mode === 'move') {
      if (changed || p.moved) {
        const c = this.cur;
        if (u && c && this.reach?.tiles.includes(at(m, c.x, c.y)) && (c.x !== u.x || c.y !== u.y)) overlay.setPath([{ x: u.x, y: u.y }, ...pathTo(this.b, u, this.reach, c.x, c.y)]); else overlay.setPath([]);
      }
      if (click || (this.mode === 'move' && enter())) {
        const c = this.cur!;
        if (this.reach?.tiles.includes(at(m, c.x, c.y)) && !(over && over !== u)) { if (over === u) { if (this.mode === 'move') this.toMenu(); else this.inspect = this.inspect === u?.id ? null : u?.id ?? null; } else if (p.touch && click && this.touchAim !== key) { this.touchAim = key; } else void this.commitMove(c.x, c.y); } else if (over) { this.inspect = this.inspect === over.id ? null : over.id; this.app.sound.play('ok'); } else { this.inspect = null; if (this.mode === 'move') this.app.sound.play('deny'); }
      }
      return;
    }
    if (this.mode === 'aim') {
      if (changed) this.preview();
      if (click) { const twice = this.touchAim === key; this.touchAim = key; if (!p.touch || twice) { void this.commitAim(); } } else if (enter()) void this.commitAim();
      return;
    }
    if (this.mode === 'face' && u) {
      if (p.moved && !ui.over && !p.touch || (click && tile)) {
        const o = stage.project(u.x, this.board.at(u.x, u.y).y, u.y);
        let bv = -Infinity;
        for (let d = 0; d < 4; d++) { const q = stage.project(u.x + DX[d], this.board.at(u.x, u.y).y, u.y + DY[d]); const v = (q.x - o.x) * (p.x * ui.s - o.x) + (q.y - o.y) * (p.y * ui.s - o.y); if (v > bv) { bv = v; this.dir = d as Dir; } }
      }
      for (const [keys, vx, vy] of [[['ArrowUp', 'w'], 0.35, -1], [['ArrowDown', 's'], -0.35, 1], [['ArrowLeft', 'a'], -1, -0.35], [['ArrowRight', 'd'], 1, 0.35]] as const) if (ui.key(...keys)) {
        const o = stage.project(u.x, 0, u.y); let bv = -Infinity;
        for (let d = 0; d < 4; d++) { const q = stage.project(u.x + DX[d], 0, u.y + DY[d]); const v = (q.x - o.x) * vx + (q.y - o.y) * vy; if (v > bv) { bv = v; this.dir = d as Dir; } }
      }
      overlay.facing(u, this.dir);
      this.board.actors.get(u.id)?.fig.face(this.dir);
      if (click || enter()) { this.app.sound.play('ok'); void this.endWith(this.dir); }
      return;
    }
    if (click && over) this.inspect = this.inspect === over.id ? null : over.id;
  }

  private back(ui: Gui): void {
    if (!(ui.key('Escape', 'Backspace', 'x') || (ui.p.right && !ui.over))) return;
    const u = this.actor;
    if (this.confirmQuit) { this.confirmQuit = ''; return; }
    if (this.paused) { this.paused = false; return; }
    if (this.inspect) { this.inspect = null; return; }
    this.app.sound.play('back');
    if (this.mode === 'deploy' && this.picked) { this.picked = null; return; }
    if (this.mode === 'aim') { if (this.from === 'skills') { this.clearBoard(); this.mode = 'skills'; } else this.toMenu(); return; }
    if (this.mode === 'skills' || this.mode === 'move') { this.toMenu(); return; }
    if (this.mode === 'face' && u && !(u.moved && u.acted)) { this.board.actors.get(u.id)?.fig.face(u.dir); this.toMenu(); return; }
    if ((this.mode === 'menu' || this.mode === 'face') && u && canUndo(u)) { this.undo(); return; }
    this.paused = true;
  }
  private undo(): void { const u = this.actor!; undoMove(u); this.board.resync(); const a = this.board.actors.get(u.id); if (a) this.board.sync(a); this.board.stage.look(u.x, u.y); this.cur = { x: u.x, y: u.y }; this.toMenu(); }

  // ---------------------------------------------------------------- the screen

  draw(ui: Gui): void {
    const { b, board } = this;
    if (this.talk.busy) { board.draw(ui, {}); this.talk.draw(ui); return; }
    // While held, the keys belong to the pause menu and not to the battle behind it
    const kept = this.paused ? ui.keys.splice(0) : null;
    if (!kept) this.held = 0;
    if (!this.paused) this.back(ui);
    if (!this.paused && !this.inspectOpen()) this.steer(ui); else if (!this.paused && ui.p.released && !ui.over) this.inspect = null;
    if (ui.key('t')) this.toggleThreat();
    const fore = new Map<string, { text: string; sub?: string; bad: boolean; hp: number }>();
    if (this.mode === 'aim') for (const o of this.outs) {
      const s = o.st[0];
      fore.set(o.u.id, { bad: o.dmg > 0 || (!o.heal && !o.raise && this.aim!.who === 'foe'), hp: o.u.hp - o.dmg, text: o.raise ? 'Raise' : o.dmg ? `${o.dmg}${o.ko ? '  KO' : ''}` : o.heal ? `+${Math.min(o.heal, o.u.base.hp - o.u.hp)}` : s ? `${s.id[0].toUpperCase()}${s.id.slice(1)}` : '', sub: o.hit < 100 ? `${o.hit}%` : s && !o.dmg ? `${s.chance}%` : undefined });
    }
    const hoverId = this.hoverSlot || (this.cur ? unitAt(b, this.cur.x, this.cur.y)?.id : undefined);
    board.draw(ui, { active: b.active, hover: hoverId, foretell: fore });
    this.order(ui);
    this.corner(ui);
    const H = ui.H, W = ui.W, u = this.actor;
    const shown = u ?? undefined;
    const cardH = 122, cardW = Math.min(300, W * 0.31);
    if (shown && this.mode !== 'deploy') unitCard(ui, shown, { x: 10, y: H - cardH - 10, w: cardW, h: cardH }, { id: 'card-me' });
    // Whoever is under the cursor, or being aimed at
    const t = this.mode === 'aim' ? this.main?.u : hoverId && hoverId !== shown?.id ? b.units.find((q) => q.id === hoverId && !q.gone) : undefined;
    if (t && t !== shown) unitCard(ui, t, { x: W - cardW - 10, y: H - cardH - 10, w: cardW, h: cardH }, { id: 'card-you', flip: true, after: this.mode === 'aim' && this.main && this.main.u === t && this.main.dmg ? t.hp - this.main.dmg : undefined });
    if (this.mode === 'menu' && u) this.commands(ui, u, 18 + cardW, H);
    if (this.mode === 'move') this.tipLine(ui, 'Choose where to go', true);
    if (this.mode === 'skills' && u) this.skills(ui, u, 18 + cardW, H);
    if (this.mode === 'aim' && u && this.aim) this.aiming(ui, u, this.aim, W, H, cardH);
    if (this.mode === 'face') { this.tipLine(ui, ui.p.touch ? 'Tap the way to face' : 'Choose a facing', !(u?.moved && u.acted)); }
    if (this.mode === 'deploy') this.deployPanel(ui);
    if (this.inspectOpen()) { const q = b.units.find((z) => z.id === this.inspect); if (q) { const w = Math.min(520, W - 30), h = Math.min(430, H - 40); sheet(ui, q, { x: (W - w) / 2, y: (H - h) / 2, w, h }); if (ui.button('sheet-x', { x: (W + w) / 2 - 42, y: (H - h) / 2 + 12, w: 28, h: 26 }, '×', { size: 18 })) this.inspect = null; if (ui.key('Enter', ' ')) this.inspect = null; } }
    this.hints(ui);
    if (this.intro > 0) this.title(ui);
    if (kept) ui.keys.push(...kept);
    if (this.paused) this.pause(ui);
  }
  private inspectOpen(): boolean { return !!this.inspect; }

  private title(ui: Gui): void {
    const g = ui.g, a = Math.min(1, this.intro * 1.6) * Math.min(1, (2.6 - this.intro) * 3), y = ui.H * 0.36;
    g.save(); g.globalAlpha = Math.max(0, a);
    const f = g.createLinearGradient(0, 0, ui.W, 0); f.addColorStop(0, 'rgba(12,12,26,0)'); f.addColorStop(0.3, 'rgba(12,12,26,0.88)'); f.addColorStop(0.7, 'rgba(12,12,26,0.88)'); f.addColorStop(1, 'rgba(12,12,26,0)');
    g.fillStyle = f; g.fillRect(0, y - 58, ui.W, 118); ui.rule(ui.W * 0.15, y - 58, ui.W * 0.7); ui.rule(ui.W * 0.15, y + 59, ui.W * 0.7);
    ui.text(this.s.title, ui.W / 2, y + 4, { size: 50, font: 'title', align: 'center', color: '#fbe9bd' });
    ui.text(goalText(this.b.goal, this.b), ui.W / 2, y + 36, { size: 19, font: 'serif', italic: true, align: 'center', color: '#d9cfb4' });
    g.restore();
  }

  private order(ui: Gui): void {
    const { b } = this;
    this.hoverSlot = '';
    if (this.mode === 'deploy' || b.over) return;
    const u = this.actor;
    const plan = this.mode === 'aim' && this.aim && u ? { ability: this.aim.id, spend: u.moved ? 100 : 80 } : undefined;
    const n = Math.max(5, Math.min(12, Math.floor((ui.W - 420) / 44)));
    const slots = timeline(b, n, plan);
    let x = 12;
    const planned = plan && chargeOf(u!, this.aim!) ? slots.findIndex((s, i) => i > 0 && s.kind === 'cast' && s.id === u!.id) : -1;
    slots.forEach((s, i) => {
      const q = b.units.find((z) => z.id === s.id);
      if (!q) return;
      const big = i === 0 && b.active === s.id;
      const w = big ? 48 : 37, h = big ? 57 : 44, r: Rect = { x, y: 10, w, h };
      const z = ui.zone(`ord${i}`, r);
      face(ui, q, r, i === planned ? '#fff0b0' : TEAM[q.team].edge, s.kind === 'cast' ? 0.45 : 0);
      if (s.kind === 'cast') { const g = ui.g; g.beginPath(); g.arc(x + w / 2, 10 + h / 2, 11, 0, 7); g.fillStyle = castColor(s.ability!); g.fill(); g.lineWidth = 1.4; g.strokeStyle = '#1b1220'; g.stroke(); icon(g, ability(s.ability!).song ? 'song' : 'clock', x + w / 2, 10 + h / 2, 7); if (i === planned) { ui.g.globalAlpha = 0.5 + 0.5 * Math.sin(ui.time * 7); ui.g.lineWidth = 3; ui.g.strokeStyle = '#fff0b0'; ui.round(r, 3); ui.g.stroke(); ui.g.globalAlpha = 1; } }
      if (z.hot) { this.hoverSlot = s.id; const a = this.board.actors.get(s.id); if (a) this.board.overlay.cursorAt = { x: Math.round(a.x), y: Math.round(a.y) }; ui.text(s.kind === 'cast' ? `${ability(s.ability!).name} (${q.name})` : q.name, x, 10 + h + 16, { size: 14, weight: 700, stroke: '#1b1220' }); }
      if (z.click) this.inspect = s.id;
      x += w + (i === 0 ? 10 : 5);
    });
  }

  private corner(ui: Gui): void {
    const { b } = this, W = ui.W;
    const bs = 32;
    let x = W - 12 - bs;
    const btn = (id: string, ic: string, tip: string): boolean => {
      const r = { x, y: 10, w: bs, h: bs }; x -= bs + 6;
      const hit = ui.button(id, r, '', { size: 12 });
      icon(ui.g, ic, r.x + bs / 2, r.y + bs / 2, 9);
      if (ui.zone(`${id}t`, { x: -1, y: -1, w: 0, h: 0 }).hot) ui.text(tip, 0, 0);
      return hit;
    };
    if (btn('c-menu', 'gear', 'Menu')) this.paused = true;
    if (btn('c-r', 'turnR', 'Turn')) this.board.stage.turn(1);
    if (btn('c-l', 'turnL', 'Turn')) this.board.stage.turn(-1);
    if (btn('c-t', 'eye', 'Danger')) this.toggleThreat();
    const sp = this.app.rush;
    if (ui.button('c-s', { x: x - 10, y: 10, w: bs + 10, h: bs }, `${sp}×`, { size: 15, on: sp > 1 })) { this.app.rush = sp === 1 ? 2 : sp === 2 ? 3 : 1; this.app.settings.speed = this.app.rush; this.app.applySettings(); }
    const g1 = goalText(b.goal, b), rn = `Round ${round(b)}${b.goal.t === 'hold' ? ` of ${b.goal.rounds}` : ''}`;
    ui.text(rn, W - 14, 60, { size: 14, weight: 700, align: 'right', color: INK.gold, stroke: '#1b1220' });
    ui.text(g1, W - 14, 78, { size: 15, weight: 700, align: 'right', stroke: '#1b1220' });
    if (b.clause) {
      const c = b.clause; const lost = (c.t === 'nofall' && b.fell.length > 0) || (c.t === 'rounds' && round(b) > c.n) || (c.t === 'keep' && c.ids.some((i) => b.fell.includes(i))); const met = !lost && (c.t === 'chests' || c.t === 'fell') && clauseMet(b);
      ui.text(`Clause: ${clauseText(c, b)}${met ? ' (met)' : lost ? ' (lost)' : ''}`, W - 14, 95, { size: 13.5, align: 'right', color: lost ? '#a99' : met ? INK.good : '#d9cfb4', stroke: '#1b1220' });
    }
  }
  private toggleThreat(): void {
    this.threat = !this.threat;
    const { b } = this;
    if (!this.threat) { this.marks(); return; }
    const on = new Set<number>();
    const atk = ability('attack');
    for (const f of b.units) {
      if (!alive(f) || f.aloft || !(f.team === 1 || f.team === 3)) continue;
      for (const i of moveTiles(b, f).tiles) { const x = i % b.map.w, y = (i / b.map.w) | 0; for (let ty = Math.max(0, y - 9); ty < Math.min(b.map.h, y + 10); ty++) for (let tx = Math.max(0, x - 9); tx < Math.min(b.map.w, x + 10); tx++) { const k = ty * b.map.w + tx; if (!on.has(k) && reaches(b, f, atk, x, y, tx, ty)) on.add(k); } }
    }
    this.board.overlay.set('danger', [...on].map((i) => ({ x: i % b.map.w, y: (i / b.map.w) | 0 })));
  }

  private commands(ui: Gui, u: Unit, x: number, H: number): void {
    const sets = skillSets(u), dz = status(u, 'daze');
    const rows: { label: string; right?: string; off?: boolean; icon: (g: Gui['g'], x: number, y: number, s: number) => void; act: () => void }[] = [];
    const ic = (id: string) => (g: Gui['g'], a: number, c: number, s: number) => icon(g, id, a, c, s);
    if (canUndo(u)) rows.push({ label: 'Take it back', icon: ic('turnL'), act: () => this.undo() });
    else rows.push({ label: 'Move', off: u.moved || moveOf(u) === 0, right: u.moved ? 'done' : moveOf(u) === 0 ? 'rooted' : '', icon: ic('move'), act: () => { this.mode = 'move'; this.cur = { x: u.x, y: u.y }; } });
    rows.push({ label: 'Attack', off: u.acted || dz, right: u.acted ? 'done' : dz ? 'dazed' : '', icon: ic(ITEMS[u.eq.weapon ?? '']?.kind as string ?? 'fist'), act: () => this.startAim(ability('attack'), 'menu') });
    sets.forEach((s, i) => rows.push({ label: s.name, off: u.acted || dz, icon: ic(s.job === 'apothecary' ? 'use' : 'book'), act: () => { this.set = i; this.mode = 'skills'; this.clearBoard(); ui.setFocus('sk', 0); } }));
    rows.push({ label: u.acted || u.moved ? 'End turn' : 'Wait', icon: ic('wait'), act: () => this.toFace() });
    const h = rows.length * 31 + 18, w = 176;
    ui.panel('cmds', { x, y: H - h - 10, w, h }, { plain: true });
    const i = ui.list('cmd', { x: x + 9, y: H - h, w: w - 18, h: h - 14 }, rows, { row: 31 });
    if (i >= 0) rows[i].act();
  }
  private skills(ui: Gui, u: Unit, x: number, H: number): void {
    const s = skillSets(u)[this.set];
    if (!s) { this.toMenu(); return; }
    const list = s.skills.map(ability);
    const rows = list.map((a) => {
      const why = blockedBy(this.b, u, a);
      return { label: a.name, off: !!why, right: a.item && u.team === 0 ? `×${this.b.bag[a.item] ?? 0}` : a.mp ? `${mpCost(u, a)} MP` : a.marks ? `${a.marks} m` : a.charge ? `ct ${chargeOf(u, a)}` : '' };
    });
    const h = Math.min(H - 150, rows.length * 29 + 56), w = 252;
    ui.panel('skills', { x, y: H - h - 10, w, h });
    ui.text(s.name, x + 18, H - h + 16, { size: 21, font: 'title', color: INK.gold });
    ui.rule(x + 14, H - h + 24, w - 28);
    let foc = ui.focused('sk');
    const i = ui.list('sk', { x: x + 11, y: H - h + 30, w: w - 24, h: h - 46 }, rows, { row: 29, size: 16.5, onHover: (k) => { foc = k; } });
    const a = list[foc];
    if (a && (a !== this.peek || this.skillAt !== foc)) {
      this.peek = a; this.skillAt = foc;
      const m = this.b.map, tiles: { x: number; y: number }[] = [];
      for (let ty = 0; ty < m.h; ty++) for (let tx = 0; tx < m.w; tx++) if (reaches(this.b, u, a, u.x, u.y, tx, ty)) tiles.push({ x: tx, y: ty });
      this.board.overlay.set('range', tiles);
    }
    if (a) {
      const why = blockedBy(this.b, u, a);
      const tw = Math.min(330, ui.W - x - w - 20), lines = ui.wrap(a.desc, tw - 32, 15.5), th = 66 + lines.length * 19 + (why ? 18 : 0);
      if (tw > 180) {
        ui.panel('skilltip', { x: x + w + 8, y: H - th - 10, w: tw, h: th }, { plain: true });
        ui.text(a.name, x + w + 24, H - th + 16, { size: 18, weight: 800, color: '#fff3d8' });
        let y = H - th + 36; for (const l of lines) { ui.text(l, x + w + 24, y, { size: 15.5 }); y += 19; }
        ui.text(abilityFoot(a, u), x + w + 24, y + 2, { size: 13.5, color: INK.dim, max: tw - 34 });
        if (why) ui.text(why, x + w + 24, y + 20, { size: 14, weight: 700, color: INK.bad });
      }
    }
    if (i >= 0) this.startAim(list[i], 'skills');
  }
  private aiming(ui: Gui, u: Unit, a: Ability, W: number, H: number, cardH: number): void {
    const c = this.cur, ok = !!c && validAim(this.b, u, a, u.x, u.y, c.x, c.y);
    let timing = '', warn = '';
    const ct = chargeOf(u, a);
    if (ct) {
      const sl = timeline(this.b, 14, { ability: a.id, spend: u.moved ? 100 : 80 });
      const k = sl.findIndex((s, i) => i > 0 && s.kind === 'cast' && s.id === u.id);
      const t = this.main?.u, before = k < 0 ? [] : sl.slice(1, k).filter((s) => s.kind === 'unit');
      const names = [...new Set(before.map((s) => this.b.units.find((q) => q.id === s.id)?.name.split(' ')[0]))];
      timing = names.length ? `Goes off after ${names.slice(0, 4).join(', ')}${names.length > 4 ? ' and others' : ''}` : 'Goes off before anyone else acts';
      if (t && t !== u && hostile(u, t) && before.some((s) => s.id === t.id) && !a.song) warn = a.area?.shape === 'diamond' ? `${t.name.split(' ')[0]} acts first, and it will follow them` : `${t.name.split(' ')[0]} acts first and may step away`;
    }
    const pals = this.outs.filter((o) => o.dmg && !hostile(u, o.u));
    if (pals.length && a.who === 'foe') warn = `Also hits ${pals.map((o) => (o.u === u ? 'you' : o.u.name.split(' ')[0])).slice(0, 2).join(' and ')}`;
    const w = 304, h = 168, r = { x: W - w - 10, y: H - cardH - h - 16, w, h };
    forecast(ui, a, u, this.outs, this.main, r, timing, warn);
    if (ui.button('aim-go', { x: r.x + w - 118, y: r.y - 38, w: 118, h: 32 }, a.who === 'foe' ? 'Do it' : 'Do it', { primary: true, off: !ok })) void this.commitAim();
    if (ui.button('aim-no', { x: r.x + w - 118 - 92, y: r.y - 38, w: 86, h: 32 }, 'Back')) { ui.keys.push('Escape'); this.back(ui); }
  }
  private tipLine(ui: Gui, s: string, back: boolean): void {
    const w = ui.measure(s, 17) + (back ? 140 : 50), x = ui.W / 2 - w / 2, y = ui.H - 56;
    ui.panel('tipline', { x, y, w, h: 42 }, { plain: true });
    ui.text(s, x + 20, y + 27, { size: 17 });
    if (back && ui.button('tl-back', { x: x + w - 86, y: y + 8, w: 72, h: 26 }, 'Back', { size: 15 })) { ui.keys.push('Escape'); this.back(ui); }
  }
  private deployPanel(ui: Gui): void {
    const d = this.s.deploy!, n = d.roster.filter((r) => r.unit).length;
    const w = 268, rowH = 38, h = Math.min(ui.H - 130, d.roster.length * rowH + 112), x = 12, y = ui.H - h - 12;
    ui.panel('dep', { x, y, w, h }, { title: 'Who goes?' });
    ui.text(`${n} of ${d.max}`, x + w - 18, y + 28, { size: 15, align: 'right', color: INK.dim });
    const rows = d.roster.map((r) => ({ label: r.name, sub: r.no ?? (r.must ? 'Must come' : r.unit ? 'Deployed' : 'Resting'), off: !!r.no, mark: !!r.unit, color: this.picked === r ? INK.gold : undefined }));
    const i = ui.list('dep', { x: x + 12, y: y + 46, w: w - 26, h: h - 104 }, rows, { row: rowH, size: 16, keys: false });
    if (i >= 0) {
      const r = d.roster[i];
      if (r.unit && !r.must) { this.unplace(r); this.picked = null; } else if (!r.unit) {
        const free = d.tiles.find(([a, c]) => !d.roster.some((q) => q.unit && q.unit.x === a && q.unit.y === c));
        if (n < d.max && free) this.place(r, ...free); else { this.app.sound.play('deny'); }
      }
    }
    if (ui.button('dep-go', { x: x + 16, y: y + h - 50, w: w - 32, h: 36 }, 'Begin', { primary: true, off: !n, keys: ['Enter'] })) { const g = this.goDeploy; this.goDeploy = null; g?.(); }
    const c = this.b.clause;
    const tw = 330, th = c ? 118 : 88, tx = ui.W - tw - 12, ty = ui.H - th - 12;
    ui.panel('brief', { x: tx, y: ty, w: tw, h: th }, { title: this.s.title });
    ui.text(goalText(this.b.goal, this.b), tx + 18, ty + 60, { size: 16.5, weight: 700, max: tw - 36 });
    if (c) { ui.text(`Clause: ${clauseText(c, this.b)}`, tx + 18, ty + 81, { size: 15, color: INK.gold, max: tw - 36 }); ui.text('Meet it and the pay goes up by half.', tx + 18, ty + 100, { size: 13.5, color: INK.dim }); }
    this.tip(ui, this.picked ? `Choose a blue tile for ${this.picked.name}` : 'Pick a soldier, then a blue tile, to move them');
  }
  private tip(ui: Gui, s: string): void { ui.text(s, ui.W / 2, 30, { size: 16, align: 'center', weight: 700, stroke: '#1b1220' }); }

  private hints(ui: Gui): void {
    if (!this.s.hints || !this.app.settings.hints || this.paused || this.intro > 0 || this.inspect) return;
    if (this.hint && !HINTS.find((h) => h.id === this.hint!.id)!.when(this)) { this.close(); }
    if (!this.hint) { const h = HINTS.find((q) => !this.seen.has(q.id) && q.when(this)); if (h) this.hint = { id: h.id, text: h.text }; }
    if (!this.hint) return;
    const w = 316, ls = ui.wrap(this.hint.text, w - 34, 15.5), h = ls.length * 19 + 50, x = 12, y = 84;
    ui.panel('hint', { x, y, w, h }, { plain: true, alpha: 0.92 });
    ls.forEach((l, i) => ui.text(l, x + 17, y + 26 + i * 19, { size: 15.5 }));
    if (ui.button('hint-ok', { x: x + w - 84, y: y + h - 34, w: 70, h: 24 }, 'Got it', { size: 14 })) this.close();
  }
  private close(): void { if (this.hint) { this.seen.add(this.hint.id); this.app.store.set('crownfall.hints', JSON.stringify([...this.seen])); this.hint = null; } }

  private pause(ui: Gui): void {
    ui.g.fillStyle = 'rgba(8,8,18,0.6)'; ui.g.fillRect(0, 0, ui.W, ui.H);
    ui.block('pause-all', { x: 0, y: 0, w: ui.W, h: ui.H });
    if (ui.key('Escape', 'Backspace', 'x')) { this.paused = false; this.confirmQuit = ''; return; }
    if (ui.key('ArrowDown', 's')) { this.held = (this.held + 1) % 4; this.confirmQuit = ''; }
    if (ui.key('ArrowUp', 'w')) { this.held = (this.held + 3) % 4; this.confirmQuit = ''; }
    const w = 340, h = 366, x = (ui.W - w) / 2, y = (ui.H - h) / 2;
    ui.panel('pause', { x, y, w, h }, { title: 'Held' });
    const s = this.app.settings;
    ui.text('Music', x + 24, y + 70, { size: 16 }); const m = ui.slider('s-m', { x: x + 120, y: y + 58, w: 180, h: 14 }, s.music);
    ui.text('Sounds', x + 24, y + 100, { size: 16 }); const f = ui.slider('s-f', { x: x + 120, y: y + 88, w: 180, h: 14 }, s.sfx);
    if (m !== s.music || f !== s.sfx) { s.music = m; s.sfx = f; this.app.applySettings(); }
    const b = (i: number, t: string, o: Parameters<Gui['button']>[3] = {}) => ui.button(`pz${i}`, { x: x + 24, y: y + 122 + i * 40, w: w - 48, h: 34 }, t, { primary: i === this.held, keys: i === this.held ? ['Enter', ' ', 'z'] : undefined, ...o });
    if (b(0, 'Carry on')) this.paused = false;
    if (b(1, `Hints: ${s.hints ? 'on' : 'off'}`)) { s.hints = !s.hints; this.app.applySettings(); }
    if (b(2, this.confirmQuit === 'retry' ? 'Really start again?' : 'Start the battle again', { off: !this.s.onRetry })) { if (this.confirmQuit === 'retry') { this.paused = false; this.s.onRetry?.(); } else this.confirmQuit = 'retry'; }
    if (this.s.flee && b(3, this.confirmQuit === 'flee' ? 'Really leave the field?' : 'Leave the field')) { if (this.confirmQuit === 'flee') { this.paused = false; this.done = true; this.s.onQuit?.(); } else this.confirmQuit = 'flee'; }
    if (!this.s.flee && b(3, 'Save and leave')) { this.paused = false; this.done = true; this.s.onQuit?.(); }
    ui.text(JOBS[this.actor?.job ?? 'recruit'] ? 'Q and E turn the view. T shows where foes can strike.' : '', x + w / 2, y + 304, { size: 13.5, color: INK.dim, align: 'center' });
    ui.text('Wheel zooms, drag looks around, F or Shift hurries.', x + w / 2, y + 322, { size: 13.5, color: INK.dim, align: 'center' });
  }
}
