// Joins the title, the walking about, the menu and the saves.
import type { App } from './app';
import { Field } from './field';
import { Menu } from './menu';
import { loadPrefs, mend, newState, load, type State } from './state';
import { STORY, goal, letters, opening, resume } from './story';
import { Title } from './title';

export class Game {
  field: Field | null = null; title: Title | null = null;
  constructor(public a: App) { loadPrefs(); }
  async start() { for (;;) { const t = new Title(this.a); this.title = t; this.a.set(t); this.a.dark = 1; void this.a.fade(0, 0.8); await this.a.until(() => t.pick !== null); this.a.snd.play('ok'); await this.a.fade(1, 0.5); const p = t.pick!; this.title = null; if (p.kind === 'new') { const s = newState(p.diff); await this.play(s, true); } else await this.play(p.s, false); } }
  /** One sitting. Ends when somebody goes back to the title. */
  async play(s: State, fresh: boolean): Promise<void> {
    mend(s); const { a } = this, g = new Field(a, s, STORY); this.field = g; let over = false, again: State | null = null;
    g.onMenu = () => { a.snd.play('turn'); const m = new Menu(a, s, goal(s), letters(s)); a.push(m); void a.until(() => m.closed).then(async () => { a.pop(m); if (m.quit) { await a.fade(1, 0.4); over = true; } }); };
    g.onLose = () => { again = load('auto'); over = true; };
    g.load(s.place, s.x, s.y, s.dir); g.card = 0; a.set(g);
    if (fresh) { g.busy++; await opening(g); g.busy--; } else { await a.fade(0, 0.5); g.run(() => resume(g)); }
    await a.until(() => over); this.field = null; if (again) return this.play(again, false);
  }
}
