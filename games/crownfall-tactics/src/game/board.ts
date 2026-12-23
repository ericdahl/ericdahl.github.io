import * as THREE from 'three';
import { ability } from '../data/abilities';
import { STATUS } from '../data/statuses';
import type { Sky } from '../data/maps';
import { ANIM, Figure, type Anim } from '../render/figure';
import { Fx, type Weather } from '../render/fx';
import { Overlay } from '../render/overlay';
import { Stage } from '../render/stage';
import { STEP, floorY } from '../render/terrain';
import { Shape, solidMaterial } from '../render/shape';
import { FONT, INK, type Gui } from '../ui/gui';
import { statusChip } from '../ui/icons';
import type { Battle, BattleMap, Dir, Drop, Equipment, Ev, Look, Team, Terrain, Unit } from '../sim/types';
import { dirTo } from '../sim/map';

export interface Actor {
  id: string; fig: Figure; x: number; y: number; h: number; // where it is drawn
  team: Team; name: string;
  hp: number; max: number; ghost: number; // as shown
  mp: number; maxMp: number;
  unit?: Unit;
  hidden?: boolean;
  say?: { text: string; t: number };
}
interface Num { x: number; y: number; z: number; text: string; color: string; t: number; size: number; dx: number }

const WEATHER: Record<Sky, Weather> = { day: 'leaves', dawn: 'motes', dusk: 'motes', night: 'flies', fog: 'motes', snow: 'snow', storm: 'rain', indoor: 'motes', forge: 'embers', crypt: 'motes', ember: 'ash', lamp: 'embers' };
const TINT: Record<Team, string> = { 0: '#7fd0ff', 1: '#ff8a7a', 2: '#9af0b0', 3: '#ffc46a' };
export const TEAM_COLOR = TINT;

/** Everything on the 3D board: figures, drops, highlights, effects, and playing out what the rules report. */
export class Board {
  stage: Stage;
  fx = new Fx();
  overlay = new Overlay();
  actors = new Map<string, Actor>();
  map!: BattleMap;
  battle: Battle | null = null;
  nums: Num[] = [];
  banner: { text: string; sub?: string; t: number; color: string } | null = null;
  showBars = true;
  private drops = new Map<string, THREE.Object3D>();
  private dropMat = solidMaterial();
  private aura = 0;

  constructor(renderer: ConstructorParameters<typeof Stage>[0], private wait: (s: number) => Promise<void>, private sfx: (id: string, x?: number) => void) {
    this.stage = new Stage(renderer);
    this.stage.scene.add(this.fx.group, this.overlay.group);
    this.fx.shake = (n) => { this.stage.shake = Math.max(this.stage.shake, n); };
    this.fx.ripple = (p, n) => { if (this.ripples()) this.stage.ripple(p, n); };
    this.fx.ground = (x, y) => { const m = this.map, i = Math.round(x), j = Math.round(y); return !m || i < 0 || j < 0 || i >= m.w || j >= m.h || m.terr[j * m.w + i] === 'void' ? null : floorY(m, i, j); };
    this.fx.flash = (n) => { this.stage.flash = Math.max(this.stage.flash, n); };
  }

  setMap(m: BattleMap, sky: Sky, colors?: { c1: string; c2: string }): void {
    this.clear();
    this.map = m;
    this.stage.setMap(m, sky, colors);
    this.overlay.setMap(m);
    this.fx.clear();
    this.fx.glows = this.stage.glows; this.fx.bounds = { w: m.w, h: m.h }; this.fx.weather = m.rain ? 'rain' : WEATHER[sky];
    this.nums = []; this.banner = null;
    this.place(placeSounds(m, sky));
  }
  /** Whether blows may bend the picture. */
  ripples: () => boolean = () => true;
  /** Told what a new board sounds like. */
  place: (layers: string[]) => void = () => {};
  clear(): void {
    for (const a of this.actors.values()) { this.stage.scene.remove(a.fig.root); a.fig.dispose(); }
    this.actors.clear();
    for (const o of this.drops.values()) this.stage.scene.remove(o);
    this.drops.clear();
    this.battle = null;
  }

  spawn(id: string, name: string, look: Look, job: string, eq: Equipment, team: Team, x: number, y: number, dir: Dir): Actor {
    this.remove(id);
    const fig = new Figure(look, job, eq, TINT[team]);
    fig.face(dir, true);
    const a: Actor = { id, name, fig, x, y, h: floorY(this.map, x, y), team, hp: 1, max: 1, ghost: 1, mp: 0, maxMp: 0 };
    this.actors.set(id, a);
    this.stage.scene.add(fig.root);
    this.put(a);
    return a;
  }
  remove(id: string): void {
    const a = this.actors.get(id);
    if (!a) return;
    this.stage.scene.remove(a.fig.root); a.fig.dispose(); this.actors.delete(id);
  }
  addUnit(u: Unit): Actor {
    const a = this.spawn(u.id, u.name, u.look, u.job, u.eq, u.team, u.x, u.y, u.dir);
    a.unit = u; this.sync(a);
    return a;
  }
  setBattle(b: Battle): void { this.battle = b; for (const u of b.units) if (!u.gone) this.addUnit(u); this.syncDrops(); }
  /** Snap an actor to its unit. */
  sync(a: Actor): void {
    const u = a.unit!;
    a.hp = a.ghost = u.hp; a.max = u.base.hp; a.mp = u.mp; a.maxMp = u.base.mp;
    a.x = u.x; a.y = u.y; a.h = floorY(this.map, u.x, u.y);
    a.fig.face(u.dir, true); a.fig.down = u.down !== undefined;
    a.hidden = u.gone;
    a.fig.hold = this.holdOf(u); if (a.fig.anim === 'idle') a.fig.anim = a.fig.hold;
    a.fig.weak = u.down === undefined && u.hp < u.base.hp * 0.25;
  }
  private holdOf(u: Unit): Anim {
    const p = this.battle?.pending.find((q) => q.unit === u.id);
    if (!p) return 'idle';
    return ability(p.ability).song ? 'sing' : 'charge';
  }
  syncDrops(): void {
    const b = this.battle;
    if (!b) return;
    const want = new Map<string, Drop>(b.drops.map((d) => [`${d.x},${d.y},${d.kind}`, d]));
    for (const [k, o] of this.drops) if (!want.has(k)) { this.stage.scene.remove(o); this.drops.delete(k); }
    for (const [k, d] of want) {
      if (this.drops.has(k)) continue;
      const s = new Shape();
      if (d.kind === 'chest') { s.box(0.5, 0.26, 0.34, 0, 0.13, 0, '#8a5c35'); s.box(0.52, 0.14, 0.36, 0, 0.33, 0, '#9c6b3e'); for (const x of [-0.18, 0.18]) s.box(0.06, 0.42, 0.38, x, 0.21, 0, '#d9a441'); s.box(0.1, 0.12, 0.04, 0, 0.25, 0.18, '#ffd56a', [0, 0, 0], 0.4); } else if (d.kind === 'satchel') { s.lump(0.2, 0.16, 0.16, 0, 0.15, 0, '#8a6038', 3, 0.1, 2); s.box(0.24, 0.05, 0.2, 0, 0.27, 0, '#6b4a2e'); s.box(0.07, 0.07, 0.03, 0, 0.2, 0.15, '#e8b04a', [0, 0, 0], 0.3); } else { s.add(new THREE.OctahedronGeometry(0.17), '#ffcf7a', new THREE.Matrix4().makeTranslation(0, 0.45, 0), 0.1, 1.5); s.ring(0.24, 0.014, 0, 0.45, 0, '#ffe9b0', [1.2, 0, 0], 1.4); }
      const m = new THREE.Mesh(s.geometry(), this.dropMat);
      m.castShadow = true; m.renderOrder = 2;
      m.position.set(d.x, floorY(this.map, d.x, d.y), d.y);
      m.userData.kind = d.kind;
      this.stage.scene.add(m); this.drops.set(k, m);
    }
  }

  private put(a: Actor): void { a.fig.root.position.set(a.x, a.h + a.fig.lift, a.y); a.fig.root.visible = !a.hidden; }
  at(x: number, y: number): THREE.Vector3 { return new THREE.Vector3(x, floorY(this.map, x, y), y); }
  screen(a: Actor, up = 0): { x: number; y: number } { return this.stage.project(a.x, a.h + a.fig.tall + up, a.y); }

  /** Time stands still for a blink when a blow lands. */
  private freeze = 0;
  /** The world slows for the blow that ends a battle. */
  slow = 0;
  /** What the hand feels, where a phone can buzz. */
  buzz: (ms: number) => void = () => {};
  update(dt: number): void {
    if (this.freeze > 0) { this.freeze -= dt; dt *= 0.08; }
    for (const a of this.actors.values()) {
      a.fig.update(dt);
      this.put(a);
      if (a.ghost > a.hp) a.ghost = Math.max(a.hp, a.ghost - dt * Math.max(14, a.max * 0.55)); else a.ghost = a.hp;
      if (a.unit) {
        const veil = a.unit.st.some((s) => s.id === 'veil');
        a.fig.mat.transparent = veil; a.fig.mat.opacity = veil ? 0.45 : 1;
      }
      if (a.say && (a.say.t -= dt) <= 0) a.say = undefined;
    }
    this.aura += dt;
    if (this.aura > 0.09 && this.battle) {
      this.aura = 0;
      for (const p of this.battle.pending) { const a = this.actors.get(p.unit); if (a && !a.hidden) this.fx.chargeAura(new THREE.Vector3(a.x, a.h, a.y), castColor(p.ability)); }
    }
    for (const o of this.drops.values()) if (o.userData.kind === 'ember') { o.rotation.y += dt * 1.5; }
    for (const n of this.nums) n.t += dt;
    this.nums = this.nums.filter((n) => n.t < 1.15);
    if (this.banner && (this.banner.t -= dt) <= 0) this.banner = null;
    this.stage.update(dt);
    this.fx.update(dt);
    this.overlay.update(dt);
  }

  num(a: Actor, text: string, color: string, size = 24): void {
    const same = this.nums.filter((n) => n.t < 0.3 && Math.abs(n.x - a.x) < 0.1 && Math.abs(n.z - a.y) < 0.1).length;
    this.nums.push({ x: a.x, y: a.h + a.fig.tall + 0.1, z: a.y, text, color, t: -same * 0.13, size, dx: (same % 2 ? 1 : -1) * same * 9 });
  }
  say(a: Actor, text: string, t = 1): void { a.say = { text, t }; }

  // ---------------------------------------------------------------- playing it out

  async walk(a: Actor, path: { x: number; y: number }[], run = 1): Promise<void> {
    a.fig.play('walk');
    for (const p of path) {
      const x0 = a.x, y0 = a.y, h0 = a.h, h1 = floorY(this.map, p.x, p.y);
      a.fig.face(dirTo(x0, y0, p.x, p.y));
      const up = Math.abs(h1 - h0) > STEP * 1.3 || Math.abs(p.x - x0) + Math.abs(p.y - y0) > 1.2;
      const len = (up ? 0.27 : 0.17) / run;
      if (up) a.fig.play('fly');
      let t = 0;
      while (t < len) {
        await this.wait(0);
        t += this.tick;
        const k = Math.min(1, t / len);
        a.x = x0 + (p.x - x0) * k; a.y = y0 + (p.y - y0) * k;
        a.h = up ? h0 + (h1 - h0) * k + Math.sin(k * Math.PI) * (0.35 + Math.max(0, h1 - h0) * 0.35) : h0 + (h1 - h0) * k;
      }
      a.x = p.x; a.y = p.y; a.h = h1;
      if (up) { a.fig.play('walk'); this.fx.puff(this.at(p.x, p.y), 3); }
      const on = SURFACE[this.map.terr[Math.round(p.y) * this.map.w + Math.round(p.x)]] ?? '';
      this.fx.step(this.at(p.x, p.y), on);
      this.sfx(up ? 'land' : `step${on}`, this.pan(a));
    }
    a.fig.play('idle'); a.fig.anim = a.fig.hold;
  }
  /** Seconds in the current frame; the app sets it. */
  tick = 0.016;
  pan(a: { x: number; y: number }): number { const p = this.stage.project(a.x, 0, a.y); return Math.max(-0.8, Math.min(0.8, (p.x / this.stage.width - 0.5) * 1.6)); }

  async play(evs: Ev[]): Promise<void> {
    let use: Extract<Ev, { t: 'use' }> | null = null;
    for (let i = 0; i < evs.length; i++) {
      const e = evs[i];
      const a = 'u' in e ? this.actors.get(e.u) : undefined;
      switch (e.t) {
        case 'turn': break;
        case 'move': {
          if (!a) break;
          if (e.blink) {
            const p = e.path[e.path.length - 1];
            this.fx.puff(this.at(Math.round(a.x), Math.round(a.y)), 9); this.sfx('blink', this.pan(a));
            a.hidden = true; await this.wait(0.16);
            a.x = p.x; a.y = p.y; a.h = floorY(this.map, p.x, p.y); a.hidden = false; a.fig.face(a.unit?.dir ?? 0, true);
            this.fx.puff(this.at(p.x, p.y), 9); await this.wait(0.12);
          } else { this.stage.look(e.path[e.path.length - 1].x, e.path[e.path.length - 1].y); await this.walk(a, e.path); }
          break;
        }
        case 'face': a?.fig.face(e.dir); break;
        case 'charge': {
          if (!a) break;
          const ab = ability(e.ability);
          a.mp = a.unit?.mp ?? a.mp;
          if (ab.special === 'vault') {
            a.fig.play('fly'); this.sfx('leap', this.pan(a)); this.fx.puff(this.at(a.x, a.y), 9);
            let t = 0; while (t < 0.45) { await this.wait(0); t += this.tick; a.h += this.tick * 22; }
            a.hidden = true;
          } else {
            a.fig.hold = ab.song ? 'sing' : 'charge'; a.fig.play('cast'); this.sfx(ab.song ? 'song' : 'charge', this.pan(a));
            this.fx.spell(this.at(a.x, a.y), castColor(e.ability), 0.9);
            this.note(`${ab.name}`, a, ab.song ? 'begins to play' : 'is preparing');
            await this.wait(0.65);
          }
          break;
        }
        case 'use': {
          use = e;
          if (!a) break;
          const ab = ability(e.ability);
          a.mp = a.unit?.mp ?? a.mp;
          if (ab.special === 'vault') break;
          this.stage.look((a.x + e.x) / 2, (a.y + e.y) / 2);
          if (e.x !== Math.round(a.x) || e.y !== Math.round(a.y)) a.fig.face(dirTo(a.x, a.y, e.x, e.y));
          const spell = !!ab.charge || ab.anim === 'cast';
          if (spell) this.stage.dimTo = big(ab.fx) ? 1 : 0.4;
          if (e.ability !== 'attack') { this.note(ab.name, a); await this.wait(0.34); } else await this.wait(0.12);
          a.fig.hold = a.unit ? this.holdOf(a.unit) : 'idle';
          const beast = !['human', 'hollow', 'ismene'].includes(a.fig.look.body);
          let anim: Anim = beast && ab.anim !== 'cast' && ab.anim !== 'point' ? 'bite' : ab.anim === 'vault' ? 'land' : (ab.anim as Anim);
          const wk = a.unit?.eq.weapon ?? '';
          if (ab.id === 'attack' || ab.range === 'weapon') anim = beast ? 'bite' : /^(bow|xbow)/.test(wk) ? 'shoot' : /^spear/.test(wk) ? 'thrust' : wk ? 'swing' : 'punch';
          a.fig.play(anim);
          const hit = ANIM[anim]?.[1] ?? 0.2;
          this.sfx(`do_${anim}`, this.pan(a));
          await this.wait(hit);
          let fx = ab.fx;
          if (ab.id === 'attack') fx = anim === 'shoot' ? 'arrow' : anim === 'thrust' ? 'pierce' : anim === 'punch' ? 'thud' : anim === 'bite' ? 'bite' : 'slash';
          const from = this.at(Math.round(a.x), Math.round(a.y)); from.y = a.h;
          const to = this.at(e.x, e.y);
          const area = this.areaFor(e, a);
          const d = this.fx.play(fx, from, to, area);
          this.sfx(`fx_${fx}`, this.pan({ x: e.x, y: e.y }));
          if (d) await this.wait(d);
          if (spell && big(ab.fx)) this.stage.kick = Math.max(this.stage.kick, 0.5);
          break;
        }
        case 'land': {
          if (!a) break;
          const y1 = floorY(this.map, e.x, e.y);
          this.stage.look(e.x, e.y);
          await this.wait(0.2);
          a.x = e.x; a.y = e.y; a.h = y1 + 7; a.hidden = false; a.fig.hold = 'idle'; a.fig.play('fly'); a.fig.face(a.unit?.dir ?? 0, true);
          let t = 0; while (t < 0.24) { await this.wait(0); t += this.tick; a.h = y1 + 7 * (1 - Math.min(1, t / 0.24)); }
          a.h = y1; a.fig.play('land');
          this.fx.play('land', this.at(e.x, e.y), this.at(e.x, e.y), []); this.sfx('slam', this.pan(a));
          break;
        }
        case 'dmg': {
          if (!a) break;
          if (e.mp) { a.mp = Math.max(0, a.mp - e.n); this.num(a, `-${e.n} MP`, '#8fb4ff', 18); break; }
          a.hp = Math.max(0, a.hp - e.n);
          const c = e.dot ? STATUS[e.dot].color : e.crit ? '#ffd45a' : '#fff6e6';
          this.num(a, e.crit ? `${e.n}!` : String(e.n), c, e.crit ? 34 : 26);
          a.fig.flash(e.dot ? STATUS[e.dot].color : '#ffffff', e.crit ? 1 : 0.8);
          if (!a.fig.down) a.fig.play('hurt');
          if (!e.dot) {
            this.fx.hit(new THREE.Vector3(a.x, a.h, a.y), e.crit);
            this.freeze = e.crit || e.ko ? 0.09 : 0.04;
            if (e.crit || e.ko) this.stage.kick = Math.max(this.stage.kick, e.ko && e.crit ? 1 : 0.7);
            if (a.team === 0 || e.crit) this.buzz(e.crit || e.ko ? 45 : 18);
          }
          this.sfx(e.crit ? 'crit' : e.dot ? 'dot' : 'hit', this.pan(a));
          if (a.unit) { a.fig.weak = !e.ko && a.hp > 0 && a.hp < a.max * 0.25; }
          if (e.ko) { if (this.battle?.over && !evs.slice(i + 1).some((q) => q.t === 'dmg')) { this.slow = 1; this.stage.kick = 1.6; this.stage.look(a.x, a.y); }
            a.fig.hold = 'idle'; a.fig.down = true; this.sfx('fall', this.pan(a)); await this.wait(0.42); } else await this.wait(next(evs, i, 'dmg') ? 0.13 : 0.26);
          break;
        }
        case 'heal': {
          if (!a) break;
          if (e.mp) { a.mp = Math.min(a.maxMp, a.mp + e.n); this.num(a, `+${e.n} MP`, '#8fb4ff', 18); } else { a.hp = Math.min(a.max, a.hp + e.n); a.ghost = a.hp; this.num(a, `+${e.n}`, '#9cf08a', 24); a.fig.weak = a.hp < a.max * 0.25; if (use && ability(use.ability).fx.startsWith('heal')) this.sfx('heal', this.pan(a)); }
          await this.wait(next(evs, i, 'heal') ? 0.08 : 0.2);
          break;
        }
        case 'miss': if (a) { this.num(a, e.why ?? 'Miss', '#c9d3e6', 20); if (!e.why || e.why === 'Miss') a.fig.play('dodge'); else a.fig.play('point'); this.sfx(e.why === 'Parried' || e.why === 'Caught' ? 'parry' : 'miss', this.pan(a)); await this.wait(0.3); } break;
        case 'status': {
          if (!a) break;
          const s = STATUS[e.id];
          if (e.on) { this.num(a, s.name, s.color, 18); this.sfx(s.good ? 'bless' : 'curse', this.pan(a)); await this.wait(0.13); }
          if (a.unit) a.fig.hold = this.holdOf(a.unit);
          break;
        }
        case 'stat': {
          if (!a) break;
          const n = { pa: 'Attack', ma: 'Magic', sp: 'Speed', nerve: 'Nerve', kindle: 'Kindle', ct: 'Clock' }[e.s] ?? e.s;
          this.num(a, `${n} ${e.amt > 0 ? '+' : ''}${e.amt}`, e.amt > 0 ? '#ffe08a' : '#e0a0a0', 17);
          await this.wait(0.07);
          break;
        }
        case 'push': {
          if (!a) break;
          const x0 = a.x, y0 = a.y, h0 = a.h, h1 = floorY(this.map, e.x, e.y);
          let t = 0; const len = h0 - h1 > 1 ? 0.42 : 0.2;
          while (t < len) { await this.wait(0); t += this.tick; const k = Math.min(1, t / len); a.x = x0 + (e.x - x0) * Math.min(1, k * 1.6); a.y = y0 + (e.y - y0) * Math.min(1, k * 1.6); a.h = h0 + (h1 - h0) * k * k; }
          a.x = e.x; a.y = e.y; a.h = h1;
          if (e.fall) { this.stage.shake = 0.8; this.sfx('slam', this.pan(a)); }
          this.fx.puff(this.at(e.x, e.y), e.fall ? 14 : 5);
          break;
        }
        case 'react': if (a) { this.say(a, e.name, 1.1); this.sfx('react', this.pan(a)); await this.wait(0.36); } break;
        case 'fizzle': if (a) { this.num(a, e.why, '#c9d3e6', 17); a.fig.hold = 'idle'; if (a.fig.anim === 'charge' || a.fig.anim === 'sing') a.fig.anim = 'idle'; await this.wait(0.25); } break;
        case 'raise': if (a) { a.fig.down = false; a.fig.play('raise'); a.hp = 0; this.sfx('raise', this.pan(a)); await this.wait(0.4); } break;
        case 'gone': {
          if (!a) break;
          this.stage.look(a.x, a.y);
          this.fx.soul(new THREE.Vector3(a.x, a.h, a.y)); this.sfx('gone', this.pan(a));
          let t = 0; while (t < 0.5) { await this.wait(0); t += this.tick; a.fig.root.scale.setScalar(Math.max(0.01, a.fig.scale * (1 - t / 0.5))); }
          a.hidden = true;
          if (e.kind === 'carried' && a.team === 0) this.toast(`${a.name} is carried from the field`);
          else if (a.team === 0) this.toast(`${a.name} is gone`);
          this.syncDrops();
          break;
        }
        case 'text': if (a) { this.num(a, e.s, '#f1e9d6', 22); await this.wait(0.3); } break;
        case 'take': if (a) { this.say(a, e.label, 1.5); this.sfx('coin', this.pan(a)); this.fx.coins(new THREE.Vector3(a.x, a.h, a.y)); this.syncDrops(); await this.wait(0.5); } break;
        case 'terrain': this.stage.rebuildTerrain(); for (const b of this.actors.values()) if (b.unit && b.unit.x === e.x && b.unit.y === e.y) b.h = floorY(this.map, e.x, e.y); await this.wait(0.05); break;
        case 'join': if (a && a.unit) { this.toast(`${a.name} changes sides`); a.team = a.unit.team; this.sfx('win_small'); await this.wait(0.6); } break;
        case 'add': { const u = this.battle?.units.find((q) => q.id === e.u); if (u) { const n = this.addUnit(u); this.fx.puff(this.at(n.x, n.y), 10); this.stage.look(n.x, n.y); await this.wait(0.35); } break; }
        case 'gain': break;
        case 'over': await this.wait(0.5); break;
      }
    }
    this.stage.dimTo = 0;
    await this.wait(0.12);
    this.resync();
  }
  /** Make the picture agree with the rules after a batch of events. */
  resync(): void {
    for (const a of this.actors.values()) {
      if (!a.unit) continue;
      const u = a.unit;
      a.hp = u.hp; a.max = u.base.hp; a.mp = u.mp; a.maxMp = u.base.mp; a.hidden = !!u.gone || !!u.aloft;
      if (!u.aloft) { a.x = u.x; a.y = u.y; a.h = floorY(this.map, u.x, u.y); }
      a.fig.down = u.down !== undefined; a.fig.face(u.dir);
      a.fig.weak = u.down === undefined && u.hp < u.base.hp * 0.25;
      const h = this.holdOf(u);
      if (a.fig.hold !== h) { a.fig.hold = h; if (!a.fig.busy) a.fig.anim = h; }
    }
    this.syncDrops();
  }
  private areaFor(e: Extract<Ev, { t: 'use' }>, a: Actor): THREE.Vector3[] {
    const ab = ability(e.ability);
    if (!ab.area || ab.area.shape === 'allies' || ab.area.shape === 'foes') return [];
    const out: THREE.Vector3[] = [];
    const cx = e.x, cy = e.y, fx = Math.round(a.x), fy = Math.round(a.y), s = ab.area;
    const add = (x: number, y: number) => { if (x >= 0 && y >= 0 && x < this.map.w && y < this.map.h && this.map.terr[y * this.map.w + x] !== 'void') out.push(this.at(x, y)); };
    if (s.shape === 'line') { const dx = Math.sign(cx - fx), dy = Math.sign(cy - fy); for (let i = 1; i <= s.r; i++) add(fx + dx * i, fy + dy * i); } else if (s.shape === 'front') return []; else for (let y = -s.r; y <= s.r; y++) for (let x = -s.r; x <= s.r; x++) { const d = Math.abs(x) + Math.abs(y); if (d <= s.r && !(s.shape === 'ring' && d === 0)) add(cx + x, cy + y); }
    return out;
  }
  note(text: string, a?: Actor, verb?: string): void { this.banner = { text, sub: a ? `${a.name}${verb ? ` ${verb}` : ''}` : undefined, t: 1.25, color: a ? TINT[a.team] : INK.gold }; }
  toast(text: string): void { this.banner = { text, t: 1.8, color: INK.gold }; }

  // ---------------------------------------------------------------- bars and numbers over heads

  draw(ui: Gui, o: { hover?: string; active?: string; foretell?: Map<string, { text: string; sub?: string; bad: boolean; hp: number }> } = {}): void {
    const g = ui.g, k = 1 / ui.s;
    const list = [...this.actors.values()].filter((a) => !a.hidden && a.unit).map((a) => ({ a, p: this.screen(a, 0.06) }));
    list.sort((p, q) => p.p.y - q.p.y);
    if (this.showBars) for (const { a, p } of list) {
      const x = p.x * k, y = p.y * k, u = a.unit!;
      if (u.down !== undefined) {
        const f = this.stage.project(a.x, a.h + 0.55, a.y);
        g.beginPath(); g.arc(f.x * k, f.y * k, 11, 0, 7); g.fillStyle = '#1b1220ee'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = TINT[a.team]; g.stroke();
        ui.text(String(u.down), f.x * k, f.y * k + 6, { size: 17, weight: 800, align: 'center', color: '#ffe9c0' });
        continue;
      }
      const w = u.boss ? 54 : 38, big = o.hover === a.id || o.active === a.id;
      const fore = o.foretell?.get(a.id);
      ui.bar(x - w / 2, y - 3, w, big ? 6 : 4.6, a.hp / a.max, a.team === 1 ? '#e0604f' : a.team === 3 ? '#e8a040' : a.team === 2 ? '#6fd08c' : '#5fb4ee', '#10121d', a.ghost / a.max);
      if (fore && fore.hp < a.hp) { const f = Math.max(0, fore.hp) / a.max; const q = 0.5 + 0.5 * Math.sin(ui.time * 9); g.fillStyle = `rgba(255,240,200,${0.35 + q * 0.5})`; g.fillRect(x - w / 2 + w * f, y - 3, w * (a.hp / a.max - f), big ? 6 : 4.6); }
      let cx = x - w / 2 + 5;
      for (const s of u.st.filter((q) => q.left < 99 || q.id === 'rise').slice(0, 5)) { statusChip(g, s.id, cx, y - 10, 5.6); cx += 12.4; }
      if (o.active === a.id) { const b = Math.sin(ui.time * 5) * 3; g.fillStyle = INK.gold; g.strokeStyle = '#1b1220'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y - 14 + b); g.lineTo(x - 7, y - 25 + b); g.lineTo(x + 7, y - 25 + b); g.closePath(); g.fill(); g.stroke(); }
      if (fore) { const col = fore.bad ? '#ffb0a0' : '#b8f5b0'; ui.text(fore.text, x, y - 20, { size: 19, weight: 800, align: 'center', color: col, stroke: '#1b1220' }); if (fore.sub) ui.text(fore.sub, x, y - 38, { size: 13, weight: 700, align: 'center', color: '#f1e9d6', stroke: '#1b1220' }); }
    }
    for (const { a, p } of list) if (a.say) bubble(ui, a.say.text, p.x * k, p.y * k - 16, Math.min(1, a.say.t * 4));
    for (const n of this.nums) {
      if (n.t < 0) continue;
      const p = this.stage.project(n.x, n.y, n.z);
      const up = Math.min(1, n.t * 5), pop = n.t < 0.12 ? 0.6 + (n.t / 0.12) * 0.6 : Math.max(1, 1.2 - (n.t - 0.12) * 2);
      ui.text(n.text, p.x * k + n.dx, p.y * k - 12 - up * 14 - n.t * 12, { size: n.size * pop, weight: 800, align: 'center', color: n.color, stroke: '#1b1220', alpha: Math.min(1, (1.15 - n.t) * 4), shadow: false });
    }
    if (this.banner) {
      const b = this.banner, al = Math.min(1, b.t * 5);
      const w = Math.max(240, ui.measure(b.text, 27, 'title') + 90), x = ui.W / 2 - w / 2, y = Math.min(112, ui.H * 0.2);
      g.save(); g.globalAlpha = al;
      const f = g.createLinearGradient(x, 0, x + w, 0); f.addColorStop(0, 'rgba(18,21,38,0)'); f.addColorStop(0.2, 'rgba(18,21,38,0.92)'); f.addColorStop(0.8, 'rgba(18,21,38,0.92)'); f.addColorStop(1, 'rgba(18,21,38,0)');
      g.fillStyle = f; g.fillRect(x, y, w, 40); ui.rule(x, y, w); ui.rule(x, y + 39, w);
      ui.text(b.text, ui.W / 2, y + 28, { size: 26, font: 'title', align: 'center', color: '#fbeecb' });
      if (b.sub) ui.text(b.sub, ui.W / 2, y + 55, { size: 14, align: 'center', color: b.color, weight: 700, stroke: '#1b1220' });
      g.restore();
    }
  }
}
export function bubble(ui: Gui, text: string, x: number, y: number, alpha = 1): void {
  const g = ui.g, w = ui.measure(text, 15, 'body', 700) + 18;
  g.save(); g.globalAlpha = alpha;
  g.fillStyle = '#fbf3df'; ui.round({ x: x - w / 2, y: y - 24, w, h: 22 }, 7); g.fill(); g.lineWidth = 1.4; g.strokeStyle = '#2a1d28'; g.stroke();
  g.beginPath(); g.moveTo(x - 5, y - 3); g.lineTo(x, y + 4); g.lineTo(x + 5, y - 3); g.closePath(); g.fillStyle = '#fbf3df'; g.fill();
  ui.text(text, x, y - 8, { size: 15, weight: 700, align: 'center', color: '#2a1d28', shadow: false });
  g.restore();
}
const SURFACE: Partial<Record<Terrain, string>> = { wood: '_wood', roof: '_wood', stone: '_stone', rock: '_stone', tile: '_stone', road: '_stone', water: '_wet', marsh: '_wet', deep: '_wet', snow: '_snow', ice: '_snow', ash: '_snow' };
function placeSounds(m: BattleMap, sky: Sky): string[] {
  const out: Record<Sky, string[]> = { day: ['breeze', 'birds'], dawn: ['breeze', 'birds'], dusk: ['breeze', 'crickets'], night: ['crickets'], fog: ['breeze', 'frogs', 'drips'], snow: ['gale'], storm: ['gale'], indoor: ['hum'], forge: ['rumble', 'fire'], crypt: ['hum', 'drips'], ember: ['fire', 'breeze'], lamp: ['hum', 'gale'] };
  const l = [...out[sky]], has = (...t: Terrain[]) => m.terr.filter((q) => t.includes(q)).length;
  if (m.rain) l.push('rain');
  if (has('deep') > 14) l.push('sea'); else if (has('water', 'deep') > 3 && sky !== 'snow') l.push('river');
  if (m.props.some((p) => p.k === 'brazier' || p.k === 'stack') && !l.includes('fire')) l.push('fire');
  return l;
}
const big = (fx: string) => /3$|2$|quake|moon|beam|darkbig|wave/.test(fx);
const next = (e: Ev[], i: number, t: Ev['t']) => e[i + 1]?.t === t;
export function castColor(id: string): string {
  const a = ability(id);
  const el = a.eff.find((e) => e.t === 'dmg' && 'el' in e && e.el) as { el?: string } | undefined;
  return { fire: '#ff8a3a', frost: '#8fd0ff', storm: '#ffe05a', stone: '#c9a06a', light: '#fff0b0', dark: '#b06ae0' }[el?.el ?? ''] ?? (a.who === 'ally' || a.who === 'fallen' ? '#9cf08a' : a.fx === 'time' ? '#ffe08a' : a.fx === 'dark' ? '#b06ae0' : '#bfd8ff');
}
void FONT;
