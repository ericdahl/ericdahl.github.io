import type { Stage } from '../render/stage';
import { Gui } from '../ui/gui';
import type { Ctx } from '../render/canvas';
import { Board } from './board';
import type { Sound } from '../audio/sound';

export interface Screen { update(dt: number): void; draw(ui: Gui): void; leave?(): void; /** Called once it is the screen, to set the camera. */ enter?(): void; /** Covers everything, so the 3D scene need not be drawn. */ flat?: boolean }
export interface Settings { music: number; sfx: number; speed: number; crisp: boolean; hints: boolean; shake: boolean }
export const DEFAULTS: Settings = { music: 0.6, sfx: 0.8, speed: 1, crisp: false, hints: true, shake: true };
export interface Store { get(k: string): string | null; set(k: string, v: string): boolean; del(k: string): void }

/** Owns the frame, the clock that scripted things wait on, and whichever screen is up. */
export class App {
  ui = new Gui();
  board: Board;
  screen: Screen | null = null;
  settings: Settings;
  /** Hurry along: held key, or a chosen battle speed. */
  hurry = false;
  rush = 1;
  private waits: { t: number; go: () => void }[] = [];
  private shade = 1;
  private shadeTo = 0;
  time = 0;

  constructor(renderer: ConstructorParameters<typeof Stage>[0], public sound: Sound, public store: Store) {
    let s: Partial<Settings> = {};
    try { s = JSON.parse(store.get('crownfall.settings') ?? '{}') as Partial<Settings>; } catch { /* keep the defaults */ }
    this.settings = { ...DEFAULTS, ...s };
    this.board = new Board(renderer, (t) => this.wait(t), (id, x) => this.sound.play(id, x));
    this.ui.sound = (id) => this.sound.play(id);
    this.applySettings();
  }
  applySettings(): void { this.sound.volumes(this.settings.music, this.settings.sfx); this.store.set('crownfall.settings', JSON.stringify(this.settings)); }
  get speed() { return this.rush * (this.hurry ? 3 : 1); }

  /** Resolves after `s` seconds of game time; zero means next frame. */
  wait(s: number): Promise<void> { return new Promise((go) => this.waits.push({ t: s, go })); }

  show(s: Screen): void { this.screen?.leave?.(); this.board.stage.shift = { x: 0, y: 0 }; this.board.stage.dark = 0; this.board.stage.pitch = 0.66; this.screen = s; s.enter?.(); }
  /** Darken, swap, and lighten again. */
  async cut(f: () => void | Promise<void>): Promise<void> {
    this.shadeTo = 1;
    while (this.shade < 0.99) await this.wait(0);
    await f();
    await this.wait(0);
    this.shadeTo = 0;
  }

  frame(dt: number, g: Ctx, w: number, h: number): void {
    dt = Math.min(dt, 0.1);
    this.time += dt;
    const d = dt * this.speed;
    this.board.tick = d;
    const due = this.waits; this.waits = [];
    for (const q of due) { q.t -= d; if (q.t <= 0) q.go(); else this.waits.push(q); }
    this.shade += Math.max(-dt * 3.2, Math.min(dt * 3.8, this.shadeTo - this.shade));
    this.board.stage.fade = this.shade;
    if (!this.settings.shake) this.board.stage.shake = 0;
    this.board.update(d);
    this.ui.begin(g, w, h, dt);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    const k = (g.canvas.width / w) * this.ui.s;
    g.setTransform(k, 0, 0, k, 0, 0);
    this.screen?.update(d);
    g.save();
    this.screen?.draw(this.ui);
    g.restore();
    if (this.shade > 0.01) { g.fillStyle = `rgba(8,7,16,${this.shade})`; g.fillRect(0, 0, this.ui.W, this.ui.H); }
    this.ui.end();
    this.sound.update(dt);
  }
}
