import { buildMap, mapSpec, type Sky } from '../data/maps';
import { COLORS, type Faction, type FoeSpec } from '../data/people';
import { companion, CAST } from '../data/story/cast';
import { flow, parse, type Beat, type Deed, type Flags } from '../data/story/script';
import type { Anim } from '../render/figure';
import type { Equipment, Look } from '../sim/types';
import type { Gui } from '../ui/gui';
import { TEAM } from '../ui/panels';
import { Talk, type Speaker } from '../ui/talk';
import type { App, Screen } from './app';
import type { Actor } from './board';

/** What scenes may read and change outside themselves. */
export interface World { flags: Flags; deed: (d: Deed) => string | undefined }
interface Part { name: string; look: Look; job: string; eq: Equipment; color?: string }

/** Reads stage directions and makes them happen, in a scene of its own or in the middle of a battle. */
export class Stagehand {
  picks: Record<string, number> = {};
  private begun = false;
  constructor(private app: App, private talk: Talk, private foes: FoeSpec[] = [], private worn: (id: string) => Equipment | undefined = () => undefined, private world: World = { flags: {}, deed: () => undefined }) {}
  private get board() { return this.app.board; }

  private part(id: string): Part {
    const u = this.board.battle?.units.find((q) => q.id === id);
    if (u) return { name: u.name, look: u.look, job: u.job, eq: u.eq, color: u.team === 1 ? TEAM[1].edge : undefined };
    const f = this.foes.find((q) => q.id === id), c = CAST[id];
    if (f && !c) { const col = COLORS[f.f ?? 'brigand']; return { name: f.name ?? id, job: f.job ?? 'recruit', eq: f.eq ?? {}, look: { body: 'human', skin: '#e8b890', hair: '#4a2f1f', style: 'short', c1: col.c1, c2: col.c2, c3: col.c3, ...f.look } }; }
    if (!c) throw new Error(`No one called ${id}`);
    const eq = this.worn(id) ?? f?.eq ?? companion(id, 1).eq;
    return { name: c.short, look: c.look, job: c.job, eq };
  }
  speaker(id: string): Speaker { const p = this.part(id); return { name: p.name, look: p.look, job: p.job, color: p.color }; }

  private async wait(s: number): Promise<void> { if (!this.talk.skipping) await this.app.wait(s); }
  private actor(id: string): Actor | undefined { return this.board.actors.get(id); }

  async run(src: string, stop: () => boolean = () => false): Promise<void> {
    this.begun = false;
    for (const b of flow(parse(src), this.world.flags)) { if (stop()) return; await this.beat(b); }
    this.talk.skipping = false;
  }
  private async beat(b: Beat): Promise<void> {
    const { board, app } = this, skip = this.talk.skipping;
    const a = 'who' in b ? this.actor(b.who) : undefined;
    switch (b.t) {
      case 'say': {
        this.begun = true;
        if (skip) break;
        if (a && !a.hidden) { if (board.battle) board.stage.look(a.x, a.y); a.fig.play('point'); }
        await this.talk.say(this.speaker(b.who), b.text, b.mood);
        break;
      }
      case 'tell': this.begun = true; await this.talk.say(null, b.text); break;
      case 'map': {
        const s = mapSpec(b.id);
        await app.cut(() => {
          board.setMap(buildMap(s), (b.sky as Sky) ?? s.sky, b.f ? COLORS[b.f as Faction] : undefined);
          board.stage.dark = 0; board.stage.yaw = board.stage.yawTo = Math.PI / 4; board.stage.zoom = board.stage.zoomTo = 9; this.begun = false;
        });
        break;
      }
      case 'put': {
        const p = this.part(b.who), n = board.spawn(b.who, p.name, p.look, p.job, p.eq, 0, b.x, b.y, b.dir);
        if (this.begun && !skip) { let t = 0; while (t < 0.22) { n.fig.root.scale.setScalar(Math.max(0.01, (n.fig.scale * t) / 0.22)); await app.wait(0); t += board.tick; } n.fig.root.scale.setScalar(n.fig.scale); }
        break;
      }
      case 'walk': {
        if (!a) break;
        // Fill in the steps between corners
        const path: { x: number; y: number }[] = []; let { x, y } = { x: Math.round(a.x), y: Math.round(a.y) };
        for (const [tx, ty] of b.path) while (x !== tx || y !== ty) { if (x !== tx) x += Math.sign(tx - x); else y += Math.sign(ty - y); path.push({ x, y }); }
        if (skip) { const e = path[path.length - 1]; if (e) { a.x = e.x; a.y = e.y; a.h = board.at(e.x, e.y).y; } break; }
        const go = board.walk(a, path, 0.7);
        if (!b.bg) await go;
        break;
      }
      case 'face': {
        if (!a) break;
        const o = b.at ? this.actor(b.at) : undefined;
        if (o) { const dx = o.x - a.x, dy = o.y - a.y; a.fig.face(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 1) : dy > 0 ? 0 : 2); } else if (b.dir !== undefined) a.fig.face(b.dir);
        await this.wait(0.12);
        break;
      }
      case 'anim': if (a) { if (b.hold) { a.fig.hold = b.anim as Anim; a.fig.anim = b.anim as Anim; } else a.fig.play(b.anim as Anim); await this.wait(0.25); } break;
      case 'fall': if (a) { a.fig.down = true; app.sound.play('fall'); await this.wait(0.7); } break;
      case 'gone': if (a) { let t = 0; while (!skip && t < 0.25) { a.fig.root.scale.setScalar(Math.max(0.01, a.fig.scale * (1 - t / 0.25))); await app.wait(0); t += board.tick; } board.remove(b.who); } break;
      case 'look': {
        const s = board.stage; const snap = !this.begun && !board.battle;
        s.look(b.x, b.y, snap); if (b.zoom) { s.zoomTo = b.zoom; if (snap) s.zoom = b.zoom; }
        await this.wait(snap ? 0.35 : 0.3);
        break;
      }
      case 'wait': await this.wait(b.s); break;
      case 'music': app.sound.music(b.id); break;
      case 'sfx': if (!skip) app.sound.play(b.id); break;
      case 'fx': { if (skip) break; const to = board.at(b.x, b.y), from = b.fx !== undefined ? board.at(b.fx, b.fy!) : to; await this.wait(board.fx.play(b.id, from, to, []) || 0.1); break; }
      case 'shake': if (!skip) board.stage.shake = b.n; break;
      case 'flash': if (!skip) board.stage.flash = 1; break;
      case 'turn': board.stage.turn(b.n); await this.wait(0.4); break;
      case 'dark': { if (skip) { board.stage.dark = b.on ? 1 : 0; break; } for (let t = 0; t < 1; t += board.tick * 1.2) { board.stage.dark = b.on ? t : 1 - t; await app.wait(0); } board.stage.dark = b.on ? 1 : 0; break; }
      case 'choice': this.talk.skipping = false; this.world.flags[b.key] = this.picks[b.key] = await this.talk.choose(b.opts, b.ask ?? (b.key === 'crown' ? 'Who gets the crown?' : undefined)); break;
      case 'if': case 'else': case 'end': break;
      default: { const s = this.world.deed(b); if (s) { board.toast(s); app.sound.play('win_small'); await app.wait(1.3); } }
    }
  }
}

/** A scene between battles. */
export class Scene implements Screen {
  talk = new Talk();
  hand: Stagehand;
  private gone = false;
  constructor(private app: App, src: string, foes: FoeSpec[], worn: (id: string) => Equipment | undefined, world: World | undefined, done: (picks: Record<string, number>) => void) {
    this.talk.tick = (hz) => app.sound.play(hz ? 'voice' : 'type', 0, hz);
    this.hand = new Stagehand(app, this.talk, foes, worn, world);
    void this.hand.run(src, () => this.gone).then(() => { if (!this.gone) done(this.hand.picks); });
  }
  leave(): void { this.gone = true; }
  enter(): void { this.app.board.stage.setShift(0, 0.07); }
  update(): void { /* the script drives itself */ }
  draw(ui: Gui): void {
    this.app.board.draw(ui, {});
    if (this.talk.busy) this.talk.draw(ui);
    else if (ui.button('talk-skip', { x: ui.W - 92, y: 14, w: 78, h: 28 }, 'Skip', { size: 14 })) this.talk.skipping = true;
  }
}
