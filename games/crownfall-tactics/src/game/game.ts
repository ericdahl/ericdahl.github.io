import { CHAPTERS, ENDINGS, EPILOGUE, STORY, type Cue, type Encounter } from '../data/story';
import { talkFor, type FireTalk } from '../data/story/talks';
import { HUNTS, SITES, node, type Hunt } from '../data/world';
import { mapSpec } from '../data/maps';
import { toUnit } from '../sim/units';
import type { Battle, Dir, Ev } from '../sim/types';
import type { Gui } from '../ui/gui';
import type { App, Screen } from './app';
import { Camp } from './camp';
import { DIFFS, altOf, deed, fit, huntBattle, newSave, settle, storyBattle, topLevel, wildBattle, type Diff, type Kind, type Mid, type Save } from './company';
import { fill } from '../data/story/talks';
import { apply, arm, due } from './cues';
import { Fight, type FightSetup, type Roster } from './fight';
import { Beaten, Card_, Reckoning } from './reckon';
import { cards, read, write } from './saves';
import { Scene, Stagehand, type World } from './scene';
import { Shop } from './shop';
import { Title, helpPanel, settingsPanel, slotPanel } from './title';
import { WorldMap } from './worldmap';

interface Job { kind: Kind; id: string; title: string; level: number; tier: number; pay: number; tiles: [number, number][]; dir: Dir; max: number; must: string[]; cues: Cue[]; make: (s: Save) => Battle; story?: Encounter; hunt?: Hunt; music: string; where: string }

/** What happens in what order. */
export class Game {
  s!: Save;
  private since = 0;
  constructor(public app: App) { this.title(); }

  private get world(): World { return { flags: this.s.flags, deed: (d) => deed(this.s, d) }; }
  private wearing = (id: string) => this.s?.chars.find((c) => c.id === id)?.eq;
  private clock(): void { const t = this.app.time; this.s.time += Math.min(3600, Math.max(0, t - this.since)); this.since = t; }
  private keep(mid?: Mid): void { this.clock(); write(this.app.store, 'auto', this.s, mid); }

  title(): void {
    void this.app.cut(() => this.app.show(new Title(this.app, {
      begin: (d) => this.begin(d),
      load: (s) => { this.s = structuredClone(s); this.since = this.app.time; const m = this.s.mid; delete this.s.mid; this.carryOn(m); },
    })));
  }
  /** Pick up where a save left off: in a battle, in the scene after one, or on the map. */
  private carryOn(m?: Mid): void {
    // A story finished but never told to its end counts as owed too
    const e = this.s.owed ? STORY.find((q) => q.id === this.s.owed) : this.s.won >= STORY.length && this.s.ended === undefined ? STORY[STORY.length - 1] : undefined;
    if (m) this.resume(m); else if (e) this.aftermath(e); else this.map();
  }
  begin(d: Diff): void {
    this.s = newSave(d, (Date.now() ^ (Math.random() * 1e9)) >>> 0);
    this.since = this.app.time;
    this.chapter(1, () => this.fight(this.storyJob(STORY[0])));
  }
  private chapter(n: number, then: () => void): void {
    const c = CHAPTERS[n];
    void this.app.cut(() => { this.app.sound.music(null); this.app.show(new Card_(this.app, c.name, `Chapter ${['', 'One', 'Two', 'Three', 'Four'][n]}`, c.line, then)); });
  }

  // ---- the map

  map(): void {
    this.keep();
    void this.app.cut(() => this.app.show(new Paged(this, new WorldMap(this.app, this.s, {
      story: () => { const e = STORY[this.s.won]; if (e) this.fight(this.storyJob(e)); },
      hunt: (h) => this.fight(this.huntJob(h)),
      roam: (at) => this.fight(this.wildJob(at)),
      camp: () => this.camp(),
      shop: (at) => void this.app.cut(() => this.app.show(new Shop(this.app, this.s, at, () => this.map()))),
      menu: () => { (this.app.screen as Paged).page = 'menu'; },
      save: () => { this.clock(); (this.app.screen as Paged).page = 'save'; },
    }))));
  }

  private camp(): void {
    void this.app.cut(() => this.app.show(new Camp(this.app, this.s, () => this.map(), (t) => this.fireside(t))));
  }
  private fireside(t: FireTalk): void {
    this.s.talks = [...(this.s.talks ?? []), t.id];
    void this.app.cut(() => this.scene(talkFor(t, this.s), undefined, () => { this.keep(); this.camp(); }));
  }

  // ---- battles

  private storyJob(e: Encounter): Job {
    const alt = altOf(this.s, e);
    return { kind: 'story', id: e.id, title: e.title, level: e.level, tier: e.tier, pay: e.pay, tiles: alt?.tiles ?? e.tiles, dir: alt?.dir ?? e.dir, max: alt?.max ?? e.max, must: ['wren', ...(e.must ?? [])], cues: e.cues ?? [], make: (s) => storyBattle(s, e), story: e, music: e.music ?? 'battle', where: mapSpec(e.map).name };
  }
  private huntJob(h: Hunt): Job { return { kind: 'hunt', id: h.id, title: h.title, level: h.level, tier: h.tier, pay: h.marks, tiles: h.tiles, dir: h.dir, max: 6, must: ['wren'], cues: [], make: (s) => huntBattle(s, h), hunt: h, music: h.music, where: mapSpec(h.map).name }; }
  private wildJob(at: string): Job {
    const lv = topLevel(this.s), site = SITES[at];
    return { kind: 'wild', id: at, title: node(at).name, level: lv, tier: 1, pay: 80 + lv * 35, tiles: site.tiles, dir: site.dir, max: 5, must: ['wren'], cues: [], make: (s) => wildBattle(s, at), music: site.music, where: node(at).name };
  }
  private jobOf(m: Mid): Job | null {
    if (m.kind === 'story') { const e = STORY.find((q) => q.id === m.id); return e ? this.storyJob(e) : null; }
    if (m.kind === 'hunt') { const h = HUNT(m.id); return h ? this.huntJob(h) : null; }
    return SITES[m.id] ? this.wildJob(m.id) : null;
  }

  private fight(j: Job, again = false): void {
    // The scene before may settle how the company goes in
    const go = () => void this.app.cut(() => this.field(j.story ? this.storyJob(j.story) : j, j.make(this.s), []));
    const before = j.story?.before;
    if (before && !again) this.scene(before, j.story, go); else go();
  }
  private scene(src: string, e: Encounter | undefined, then: (picks: Record<string, number>) => void): void {
    this.app.show(new Scene(this.app, src, [...(e?.foes ?? []), ...(e?.cues ?? []).flatMap((c) => c.add ?? [])], this.wearing, this.world, then));
  }
  private resume(m: Mid): void {
    const j = this.jobOf(m);
    if (!j) { this.map(); return; }
    void this.app.cut(() => this.field(j, m.battle, m.cues, true));
  }

  private field(j: Job, b: Battle, used: string[], resumed = false): void {
    const { app, s } = this, e = j.story;
    const spec = mapSpec(j.kind === 'story' ? e!.map : j.kind === 'hunt' ? j.hunt!.map : SITES[j.id].map);
    app.board.setMap(b.map, spec.sky);
    app.rush = app.settings.speed || 1;
    if (!resumed) arm(b, j.cues);
    const roster: Roster[] = s.chars.filter((c) => !e?.guests?.some((g) => g.id === c.id)).map((c) => ({ id: c.id, name: c.name, must: j.must.includes(c.id), no: fit(c) ? undefined : 'Hurt: sits this one out', make: (x, y) => toUnit(c, 0, x, y, j.dir, 'player') }));
    let f: Fight;
    const hand = () => new Stagehand(app, f.talk, [...(e?.foes ?? []), ...(e?.cues ?? []).flatMap((c) => c.add ?? [])], this.wearing, this.world);
    const setup: FightSetup = {
      battle: b, title: j.title, resumed, music: j.music, hints: s.won < 2,
      deploy: resumed ? undefined : { tiles: j.tiles, max: j.max, roster, dir: j.dir },
      opening: e?.opening ? () => hand().run(e.opening!, () => f.done) : undefined,
      watch: j.cues.length ? async (_f, _evs: Ev[]) => {
        for (const c of j.cues) {
          if (used.includes(c.id) || !due(b, c, s.flags)) continue;
          used.push(c.id);
          if (c.music) app.sound.music(c.music);
          const first = c.change ? c.script : undefined;
          if (first) await hand().run(first, () => f.done);
          const evs = apply(s, b, c, j.level, j.tier);
          if (c.change?.body) { const u = b.units.find((q) => q.id === c.change!.id); if (u) { app.board.addUnit(u); app.board.stage.flash = 1; } }
          if (evs.length) await app.board.play(evs);
          if (c.script && !first) await hand().run(c.script, () => f.done);
          for (const a of [...app.board.actors.values()]) if (!a.unit) app.board.remove(a.id);
        }
      } : undefined,
      keep: (q) => this.keep({ kind: j.kind, id: j.id, battle: q, cues: used }),
      flee: j.kind !== 'story',
      onQuit: () => { if (j.kind === 'story') this.title(); else this.map(); },
      onRetry: () => this.fight(this.bump(j), true),
      onEnd: (won) => { if (won) this.won(j, b); else this.lost(j, b); },
    };
    f = new Fight(app, setup);
    app.show(f);
    const turn = e && !resumed ? altOf(s, e)?.turn : undefined;
    if (turn) { const st = app.board.stage; st.yaw = st.yawTo = Math.PI / 4 + (turn * Math.PI) / 2; }
  }
  /** A fresh roll of the dice for another go. */
  private bump(j: Job): Job { this.s.rng = (this.s.rng + 7919) >>> 0; return j; }

  private lost(j: Job, b: Battle): void {
    this.app.sound.music('defeat');
    const w = b.units.find((u) => u.id === 'wren'), p = b.protect.map((id) => b.units.find((u) => u.id === id)).find((u) => u && u.id !== 'wren' && (u.gone || u.down !== undefined));
    const why = p ? `${p.name} was in your care.` : w?.gone ? 'Nobody will listen to anyone but Wren, and Wren cannot get up.' : 'There is nobody left standing to argue with.';
    this.keep();
    this.app.show(new Beaten(why, () => this.fight(this.bump(j), true), () => this.map(), this.advice(j)));
  }
  private advice(j: Job): string {
    const lv = topLevel(this.s), gap = (j.story ?? j.hunt)?.level ?? lv, behind = gap - lv;
    const train = behind > 1 ? ` They are about ${behind} levels above you. A fight or two in the wild places, or better gear, would close that.` : '';
    return `${j.story?.advice ?? ''}${train}`.trim();
  }
  private won(j: Job, b: Battle): void {
    const s = this.s, e = j.story;
    const r = settle(s, b, { title: j.title, where: j.where, pay: j.pay, reward: e?.reward ?? (j.hunt ? [j.hunt.reward] : []), joins: e?.joins, level: j.level });
    if (e) { s.won++; s.at = e.node; if (e.after) s.owed = e.id; }
    if (j.hunt) s.hunts.push(j.hunt.id);
    this.keep();
    this.app.show(new Reckoning(this.app, s, r, () => {
      if (e) this.aftermath(e); else this.map();
    }));
  }
  /** What is said when the fighting is done. */
  private aftermath(e: Encounter): void {
    const s = this.s, next = STORY[STORY.indexOf(e) + 1], turn = next && next.chapter !== e.chapter;
    const on = () => { delete s.owed; if (turn) this.chapter(next.chapter, () => this.map()); else this.map(); };
    if (!next) { this.scene(e.after!, e, (p) => { delete s.owed; this.end(p.crown ?? s.flags.crown ?? 3); }); return; }
    if (e.after) this.scene(e.after, e, on); else on();
  }
  private end(pick: number): void {
    this.s.ended = pick; this.s.at = 'harrowgate';
    for (const id of ['hob', 'jory']) this.s.flags[`with_${id}`] = this.s.chars.some((c) => c.id === id) ? 1 : 0;
    this.s.flags.buried = this.s.fallen.length ? 1 : 0;
    this.keep();
    this.scene(ENDINGS[pick], undefined, () => this.scene(fill(EPILOGUE, this.s), undefined, () => {
      const s = this.s, h = Math.floor(s.time / 3600), m = Math.floor((s.time % 3600) / 60);
      const lines = [`${s.battles} battles, ${h ? `${h} hours and ` : ''}${m} minutes, on ${DIFFS[s.diff].name}.`, `${s.chars.reduce((n, c) => n + (c.kills ?? 0), 0)} felled. ${s.fallen.length ? `${s.fallen.length} buried.` : 'Nobody buried.'}`, ...(s.fallen.slice(0, 5).map((q) => `${q.name}, ${q.job}. ${q.where}.`)), 'Thank you for playing.'];
      void this.app.cut(() => { this.app.show(new Card_(this.app, 'Crownfall', 'The end of', 'The road goes on, and so may you.', () => this.map(), 9, lines)); });
    }));
  }
  slots() { return cards(this.app.store); }
  saveTo(slot: string): void { write(this.app.store, slot, this.s); }
  loadFrom(slot: string): void { const r = read(this.app.store, slot); if (r) { this.s = r.save; this.since = this.app.time; const m = this.s.mid; delete this.s.mid; this.carryOn(m); } }
}
const HUNT = (id: string) => HUNTS.find((h) => h.id === id);

/** The map with the menu, save and load sheets that lie on top of it. */
class Paged implements Screen {
  flat = true;
  page: '' | 'menu' | 'save' | 'load' | 'help' = '';
  private note = 0;
  constructor(private g: Game, private under: WorldMap) {}
  update(dt: number): void { if (!this.page) this.under.update(dt); this.note = Math.max(0, this.note - dt); }
  leave(): void { /* nothing to put away */ }
  draw(ui: Gui): void {
    const { g } = this;
    if (this.page) { const keys = ui.keys; ui.keys = []; this.under.draw(ui); ui.keys = keys; } else this.under.draw(ui);
    if (this.note > 0) ui.text('Saved', ui.W - 152, ui.H - 146, { size: 15, align: 'center', color: '#8fdc9a', alpha: Math.min(1, this.note * 2) });
    if (this.page === 'menu' && settingsPanel(ui, g.app, [{ label: 'Load', act: () => { this.page = 'load'; } }, { label: 'How to play', act: () => { this.page = 'help'; } }, { label: 'Leave for the title page', act: () => g.title() }])) this.page = '';
    else if (this.page === 'help') { if (helpPanel(ui)) this.page = ''; } else if (this.page === 'save') { const k = slotPanel(ui, g.slots(), 'Save where?', true); if (k === null) this.page = ''; else if (k) { g.saveTo(k); this.note = 2; this.page = ''; } } else if (this.page === 'load') { const k = slotPanel(ui, g.slots(), 'Load which?', false); if (k === null) this.page = ''; else if (k) g.loadFrom(k); }
  }
}
