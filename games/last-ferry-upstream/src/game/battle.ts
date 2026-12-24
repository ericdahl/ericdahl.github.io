// The battle on screen: the river of turns, the figures, the flying numbers.
import { backdrop } from '../art/backdrop';
import { CAST } from '../art/cast';
import { monster } from '../art/monsters';
import { person, type Pose } from '../art/people';
import { prop } from '../art/props';
import { ctxOf, hash, makeCanvas, noise } from '../art/px';
import { driftPic } from '../art/tiny';
import { DIM, GOLD, INK, List, RED, TEAL, type App, type Pen, type Row, type Scene } from './app';
import { Fight, autoPlay, type Ev, type Unit } from './fight';
import { BRACE, DRIFTS, FOES, GROUPS, ITEMS, SKILLS, STRIKE, WHOLE, known, type Act, type HeroId } from './rules';
import { gainXp, give, healAll, prefs, type State } from './state';
import { face } from './talk';
import { air, glowOf, shadow } from './view';

const POSES: Record<string, Pose> = { idle: {}, idle2: { bob: -0.6 }, ready: { crouch: 0.5, lean: 0.35, leg: 0.4 }, wind: { raise: 0.9, swing: -0.9, lean: -0.5, leg: -0.5 }, swing: { raise: 0.3, swing: 1.9, lean: 1, leg: 0.8 }, cast: { raise: 1, swing: 0.1, leg: 0.25 }, hurt: { lean: -0.9, shut: true, leg: -0.4 }, guard: { crouch: 0.8, raise: 0.6, swing: 0.5 }, win: { raise: 1, swing: 0, bob: 0.4 }, win2: { raise: 0.7, swing: 0.3, bob: -0.4, shut: true }, tired: { crouch: 0.7, lean: 0.55, leg: 0.3 }, tired2: { crouch: 0.9, lean: 0.6, leg: 0.3 }, down: { shut: true, lean: 0 } };
interface Body { u: Unit; x: number; y: number; hx: number; hy: number; pose: string; flash: number; col: string; fade: number; lift: number; shiver: number; show: number; /** how far knocked back, and how squashed */ knock: number; squash: number; /** gathering itself to strike: when, and for how long */ tell?: { t0: number; len: number; far: boolean }; ghost: number }
interface Bit { x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; col: string; s: number; img?: HTMLCanvasElement; rot?: number; spin?: number; add?: boolean }
const INDOORS = new Set(['crypt', 'belfry', 'barrow', 'dam', 'factory', 'light']);
/** What hangs in the air, by where the fight is, or else by the age. */
const AIR: Record<string, string> = { crypt: 'motes', belfry: 'motes', barrow: 'motes', dam: 'ash', factory: 'embers', weir: 'motes', light: 'motes', reed: 'motes', bell: 'leaves', mill: 'soot', mill2: 'motes', quiet: 'ash', quiet2: 'motes', sea: 'spray' };
/** Those that never touch the ground. */
const AIRY = new Set(['wisp', 'moth', 'paper', 'echo', 'gull', 'lampfish', 'weirkeeper']);
const HEAVY = new Set(['tick', 'crab', 'engine', 'ringer', 'sunstone', 'boar', 'letgo', 'nobody']);
interface Num { x: number; y: number; s: string; col: string; t: number; big?: boolean }
const EL: Record<string, string[]> = { water: ['#7fd8e8', '#dff8ff', '#3f9ac0'], ember: ['#ff9a3a', '#ffe08a', '#e0502a'], star: ['#ffe9a0', '#ffffff', '#c9a0ff'], wind: ['#d8f0d8', '#ffffff', '#9fc8b0'], still: ['#c0d0e8', '#ffffff', '#8fa0c8'], plain: ['#ffffff', '#ffe9c0', '#d8c8b0'] };
const ELNAME: Record<string, string> = { water: 'water', ember: 'ember', star: 'star', wind: 'wind', plain: 'blows', still: 'stillness' };
const sprites = new Map<string, { c: HTMLCanvasElement; ox: number; oy: number }>();
function hero(id: HeroId, pose: string) { const k = id + pose; let s = sprites.get(k); if (!s) { const a = person(CAST[id], 2, POSES[pose] ?? {}, 1.8); s = { c: a.canvas(), ox: a.ox, oy: a.oy }; sprites.set(k, s); } return s; }
function beast(look: string, dim?: string) { const k = `m${look}${dim ?? ''}`; let s = sprites.get(k); if (!s) { const a = monster(look, 1.18, dim); s = { c: a.canvas(), ox: a.ox, oy: a.oy }; sprites.set(k, s); } return s; }

export interface BattleIn { theme: string; back: string; group: string; music?: string; noFlee?: boolean; lesson?: boolean; cut?: number; helpers?: string[] }
export class Battle implements Scene {
  f!: Fight; bodies: Body[] = []; bits: Bit[] = []; nums: Num[] = []; bg: HTMLCanvasElement; hz = 96; private size = ''; result = ''; private t = 0;
  private mode: 'none' | 'root' | 'skill' | 'item' | 'target' = 'none'; private root!: List; private sub!: List; private ids: string[] = []; private act: Act | null = null; private pair?: Unit; private item = ''; private pick = 0; private choice: { act?: Act; item?: string; tg?: Unit; pair?: Unit; flee?: boolean } | null = null;
  private who: Unit | null = null; private banner = ''; private bannerT = 0; private lineT = ''; private lineAt = 0; private ring: { x: number; y: number; at: number; len: number; done: boolean; guard: boolean } | null = null; private pos = new Map<string, number>(); private spoils: string[] | null = null; private wash = 0; private washCol = '#fff'; auto = false; private hint = ''; private zoom = 1; private zoomTo = 1; private fx = 0; private fy = 0; private toX = 0; private toY = 0; private title: { n: string; s: string; t: number } | null = null; private flown = new Map<number, number>();
  constructor(private a: App, private st: State, private cfg: BattleIn) { this.size = `${a.W}x${a.H}`; this.bg = backdrop(cfg.theme, cfg.back, a.W, a.H, this.hz, cfg.group.length); this.setup(st.diff); }
  private setup(diff: number) {
    const s = this.st; this.f = new Fight(s.party.map((id) => ({ id, hp: Math.max(1, s.heroes[id].hp), br: s.heroes[id].br, worn: s.heroes[id].worn })), GROUPS[this.cfg.group]!, s.lv, diff, Math.floor(this.a.t * 1000) ^ (s.wins * 7919)); this.f.flow = !this.cfg.lesson;
    if (this.cfg.cut) for (const u of this.f.live(1)) { u.hp = Math.round(u.hp * (1 - this.cfg.cut)); }
    this.bodies = this.f.units.map((u) => {
      const [x, y] = this.stand(u); return { u, x: u.side ? x + this.a.W * 0.5 : x - this.a.W * 0.4, y, hx: x, hy: y, pose: 'idle', flash: 0, col: '#fff', fade: 1, lift: 0, shiver: 0, show: u.hp, knock: 0, squash: 0, ghost: 0 };
    });
    this.pos.clear(); this.result = ''; this.spoils = null;
  }
  /** Where somebody stands. */
  private stand(u: Unit): [number, number] {
    const s = this.st, W = this.a.W, H = this.a.H, foes = this.f.units.filter((q) => q.side), big = foes.some((q) => q.def?.boss);
    const i = u.side ? foes.indexOf(u) : s.party.indexOf(u.hero!), n = u.side ? foes.length : s.party.length;
    const y0 = this.hz + 34, low = H - 88;
    const y = u.side ? (big ? H - 82 : y0 + 4 + (n > 1 ? i / (n - 1) : 0.5) * (H - 90 - y0)) : y0 + (n > 1 ? i / (n - 1) : 0.5) * (low - y0);
    const x = u.side ? (big ? W * 0.73 : W * 0.72 + (i % 2 ? 58 : -18) - (n === 1 ? 10 : 0)) : W * 0.3 - (i % 2 ? 46 : 0) - i * 10;
    return [x, y];
  }
  /** The window changed shape: a new view, and everybody in their place in it. */
  private refit() {
    this.size = `${this.a.W}x${this.a.H}`; this.bg = backdrop(this.cfg.theme, this.cfg.back, this.a.W, this.a.H, this.hz, this.cfg.group.length);
    for (const b of this.bodies) { const [x, y] = this.stand(b.u); b.x = b.hx = x; b.y = b.hy = y; (b as unknown as { mv: object }).mv = {}; }
  }
  body(u: Unit) { return this.bodies.find((b) => b.u === u || b.u.key === u.key)!; }

  /** Lean in towards something, or stand back again. */
  private lean(z: number, x = this.a.W / 2, y = this.a.H / 2) { this.zoomTo = z; this.toX = x; this.toY = y; }
  /** How the picture is shifted while leaning in: scale, then the offset. Never shows past the edge of the scene. */
  private view(): [number, number, number] { const z = this.zoom, W = this.a.W, H = this.a.H, x = Math.max(0, Math.min(W * z - W, this.fx * z - W / 2)), y = Math.max(0, Math.min(H * z - H, this.fy * z - H / 2)); return [z, -x, -y]; }

  async run(): Promise<string> {
    const { a } = this; this.zoom = 1.16; this.fx = this.toX = a.W * 0.7; this.fy = this.toY = a.H * 0.5; this.lean(1); a.snd.music(this.tune);
    for (;;) {
      for (const b of this.bodies) void this.move(b, b.hx, b.hy, 0.5);
      await a.wait(0.65); const big = this.f.live(1).find((u) => u.def!.boss); if (big && !this.title) { this.title = { n: big.name, s: big.def!.note ?? '', t: 0 }; this.lean(1.12, a.W * 0.72, a.H * 0.45); a.snd.play('boom'); a.shake = 3; const t0 = a.t; await a.until(() => a.t - t0 > 2.3 || (a.t - t0 > 0.4 && (a.inp.hit.has('ok') || a.inp.tap))); this.title.t = 99; this.lean(1); await a.wait(0.2); }
      if (this.cfg.lesson) await this.line('The river at the top is time. Whoever reaches the landing on the right acts next.');
      const r = await this.loop();
      if (r !== 'lost') { this.result = r; break; }
      a.snd.music('sad'); this.lean(1); await a.wait(1); this.lineT = '';
      this.root = new List([{ label: 'Try that again' }, { label: 'Try again, with gentler foes' }, { label: 'Go back to the last save' }]); this.mode = 'root'; this.who = null; this.hint = 'The river closes over you. It opens again.';
      let p: number | null = null; this.asking = (n) => { p = n; }; await a.until(() => p !== null); this.asking = null; this.mode = 'none'; this.hint = '';
      if (p === 2) { this.result = 'load'; break; }
      await a.fade(1, 0.3); healAll(this.st); this.setup(p === 1 ? 0 : this.st.diff); this.bits = []; this.nums = []; a.snd.music(this.tune); void a.fade(0, 0.3);
    }
    return this.result;
  }
  private get tune() { return this.cfg.music ?? (GROUPS[this.cfg.group]!.some((k) => FOES[k]!.boss) ? 'boss' : /^(quiet|sea|weir)/.test(this.cfg.theme) ? 'battle2' : 'battle'); }
  private asking: ((n: number) => void) | null = null;
  /** Carry the bruises out, less a quarter: people get their breath back. */
  private keep(won = 0) { for (const u of this.f.units) if (u.hero) { const h = this.st.heroes[u.hero]; h.hp = Math.min(u.s.hp, Math.max(1, Math.round(u.hp + u.s.hp * 0.25 * won))); h.br = Math.min(u.s.br, Math.round(u.br + u.s.br * 0.3 * won)); } }

  private async loop(): Promise<string> {
    const { a, f } = this; let first = true;
    for (;;) {
      const u = f.next(); this.who = u; await a.wait(this.a.hurry ? 0.08 : 0.22);
      const ev: Ev[] = [], ok = f.begin(u, ev); await this.show(ev, u);
      if (!ok) { if (u.hp > 0) f.end(u, 60); }
      else if (u.side) await this.foeTurn(u);
      else {
        const b = this.body(u); b.pose = 'ready'; void this.move(b, b.hx + 14, b.hy, 0.14); a.snd.play('ready');
        if (this.cfg.lesson && first) { first = false; this.hint = 'Pick Strike. When the ring closes on the foe, press again for a clean hit.'; }
        const c: NonNullable<Battle['choice']> = this.auto ? autoPlay(f, u, this.st.items) : await this.choose(u); this.hint = '';
        if (c.flee) { if (Math.random() < 0.75) { await this.line('You get away.'); this.keep(); return 'fled'; } await this.line('They are between you and the road.'); f.end(u, 80); }
        else if (c.item) { give(this.st, c.item, -1); b.pose = 'cast'; await a.wait(0.2); if (ITEMS[c.item]!.hurl) { const q = ITEMS[c.item]!.tgt === 'foes' ? f.live(1) : [c.tg!]; this.launch('hurl', b, q.map((x) => this.body(x)), 0.4, 'plain'); await a.wait(0.4); } await this.show(f.use(u, c.item, c.tg), u); }
        else await this.heroAct(u, c.act!, c.tg, c.pair);
        b.pose = 'idle'; void this.move(b, b.hx, b.hy, 0.16);
      }
      this.who = null;
      if (f.over === 'won') { await this.won(); return 'won'; }
      if (f.over === 'lost') return 'lost';
    }
  }
  private async heroAct(u: Unit, act: Act, tg?: Unit, pair?: Unit) {
    const { a, f } = this, b = this.body(u), them = f.targets(u, act, tg), hostile = act.kind === 'hit' || act.kind === 'magic', pb = pair && this.body(pair);
    if (act.id !== 'strike') this.call(act.name); b.pose = act.kind === 'hit' ? 'wind' : 'cast'; if (pb) { pb.pose = 'cast'; void this.move(pb, b.x - 10, pb.hy, 0.2); }
    if (act.id === 'river') for (const q of this.bodies) if (!q.u.side) q.pose = 'cast';
    if (act.id !== 'strike' && act.id !== 'brace') { a.snd.play('charge'); for (const q of [b, pb]) if (q) this.puff(q.x, q.y - 20, EL[act.el]!, 14, 26); }
    let k = 1;
    if (hostile) {
      const t0 = this.body(them[0]!), melee = act.kind === 'hit' && act.fx !== 'sling' && act.fx !== 'skip';
      if (melee) { b.ghost = 0.3; await this.move(b, t0.x - 44, t0.y + 1, 0.2); } if (hostile && !this.auto) this.lean(melee ? 1.1 : 1.05, t0.x - (melee ? 16 : 40), t0.y - 20);
      k = await this.timing(t0.x, t0.y - 24, act.id === 'strike' ? 0.42 : 0.62, false, u, act, them); b.pose = act.kind === 'hit' ? 'swing' : 'cast';
    } else await a.wait(0.24);
    const ev = f.do(u, act, tg, k, them, pair); if (hostile && act.kind === 'hit' && act.fx !== 'sling' && act.fx !== 'skip') { const t0 = this.body(them[0]!); this.bits.push({ x: t0.x - 6, y: t0.y - 24, vx: 0, vy: 0, g: 0, life: 0.2, max: 0.2, col: EL[act.el]![1]!, s: -2 }); } await this.show(ev, u); this.lean(1);
    if (pb) { pb.pose = 'idle'; void this.move(pb, pb.hx, pb.hy, 0.2); } for (const q of this.bodies) if (!q.u.side && q.u.hp > 0 && q.pose === 'cast') q.pose = 'idle';
  }
  private async foeTurn(u: Unit) {
    const { a, f } = this, b = this.body(u), p = f.foePlan(u);
    if (p.wind) { b.shiver = 1; a.snd.play('charge'); this.lean(1.08, b.x, b.y - 30); await this.show(f.foeWind(u, p.wind), u); this.lean(1); return; }
    if (p.act.name && (p.act.kind !== 'hit' || u.def!.boss)) this.call(p.act.name);
    const harm = p.act.kind === 'hit' || p.act.kind === 'magic'; let k = 1; if (harm) b.tell = { t0: a.t, len: a.hurry ? 0.43 : 0.62, far: p.act.kind === 'magic' }; void this.move(b, b.hx - (u.def!.boss ? 14 : 22), b.hy, 0.2);
    if (harm && p.tg.length) { const t0 = this.body(p.tg[0]!); if (p.act.kind === 'hit' && !u.def!.boss && p.act.tgt !== 'foes') void this.move(b, t0.x + 40, t0.y + 1, 0.42); k = await this.timing(t0.x, t0.y - 22, 0.62, true, u, p.act, p.tg); } else await a.wait(0.3);
    b.shiver = 0; b.tell = undefined; if (harm && p.act.kind === 'hit') for (const t of p.tg.slice(0, 1)) { const q = this.body(t); this.bits.push({ x: q.x + 4, y: q.y - 22, vx: 0, vy: 0, g: 0, life: 0.2, max: 0.2, col: '#ffd0b0', s: -3 }); } await this.show(f.foeDo(u, p.act, p.tg, k), u); void this.move(b, b.hx, b.hy, 0.2);
  }
  /** The ring that closes. Press as it shuts: harder blows, softer knocks. */
  private async timing(x: number, y: number, len: number, guard: boolean, u: Unit, act: Act, them: Unit[]) {
    const { a } = this; if (a.hurry) len *= 0.7;
    this.ring = { x, y, at: a.t + len, len, done: false, guard }; const end = this.ring.at; let good = 0, best = false;
    this.launch(act.fx, this.body(u), them.map((t) => this.body(t)), len, act.el);
    this.press = () => { if (!this.ring || this.ring.done) return; this.ring.done = true; const off = Math.abs(end - a.t); if (off < 0.13) { good = 1; best = off < 0.045; a.snd.play('clean', best ? 1.2 : 1); } };
    const late = this.press; await a.until(() => a.t >= end + 0.03); if (!this.ring.done) { const lim = a.t + 0.07; await a.until(() => a.t >= lim || good === 1); }
    this.press = null; void late; const auto = this.auto || this.st.steady; this.ring = null;
    if (good) { this.nums.push({ x, y: y - 22, s: best ? (guard ? 'Like a rock' : 'Perfect') : guard ? 'Well held' : 'Clean', col: best ? GOLD : TEAL, t: 0 }); this.puff(x, y, best ? ['#ffe9a0', '#ffffff'] : ['#7fe0d0', '#dffcf6'], best ? 16 : 8, 80); }
    return guard ? (best ? 0.5 : good ? 0.62 : auto ? 0.85 : 1) : best ? 1.35 : good ? 1.25 : auto ? 1.1 : 1;
  }
  private press: (() => void) | null = null;
  private call(s: string) { this.banner = s; this.bannerT = 1.4; }
  private async line(s: string) { this.lineT = s; this.lineAt = this.a.t; const t0 = this.a.t; await this.a.until(() => (this.a.t - t0 > 0.25 && (this.a.inp.hit.has('ok') || this.a.inp.tap)) || this.a.t - t0 > 1.2 + s.length * 0.045); this.lineT = ''; }
  private move(b: Body, x: number, y: number, s: number) { const x0 = b.x, y0 = b.y, t0 = this.a.t, id = {}; (b as unknown as { mv: object }).mv = id; return this.a.until(() => { if ((b as unknown as { mv: object }).mv !== id) return true; const k = Math.min(1, (this.a.t - t0) / s), e = 1 - (1 - k) ** 2; b.x = x0 + (x - x0) * e; b.y = y0 + (y - y0) * e; return k >= 1; }); }

  private async show(ev: Ev[], by: Unit) {
    const { a } = this, fast = a.hurry ? 0.5 : 1;
    for (const e of ev) {
      if (e.k === 'act') { if (e.kind === 'heal' || e.kind === 'aid') { this.launch(e.fx, this.body(by), e.tg.map((t) => this.body(t)), 0.3, e.el); a.snd.play(e.kind === 'heal' || e.fx === 'item' ? 'heal' : e.fx === 'rewind' ? 'rewind' : 'aid'); await a.wait(0.3 * fast); } else { a.snd.play(`hit-${e.el}`); this.impact(e.fx, e.tg.map((t) => this.body(t)), e.el); } continue; }
      if (e.k === 'say') { await this.line(e.t); continue; }
      if (e.k === 'adrift') { a.snd.play('float'); if (!this.st.met.includes('drift')) { this.st.met.push('drift'); await this.line(`Something is coming down the river: ${DRIFTS[e.id].txt} Whoever lands next after it gets it, friend or foe.`); } continue; }
      if (!('who' in e)) continue;
      const b = this.body(e.who); if (!b) continue;
      const nx = b.x + (hash(this.nums.length, Math.floor(a.t * 60)) - 0.5) * 16, ny = b.y - (e.who.side ? 34 : 40);
      if (e.k === 'drift') { const d = DRIFTS[e.id], kind = d.good !== !!e.who.side; this.nums.push({ x: nx, y: ny - 10, s: e.n ? `${d.name}, ${e.n}` : e.id === 'bottle' && e.who.side ? 'Bad news' : d.name, col: kind ? TEAL : '#ffb24a', t: 0, big: true }); for (let i = 0; i < 3; i++) this.bits.push({ x: b.x + (i - 1) * 8, y: b.y - 60 - i * 6, vx: 0, vy: 60, g: 90, life: 0.45, max: 0.45, col: '#fff', s: 3, img: driftPic(e.id), rot: i, spin: 4 }); a.snd.play(e.id === 'log' ? 'thud' : e.id === 'weed' ? 'splash' : 'get'); if (e.id === 'log') { b.knock = e.who.side ? 16 : -16; a.shake = 2; } await a.wait(0.45 * fast); continue; }
      if (e.k === 'hit') {
        if (e.back) { this.nums.push({ x: nx, y: ny, s: 'Returned', col: GOLD, t: 0 }); a.snd.play('clean'); await a.wait(0.2); continue; }
        b.flash = 1; b.col = e.weak ? '#ffe08a' : '#ffffff'; { const f1 = Math.min(1, e.n / e.who.s.hp * 3 + 0.25), hv = e.who.def?.boss || HEAVY.has(e.who.def?.look ?? '') ? 0.45 : 1; b.knock = (e.who.side ? 1 : -1) * 15 * f1 * hv; b.squash = 0.22 * f1; } if (!e.who.side) { b.pose = 'hurt'; a.shake = Math.min(4, 1 + e.n / e.who.s.hp * 10); } else if (e.n > e.who.s.hp * 0.2) a.shake = 2;
        this.nums.push({ x: nx, y: ny, s: `${e.n}`, col: e.who.side ? (e.weak ? '#ffe08a' : e.firm ? '#9fb0c0' : '#ffffff') : RED, t: 0, big: e.weak }); if (e.weak) { this.nums.push({ x: nx, y: ny - 13, s: 'Weak spot', col: GOLD, t: -0.05 }); this.know(e.who); }
        this.puff(b.x, b.y - 20, ['#ffffff', '#ffe9c0'], 6, 60); await a.wait((e.weak || e.n > e.who.s.hp * 0.3 ? 0.15 : 0.09) * fast);
      } else if (e.k === 'heal') { if (e.n > 0) { this.nums.push({ x: nx, y: ny, s: `${e.n}`, col: '#8ff0a0', t: 0 }); this.rise(b.x, b.y, '#8ff0a0', 9); } await a.wait(0.08 * fast); }
      else if (e.k === 'breath') { if (e.n > 0) this.nums.push({ x: nx, y: ny, s: `+${Math.round(e.n)} breath`, col: '#9fc8ff', t: 0 }); }
      else if (e.k === 'dot') { this.nums.push({ x: nx, y: ny, s: `${e.n}`, col: e.st === 'burn' ? '#ff9a3a' : '#e8d0ff', t: 0 }); b.flash = 0.6; this.puff(b.x, b.y - 16, EL[e.st === 'burn' ? 'ember' : 'wind']!, 7, 40); await a.wait(0.25 * fast); }
      else if (e.k === 'push') { if (Math.abs(e.n) > 12) this.nums.push({ x: nx, y: b.y - 6, s: e.n > 0 ? '« upstream' : 'downstream »', col: '#7fd8e8', t: -0.08 }); }
      else if (e.k === 'st') { const n = { burn: 'Burning', cut: 'Cut', soft: 'Guard down', might: 'Edge on', stout: 'Braced', mirror: 'Return address', held: 'Held still', mend: 'Mending' }[e.st]; this.nums.push({ x: nx, y: ny - 10, s: n, col: '#e8d8ff', t: -0.12 }); }
      else if (e.k === 'skip') { this.nums.push({ x: nx, y: ny, s: 'Held still', col: '#c0d0e8', t: 0 }); await a.wait(0.4 * fast); }
      else if (e.k === 'wind') { this.nums.push({ x: nx, y: ny - 8, s: `${e.name}…`, col: RED, t: -0.3, big: true }); this.puff(b.x, b.y - 30, EL.ember!, 18, 40); await a.wait(0.5 * fast); }
      else if (e.k === 'broke') { b.shiver = 0; this.nums.push({ x: nx, y: ny - 12, s: 'Broken off', col: TEAL, t: -0.2, big: true }); a.snd.play('clean'); await a.wait(0.3 * fast); }
      else if (e.k === 'down') { if (e.who.side) { a.snd.play('dissolve'); this.puff(b.x, b.y - 20, ['#dfe8f4', '#9fb0c8', '#ffffff'], 26, 70); const t0 = a.t; void a.until(() => { b.fade = Math.max(0, 1 - (a.t - t0) / (e.who.def!.boss ? 1.5 : 0.7)); if (Math.random() < 0.5) this.bit(b.x + (Math.random() - 0.5) * 40, b.y - 10 - (1 - b.fade) * 40, 10 + Math.random() * 30, -30, ['#dfe8f4', '#9fd8e8', '#ffffff'][Math.floor(Math.random() * 3)]!, 0.5, 2); return b.fade <= 0; }); if (e.who.def!.boss) { this.wash = 1; a.shake = 6; this.lean(1.14, b.x, b.y - 40); for (let i = 0; i < 5; i++) { this.bits.push({ x: b.x + (Math.random() - 0.5) * 70, y: b.y - 20 - Math.random() * 70, vx: 0, vy: 0, g: 0, life: 0.3, max: 0.3, col: '#ffffff', s: -1 }); a.shake = 5; a.snd.play('hit-plain'); await a.wait(0.22); } await a.wait(0.3); this.lean(1); } } else { b.pose = 'down'; a.snd.play('down'); } await a.wait(0.25 * fast); }
      else if (e.k === 'up') { b.pose = 'idle'; b.fade = 1; this.rise(b.x, b.y, '#ffe9a0', 14); a.snd.play('heal'); await a.wait(0.3); }
    }
    await a.wait(0.2 * fast); for (const b of this.bodies) if (!b.u.side && b.u.hp > 0 && b.pose === 'hurt') b.pose = 'idle';
  }
  private know(u: Unit) { const k = `weak:${u.def!.name}`; if (!this.st.met.includes(k)) this.st.met.push(k); }

  // ---- sparks
  private bit(x: number, y: number, vx: number, vy: number, col: string, life = 0.6, s = 2, o: Partial<Bit> = {}) { if (this.bits.length < 420) this.bits.push({ x, y, vx, vy, g: 0, life, max: life, col, s, ...o }); }
  private puff(x: number, y: number, cols: string[], n: number, v: number) { for (let i = 0; i < n; i++) { const t = Math.random() * 6.28, q = v * (0.4 + Math.random()); this.bit(x, y, Math.cos(t) * q, Math.sin(t) * q * 0.8, cols[i % cols.length]!, 0.3 + Math.random() * 0.4, 1 + (i % 3), { g: 50 }); } }
  private rise(x: number, y: number, c: string, n: number) { for (let i = 0; i < n; i++) this.bit(x + (Math.random() - 0.5) * 24, y - Math.random() * 12, 0, -30 - Math.random() * 40, i % 3 ? c : '#ffffff', 0.6 + Math.random() * 0.4, 1 + (i % 2), { add: true }); }
  private shoot(from: Body, to: Body, len: number, col: string[], s = 3, arc = 40, img?: HTMLCanvasElement, delay = 0) { const go = () => { const L = Math.max(0.05, len - delay), dx = to.x - from.x - 12, dy = to.y - 24 - (from.y - 30); this.bit(from.x + 12, from.y - 30, dx / L, dy / L - arc * 2 / L, col[0]!, L, s, { g: arc * 4 / (L * L), img, spin: 9 }); }; if (delay) void this.a.wait(delay).then(go); else go(); }
  private pic(kind: string, o: Record<string, unknown> = {}) { return prop(kind, o, 'bell').c; }
  private letter() { const k = 'letterfx'; let s = sprites.get(k); if (!s) { const c = makeCanvas(11, 8), g = ctxOf(c); g.fillStyle = '#3a2a40'; g.fillRect(0, 0, 11, 8); g.fillStyle = '#f2e8d2'; g.fillRect(1, 1, 9, 6); g.fillStyle = '#c9b89a'; for (let i = 0; i < 5; i++) { g.fillRect(1 + i, 1 + i * 0.7, 1, 1); g.fillRect(9 - i, 1 + i * 0.7, 1, 1); } g.fillStyle = '#b8383c'; g.fillRect(5, 4, 2, 2); s = { c, ox: 5, oy: 4 }; sprites.set(k, s); } return s.c; }
  private launch(fx: string, b: Body, tg: Body[], len: number, el: string) {
    const c = EL[el] ?? EL.plain!, all = tg.filter(Boolean), { a } = this; if (!all.length) return;
    if (['sling', 'skip', 'star'].includes(fx)) all.forEach((t, i) => this.shoot(b, t, len, fx === 'sling' ? ['#c8ccd8'] : c, 3, 30, undefined, i * 0.05));
    else if (['letter', 'paper', 'storm', 'lanterns', 'mirror'].includes(fx)) { const n = fx === 'letter' ? 1 : fx === 'storm' ? 34 : 14; for (let i = 0; i < n; i++) this.shoot(b, all[i % all.length]!, len, c, 3, 20 + Math.random() * 50, this.letter(), Math.random() * len * 0.5); if (fx === 'storm') a.shake = 2; }
    else if (fx === 'hurl') all.forEach((t) => this.shoot(b, t, len, ['#d8b890'], 6, 44));
    else if (fx === 'maud' || fx === 'iron') all.forEach((t) => this.bits.push({ x: t.x, y: t.y - 230, vx: 0, vy: 0, g: 2 * 190 / (len * len), life: len + 0.25, max: 9, col: '#fff', s: 3, img: fx === 'maud' ? this.pic('bell', { s: 1.3 }) : this.pic('anvil') }));
    else if (['wave', 'tide', 'tidetable', 'river', 'bottle'].includes(fx)) { const n = fx === 'river' ? 150 : fx === 'tide' ? 110 : 60, dir = b.u.side ? -1 : 1, x0 = b.u.side ? a.W + 20 : -20; for (let i = 0; i < n; i++) this.bit(x0 - dir * Math.random() * 60, this.hz + 20 + Math.random() * 120, dir * (a.W * 0.9 / len) * (0.8 + Math.random() * 0.4), Math.sin(i) * 30, c[i % 3]!, len + 0.3, 3 + (i % 4), {}); if (fx === 'river') { this.wash = 0.6; this.washCol = '#dff8ff'; a.shake = 5; } }
    else if (['nine', 'solstice', 'starpost'].includes(fx)) all.forEach((t, i) => { for (let k = 0; k < (fx === 'solstice' ? 26 : 7); k++) void a.wait(Math.random() * len * 0.5).then(() => this.bit(t.x + 70 + Math.random() * 40 - 20, t.y - 190, -75 / (len * 0.5), 170 / (len * 0.5), c[(k + i) % 3]!, len * 0.5, 2 + (k % 3), { add: true })); });
    else if (['pour', 'steam', 'forge', 'ember'].includes(fx)) all.forEach((t) => { for (let k = 0; k < 16; k++) void a.wait(len * 0.4 + Math.random() * len * 0.5).then(() => this.bit(t.x + (Math.random() - 0.5) * 44, t.y + 2, (Math.random() - 0.5) * 20, -50 - Math.random() * 70, (fx === 'steam' ? ['#ffffff', '#dfe8f0', '#ffb24a'] : c)[k % 3]!, 0.5, 3 + (k % 3), { add: fx !== 'steam' })); });
    else if (['eddy', 'water', 'still', 'wind'].includes(fx)) all.forEach((t) => { for (let k = 0; k < 22; k++) void a.wait(Math.random() * len).then(() => { const q = Math.random() * 6.28; this.bit(t.x + Math.cos(q) * 34, t.y - 18 + Math.sin(q) * 14, -Math.sin(q) * 90 - Math.cos(q) * 60, Math.cos(q) * 40, c[k % 3]!, 0.45, 2 + (k % 2)); }); });
    else if (['heal', 'item', 'stars', 'haste', 'might', 'guard', 'raise', 'brace', 'rewind'].includes(fx)) all.forEach((t) => this.rise(t.x, t.y, { heal: '#8ff0a0', item: '#8ff0a0', stars: '#ffe9a0', haste: '#7fd8e8', might: '#ff9a3a', guard: '#c9b27a', raise: '#ffffff', brace: '#c9b27a', rewind: '#d8c0ff' }[fx]!, fx === 'stars' ? 20 : 12));
    if (fx === 'rewind') { this.wash = 0.4; this.washCol = '#d8c0ff'; }
  }
  private impact(fx: string, tg: Body[], el: string) { const c = EL[el] ?? EL.plain!; for (const t of tg) { this.puff(t.x, t.y - 22, c, 12, 90); this.bits.push({ x: t.x, y: t.y - 22, vx: 0, vy: 0, g: 0, life: 0.22, max: 0.22, col: c[1]!, s: -1 }); this.burst(t, el); } if (['maud', 'iron', 'toll', 'solstice', 'river', 'tide'].includes(fx)) { this.a.shake = 5; this.wash = 0.35; this.washCol = '#fff6d8'; this.a.snd.play(fx === 'toll' || fx === 'maud' ? 'bell' : 'boom'); } }

  /** What each sort of blow leaves in the air. */
  private burst(t: Body, el: string) {
    const c = EL[el] ?? EL.plain!, R = Math.random;
    if (el === 'ember') for (let i = 0; i < 18; i++) this.bit(t.x + (R() - 0.5) * 46, t.y + 2 - R() * 8, (R() - 0.5) * 24, -70 - R() * 110, c[i % 3]!, 0.35 + R() * 0.3, 2 + (i % 4), { add: true });
    else if (el === 'water') for (let i = 0; i < 22; i++) this.bit(t.x + (R() - 0.5) * 20, t.y - 8, (R() - 0.5) * 150, -80 - R() * 110, c[i % 3]!, 0.5 + R() * 0.25, 2 + (i % 3), { g: 420 });
    else if (el === 'star') for (let i = 0; i < 4; i++) this.bits.push({ x: t.x + (R() - 0.5) * 44, y: t.y - 14 - R() * 40, vx: 0, vy: 0, g: 0, life: 0.2 + i * 0.07, max: 0.2 + i * 0.07, col: c[i % 3]!, s: -4, add: true });
    else if (el === 'wind') for (let i = 0; i < 16; i++) { const q = i / 16 * 6.28; this.bit(t.x + Math.cos(q) * 12, t.y - 22 + Math.sin(q) * 8, Math.cos(q + 1.3) * 120, Math.sin(q + 1.3) * 60 - 20, c[i % 3]!, 0.4, i % 3 ? 2 : 4); }
    else if (el === 'still') for (let i = 0; i < 12; i++) this.bit(t.x + (R() - 0.5) * 50, t.y - 50 + R() * 40, 0, 14, c[i % 3]!, 0.7, 2 + (i % 3));
    else for (let i = 0; i < 8; i++) { const q = i / 8 * 6.28 + 0.3; this.bit(t.x, t.y - 22, Math.cos(q) * 170, Math.sin(q) * 130, c[i % 3]!, 0.2, 3); }
  }
  // ---- choosing
  private choose(u: Unit) {
    this.choice = null; this.rootFor(u); this.mode = 'root';
    return this.a.until(() => this.choice !== null).then(() => { this.mode = 'none'; return this.choice!; });
  }
  private rootFor(u: Unit) {
    const p = this.f.partner(u), rows: Row[] = [{ label: 'Strike', tip: STRIKE[u.hero!].txt }, { label: 'Skills', tip: 'Things that cost breath.' }];
    if (this.f.canRiver()) rows.push({ label: 'The Whole River', col: TEAL, tip: WHOLE.txt });
    else rows.push(p ? { label: p.act.name, col: TEAL, tip: p.act.txt + ` ${p.act.cost} breath each.` } : { label: 'Together', off: true, tip: '' });
    rows.push({ label: 'Items', off: !this.bag().length, tip: 'What is in the bag.' }, { label: 'Brace', tip: BRACE.txt }, { label: 'Get away', off: !!this.cfg.noFlee || this.f.live(1).some((q) => q.def!.boss), tip: 'Usually works.' });
    this.root = new List(rows, 2);
  }
  private bag() { return Object.keys(this.st.items).filter((k) => !ITEMS[k]!.key && this.st.items[k]); }
  private aim(act: Act | null, item = '') {
    this.act = act; this.item = item; const tgt = act ? act.tgt : ITEMS[item]!.tgt;
    if (tgt === 'foes' || tgt === 'allies' || tgt === 'self' || tgt === 'rand') { this.choice = { act: act ?? undefined, item: item || undefined, pair: this.pair, tg: tgt === 'self' ? this.who! : undefined }; return; }
    this.mode = 'target'; const l = this.aims(); if (!l.length) { this.a.snd.play('no'); this.mode = 'root'; return; } this.pick = Math.max(0, tgt === 'foe' ? l.findIndex((q) => q.wind) : l.reduce((m, q, i) => (q.hp / q.s.hp < l[m]!.hp / l[m]!.s.hp ? i : m), 0));
  }
  private aims() { const t = this.act ? this.act.tgt : ITEMS[this.item]!.tgt; return t === 'foe' ? this.f.live(1) : t === 'fallen' ? this.f.units.filter((q) => !q.side && q.hp <= 0) : this.f.live(0); }

  update(dt: number) {
    if (this.size !== `${this.a.W}x${this.a.H}`) this.refit();
    this.t += dt; const k = this.a.inp; this.a.hurry = k.held.has('fast') || prefs.brisk; if (this.title) this.title.t += dt; { const q = Math.min(1, dt * 7); this.zoom += (this.zoomTo - this.zoom) * q; this.fx += (this.toX - this.fx) * q; this.fy += (this.toY - this.fy) * q; }
    if (this.press && (k.hit.has('ok') || k.press)) this.press();
    if (k.hit.has('next')) { this.auto = !this.auto; if (this.auto && this.mode !== 'none' && this.who?.hero && !this.asking) this.choice = autoPlay(this.f, this.who, this.st.items); }
    for (const b of this.bodies) { b.knock *= Math.exp(-dt * 9); b.squash *= Math.exp(-dt * 10); b.ghost = Math.max(0, b.ghost - dt); b.flash = Math.max(0, b.flash - dt * 5); b.show += (b.u.hp - b.show) * Math.min(1, dt * 8); }
    for (const b of this.bits) { b.life -= dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.spin) b.rot = (b.rot ?? 0) + b.spin * dt; } this.bits = this.bits.filter((b) => b.life > 0);
    for (const n of this.nums) n.t += dt; this.nums = this.nums.filter((n) => n.t < 0.95);
    this.bannerT -= dt; this.wash = Math.max(0, this.wash - dt * 1.6);
    for (const u of this.f.units) { const x = Math.max(0, 1 - u.t / 170), p = this.pos.get(u.key) ?? x; this.pos.set(u.key, p + (x - p) * Math.min(1, dt * 9)); }
    for (const q of this.f.drift) { const x = Math.max(0, 1 - q.t / 170), p = this.flown.get(q.key) ?? 0; this.flown.set(q.key, p + (x - p) * Math.min(1, dt * 9)); }
    if (this.mode === 'root') {
      const r = this.root.update(this.a); if (r === null) return;
      if (this.asking) { this.asking(r); return; }
      const u = this.who!; this.pair = undefined;
      if (r === 0) this.aim(STRIKE[u.hero!]);
      else if (r === 1) { const sk = SKILLS[u.hero!].filter((s) => (s.lv ?? 1) <= this.st.lv); this.ids = sk.map((s) => s.id); this.sub = new List(sk.map((s) => ({ label: s.name, right: `${s.cost}`, off: (s.cost ?? 0) > u.br, tip: s.txt })), 2, 3); this.mode = 'skill'; }
      else if (r === 2) { if (this.f.canRiver()) this.aim(WHOLE); else { const p = this.f.partner(u)!; this.pair = p.u; this.aim(p.act); } }
      else if (r === 3) { this.ids = this.bag(); this.sub = new List(this.ids.map((i) => ({ label: ITEMS[i]!.name, right: `${this.st.items[i]}`, tip: ITEMS[i]!.txt })), 2, 3); this.mode = 'item'; }
      else if (r === 4) this.aim(BRACE); else this.choice = { flee: true };
    } else if (this.mode === 'skill' || this.mode === 'item') {
      if (k.hit.has('back') || (k.tap && k.y < this.a.H - 78)) { this.a.snd.play('back'); this.mode = 'root'; return; }
      const r = this.sub.update(this.a); if (r === null) return; if (this.mode === 'skill') this.aim(known(this.who!.hero!, this.st.lv).find((s) => s.id === this.ids[r])!); else this.aim(null, this.ids[r]!);
    } else if (this.mode === 'target') {
      const l = this.aims(); if (!l.length) { this.mode = 'root'; return; } this.pick = Math.min(this.pick, l.length - 1);
      if (k.hit.has('back')) { this.a.snd.play('back'); this.mode = 'root'; return; }
      if (k.hit.has('down') || k.hit.has('right')) { this.pick = (this.pick + 1) % l.length; this.a.snd.play('move'); } if (k.hit.has('up') || k.hit.has('left')) { this.pick = (this.pick + l.length - 1) % l.length; this.a.snd.play('move'); }
      let go = k.hit.has('ok');
      const near = (r: number) => { let best = -1, d = r; l.forEach((u, i) => { const b = this.body(u), q = Math.hypot(b.x - k.x, (b.y - 24 - k.y) * 0.8); if (q < d) { d = q; best = i; } }); return best; };
      if (k.moved && !k.touch) { const i = near(46); if (i >= 0) this.pick = i; } if (k.tap) { const i = near(60); if (i >= 0) { this.pick = i; go = true; } else { this.mode = 'root'; return; } }
      if (go) { this.a.snd.play('ok'); this.choice = { act: this.act ?? undefined, item: this.item || undefined, tg: l[this.pick], pair: this.pair }; }
    } else if (this.spoils && (k.hit.has('ok') || k.tap || k.hit.has('back'))) this.spoils = [];
    // the auto button
    if (k.tap && k.over(this.a.W - 44, 30, 40, 16)) { k.tap = false; this.auto = !this.auto; if (this.auto && this.mode !== 'none' && this.who?.hero && !this.asking) this.choice = autoPlay(this.f, this.who, this.st.items); }
  }
  private async won() {
    const { a, st } = this; for (const b of this.bodies) if (!b.u.side && b.u.hp > 0) b.pose = 'win'; this.keep(1); for (const u of this.f.units) { const k = Object.keys(FOES).find((q) => FOES[q]!.name === u.def?.name); if (k) st.book.seen[k] = (st.book.seen[k] ?? 0) + 1; } st.wins++;
    const foes = this.f.units.filter((u) => u.side), xp = foes.reduce((s, u) => s + u.def!.xp, 0), coin = foes.reduce((s, u) => s + u.def!.coin, 0), out: string[] = [];
    a.snd.music('won'); if (!xp && !coin) { await a.wait(0.8); return; }
    out.push(`${xp} experience`, `${coin} pence`); st.coins += coin; const got: Record<string, number> = {}; for (const u of foes) if (u.def!.drop && Math.random() < u.def!.drop[1]) got[u.def!.drop[0]] = (got[u.def!.drop[0]] ?? 0) + 1;
    for (const [k, n] of Object.entries(got)) { give(st, k, n); out.push(`${ITEMS[k]!.name}${n > 1 ? ` × ${n}` : ''}`); }
    const was = st.lv, up = gainXp(st, xp); if (up) { out.push(`* Everyone is now level ${st.lv}`); for (const id of st.party) for (const s of SKILLS[id]) if ((s.lv ?? 1) > was && (s.lv ?? 1) <= st.lv) out.push(`* ${id[0]!.toUpperCase() + id.slice(1)} learns ${s.name}`); }
    this.spoils = out; if (up) a.snd.play('level'); await a.until(() => !this.spoils!.length || (this.auto && a.t > this.wonAt() + 1.4)); this.spoils = null;
  }
  private wa = 0; private wonAt() { return this.wa || (this.wa = this.a.t); }

  draw(g: CanvasRenderingContext2D, W: number, H: number) {
    const t = this.t, [z, vx, vy] = this.view(); g.imageSmoothingEnabled = false; g.save(); g.transform(z, 0, 0, z, Math.round(vx), Math.round(vy));
    g.drawImage(this.bg, 0, 0);
    // cloud shadows going over, out of doors
    if (!INDOORS.has(this.cfg.back)) { g.globalAlpha = 0.5; for (let i = 0; i < 3; i++) { const x = ((i * 260 + t * 11) % (W + 360)) - 300, y = this.hz + 18 + i * 34; g.drawImage(glowOf('#1c1638'), x, y, 260, 46); } g.globalAlpha = 1; }
    const list = [...this.bodies].sort((p, q) => p.y - q.y);
    for (const b of list) {
      if (b.fade <= 0) continue; const u = b.u, dead = u.hp <= 0 && !u.side, look = u.def?.look ?? '', ph = b.hy * 0.7 + b.hx * 0.3;
      const weary = u.hero && b.pose === 'idle' && u.hp < u.s.hp * 0.3, beat = Math.sin(t * 3 + b.y) > 0;
      const s = u.hero ? hero(u.hero, b.pose === 'idle' ? (weary ? (beat ? 'tired2' : 'tired') : beat ? 'idle2' : 'idle') : b.pose === 'win' && Math.sin(t * 8 + ph) > 0 ? 'win2' : b.pose) : beast(look, u.def!.dim);
      // what the body is doing: breathing, hanging in the air, drawing back, going in, being hit
      let dx = b.knock, dy = 0, sy = 1 - b.squash, sx = 1 + b.squash * 0.6, skew = b.knock * -0.006;
      if (u.side) { if (AIRY.has(look)) { dy -= 5 + Math.sin(t * 2.4 + ph) * 4; dx += Math.sin(t * 1.3 + ph) * 3; } else { const q = Math.sin(t * (HEAVY.has(look) ? 1.6 : 2.6) + ph); sy += q * 0.022; sx -= q * 0.012; skew += Math.sin(t * 1.1 + ph) * (HEAVY.has(look) ? 0.008 : 0.028); } }
      if (b.pose === 'win' && u.hp > 0 && !u.side) dy -= Math.abs(Math.sin(t * 5 + ph)) * 5;
      if (b.tell) { const k = Math.min(1, (this.a.t - b.tell.t0) / b.tell.len); if (k < 0.62) { const q = Math.sin(k / 0.62 * 1.57); dx += 11 * q; sy -= 0.09 * q; sx += 0.05 * q; skew += -0.09 * q; if (b.tell.far) dy -= 5 * q; } else { const q = (k - 0.62) / 0.38; dx += 11 - 27 * q; sy += -0.09 + 0.17 * q; sx += 0.05 - 0.1 * q; skew += -0.09 + 0.22 * q; } }
      if (b.shiver) dx += Math.sin(t * 50) * 1.6;
      g.globalAlpha = b.fade; const r = (u.side ? s.c.width * 0.34 : 14) * (dy < 0 ? 1 + dy * 0.02 : 1); g.drawImage(shadow(), b.x + dx * 0.6 - r, b.y - r * 0.3, r * 2, r * 0.62);
      const X = Math.round(b.x + dx), Y = Math.round(b.y + dy), put = (c: HTMLCanvasElement) => { g.save(); g.translate(X, Y); if (dead) { g.translate(0, -6); g.rotate(-Math.PI / 2); g.drawImage(c, -s.ox, -s.oy + 22); } else { g.transform(sx, 0, -skew, sy, 0, 0); g.drawImage(c, -s.ox, -s.oy); } g.restore(); };
      if (b.ghost > 0) { const c = this.sil(s.c, '#9fe8f0'); for (let i = 3; i > 0; i--) { g.globalAlpha = 0.16 * (4 - i) * Math.min(1, b.ghost * 5); g.drawImage(c, X - s.ox - i * 13, Y - s.oy); } g.globalAlpha = b.fade; }
      if (b.fade < 1 && u.side) { // it comes apart, and goes downstream
        const w = s.c.width, h = s.c.height, k = 1 - b.fade; for (let y = 0; y < h; y += 3) { const q = noise(y / 7, ph) + (1 - y / h) * 0.35, a = Math.max(0, Math.min(1, 1.7 - k * 2.4 - q * 0.6)); if (a <= 0) continue; g.globalAlpha = a; g.drawImage(s.c, 0, y, w, 3, X - s.ox + Math.round(Math.sin(y * 0.4 + t * 9) * k * 9 + k * k * 46 * q), Y - s.oy + y - Math.round(k * 8), w, 3); }
      } else put(s.c);
      if (b.flash > 0 || u.st.stout || u.st.might || u.st.held) { const c = this.sil(s.c, b.flash > 0 ? b.col : u.st.held ? '#c0d0e8' : u.st.might ? '#ff9a3a' : '#c9b27a'); g.globalAlpha = b.fade * (b.flash > 0 ? b.flash : 0.22 + Math.sin(t * 5) * 0.08); if (!dead && b.fade >= 1) put(c); }
      g.globalAlpha = 1;
      if (u.wind) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35 + Math.sin(t * 9) * 0.2; g.drawImage(glowOf('#ff6a3a'), b.x - 60, b.y - 90, 120, 110); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; if (Math.random() < 0.4) { const q = Math.random() * 6.28; this.bit(b.x + Math.cos(q) * 52, b.y - 36 + Math.sin(q) * 40, -Math.cos(q) * 90, -Math.sin(q) * 70, '#ffb24a', 0.5, 2, { add: true }); } }
      if (u.st.burn && Math.random() < 0.2) this.bit(b.x + (Math.random() - 0.5) * 20, b.y - 10, 0, -40, '#ff9a3a', 0.4, 2, { add: true });
      if (u.st.soft && Math.random() < 0.05) this.bit(b.x + (Math.random() - 0.5) * 24, b.y - 34, 0, 26, '#9fb0c0', 0.6, 2);
    }
    for (const b of this.bits) {
      const k = Math.min(1, b.life / b.max * 1.6); g.globalAlpha = k; if (b.add) g.globalCompositeOperation = 'lighter';
      const q = 1 - b.life / b.max;
      if (b.s === -1) { g.strokeStyle = b.col; g.lineWidth = 3; const w = q * 34 + 6; g.beginPath(); g.ellipse(b.x, b.y, w, w * 0.8, 0, 0, 7); g.stroke(); }
      else if (b.s === -2) { g.strokeStyle = b.col; for (let i = 0; i < 7; i++) { const a0 = -2.3 + q * 2.2 + i * 0.16; g.globalAlpha = k * (i + 1) / 7; g.lineWidth = 1 + i * 0.9; g.beginPath(); g.arc(b.x - 10, b.y, 26, a0, a0 + 0.2); g.stroke(); } }
      else if (b.s === -3) { g.strokeStyle = b.col; g.lineWidth = 2; for (let i = 0; i < 3; i++) { const x = b.x - 9 + i * 8, l = 22 * Math.min(1, q * 2.4); g.beginPath(); g.moveTo(x + 9, b.y - 14); g.lineTo(x + 9 - l * 0.6, b.y - 14 + l); g.stroke(); } }
      else if (b.s === -4) { g.fillStyle = b.col; const l = 20 * Math.sin(q * 3.14); g.fillRect(b.x - l, b.y - 1, l * 2, 2); g.fillRect(b.x - 1, b.y - l, 2, l * 2); g.fillRect(b.x - l * 0.3, b.y - l * 0.3, l * 0.6, l * 0.6); }
      else if (b.img) { if (b.rot) { g.save(); g.translate(Math.round(b.x), Math.round(b.y)); g.rotate(b.rot); g.drawImage(b.img, -b.img.width / 2, -b.img.height / 2); g.restore(); } else g.drawImage(b.img, Math.round(b.x - b.img.width / 2), Math.round(b.y - b.img.height)); }
      else { g.fillStyle = b.col; g.fillRect(Math.round(b.x), Math.round(b.y), b.s, b.s); }
      g.globalCompositeOperation = 'source-over';
    }
    g.globalAlpha = 1; g.restore();
    air(g, AIR[this.cfg.back] ?? AIR[this.cfg.theme] ?? 'none', 0, 0, W, H, t);
    if (this.title && this.title.t < 2.5) { const k = Math.min(1, this.title.t * 5) * Math.min(1, (2.5 - this.title.t) * 4); g.globalAlpha = 0.72 * k; g.fillStyle = '#0a0814'; g.fillRect(0, H * 0.62, W, 62); g.globalAlpha = k; g.fillStyle = '#c9b27a'; g.fillRect(0, H * 0.62, W * Math.min(1, this.title.t * 2.4), 1); g.fillRect(W - W * Math.min(1, this.title.t * 2.4), H * 0.62 + 61, W, 1); g.globalAlpha = 1; }
    if (this.wash > 0) { g.globalAlpha = Math.min(1, this.wash); g.fillStyle = this.washCol; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  }
  private sils = new Map<string, HTMLCanvasElement>();
  private silIds = new WeakMap<HTMLCanvasElement, number>(); private silN = 0;
  private sil(c: HTMLCanvasElement, col: string) { let id = this.silIds.get(c); if (!id) { id = ++this.silN; this.silIds.set(c, id); } const k = id + col; let s = this.sils.get(k); if (!s) { s = makeCanvas(c.width, c.height); const g = ctxOf(s); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); this.sils.set(k, s); } return s; }

  ui(p: Pen) {
    const { W, H } = p, f = this.f;
    // the river of turns
    const rx = 8, rw = W - 16, ry = 5, dock = rx + rw - 26, x0 = rx + 16;
    p.panel(rx, ry, rw, 22, { col: '#1f5a74' }); for (let i = 0; i < 16; i++) { const x = rx + 4 + ((i * 41 + this.t * 26) % (rw - 40)); p.box(x, ry + 6 + (i * 5) % 11, 9, 1, '#9fe0f0', 0.3); }
    p.box(dock + 9, ry + 3, 14, 16, '#7a5238'); for (let i = 0; i < 3; i++) p.box(dock + 9, ry + 3 + i * 6, 14, 1, '#4a3024'); p.text('now', dock + 16, ry + 13.5, { size: 7, align: 'center', col: GOLD });
    const o = f.order().reverse(), pr = this.who?.hero && this.mode !== 'none' ? f.partner(this.who) : null;
    for (const u of o) {
      const x = x0 + (dock - x0) * (this.pos.get(u.key) ?? 0), y = ry + 2 + (u.side ? 1 : 0), aimed = this.mode === 'target' && this.aims()[this.pick] === u;
      p.box(x - 9, y, 18, 17, u.wind ? '#ff6a3a' : u === this.who ? GOLD : aimed ? '#ffffff' : u.side ? '#7a3040' : '#2f8a8c'); p.box(x - 8, y + 1, 16, 15, u.side ? '#2c1826' : '#12303a');
      p.g.save(); p.g.beginPath(); p.g.rect(x - 8, y + 1, 16, 15); p.g.clip(); if (u.hero) p.img(face(u.hero), x - 11, y - 3, 0.36); else { const c = beast(u.def!.look).c, k = Math.min(16 / c.width, 15 / c.height) * (u.def!.boss ? 1.5 : 1.15); p.img(c, x - c.width * k / 2, y + (u.def!.boss ? 0 : 1), k); } p.g.restore();
      if (u.wind) p.text('!', x + 6, y + 6, { size: 10, bold: true, col: '#ffe08a' });
    }
    for (const q of f.drift) { const x = x0 + (dock - x0) * (this.flown.get(q.key) ?? 0), c = driftPic(q.id), good = DRIFTS[q.id].good; p.img(c, x - c.width / 2, ry + 11 - c.height / 2 + Math.sin(p.t * 3 + q.key) * 1.2); p.text(DRIFTS[q.id].name, x, ry + 31, { size: 7.5, align: 'center', col: good ? '#bfeee2' : '#ffc9a0' }); }
    if (pr) { const b1 = dock, x2 = x0 + (dock - x0) * (this.pos.get(pr.u.key) ?? 0); p.box(Math.min(x2, b1) + 8, ry + 19, Math.max(2, Math.abs(b1 - x2) - 14), 2, TEAL, 0.6 + Math.sin(p.t * 6) * 0.3); }
    p.panel(W - 44, 30, 36, 15, { a: 0.8, edge: this.auto ? '#7fe0d0' : undefined }); p.text('auto', W - 26, 41, { size: 8, align: 'center', col: this.auto ? TEAL : DIM });
    if (this.bannerT > 0) { const w = p.width(this.banner, 12, true) + 26; p.panel((W - w) / 2, 34, w, 20, { a: Math.min(1, this.bannerT * 3) * 0.95 }); p.text(this.banner, W / 2, 48, { size: 12, bold: true, align: 'center', a: Math.min(1, this.bannerT * 3) }); }
    // things pinned to the scene lean in with it
    const [z, vx, vy] = this.view(); p.g.save(); p.g.transform(z, 0, 0, z, vx, vy);
    for (const b of this.bodies) if (b.u.side && b.fade > 0.9 && b.u.hp > 0 && !(this.title && this.title.t < 2.5)) { const w = b.u.def!.boss ? 90 : 34; p.bar(b.x - w / 2, b.y + 5, w, 3, b.show / b.u.s.hp, '#e8604a'); }
    if (this.ring) { const k = Math.max(0, (this.ring.at - this.a.t) / this.ring.len), g = p.g, c = this.ring.guard ? '#ff8a70' : '#7fe0d0'; g.lineWidth = 1.6; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(this.ring.x, this.ring.y, 13, 0, 7); g.stroke(); if (!this.ring.done) { g.strokeStyle = c; g.lineWidth = 2.4; g.beginPath(); g.arc(this.ring.x, this.ring.y, 13 + k * 38, 0, 7); g.stroke(); } }
    for (const n of this.nums) if (n.t >= 0) { const k = n.t / 0.95, y = n.y - Math.sin(Math.min(1, k * 2.4) * 1.57) * 14; p.text(n.s, n.x, y, { size: (n.big ? 16 : /^\d/.test(n.s) ? 13 : 9) * (1 + 0.55 * Math.max(0, 1 - n.t * 8)), bold: true, col: n.col, align: 'center', a: k > 0.7 ? (1 - k) / 0.3 : 1 }); }
    p.g.restore();
    if (this.title && this.title.t < 2.5) { const k = Math.min(1, this.title.t * 4) * Math.min(1, (2.5 - this.title.t) * 4), L = p.wrap(this.title.s, W - 80, 10); p.text(this.title.n, W / 2, H * 0.62 + 25, { size: 22, bold: true, align: 'center', col: GOLD, a: k }); L.slice(0, 2).forEach((l, i) => p.text(l, W / 2, H * 0.62 + 41 + i * 12, { size: 10, align: 'center', a: k * Math.min(1, Math.max(0, this.title!.t - 0.4) * 3) })); return; }
    // everybody
    const n = this.st.party.length, pw = 96, ph = 60, px = W - pw * Math.ceil(n / 2) - 8 + 0; const cw = n > 2 ? 2 : 1;
    p.panel(W - (cw * 92) - 12, H - ph - 6, cw * 92 + 6, ph); void px;
    this.f.units.filter((u) => u.hero).forEach((u, i) => {
      const x = W - (cw * 92) - 6 + (n > 2 ? Math.floor(i / 2) * 92 : 0), y = H - ph - 1 + (n > 2 ? i % 2 : i) * 27, b = this.body(u), low = u.hp < u.s.hp * 0.3;
      if (u === this.who) p.box(x - 3, y, 90, 25, '#7fe0d0', 0.14); p.text(u.name, x + 1, y + 9, { size: 9, bold: true, col: u.hp <= 0 ? '#8a94a0' : u === this.who ? GOLD : INK });
      p.text(u.hp <= 0 ? 'down' : `${u.hp}`, x + 84, y + 9, { size: 9, align: 'right', col: u.hp <= 0 ? RED : low ? '#ffb24a' : INK }); p.bar(x + 1, y + 13, 83, 4, b.show / u.s.hp, low ? '#f0913a' : '#58c878'); p.bar(x + 1, y + 20, 83, 2, u.br / u.s.br, '#5fa8f0');
      let sx = x + 44; for (const [k, c] of [['burn', '#ff9a3a'], ['cut', '#e8d0ff'], ['soft', '#9fb0c0'], ['might', '#ffb24a'], ['stout', '#c9b27a'], ['mirror', '#ffffff'], ['held', '#c0d0e8']] as const) if (u.st[k]) { p.box(sx, y + 3, 5, 5, c); sx += 7; }
    });
    // what to do
    const mw = Math.min(250, W - (cw * 92) - 26), mx = 8, my = H - 66;
    if (this.asking) { const w = 230; p.panel((W - w) / 2, H / 2 - 40, w, 84); p.text(this.hint, W / 2, H / 2 - 24, { size: 10, align: 'center', col: GOLD }); this.root.draw(p, (W - w) / 2 + 12, H / 2 - 14, w - 24, 17, 11); return; }
    const tip = this.mode === 'root' ? this.root.rows[this.root.i]?.tip : this.mode === 'skill' || this.mode === 'item' ? this.sub.rows[this.sub.i]?.tip : this.mode === 'target' ? this.aimText() : '';
    if (this.mode !== 'none') { p.panel(mx, my, mw, 60); if (this.mode === 'root') this.root.draw(p, mx + 6, my + 6, mw - 12, 16, 11); else if (this.mode === 'target') { p.text(this.act?.name ?? ITEMS[this.item]!.name, mx + 10, my + 16, { size: 11, bold: true, col: GOLD }); p.para(this.act?.txt ?? ITEMS[this.item]!.txt, mx + 10, my + 30, mw - 20, { size: 9, col: DIM }); } else this.sub.draw(p, mx + 6, my + 6, mw - 12, 16, 10); }
    const tx = this.hint || tip; if (tx && this.mode !== 'none') { const L = p.wrap(tx, mw - 14, 9); p.panel(mx, my - 6 - L.length * 12, mw, L.length * 12 + 5, { a: 0.85 }); L.forEach((l, i) => p.text(l, mx + 7, my + 5 - (L.length - i) * 12 + 0, { size: 9, col: this.hint ? GOLD : INK })); }
    if (this.mode === 'target') { const b = this.body(this.aims()[this.pick]!); if (b) { const y = b.y - (b.u.side ? Math.min(100, beast(b.u.def!.look).c.height) : 56) - 4 + Math.sin(p.t * 7) * 2; p.g.fillStyle = '#081019'; p.g.beginPath(); p.g.moveTo(b.x - 7, y - 8); p.g.lineTo(b.x + 7, y - 8); p.g.lineTo(b.x, y + 2); p.g.fill(); p.g.fillStyle = GOLD; p.g.beginPath(); p.g.moveTo(b.x - 5, y - 7); p.g.lineTo(b.x + 5, y - 7); p.g.lineTo(b.x, y); p.g.fill(); } }
    if (this.lineT) { const w = Math.min(W - 40, 360), L = p.wrap(this.lineT.slice(0, Math.floor((this.a.t - this.lineAt) * 70)), w - 20, 11); p.panel((W - w) / 2, 60, w, 14 + 14 * Math.max(1, L.length)); L.forEach((l, i) => p.text(l, W / 2, 75 + i * 14, { size: 11, align: 'center' })); }
    if (this.spoils?.length) { const w = 210, h = 26 + this.spoils.length * 14; p.panel((W - w) / 2, 62, w, h); p.text('The way is clear', W / 2, 78, { size: 12, bold: true, col: GOLD, align: 'center' }); this.spoils.forEach((s, i) => p.text(s.replace('* ', ''), W / 2, 94 + i * 14, { size: 10, align: 'center', col: s.startsWith('*') ? TEAL : INK })); }
  }
  private aimText() { const u = this.aims()[this.pick]; if (!u) return ''; if (!u.side) return `${u.name}: ${u.hp} of ${u.s.hp}`; const d = u.def!, kn = this.st.met.includes(`weak:${d.name}`); const x = this.act && (this.act.kind === 'hit' || this.act.kind === 'magic') ? this.f.damage({ ...this.who! }, u, this.act) : 0; const h = this.item ? ITEMS[this.item]!.hurl : undefined; if (h) return `${u.name}. About ${Math.round(h.n * (d.weak === h.el ? 1.45 : d.firm === h.el ? 0.55 : 1))}.`; return `${u.name}${u.wind ? `: about to use ${u.wind.name}` : ''}. ${x ? `About ${x}${this.act!.n ? ` × ${this.act!.n}` : ''}. ` : ''}${kn && d.weak ? `Weak to ${ELNAME[d.weak]}.` : d.note ?? ''}`; }
}
