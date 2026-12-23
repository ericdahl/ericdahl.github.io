import type * as THREE from 'three';
import { Game, newSave, type Ev, type Save } from './sim/game';
import { ghost, build as place, unbuild, type Ghost } from './sim/fort';
import { STEPS } from './sim/story';
import { HAIR, SKIN, type PieceId } from './sim/data';
import { clamp, damp, dist, ease, turn } from './sim/util';
import { Stage, type Quality } from './render/stage';
import { View } from './render/view';
import { hex } from './render/textures';
import { Controls } from './controls';
import { CORAL, FAINT, Gui, INK, PAPER, SUN, TEAL } from './ui/gui';
import { Icons } from './ui/icons';
import { menu, talk, trade, type Tab } from './ui/screens';
import { buildable, hud } from './ui/hud';
import type { Ears } from './audio/sound';

export interface Shelf { get(k: string): string | null; set(k: string, v: string): void; del(k: string): void }
export interface Settings { music: number; sound: number; sens: number; invert: boolean; quality: Quality | 'auto'; buzz: boolean }
/** Things only a real page can do. */
export interface Shell { buzz(ms: number, k: number): void; full: (() => void) | null; isFull(): boolean }
export type Mode = 'title' | 'new' | 'play' | 'menu' | 'trade' | 'pause' | 'settings' | 'end' | 'photo';
/** What can be felt: how long in thousandths of a second, and how hard. */
const BUZZ: Record<string, [number, number] | undefined> = { bonk: [28, 0.6], ouch: [130, 0.9], boing: [22, 0.35], build: [18, 0.35], pop: [30, 0.5], crash: [160, 1], jam: [160, 1], button: [90, 0.9], landcat: [60, 0.7], thud: [70, 0.8], rumble: [240, 0.5], swat: [70, 0.8], star: [60, 0.5], giggle: [40, 0.35], splash: [70, 0.5], charge: [120, 0.6], lint: [160, 0.7], sock: [24, 0.3] };
const SAVE = 'great-crawl-save', SET = 'great-crawl-settings', STEP = 1 / 60;

export class App {
  game: Game; stage: Stage; view: View; controls = new Controls(); gui = new Gui(); icons: Icons; mode: Mode = 'title'; tab: Tab = 'bag'; tip = ''; typed = 0; hintT = 30; gets: { id: string; n: number; t: number }[] = []; toasts: { s: string; sub?: string; t: number; big?: boolean }[] = [];
  build: { id: PieceId; rot: number; ghost: Ghost | null } | null = null; set: Settings; private acc = 0; private back: Mode = 'title'; private idle = 9; private stepped = 0; private saveT = 0; fade = 1; endT = 0; private slow = 0; saved: Save | null = null; pick: Save = newSave(); onphoto: () => void = () => {}; onmode: () => void = () => {}; private fps = 60; reduce = false; private fresh = false; shell: Shell = { buzz() {}, full: null, isFull: () => false }; private popT = 1;
  constructor(r: THREE.WebGLRenderer, public ears: Ears, public shelf: Shelf, public festive = false, public weak = false) {
    this.set = { music: 0.7, sound: 0.8, sens: 1, invert: false, quality: 'auto', buzz: true, ...this.read(SET) }; this.stage = new Stage(r); this.view = new View(this.stage); this.icons = new Icons(r); this.gui.icon = (id, x, y, s) => this.icons.draw(this.gui.g, id, x, y, s); this.gui.onpress = () => this.ears.play('ui');
    const s = this.read<Save>(SAVE); this.saved = s && s.v === 1 ? { ...newSave(), ...s } : null; this.game = new Game(this.saved ? structuredClone(this.saved) : newSave(), festive); this.view.enter(this.game); this.apply(); this.titleScene();
  }
  private read<T>(k: string): T | null { try { const v = this.shelf.get(k); return v ? (JSON.parse(v) as T) : null; } catch { return null; } }
  apply(): void { const s = this.set; this.shelf.set(SET, JSON.stringify(s)); this.ears.volumes(s.music, s.sound); this.controls.sens = s.sens; this.controls.invert = s.invert; const q: Quality = s.quality === 'auto' ? (this.weak ? 'medium' : 'high') : s.quality; if (q !== this.applied) { this.applied = q; this.crisp = 1; this.settled = false; this.before = this.tries = 0; this.view.quality(q); } }
  applied: Quality | '' = '';
  resize(w: number, h: number, dpr: number): void { this.w = w; this.h = h; this.dpr = dpr; const k = this.applied === 'low' ? 1 : this.applied === 'medium' ? 1.5 : 2; this.stage.resize(w, h, Math.min(dpr, k) * this.crisp); }
  /** On the automatic setting the picture gets a little less sharp before it gets any plainer. */
  private crisp = 1; private w = 1; private h = 1; private dpr = 1;
  save(): void { if (this.mode === 'title' || this.mode === 'new' || this.game.hold) return; try { this.shelf.set(SAVE, JSON.stringify(this.game.s)); this.saved = structuredClone(this.game.s); } catch { /* no room to save: play on */ } }

  private titleScene(): void { this.mode = 'title'; this.view.mode = 'title'; this.view.act = { pose: 'lie', x: 56, y: 0.35, z: 60, yaw: 2.2, k: 0 }; this.stage.yaw = 5; this.stage.pitch = 0.3; this.stage.far = 8; this.game.s.time = 18.6; this.fade = 1; this.onmode(); }
  start(s: Save): void { this.fresh = s.played === 0; this.game = new Game(s, this.festive); this.view.enter(this.game); this.icons.people(this.stage.r, s.hair, s.skin); this.icons.faces(this.stage.r); this.view.act = null; this.view.mode = 'play'; this.mode = 'play'; this.fade = 1; this.stage.yaw = s.yaw; this.stage.pitch = 0.34; this.stage.far = 9; this.stage.follow(this.game, 0, true); this.hintT = 30; this.build = null; this.gets = []; this.toasts = []; this.controls.clear(); if (this.fresh) this.game.say('open', undefined, 'alex'); else this.toast(`Day ${s.day}`, this.game.room.name); this.typed = 0; this.onmode(); }
  go(m: Mode): void { this.popT = this.mode === 'play' && m !== 'play' && m !== 'end' && m !== 'photo' && !this.reduce ? 0 : 1; this.mode = m; this.tip = ''; this.gui.focus = ''; this.onmode(); }
  close(): void { this.ears.play('ui'); this.go('play'); this.controls.clear(); }
  open(t: Tab): void { this.tab = t; this.icons.people(this.stage.r, this.game.s.hair, this.game.s.skin); this.ears.play('ui'); this.go('menu'); }
  toast(s: string, sub?: string, big = false): void { this.toasts.push({ s, sub, t: 3.4, big }); if (this.toasts.length > 3) this.toasts.shift(); }
  make(id: string): void { if (!this.game.craft(id)) this.ears.play('nope'); }
  dressed(): void { this.view.dress(this.game); this.icons.people(this.stage.r, this.game.s.hair, this.game.s.skin); }

  frame(dt: number, g: CanvasRenderingContext2D, w: number, h: number): void {
    dt = Math.min(dt, 0.1); const c = this.controls, u = this.gui, G = this.game; this.fade = Math.max(0, this.fade - dt * 0.9); this.pace(dt);
    this.pointers(); if (this.mode === 'play') this.play(dt); else { this.acc = 0; c.look = { x: 0, y: 0, zoom: 0 }; if (this.mode === 'title' || this.mode === 'new') this.idleShot(dt); if (this.mode === 'end') this.ending(dt); if (this.mode === 'photo') this.photo(dt); if (this.mode === 'menu' && this.tab === 'dress') { this.stage.follow(G, dt); } }
    for (const e of G.ev) this.event(e); G.ev = [];
    if (G.menu) { const m = G.menu; G.menu = null; if (m === 'trade') this.go('trade'); }
    this.view.mark = this.mark(); const gh = this.build ? { g: this.build.ghost!, id: this.build.id, rm: false } : null; this.view.update(G, this.mode === 'menu' || this.mode === 'pause' || this.mode === 'settings' ? 0 : dt, gh && gh.g ? gh : null); this.stage.light(G, dt); this.stage.render();
    this.music(); this.nav();
    u.begin(g, w, h, dt); this.popT = Math.min(1, this.popT + dt * 6.5); this.draw(u, dt); u.end(); if (this.fade > 0) { g.fillStyle = `rgba(255,246,230,${ease(this.fade)})`; g.fillRect(0, 0, w, h); }
  }
  /** On the automatic setting, find out what this machine can do: first a slightly softer picture, then a plainer one. If neither helps, something else sets the pace (a phone saving its battery, say), so give the sharpness back. */
  private pace(dt: number): void {
    this.fps = damp(this.fps, 1 / Math.max(dt, 0.001), 1.5, dt); if (this.set.quality !== 'auto' || this.mode !== 'play' || this.settled) { this.slow = 0; return; } this.slow = this.fps < 46 ? this.slow + dt : Math.max(0, this.slow - dt); if (this.slow < 3) return; this.slow = -2;
    if (this.before && this.fps < this.before * 1.06 && this.tries >= 2) { this.settled = true; this.crisp = Math.min(1, this.crisp + 0.2); } else { this.before = this.fps; this.tries++; if (this.crisp > 0.71) this.crisp -= 0.15; else if (this.applied !== 'low' && this.fps < 40) { this.applied = this.applied === 'high' ? 'medium' : 'low'; this.view.quality(this.applied); this.crisp = 0.85; this.before = 0; this.tries = 0; } else this.settled = true; }
    this.resize(this.w, this.h, this.dpr);
  }
  private settled = false; private before = 0; private tries = 0;

  private pointers(): void { const c = this.controls; if (this.mode === 'play' && !this.game.talk) return; for (const f of c.fingers.values()) if (f.kind !== 'btn') void f; }

  private play(dt: number): void {
    const c = this.controls, G = this.game, st = this.stage;
    if (G.talk) { const line = G.talk.lines[G.talk.i][1], b = this.typed; this.typed += dt * 52; if (Math.floor(b / 4) !== Math.floor(this.typed / 4) && b < line.length) this.ears.play(G.talk.who === 'alex' ? 'babble' : 'talk', { n: ['alex', 'moss', 'flop', 'six', 'squeak', 'gus', 'snake'].indexOf(G.talk.lines[G.talk.i][0]) }); const go = c.take('act') || c.take('jump') || this.gui.p.released; if (c.take('pause')) { while (G.talk) G.nextLine(); this.typed = 0; } if (go) { if (this.typed < line.length) this.typed = 999; else { G.nextLine(); this.typed = 0; this.ears.play('ui'); } } c.clear(); c.look = { x: 0, y: 0, zoom: 0 }; st.follow(G, dt); return; }
    this.typed = 0; this.hintT = Math.max(0, this.hintT - dt);
    if (c.take('pause')) { if (this.build) { this.build = null; this.ears.play('ui'); } else { this.go('pause'); this.ears.play('ui'); this.save(); return; } }
    if (c.take('bag')) return this.open('bag'); if (c.take('map')) { if (!(this.build && c.gamepad)) return this.open('map'); } if (c.take('book')) return this.open('book'); if (c.take('photo')) return this.go('photo'); if (c.take('mute')) { this.set.music = this.set.music ? 0 : 0.7; this.apply(); }
    if (c.take('build')) { if (this.build) this.build = null; else if (G.s.step < 4) this.toast('Not yet', 'Moss will teach you to build'); else { const L = buildable(this); this.build = { id: G.s.step === 4 ? 'nest' : G.s.step === 5 || G.s.step === 7 ? 'steps' : G.s.step === 21 ? 'stand' : (this.lastPiece && L.some((p) => p.id === this.lastPiece) ? this.lastPiece : 'wall'), rot: 0, ghost: null }; } this.ears.play('ui'); }
    // Looking about
    const L = c.look; if (Math.abs(L.x) + Math.abs(L.y) > 0.0005) this.idle = 0; else this.idle += dt; st.yaw -= L.x; st.pitch += L.y; if (this.build && Math.abs(L.zoom) > 0.4 && !c.touch) { this.cycle(L.zoom > 0 ? 1 : -1); L.zoom = 0; } else st.far = clamp(st.far * (1 + L.zoom * 0.08), 5, 26); c.look = { x: 0, y: 0, zoom: this.build && !c.touch ? L.zoom : 0 };
    const p = G.p, v = Math.hypot(p.vx, p.vz) + (G.duck.on ? G.duck.v : 0) + (G.gus.ride ? G.gus.v : 0); if (this.idle > 1.2 && v > 2.5 && !p.climb) { const a = Math.sin(p.yaw - st.yaw); if (Math.cos(p.yaw - st.yaw) > -0.75) st.yaw += a * dt * (G.duck.on || G.gus.ride ? 1.7 : 0.95); st.pitch = damp(st.pitch, 0.34, 0.35, dt); }
    const i = c.input(st.yaw);
    if (this.build) {
      const b = this.build; if (c.take('next')) this.cycle(1); if (c.take('prev')) this.cycle(-1); if (c.take('rotate') || i.roll) { b.rot = (b.rot + 1) % 4; this.ears.play('ui'); } if (c.take('remove') || (c.gamepad && i.giggle)) { if (!unbuild(G)) this.ears.play('nope'); } if (Math.hypot(i.x, i.z) < 0.1) p.yaw = turn(p.yaw, st.yaw, dt * 9); b.ghost = ghost(G, b.id, b.rot, st.yaw); if (i.act) { if (place(G, b.id, b.rot, st.yaw)) { this.lastPiece = b.id; if (b.id === 'nest' || b.id === 'stand') this.build = null; } } i.act = i.actHeld = i.roll = i.toss = i.giggle = i.peek = false; if (!G.p.grounded && G.p.pose === 'ride') this.build = null; if (G.hint) G.hint = null;
    } else { c.take('rotate'); c.take('next'); c.take('prev'); c.take('remove'); if (c.take('swap')) { G.s.toss = G.s.toss === 'pom' ? 'yarn' : 'pom'; this.ears.play('ui'); } }
    this.acc += dt; let first = true; while (this.acc >= STEP) { this.acc -= STEP; G.update(STEP, first ? i : { ...i, jump: false, act: false, roll: false, giggle: false, toss: false, eat: false }); first = false; if (G.talk) break; } if (first) { for (const k of ['jump', 'act', 'roll', 'giggle', 'toss', 'eat'] as const) if (i[k]) c.again(k); }
    if (this.build && G.hint) G.hint = null;
    if (p.pose === 'crawl' && p.moved - this.stepped > 1.5) { this.stepped = p.moved; this.ears.play(p.y > 0.3 ? 'crawlhard' : G.onRug(p.x, p.z) ? 'crawl' : G.room.mat === 'boards' ? 'crawlhard' : 'crawltile'); } if (p.moved < this.stepped) this.stepped = p.moved;
    for (const q of this.gets) q.t -= dt; this.gets = this.gets.filter((q) => q.t > 0); for (const q of this.toasts) q.t -= dt; this.toasts = this.toasts.filter((q) => q.t > 0);
    st.follow(G, dt); this.saveT += dt; if (this.saveT > 20) { this.saveT = 0; this.save(); } if (G.ending) this.go('end'), (this.endT = 0);
  }
  private lastPiece: PieceId | null = null;
  private cycle(d: number): void { const b = this.build!, L = buildable(this), i = L.findIndex((p) => p.id === b.id); b.id = L[(i + d + L.length) % L.length].id; b.rot = 0; this.ears.play('ui'); }
  private mark(): { x: number; y: number; z: number } | null { const G = this.game, at = STEPS[G.s.step].at; if (this.mode !== 'play' && this.mode !== 'menu') return null; const b = this.game.loose.find((l) => l.k === 'bundle'); if (b && dist(b.x, b.z, G.p.x, G.p.z) < 60) return b; if (!at) return null; const o = typeof at === 'string' ? G.h.spots[at] : at(G); return o ? { x: o.x, y: o.y, z: o.z } : null; }

  private event(e: Ev): void {
    const G = this.game, p = G.p; this.view.event(e, G); const dx = (e.x ?? p.x) - p.x, dz = (e.z ?? p.z) - p.z, d = Math.hypot(dx, dz), v = clamp(1.15 - d / 60, 0, 1), pan = this.side(dx, dz); const bz = BUZZ[e.t]; if (bz && this.set.buzz && v > 0.3) this.shell.buzz(bz[0], bz[1] * v);
    const flat = ['talk', 'first', 'level', 'step', 'learn', 'dusk', 'dawn', 'raid', 'long', 'rumble', 'nope', 'room', 'got', 'save', 'button', 'jam', 'sunrise']; if (e.t === 'got') { const q = this.gets.find((o) => o.id === e.s && o.t > 1.2); if (q) { q.n += e.n!; q.t = 2.4; } else this.gets.push({ id: e.s!, n: e.n!, t: 2.4 }); } else if (e.t === 'pick') { const q = this.gets.find((o) => o.id === e.s && o.t > 0.9); if (q) { q.n++; q.t = 2.2; } else this.gets.push({ id: e.s!, n: 1, t: 2.2 }); if (this.gets.length > 6) this.gets.shift(); }
    if (e.t !== 'talk') this.ears.play(e.t, { v: flat.includes(e.t) ? 1 : v, pan: flat.includes(e.t) ? 0 : pan, n: e.n });
    if (e.t === 'first') this.toast(e.s!, 'A new page in the baby book'); if (e.t === 'level') this.toast(`Level ${e.n}`, 'You have a sticker to place. Open Growing'); if (e.t === 'room' && e.n) this.toast(e.s!, 'A new place', true); if (e.t === 'need') { this.toast(`You need ${e.s}`); this.ears.play('nope'); } if (e.t === 'nope') this.toast(e.s!); if (e.t === 'craft') this.toast(e.s!, 'Made it'); if (e.t === 'dusk') this.toast('It is getting dark', G.nest() ? 'Nap in your nest, or sit up and guard it' : 'A nest would be nice'); if (e.t === 'dawn') this.toast(`Day ${G.s.day}`, 'Everything has grown back'); if (e.t === 'raid') this.toast('Dust bunnies at the fort!', 'They are after your fluff'); if (e.t === 'stolen' && e.n) this.toast(`They took ${e.n} fluff`, 'Bonk him to get it back'); if (e.t === 'sock') this.toast(`Odd sock ${e.n} of 24`, 'New outfits under Dress up'); if (e.t === 'wake' && this.mode === 'play') this.fade = 1; if (e.t === 'rumble' && G.s.step !== 23) this.toast('Gus is on his rounds', 'Get up off the floor'); if (e.t === 'save') this.save(); if (e.t === 'gulp') this.toast('Gus gave you a tumble', 'He took a little fluff'); if (e.t === 'pet') this.toast('A friend!', 'He will fetch things for you'); if (e.t === 'unlock') this.toast(e.s!, e.n ? 'New for the fort' : 'New to make, in your bag'); if (e.t === 'learn') this.toast(e.s!, 'Learned');
  }
  private music(): void { const G = this.game, near = G.foes.filter((f) => !f.pet && (f.st === 'chase' || f.st === 'wind' || f.st === 'leap' || f.raid) && dist(f.x, f.z, G.p.x, G.p.z) < 30).length, play = this.mode !== 'title' && this.mode !== 'new'; const gd = G.gus.st === 'off' || G.gus.st === 'parked' ? 1e9 : dist(G.gus.x, G.gus.z, G.p.x, G.p.z); this.ears.music(!play ? 'title' : this.mode === 'end' ? 'end' : G.hold ? 'long' : G.s.step === 19 && G.room.id === 'laundry' ? 'gus' : G.night ? 'night' : G.room.id); this.ears.update({ night: play && G.night && !G.hold ? 1 : 0, danger: play ? Math.min(1, near * 0.35 + (G.cat.see > 0.5 ? 0.6 : 0)) : 0, rumble: this.mode === 'play' ? clamp(1 - gd / 90, 0, 1) + (G.gus.ride ? 0.25 : 0) : 0, pan: this.side(G.gus.x - G.p.x, G.gus.z - G.p.z), room: play && this.mode !== 'end' ? G.room.id : '' }); }
  /** Which ear something should be in. */
  private side(dx: number, dz: number): number { const d = Math.hypot(dx, dz); return d > 1 ? clamp((-Math.cos(this.stage.yaw) * dx + Math.sin(this.stage.yaw) * dz) / Math.max(12, d), -0.8, 0.8) : 0; }

  /** Arrow keys and gamepad in menus. */
  private nav(): void {
    const c = this.controls, u = this.gui; if (this.mode === 'play' || this.mode === 'end') return; const s = c.stick(), now = performance.now?.() ?? 0, on = Math.abs(s.x) > 0.55 || Math.abs(s.y) > 0.55; if (on && (!this.navOn || now - this.navT > 190)) { this.navT = now + (this.navOn ? 0 : 170); Math.abs(s.x) > Math.abs(s.y) ? u.move(Math.sign(s.x), 0) : u.move(0, Math.sign(s.y)); } this.navOn = on;
    if (c.gamepad) { if (c.take('map')) u.move(0, -1); if (c.take('eat')) u.move(0, 1); if (c.take('prev')) u.move(-1, 0); if (c.take('next')) u.move(1, 0); }
    if (c.take('jump') || (c.take('act') && !c.mouse.left)) { if (u.keys) u.go = true; } const out = c.take('pause') || (c.gamepad && c.take('roll')), bagKey = c.take('bag');
    if (this.mode === 'menu') { const T: Tab[] = ['bag', 'grow', 'book', 'dress', 'map']; if (c.take('build')) this.tab = T[(T.indexOf(this.tab) + 1) % 5]; if (c.take('swap')) this.tab = T[(T.indexOf(this.tab) + 4) % 5]; if (out || bagKey || c.take('map') || c.take('book')) this.close(); } else if (this.mode === 'photo') { if (out || c.take('photo')) this.close(); } else if (out) { if (this.mode === 'pause' || this.mode === 'trade') this.close(); else if (this.mode === 'settings') this.go(this.back); else if (this.mode === 'new') this.go('title'); }
    c.clear();
  }
  private navOn = false; private navT = 0;

  // ---- quiet pictures behind the title, and the ending
  private idleShot(dt: number): void { const st = this.stage, G = this.game, a = this.view.act!; st.yaw += dt * 0.05; G.p.x = a.x; G.p.z = a.z; G.p.y = 0; G.p.pose = 'nap'; const w = G.friend('moss')!; void w; const r = st.w / st.h; st.look.set(a.x, 1.2, a.z); const d = r < 1 ? 13 : 9.5; st.camera.position.set(a.x - Math.sin(st.yaw) * d, 3.4, a.z - Math.cos(st.yaw) * d); const sx = Math.cos(st.yaw), sz = -Math.sin(st.yaw), off = r > 1 ? 3.4 : 0; st.camera.lookAt(a.x + sx * off, r > 1 ? 1.9 : 3.4, a.z + sz * off); st.camera.updateMatrixWorld(); st.focus = d; }
  private ending(dt: number): void {
    const t = (this.endT += dt), st = this.stage, G = this.game; G.s.time = 7.6 + Math.min(1.5, t * 0.05); this.view.mode = 'end'; const big = 8.4, S = (a: number, b: number) => ease((t - a) / (b - a)); if (t < 0.2) this.fade = 1; G.p.x = 58; G.p.z = 60; G.p.y = 0; G.p.pose = 'crawl';
    const pose = t < 5 ? 'lie' : t < 9.5 ? 'sit' : t < 14.5 ? 'stand' : t < 18.5 ? 'step' : t < 20 ? 'stand' : 'cheer', walk = clamp(t - 14.5, 0, 4); this.view.act = { pose, x: 58, y: t < 5 ? 0.2 : 0, z: 54 + walk * 3.4, yaw: t < 5 ? 1.4 : turn(1.4, 0, Math.max(0, t - 5) * 1.2), k: walk * 1.05, big };
    if (this.endCue < 1 && t > 14.6) { this.endCue = 1; this.ears.play('star'); this.view.fx.add('spark', 60, 58, 9, 62, 0xffe9a0, { v: 14, up: 6, s: 2.4, life: 2.4, g: 1, box: 5 }); } if (this.endCue < 2 && t > 20) { this.endCue = 2; this.ears.play('giggle'); this.view.fx.add('heart', 40, 58, 14, 66, 0xff9fb0, { v: 14, up: 8, s: 2.6, life: 2.6, g: 2, box: 6 }); }
    const k = S(4, 16), a = -0.5 + k * 0.3, d = 44 - S(12, 20) * 11, tall = st.w < st.h ? 1.5 : 1; st.camera.position.set(58 + Math.sin(a) * d * tall, 9 + k * 5, 60 + Math.cos(a) * d * tall); st.camera.lookAt(58, 5 + k * 5, 58 + walk * 2); st.camera.updateMatrixWorld(); st.focus = d * 1.2; const c = this.controls; if (t > 23 && (c.take('act') || c.take('jump') || this.gui.p.released)) { this.endCue = 0; this.view.act = null; this.view.mode = 'play'; G.finish(); this.fade = 1; this.go('play'); this.stage.follow(G, 0, true); this.save(); } c.clear();
  }
  private endCue = 0;
  private photo(dt: number): void { const c = this.controls, st = this.stage; void c; void dt; st.follow(this.game, dt); }
  /** In photo mode the mouse, fingers and right stick still move the camera. */
  photoLook(): void { const L = this.controls.look, st = this.stage; st.yaw -= L.x; st.pitch += L.y; st.far = clamp(st.far * (1 + L.zoom * 0.08), 3.5, 26); this.controls.look = { x: 0, y: 0, zoom: 0 }; }

  private draw(u: Gui, dt: number): void {
    const G = this.game; if (this.mode === 'title') return this.title(u); if (this.mode === 'new') return this.fromNew(u); if (this.mode === 'settings') return this.settings(u); if (this.mode === 'end') return this.credits(u);
    if (this.mode === 'photo') { if (u.button('snap', u.W / 2 - 90, u.H - 66, 180, 48, { label: 'Take picture', col: CORAL })) this.onphoto(); if (u.button('close', u.W - 60, 18, 42, 42, { label: '×', size: 28, round: true })) this.close(); return; }
    if (!G.talk || this.mode !== 'play') hud(this, u); if (G.talk && this.mode === 'play') { talk(this, u); return; }
    if (this.mode === 'play') this.notes(u, dt); const k = ease(this.popT), pop = k < 1; if (pop) { u.g.save(); u.g.translate(u.W / 2, u.H / 2); u.g.scale(0.93 + 0.07 * k, 0.93 + 0.07 * k); u.g.translate(-u.W / 2, -u.H / 2 + (1 - k) * 14); } if (this.mode === 'menu') { this.tip = ''; menu(this, u); } if (this.mode === 'trade') trade(this, u); if (this.mode === 'pause') this.pause(u); if (pop) u.g.restore();
    if (G.p.pose === 'nap') { u.dim(Math.min(0.75, (3.2 - G.napT) * 0.32)); u.text('Zzz…', u.W / 2, u.H / 2, { size: 54, align: 'center', font: 'big', col: PAPER }); } if (G.p.pose === 'cry') u.text('A good cry…', u.W / 2, u.H * 0.3, { size: 40, align: 'center', font: 'big', col: PAPER, stroke: INK });
  }
  private notes(u: Gui, _dt: number): void { let y = u.H > u.W ? 230 : this.game.hold ? 118 : 92; for (const q of this.toasts) { const a = Math.min(1, q.t * 2, (3.4 - q.t) * 6), z = q.big ? 40 : 24; u.text(q.s, u.W / 2, y + (1 - a) * -10 + (q.big ? 14 : 0), { size: z, align: 'center', font: 'big', col: '#fff', stroke: INK, alpha: a, max: u.W - 60 }); if (q.sub) u.text(q.sub, u.W / 2, y + (q.big ? 40 : 22), { size: 16, align: 'center', col: PAPER, stroke: INK, alpha: a, max: u.W - 60 }); y += q.big ? 76 : 54; } }

  private logo(u: Gui, x: number, y: number, k: number): void { u.star(x + 178 * k, y - 92 * k, 26 * k, SUN, PAPER); u.text("Alex's", x, y - 52 * k, { size: 62 * k, font: 'big', col: CORAL, stroke: PAPER }); u.text('Great Crawl', x, y + 22 * k, { size: 88 * k, font: 'big', col: INK, stroke: PAPER }); }
  private title(u: Gui): void {
    const port = u.H > u.W, x = port ? 40 : Math.max(50, u.W * 0.07), k = port ? Math.min(1, (u.W - 70) / 500) : 1; let y = port ? 190 : Math.max(150, u.H * 0.28); this.logo(u, x, y, k); u.text('A very big adventure for a very small person', x + 2, y + 54 * k, { size: 21 * k, col: PAPER, stroke: INK }); y += 92 * k; const w = 270, h = 54;
    if (this.saved) { if (u.button('continue', x, y, w, h, { label: 'Carry on', sub: `Day ${this.saved.day}, level ${this.saved.lvl}`, col: CORAL, size: 24 })) this.start(structuredClone(this.saved)); y += h + 14; }
    if (u.button('new', x, y, w, h, { label: this.saved ? 'New crawl' : 'Start crawling', col: this.saved ? undefined : CORAL, size: 24 })) { this.pick = newSave(); if (this.saved) { this.pick.hair = this.saved.hair; this.pick.skin = this.saved.skin; } this.go('new'); } y += h + 14;
    if (u.button('settings', x, y, w, 46, { label: 'Settings' })) { this.back = 'title'; this.go('settings'); } if (this.shell.full && this.controls.touch && !this.shell.isFull()) { if (u.button('full', x, y + 60, w, 46, { label: 'Full screen' })) this.shell.full(); } u.text('Headphones are nice. A gamepad works too.', x + 2, u.H - 14, { size: 15, col: PAPER, stroke: INK, max: u.W - x - 20 });
  }
  private fromNew(u: Gui): void {
    const w = Math.min(u.W - 30, 640), h = 500, x = (u.W - w) / 2, y = Math.max(10, (u.H - h) / 2), s = this.pick; u.dim(0.35); u.panel(x, y, w, h); u.text('What does Alex look like?', x + w / 2, y + 52, { size: 28, align: 'center', font: 'big' }); const row = (label: string, L: number[], v: number, id: string, yy: number, set: (i: number) => void) => { u.text(label, x + 36, yy + 28, { size: 20, font: 'big' }); L.forEach((c, i) => { const bx = x + 110 + i * Math.min(76, (w - 150) / 6); if (u.button(id + i, bx, yy, Math.min(62, (w - 150) / 6 - 8), 42, { col: hex(c) })) { set(i); this.game.s.hair = s.hair; this.game.s.skin = s.skin; this.view.dress(this.game); } if (v === i) { u.g.strokeStyle = CORAL; u.g.lineWidth = 5; u.g.beginPath(); u.g.roundRect(bx - 3, yy - 3, Math.min(62, (w - 150) / 6 - 8) + 6, 48, 17); u.g.stroke(); } }); }; row('Hair', HAIR, s.hair, 'nh', y + 78, (i) => (s.hair = i)); row('Skin', SKIN, s.skin, 'ns', y + 134, (i) => (s.skin = i));
    const M: [Save['mode'], string, string][] = [['explorer', 'Explorer', 'The cat pounces, the bunnies raid. When it is all too much Alex has a cry and wakes up in his nest.'], ['cozy', 'Cozy', 'Nothing upsets Alex and nobody raids the fort. Good for small players and tired ones.']]; const cw = (w - 84) / 2; M.forEach(([id, n, d], i) => { const bx = x + 34 + i * (cw + 16), by = y + 200; if (u.button(`mode-${id}`, bx, by, cw, 158, { on: s.mode === id })) s.mode = id; u.text(n, bx + 20, by + 38, { size: 25, font: 'big' }); u.para(d, bx + 20, by + 66, cw - 38, { size: 15.5, lead: 21, weight: 600 }); });
    if (this.saved) u.text('This replaces your saved crawl.', x + w / 2, y + 388, { size: 16, align: 'center', col: '#c2412d' }); if (u.button('go', x + w / 2 - 30, y + h - 88, w / 2 - 6, 54, { label: 'Off we go', col: CORAL, size: 25 })) this.start({ ...s }); if (u.button('back', x + 34, y + h - 88, w / 2 - 80, 54, { label: 'Back' })) this.go('title');
  }
  private pause(u: Gui): void { const w = 380, h = 430, x = (u.W - w) / 2, y = (u.H - h) / 2; u.dim(); u.panel(x, y, w, h); u.text('A little sit down', x + w / 2, y + 56, { size: 30, align: 'center', font: 'big' }); const L: [string, string, () => void][] = [['resume', 'Keep crawling', () => this.close()], ['bagp', 'Bag and book', () => this.open('bag')], ['photo', 'Photo mode', () => this.go('photo')], ['settings', 'Settings', () => { this.back = 'pause'; this.go('settings'); }], ['quit', 'Save and leave', () => { this.save(); this.titleScene(); this.view.act = { pose: 'lie', x: 56, y: 0.35, z: 60, yaw: 2.2, k: 0 }; }]]; L.forEach(([id, n, f], i) => { if (u.button(id, x + 40, y + 84 + i * 63, w - 80, 50, { label: n, col: i ? undefined : CORAL })) f(); }); }
  private settings(u: Gui): void {
    const w = Math.min(u.W - 30, 560), h = 470, x = (u.W - w) / 2, y = (u.H - h) / 2, s = this.set; u.dim(0.4); u.panel(x, y, w, h); u.text('Settings', x + w / 2, y + 48, { size: 30, align: 'center', font: 'big' });
    const bar = (id: 'music' | 'sound' | 'sens', n: string, yy: number, lo: number, hi: number, st: number) => { u.text(n, x + 36, yy + 29, { size: 20, font: 'big' }); if (u.button(`${id}-`, x + w - 294, yy, 46, 42, { label: '−', size: 26 })) { s[id] = Math.max(lo, +(s[id] - st).toFixed(2)); this.apply(); } u.bar(x + w - 238, yy + 13, 148, 18, (s[id] - lo) / (hi - lo), TEAL); if (u.button(`${id}+`, x + w - 82, yy, 46, 42, { label: '+', size: 26 })) { s[id] = Math.min(hi, +(s[id] + st).toFixed(2)); this.apply(); } }; bar('music', 'Music', y + 70, 0, 1, 0.1); bar('sound', 'Sounds', y + 120, 0, 1, 0.1); bar('sens', 'Look speed', y + 170, 0.3, 2.5, 0.2);
    u.text('Look up and down', x + 36, y + 249, { size: 20, font: 'big', max: w - 330 }); if (u.button('invert', x + w - 294, y + 220, 258, 42, { label: s.invert ? 'Flipped' : 'Normal' })) { s.invert = !s.invert; this.apply(); } u.text('Shake and buzz', x + 36, y + 299, { size: 20, font: 'big', max: w - 330 }); const two = !!this.shell.full, bw = two ? 125 : 258; if (u.button('buzz', x + w - 294, y + 270, bw, 42, { label: s.buzz ? 'On' : 'Off' })) { s.buzz = !s.buzz; this.apply(); if (s.buzz) this.shell.buzz(60, 0.6); } if (two && u.button('full', x + w - 161, y + 270, bw, 42, { label: this.shell.isFull() ? 'Small screen' : 'Full screen', size: 17 })) this.shell.full!(); u.text('Picture', x + 36, y + 349, { size: 20, font: 'big' }); const Q = ['auto', 'low', 'medium', 'high'] as const; Q.forEach((q, i) => { if (u.button(`q-${q}`, x + w - 294 + i * 65, y + 320, 62, 42, { label: { auto: 'Auto', low: 'Low', medium: 'Mid', high: 'High' }[q], size: 16, on: s.quality === q })) { s.quality = q; this.apply(); this.resize(this.w, this.h, this.dpr); } }); u.text('High adds fur, shiny floors, a soft lens and deeper rugs.', x + w / 2, y + 384, { size: 14.5, align: 'center', col: FAINT }); if (u.button('done', x + w / 2 - 90, y + h - 70, 180, 48, { label: 'Done', col: CORAL })) this.go(this.back);
  }
  private credits(u: Gui): void { const t = this.endT, L: [number, number, string][] = [[1.5, 5, 'Morning.'], [5.2, 9.3, 'Everything is the right size again.'], [9.8, 14, 'Alex looks at the rug. Alex looks at his feet.'], [14.8, 19, 'And then…']], a = (p: number, q: number) => Math.min(1, (t - p) * 1.5, (q - t) * 1.5); for (const [p, q, s] of L) if (t > p && t < q) u.text(s, u.W / 2, u.H * 0.86, { size: 32, align: 'center', font: 'big', col: '#fff', stroke: INK, alpha: a(p, q), max: u.W - 50 }); if (t > 20) { const k = Math.min(1, (t - 20) * 0.8); u.g.globalAlpha = k; u.text('First step', u.W / 2, u.H * 0.2, { size: 76, align: 'center', font: 'big', col: CORAL, stroke: PAPER, alpha: k, max: u.W - 40 }); const s = this.game.s; u.text(`${s.day} day${s.day > 1 ? 's' : ''} asleep, ${s.bonks} bunnies bonked, ${s.socks.length} odd socks, ${Object.keys(s.firsts).length} firsts`, u.W / 2, u.H * 0.2 + 44, { size: 20, align: 'center', col: PAPER, stroke: INK, alpha: k, max: u.W - 40 }); if (t > 23) u.text('For Alex. The house is still there, every nap time.', u.W / 2, u.H * 0.9, { size: 22, align: 'center', col: PAPER, stroke: INK, max: u.W - 40, alpha: 0.75 + Math.sin(t * 3) * 0.25 }); } }
}
