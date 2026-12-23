// The game as a whole: which screen is up, saving, and the things every screen shares.
import { Screen } from '../core/gfx.js';
import { Input } from '../core/input.js';
import { Audio } from '../audio/audio.js';
import { START, stats, healAll, inkMax } from './rules.js';
import { Field } from './field.js';
import { Battle } from './battle.js';
import { Title } from './title.js';
import { Menu, Shop, Levels } from './menu.js';
import { Atlas } from './atlas.js';
import { Shelving } from './shelving.js';
import { wait } from '../core/co.js';
import { pairKey, TOGETHER } from './duets.js';

const KEY = 'long-overdue';
/** Games from before duets: these people have clearly met. */
const old = team => { const d = {}; for (const a of team) for (const b of team) if (a < b) d[pairKey(a, b)] = TOGETHER - 1; return d; };
export class Game {
  constructor(store) {
    this.store = store; this.s = START(); try { const o = JSON.parse(store.getItem(KEY + ':opts')); if (o) Object.assign(this.s.opts, o); } catch { /* first time */ }
    this.input = new Input(); this.audio = new Audio(() => this.s.opts); this.scr = new Screen(480, 270); this.field = null; this.battle = null; this.over = null; this.t = 0; this.title();
  }
  hpMax(w) { return stats(this.s, w).hp; }
  size(w, h, k) { this.scr.size(w, h); Object.assign(this.input.view, { w, h, k }); }

  // ---------------------------------------------------------------- saves
  slot(n = 0) { try { const s = JSON.parse(this.store.getItem(`${KEY}:${n}`)); return s?.v === 1 ? s : null; } catch { return null; } }
  save(n = 0) { try { this.store.setItem(`${KEY}:${n}`, JSON.stringify(this.s)); return true; } catch { return false; } }
  opts() { try { this.store.setItem(KEY + ':opts', JSON.stringify(this.s.opts)); } catch { /* private window */ } this.audio.level(); }
  load(n = 0) { const s = this.slot(n); if (!s) return false; const o = this.s.opts; this.s = { ...START(), ...s, opts: { ...s.opts, ...o } }; if (!s.duo) this.s.duo = old(s.team); this.over = null; this.battle = null; this.enter(this.s.room, this.s.mark, this.s.face); return true; }
  fresh() { const o = this.s.opts; this.s = START(); this.s.opts = o; this.over = null; this.battle = null; this.enter('hall', 'S'); }

  // ---------------------------------------------------------------- places
  enter(room, mark, face) { this.s.room = room; this.s.mark = mark; this.s.face = face; this.over = null; this.field = new Field(this, room, mark, face); this.save(0); }
  title() { this.field = null; this.battle = null; this.over = new Title(this); this.audio.play('title'); this.audio.air(null); }
  menu() { this.over = new Menu(this); }
  map(from) { this.field = null; this.over = new Atlas(this, from); this.audio.play('map'); this.audio.air(null); }
  close() { this.over = null; }
  /** Screens that a scene waits for. */
  *open(o) { this.over = o; while (!o.done) yield; this.over = null; return o.result; }
  *shop(list, who) { yield* this.open(new Shop(this, list, who)); }
  *shelving() { return yield* this.open(new Shelving(this)); }
  *levelUp(b, lv0) { const o = new Levels(this, lv0); b.extra = scr => o.draw(scr); while (!o.done) { o.update(1 / 60); yield; } b.extra = null; }
  /** A fight, from inside a scene. Losing offers another go. */
  *fight(kinds, o = {}) {
    this.audio.sfx('page'); this.audio.jingle('final'); const f = this.field; for (let i = 0; i < 24; i++) { this.wipe = i / 24; yield; } const keep = JSON.stringify(this.s); let again = 0;
    while (true) {
      const b = this.battle = new Battle(this, kinds, { ...o, again }); this.wipe = 0; while (!b.done) yield; if (b.done !== 'lost') { this.battle = null; if (f) f.black = 1; for (let i = 0; i < 16; i++) { if (f) f.black = 1 - i / 16; yield; } if (f) f.black = 0; return b.done; }
      const end = new Lost(this); this.over = end; while (!end.done) yield; this.over = null; this.s = Object.assign(this.s, JSON.parse(keep), { opts: this.s.opts });
      if (end.result === 0) { again++; healAll(this.s); continue; } this.battle = null; if (end.result === 1) this.load(0); else this.title(); while (true) yield;
    }
  }
  heal() { healAll(this.s); } inkMax() { return inkMax(this.s); }

  // ---------------------------------------------------------------- frames
  update(dt) {
    this.t += dt; if (!this.over || this.over.clock) this.s.time += dt; this.input.poll(dt); this.audio.pump(); const f = this.field;
    if (this.over) { this.input.mode = 'ui'; const o = this.over; o.update(dt); if (o.done && o.solo) this.over = null; if (f?.scene && (o.done || this.battle || !o.solo) && !o.solo) f.scene.next(); return; }
    if (this.battle) { this.battle.update(dt); if (f) { if (f.scene) f.scene.next(); f.t += dt; } return; } if (f) f.update(dt);
  }
  draw() {
    const scr = this.scr, o = this.over; if (o?.full) { o.draw(scr); } else { if (this.battle) this.battle.draw(scr); else if (this.field) this.field.draw(scr); if (o) o.draw(scr); }
    if (this.wipe > 0) { const k = this.wipe, n = 9; for (let i = 0; i < n; i++) { const w = scr.w / n, h = scr.h * Math.min(1, Math.max(0, k * 1.8 - i * 0.08)); scr.rect(i * w, i % 2 ? scr.h - h : 0, w + 1, h, i % 2 ? 0xf7ecd4 : 0xefe0c0); } }
  }
}
/** When everyone is down. */
class Lost {
  constructor(g) { this.g = g; this.i = 0; this.t = 0; this.list = ['Renew: try that fight again', 'Return: back to this room’s door', 'Close the book: title page']; }
  update(dt) { this.t += dt; const h = this.g.input; if (this.t < 0.4) return; if (h.hit.up) { this.i = (this.i + 2) % 3; this.g.audio.sfx('move'); } if (h.hit.down) { this.i = (this.i + 1) % 3; this.g.audio.sfx('move'); } if (h.tap) { const j = this.zones?.findIndex(z => h.tap[1] >= z && h.tap[1] < z + 20); if (j >= 0) { this.result = j; this.done = true; } return; } if (h.hit.ok) { this.result = this.i; this.done = true; this.g.audio.sfx('ok'); } }
  draw(scr) { scr.dim(0.55); const w = 230, x = scr.w / 2 - w / 2, y = scr.h / 2 - 60; scr.card(x, y, w, 118, { top: 0xc8443a }); scr.mid('LAPSED', scr.w / 2, y + 12, 0xc8443a, { k: 2 }); scr.mid('Try again, and the foes will be a little tired.', scr.w / 2, y + 36, 0x4a4058); this.zones = this.list.map((q, i) => { const Y = y + 52 + i * 20; if (i === this.i) scr.rect(x + 8, Y, w - 16, 18, 0xf0c878); scr.mid(q, scr.w / 2, Y + 5, 0x2a2438); return Y; }); }
}
void wait;
