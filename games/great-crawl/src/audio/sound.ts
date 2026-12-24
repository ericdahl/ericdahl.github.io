import { TUNES, type Tune } from './tunes';

export interface Air { night: number; danger: number; rumble: number; pan?: number; room?: string; wet?: number }
export interface Ears { play(id: string, o?: { v?: number; pan?: number; n?: number }): void; music(id: string): void; update(o: Air): void; volumes(m: number, s: number): void; wake(): void; sleep?(): void }
export const SILENT: Ears = { play() {}, music() {}, update() {}, volumes() {}, wake() {} };
const F = (n: number) => 440 * 2 ** ((n - 69) / 12);

type Vowel = 'ah' | 'oh' | 'oo' | 'ee' | 'eh' | 'mm';
/** The two loudest bands of a very small mouth, and how open it is. */
const MOUTH: Record<Vowel, [number, number, number]> = { ah: [1050, 1750, 1], oh: [680, 1150, 1.1], oo: [440, 950, 1.2], ee: [420, 2900, 1], eh: [760, 2250, 1], mm: [300, 1000, 0.9] };
/** How each room answers back: [soft echo, tiled echo], and how loud its own quiet is. */
const ROOM: Record<string, { soft: number; tile: number; bed: number; tone: number }> = {
  nursery: { soft: 0.16, tile: 0, bed: 0.010, tone: 420 }, hall: { soft: 0.3, tile: 0.08, bed: 0.012, tone: 300 }, living: { soft: 0.2, tile: 0, bed: 0.012, tone: 360 },
  kitchen: { soft: 0.12, tile: 0.14, bed: 0.014, tone: 260 }, bath: { soft: 0.05, tile: 0.42, bed: 0.026, tone: 620 }, laundry: { soft: 0.12, tile: 0.2, bed: 0.03, tone: 210 },
};
const HUSH = { soft: 0.14, tile: 0, bed: 0, tone: 300 };
interface ToneOpt { type?: OscillatorType; to?: number; a?: number; pan?: number; bus?: AudioNode; wob?: number }

/** Every sound is made here from oscillators and noise. The band is a music box, a soft bass and a felt piano; each room has its own echo and its own quiet. */
export class Sound implements Ears {
  c: BaseAudioContext;
  private out: GainNode; private mus: GainNode; private sfx: GainNode; private amb: GainNode; private echo: GainNode; private felt: AudioNode; private noise: AudioBuffer;
  private soft: GainNode | null = null; private tile: GainNode | null = null; private bed: { g: GainNode; f: BiquadFilterNode } | null = null; private hum: GainNode | null = null;
  private tune: Tune | null = null; private want = ''; private next = 0; private i = 0; private night = 0; private danger = 0; private vm = 0.7; private vs = 0.8;
  private rum: { g: GainNode; o: OscillatorNode; h: GainNode; p: StereoPannerNode } | null = null; private last = new Map<string, number>(); private room = ''; private ambT = 0; private tick = 0; private beatT = 0; private seed = 11;

  constructor(c?: BaseAudioContext) {
    this.c = c ?? new AudioContext(); const x = this.c;
    this.out = x.createGain(); const lim = x.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 5; this.out.connect(lim).connect(x.destination);
    this.mus = x.createGain(); this.sfx = x.createGain(); this.amb = x.createGain(); this.mus.connect(this.out); this.sfx.connect(this.out); this.amb.connect(this.out);
    this.echo = x.createGain(); this.echo.gain.value = 0.26; const d = x.createDelay(1), f = x.createGain(), lp = x.createBiquadFilter(); d.delayTime.value = 0.31; f.gain.value = 0.36; lp.type = 'lowpass'; lp.frequency.value = 2300; this.echo.connect(d).connect(lp).connect(f).connect(d); lp.connect(this.mus);
    const felt = x.createBiquadFilter(); felt.type = 'lowpass'; felt.frequency.value = 1100; felt.Q.value = 0.4; felt.connect(this.mus); this.felt = felt;
    this.noise = x.createBuffer(1, x.sampleRate * 2, x.sampleRate); const n = this.noise.getChannelData(0); let s = 7; for (let i = 0; i < n.length; i++) { s = (s * 16807) % 2147483647; n[i] = s / 1073741823.5 - 1; }
    this.soft = this.space(0.55, 1500); this.tile = this.space(1.7, 5200); this.volumes(this.vm, this.vs);
  }
  /** An echo: noise that dies away, darker as it goes. Everything but the music goes through it a little. */
  private space(len: number, bright: number): GainNode | null {
    const x = this.c; if (!x.createConvolver) return null; const N = Math.floor(x.sampleRate * len), b = x.createBuffer(2, N, x.sampleRate); let s = 91 + Math.floor(len * 100);
    for (let k = 0; k < 2; k++) { const a = b.getChannelData(k); let y = 0; for (let i = 0; i < N; i++) { s = (s * 16807) % 2147483647; const q = i / N, c = Math.min(1, (6.28 * bright * (1 - q * 0.75)) / x.sampleRate); y += (s / 1073741823.5 - 1 - y) * c; a[i] = y * Math.exp(-6.2 * q) * Math.min(1, i / (x.sampleRate * 0.004)); } }
    const v = x.createConvolver(), g = x.createGain(); v.buffer = b; g.gain.value = 0; this.sfx.connect(v); this.amb.connect(v); v.connect(g).connect(this.out); return g;
  }
  wake(): void { const c = this.c as AudioContext; if (c.state !== 'running' && c.state !== 'closed') void c.resume?.().catch(() => undefined); }
  /** Hush while the page is out of sight. */
  sleep(): void { const c = this.c as AudioContext; if (c.state === 'running') void c.suspend?.().catch(() => undefined); }
  volumes(m: number, s: number): void { this.vm = m; this.vs = s; this.mus.gain.value = m * 0.5; this.sfx.gain.value = s * 0.8; this.amb.gain.value = s * 0.8; }
  private rnd(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  private place(n: AudioNode, pan: number | undefined, bus: AudioNode): void { if (pan) { const p = this.c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); n = n.connect(p); } n.connect(bus); }
  private env(t: number, d: number, v: number, a: number): GainNode { const g = this.c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(Math.max(0.0001, v), t + Math.min(a, d * 0.8)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); return g; }
  private wobble(q: OscillatorNode, f: number, rate: number, t: number, d: number, k = 0.03): void { const l = this.c.createOscillator(), g = this.c.createGain(); l.frequency.value = rate; g.gain.value = f * k; l.connect(g).connect(q.frequency); l.start(t); l.stop(t + d); }
  private tone(f: number, t: number, d: number, v: number, o: ToneOpt = {}): void {
    const q = this.c.createOscillator(), g = this.env(t, d, v, o.a ?? 0.005); q.type = o.type ?? 'sine'; q.frequency.setValueAtTime(Math.max(20, f), t); if (o.to) q.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + d);
    if (o.wob) this.wobble(q, f, o.wob, t, d); this.place(q.connect(g), o.pan, o.bus ?? this.sfx); q.start(t); q.stop(t + d + 0.02);
  }
  private hiss(t: number, d: number, v: number, f: number, o: { to?: number; q?: number; type?: BiquadFilterType; pan?: number; a?: number; bus?: AudioNode } = {}): void {
    const x = this.c, s = x.createBufferSource(), b = x.createBiquadFilter(), g = this.env(t, d, v, o.a ?? 0.006); s.buffer = this.noise; s.loop = true; b.type = o.type ?? 'bandpass'; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + d); b.Q.value = o.q ?? 1;
    this.place(s.connect(b).connect(g), o.pan, o.bus ?? this.sfx); s.start(t, (t * 7.7) % 1.8); s.stop(t + d + 0.02);
  }
  /** A small voice: a buzz pushed through two mouth shapes, sliding from one vowel to the next. */
  private vox(f: number, to: number, t: number, d: number, v: number, a: Vowel, b: Vowel = a, o: { pan?: number; wob?: number; big?: number; air?: number; at?: number } = {}): void {
    const x = this.c, q = x.createOscillator(), g = this.env(t, d, v * 1.6 * MOUTH[a][2], o.at ?? 0.025), k = 1 / (o.big ?? 1); q.type = 'sawtooth'; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(to, t + d); if (o.wob) this.wobble(q, f, o.wob, t, d, 0.045);
    for (const i of [0, 1] as const) { const m = x.createBiquadFilter(), l = x.createGain(); m.type = 'bandpass'; m.Q.value = i ? 7 : 4.5; m.frequency.setValueAtTime(MOUTH[a][i] * k, t); m.frequency.exponentialRampToValueAtTime(MOUTH[b][i] * k, t + d * 0.8); l.gain.value = i ? 0.9 : 1.7; q.connect(m).connect(l).connect(g); }
    this.place(g, o.pan, this.sfx); q.start(t); q.stop(t + d + 0.02); if (o.air) this.hiss(t, d * 0.8, v * o.air, MOUTH[a][1] * k, { q: 1.5, pan: o.pan, a: 0.02 });
  }

  play(id: string, o: { v?: number; pan?: number; n?: number } = {}): void {
    const t = this.c.currentTime, w = this.last.get(id) ?? -1; if (t - w < 0.045 && id !== 'pick') return; this.last.set(id, t);
    const v = o.v ?? 1, pan = o.pan ?? 0, u = (t * 991) % 1, r = 0.94 + u * 0.12;
    const T = (f: number, d: number, k: number, q: ToneOpt = {}, at = 0) => this.tone(f * r, t + at, d, k * v, { pan, ...q });
    const N = (d: number, k: number, f: number, q: Parameters<Sound['hiss']>[4] = {}, at = 0) => this.hiss(t + at, d, k * v, f, { pan, ...q });
    const V = (f: number, to: number, d: number, k: number, a: Vowel, b?: Vowel, q: Parameters<Sound['vox']>[7] = {}, at = 0) => this.vox(f * r, to * r, t + at, d, k * v, a, b, { pan, ...q });
    const chime = (notes: number[], gap: number, d: number, k: number, o2 = false) => notes.forEach((n, i) => { this.tone(F(n), t + i * gap, d, k * v, { type: 'triangle' }); this.tone(F(n) * 5.4, t + i * gap, 0.06, k * v * 0.2); if (o2) this.tone(F(n + 12), t + i * gap, d * 0.6, k * v * 0.35); });
    switch (id) {
      // Getting about
      case 'crawl': N(0.09, 0.05, 520 + u * 200, { q: 0.7, a: 0.02 }); break;
      case 'crawlhard': N(0.05, 0.045, 1500, { q: 1.2 }); T(135, 0.06, 0.07, { to: 95 }); break;
      case 'crawltile': N(0.03, 0.06, 2600, { q: 1.6 }); T(420, 0.035, 0.035, { to: 330, type: 'triangle' }); T(120, 0.05, 0.05); break;
      case 'hop': T(300, 0.16, 0.12, { to: 620 }); if (u < 0.4) V(430, 560, 0.1, 0.1, 'eh', 'ah', { air: 0.2 }); break;
      case 'land': N(0.12, 0.13, 280, { q: 0.7 }); T(110, 0.1, 0.1, { to: 62 }); break;
      case 'boing': T(150, 0.4, 0.26, { to: 520, wob: 22 }); T(300, 0.3, 0.1, { to: 900 }); break;
      case 'grab': case 'mantle': N(0.08, 0.12, 900); V(400, 470, 0.1, 0.07, 'mm', 'eh'); break;
      case 'roll': N(0.28, 0.12, 500, { to: 900, q: 0.7 }); T(260, 0.28, 0.08, { to: 420 }); V(480, 620, 0.22, 0.09, 'oo', 'ee', { wob: 14 }, 0.05); break;
      case 'whoosh': N(0.8, 0.22, 1400, { to: 300, q: 0.7, a: 0.08 }); break;
      // Bonking and breaking
      case 'swing': N(0.13, 0.14, 1400, { to: 3200, q: 1.2, a: 0.03 }); for (let i = 0; i < 4; i++) N(0.025, 0.09, 4600 + i * 500, { q: 4 }, 0.02 + i * 0.026); break;
      case 'bonk': T(420, 0.12, 0.32, { to: 170, type: 'triangle' }); N(0.05, 0.3, 1100, { q: 0.8 }); T(96, 0.13, 0.3, { to: 52 }); T(1900, 0.09, 0.1, {}, 0.01); break;
      case 'poof': N(0.4, 0.26, 1100, { to: 240, q: 0.6 }); T(500, 0.22, 0.12, { to: 1100 }); N(0.5, 0.05, 4200, { q: 0.5, a: 0.05 }, 0.05); break;
      case 'windup': T(260, 0.35, 0.07, { to: 420, type: 'triangle', wob: 18 }); break;
      case 'notice': V(700, 1050, 0.09, 0.12, 'eh', 'ee', { big: 0.7 }); V(900, 1300, 0.12, 0.12, 'eh', 'ee', { big: 0.7 }, 0.1); break;
      case 'knock': T(330, 0.08, 0.28, { to: 210, type: 'triangle' }); N(0.02, 0.2, 2400); break;
      case 'clack': T(900, 0.06, 0.2, { to: 640, type: 'triangle' }); T(1150, 0.05, 0.15, { type: 'triangle' }, 0.05); N(0.015, 0.16, 3600); break;
      case 'break': T(520, 0.09, 0.2, { to: 300, type: 'triangle' }); T(780, 0.09, 0.16, { to: 500, type: 'triangle' }, 0.05); N(0.22, 0.14, 1800); for (let i = 0; i < 4; i++) T(620 + i * 170, 0.05, 0.09, { type: 'triangle' }, 0.1 + i * 0.055 + u * 0.03); break;
      case 'snip': N(0.05, 0.22, 4200, { q: 3 }); N(0.05, 0.22, 5200, { q: 3 }, 0.07); break;
      case 'puff': case 'thump': N(0.14, 0.18, 420, { q: 0.7 }); break;
      case 'fling': case 'popper': T(700, 0.09, 0.16, { to: 260, type: 'triangle' }); N(0.08, 0.12, 1800); T(180, 0.14, 0.12, { to: 240, wob: 30 }); break;
      case 'nibble': N(0.05, 0.16, 1900, { q: 2 }); N(0.05, 0.16, 2200, { q: 2 }, 0.09); break;
      // Picking up, making and building
      case 'pick': { const k = [0, 2, 4, 7, 9, 12][Math.floor((t * 6) % 6)], f = F(79 + k); this.tone(f, t, 0.18, 0.12 * v, { type: 'triangle', pan }); this.tone(f * 2, t + 0.03, 0.12, 0.04 * v, { pan }); break; }
      case 'craft': case 'learn': N(0.05, 0.1, 2400); chime([72, 76, 79, 84], 0.075, 0.45, 0.15); break;
      case 'build': T(210, 0.1, 0.28, { to: 140, type: 'triangle' }); N(0.14, 0.2, 480, { q: 0.6 }); T(F(76), 0.2, 0.09, {}, 0.07); T(F(83), 0.24, 0.06, {}, 0.13); break;
      case 'unbuild': T(300, 0.12, 0.2, { to: 520, type: 'triangle' }); N(0.1, 0.1, 700); break;
      case 'broke': N(0.3, 0.3, 700, { to: 220 }); T(240, 0.3, 0.2, { to: 90 }); break;
      case 'nope': T(230, 0.1, 0.14, { type: 'triangle' }); T(190, 0.14, 0.14, { type: 'triangle' }, 0.1); break;
      case 'ui': T(860, 0.05, 0.1, { type: 'triangle' }); N(0.012, 0.06, 3000); break;
      case 'buy': T(1300, 0.08, 0.14); T(1750, 0.2, 0.14, {}, 0.07); break;
      // Good news
      case 'chime': { const f = F([72, 74, 76, 79, 81, 84][(o.n ?? 0) % 6]); this.tone(f, t, 1.1, 0.24 * v, { type: 'triangle', pan }); this.tone(f * 2, t, 0.7, 0.08 * v, { pan }); this.tone(f * 5.4, t, 0.07, 0.04 * v, { pan }); break; }
      case 'star': chime([72, 76, 79, 84, 88, 91], 0.1, 0.9, 0.18, true); V(430, 720, 0.4, 0.16, 'ee', 'ah', { wob: 6 }, 0.45); break;
      case 'step': chime([79, 84], 0.12, 0.5, 0.13); break; case 'level': chime([67, 72, 76, 79, 84], 0.06, 0.55, 0.14, true); break;
      case 'first': chime([84, 88, 91], 0.09, 0.45, 0.1); break; case 'sock': case 'bundle': case 'pet': chime([76, 81, 88], 0.09, 0.55, 0.14, true); break;
      case 'dawn': case 'wake': case 'sunrise': chime([60, 64, 67, 72, 76], 0.14, 1.3, 0.12); break; case 'nap': chime([76, 72, 67, 64], 0.3, 1.3, 0.1); V(330, 240, 0.9, 0.08, 'ah', 'mm', { air: 0.5, at: 0.2 }, 0.5); break;
      case 'dusk': chime([69, 64, 60, 57], 0.22, 1.2, 0.12); break; case 'raid': case 'long': chime([57, 56, 57, 53], 0.2, 0.7, 0.2); T(55, 1.4, 0.24, { a: 0.3, wob: 4 }); break;
      // Alex
      case 'babble': { const L: [Vowel, Vowel][] = [['ah', 'oo'], ['eh', 'ah'], ['mm', 'ah'], ['oo', 'eh'], ['oh', 'ee']], [a, b] = L[Math.floor(u * 5) % 5], f = 340 + ((t * 77) % 1) * 130; V(f, f * (u > 0.5 ? 1.18 : 0.88), 0.14, 0.17, a, b); break; }
      case 'giggle': for (let i = 0; i < 7; i++) V(560 + (i % 2) * 90 + i * 14, 470 + (i % 2) * 60, 0.075, 0.2 - i * 0.014, i % 2 ? 'eh' : 'ah', 'eh', { air: 0.45, at: 0.012 }, i * 0.095); break;
      case 'eat': for (let i = 0; i < 3; i++) this.hiss(t + i * 0.1, 0.06, 0.2 * v, 2400 + i * 300, { q: 1.6 }); V(380, 470, 0.26, 0.13, 'mm', 'mm', { wob: 5 }, 0.34); break;
      case 'ouch': V(640, 400, 0.24, 0.24, 'ah', 'oo'); N(0.1, 0.2, 500); T(150, 0.12, 0.2, { to: 70 }); break;
      case 'cry': for (let i = 0; i < 3; i++) V(520 - i * 20, 390, 0.5, 0.2, 'ah', 'eh', { wob: 7, air: 0.12, at: 0.07 }, i * 0.6); break;
      // Everyone else
      case 'talk': this.speak(o.n ?? 0, t, u); break;
      case 'quack': T(520, 0.14, 0.2, { to: 330, type: 'sawtooth', a: 0.01 }); V(420, 300, 0.16, 0.26, 'eh', 'ah', { big: 1.2 }); V(400, 290, 0.14, 0.22, 'eh', 'ah', { big: 1.2 }, 0.2); break;
      case 'purr': for (let i = 0; i < 30; i++) this.hiss(t + i * 0.042, 0.04, (i % 15 < 8 ? 0.17 : 0.11) * v, i % 15 < 8 ? 170 : 130, { q: 1, pan }); T(52, 1.25, 0.14, { a: 0.2, wob: 24 }); break;
      case 'ear': N(0.06, 0.12, 2600); N(0.06, 0.12, 2900, {}, 0.1); T(F(63), 0.5, 0.1, { type: 'triangle' }); break;
      case 'swat': N(0.2, 0.35, 900, { to: 2600, a: 0.04 }); V(420, 300, 0.3, 0.16, 'eh', 'ah', { wob: 28, big: 0.8 }); break;
      case 'chirp': V(430, 760, 0.24, 0.2, 'mm', 'ee', { wob: 24, big: 0.85 }); break; case 'yawn': V(420, 610, 0.35, 0.16, 'ee', 'ah', { big: 0.85, at: 0.1 }); V(610, 330, 0.5, 0.16, 'ah', 'oo', { big: 0.85, air: 0.3 }, 0.33); break;
      case 'spotted': T(F(58), 0.9, 0.18, { type: 'triangle' }); T(F(59), 0.9, 0.14, { type: 'triangle' }); V(480, 700, 0.2, 0.2, 'mm', 'ee', { big: 0.85 }); V(700, 430, 0.42, 0.2, 'ee', 'oh', { big: 0.85, wob: 5 }, 0.18); break;
      case 'wiggle': N(0.9, 0.12, 400, { q: 0.8 }); T(70, 0.9, 0.08, { wob: 11, a: 0.2 }); break; case 'pounce': N(0.3, 0.3, 600, { to: 1700, a: 0.05 }); break; case 'bat': N(0.08, 0.16, 500); break;
      case 'landcat': case 'thud': N(0.24, 0.5, 130, { q: 0.6 }); T(82, 0.32, 0.42, { to: 40 }); break; case 'lost': V(480, 340, 0.32, 0.12, 'mm', 'oo', { big: 0.85 }); break;
      case 'rumble': T(48, 2.4, 0.4, { wob: 5, a: 0.5 }); N(2.4, 0.16, 120, { a: 0.5 }); break; case 'beep': T(1200, 0.09, 0.08, { type: 'square' }); T(1600, 0.12, 0.08, { type: 'square' }, 0.12); break;
      case 'gusroar': case 'charge': case 'inhale': T(120, 0.9, 0.2, { to: 330, type: 'sawtooth', a: 0.1 }); T(123, 0.9, 0.12, { to: 338, type: 'sawtooth', a: 0.1 }); N(0.9, 0.24, 500, { to: 1900, a: 0.1 }); break;
      case 'gulp': T(320, 0.3, 0.3, { to: 80 }); N(0.3, 0.25, 700, { to: 160 }); break; case 'jam': case 'crash': N(0.5, 0.55, 380, { q: 0.5 }); T(110, 0.4, 0.4, { to: 50 }); for (let i = 0; i < 5; i++) T(500 + i * 130, 0.07, 0.1, { type: 'triangle' }, 0.08 + i * 0.07); break;
      case 'button': T(900, 0.12, 0.18, { type: 'square' }); T(1350, 0.3, 0.14, { type: 'square' }, 0.1); T(90, 0.16, 0.3, { to: 50 }); break; case 'lint': N(1.6, 0.35, 1200, { to: 200, q: 0.4 }); chime([72, 79, 84, 91], 0.14, 1, 0.12); break;
      case 'splash': N(0.7, 0.4, 1400, { to: 400, q: 0.5 }); for (let i = 0; i < 5; i++) T(500 + ((u * 7 + i * 0.37) % 1) * 700, 0.08, 0.1, { to: 1500 }, 0.12 + i * 0.09); break; case 'wake2': N(0.3, 0.06, 900, { q: 0.6, a: 0.06 }); break; case 'pop': T(420, 0.09, 0.4, { to: 1700 }); N(0.1, 0.2, 3000); break; case 'dim': T(700, 0.4, 0.16, { to: 260, type: 'triangle' }); break;
    }
  }
  /** One syllable from whoever is talking: 1 turtle, 2 rabbit, 3 ant, 4 duck, 5 vacuum, 6 draught snake, 7 old dust. */
  private speak(who: number, t: number, u: number): void {
    const V: Vowel[] = ['ah', 'oh', 'eh', 'oo', 'ee'], a = V[Math.floor(u * 5) % 5], b = V[Math.floor(u * 23) % 5];
    if (who === 1) this.vox(150 + u * 30, 138 + u * 24, t, 0.1, 0.17, a === 'ee' ? 'oh' : a, 'oh', { big: 1.35 }); else if (who === 2) this.vox(330 + u * 70, 300 + u * 90, t, 0.08, 0.12, a, b);
    else if (who === 3) { this.tone(640 + u * 260, t, 0.035, 0.05, { type: 'square' }); this.hiss(t, 0.02, 0.06, 4200, { q: 3 }); } else if (who === 4) this.vox(290 + u * 60, 250, t, 0.09, 0.17, 'eh', 'ah', { big: 1.15 });
    else if (who === 5) this.tone([660, 880, 990, 770][Math.floor(u * 4) % 4], t, 0.06, 0.05, { type: 'square' }); else if (who === 7) this.vox(96 + u * 16, 84 + u * 12, t, 0.13, 0.24, a === 'ee' ? 'ah' : a, 'oh', { big: 1.6, air: 0.35 }); else if (who === 6) this.hiss(t, 0.09, 0.09, 3400 + u * 1400, { q: 1.2, a: 0.02 }); else this.tone(300 + u * 60, t, 0.05, 0.05, { type: 'triangle' });
  }
  music(id: string): void { this.want = id; }
  update(o: Air): void {
    this.night = o.night; this.danger = o.danger; const t = this.c.currentTime; this.engine(o, t); this.around(o, t);
    if (this.next < t - 0.5) this.next = t + 0.1; while (this.next < t + 0.18) this.beat();
  }
  /** Gus: a motor, and the air it pulls. */
  private engine(o: Air, t: number): void {
    if (o.rumble > 0.01 && !this.rum) {
      const x = this.c, q = x.createOscillator(), g = x.createGain(), f = x.createBiquadFilter(), s = x.createBufferSource(), b = x.createBiquadFilter(), h = x.createGain(), p = x.createStereoPanner();
      q.type = 'sawtooth'; q.frequency.value = 58; f.type = 'lowpass'; f.frequency.value = 230; g.gain.value = 0; h.gain.value = 0; s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = 850; b.Q.value = 0.6; q.connect(f).connect(g).connect(p); s.connect(b).connect(h).connect(p); p.connect(this.sfx); q.start(); s.start(); this.rum = { g, o: q, h, p };
    }
    const r = this.rum; if (!r) return; r.g.gain.setTargetAtTime(o.rumble * 0.36, t, 0.1); r.h.gain.setTargetAtTime(o.rumble * o.rumble * 0.12, t, 0.12); r.o.frequency.setTargetAtTime(52 + o.rumble * 34, t, 0.2); r.p.pan.setTargetAtTime(o.pan ?? 0, t, 0.1);
  }
  /** The room itself: its echo, its hush, and the small things going on in it. */
  private around(o: Air, t: number): void {
    const id = o.room ?? '', r = ROOM[id] ?? HUSH;
    if (id !== this.room) { this.room = id; this.soft?.gain.setTargetAtTime(r.soft * 2.2, t, 0.35); this.tile?.gain.setTargetAtTime(r.tile * 1.6, t, 0.35); this.ambT = t + 1.2; }
    if (id && !this.bed) {
      const x = this.c, s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(), q = x.createOscillator(), h = x.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'lowpass'; g.gain.value = 0; s.connect(f).connect(g).connect(this.amb); s.start(); q.frequency.value = 100; h.gain.value = 0; q.connect(h).connect(this.amb); q.start(); this.bed = { g, f }; this.hum = h;
    }
    if (this.bed) { this.bed.f.frequency.setTargetAtTime(r.tone * (1 + 0.25 * Math.sin(t * 0.4)), t, 0.4); this.bed.g.gain.setTargetAtTime(r.bed * (id === 'laundry' ? 1 + 0.5 * Math.sin(t * 7) : id === 'bath' ? 1 + 0.4 * Math.sin(t * 1.3) : 1) * 6, t, 0.12); this.hum!.gain.setTargetAtTime(id === 'kitchen' ? 0.02 : id === 'laundry' ? 0.026 : 0, t, 0.6); }
    // A heart that goes faster when something has seen him
    if (o.danger > 0.45 && t > this.beatT) { this.beatT = t + 0.95 - o.danger * 0.35; this.tone(62, t, 0.16, 0.3 * o.danger, { to: 44, a: 0.012 }); this.tone(56, t + 0.17, 0.18, 0.2 * o.danger, { to: 40, a: 0.012 }); }
    if (!id) return; const A = this.amb;
    if ((id === 'hall' || id === 'living') && t > this.tick) { const k = Math.round(t) % 2; this.tick = Math.max(t, this.tick + 1); if (this.tick < t + 0.2) this.tick = t + 1; const v = (id === 'hall' ? 0.05 : 0.026) * (1 + o.night * 0.4); this.tone(k ? 1750 : 1420, t, 0.035, v, { type: 'triangle', bus: A, pan: -0.4 }); this.hiss(t, 0.02, v * 1.4, k ? 3300 : 2700, { q: 3, bus: A, pan: -0.4 }); }
    if (t < this.ambT) return; const p = this.rnd() * 1.4 - 0.7, y = this.rnd(); this.ambT = t + 3 + this.rnd() * 6;
    if (id === 'bath') { this.ambT = t + 0.7 + this.rnd() * 2.2; this.drip(t, 0.1, p); return; }
    if (id === 'kitchen' && y < 0.45) { this.drip(t, 0.05, 0.5); return; }
    if (id === 'laundry' && y < 0.6) { this.tone(140 + y * 60, t, 0.12, 0.07, { to: 90, type: 'triangle', bus: A, pan: p }); this.hiss(t, 0.1, 0.05, 500, { bus: A, pan: p }); return; }
    if (o.night > 0.5) { // crickets, and now and then an owl a long way off
      if (y < 0.8) for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) this.tone(4300 + y * 500, t + i * 0.42 + j * 0.042, 0.03, 0.02, { type: 'triangle', bus: A, pan: p }); else for (const [a, d] of [[0, 0.5], [0.75, 0.22], [1.05, 0.7]]) this.tone(392, t + a, d, 0.05, { to: 360, a: 0.08, bus: A, pan: p });
    } else if (id !== 'laundry' && y < 0.7) { const f = 2300 + this.rnd() * 1500, n = 2 + Math.floor(this.rnd() * 4); for (let i = 0; i < n; i++) this.tone(f * (1 + (i % 2) * 0.13), t + i * 0.13, 0.09, 0.022, { to: f * (i % 2 ? 0.86 : 1.22), bus: A, pan: p }); } // birds outside
    else this.hiss(t, 2.6, 0.045, 380, { to: 620, a: 1.1, q: 0.8, bus: A, pan: p }); // a car going by
  }
  private drip(t: number, v: number, pan: number): void { const f = 700 + this.rnd() * 900; this.tone(f, t, 0.09, v, { to: f * 1.9, bus: this.amb, pan }); this.tone(f * 0.7, t + 0.03, 0.12, v * 0.4, { to: f * 1.2, bus: this.amb, pan }); }

  /** A plucked tooth of the music box. */
  private box(n: number, t: number, v: number, d = 1.7, pan = 0): void { const f = F(n), M = this.mus; this.tone(f, t, d, v, { bus: M, pan }); this.tone(f * 1.003, t, d * 0.7, v * 0.3, { bus: M, pan: -pan }); this.tone(f * 2.005, t, d * 0.5, v * 0.3, { bus: M, pan }); if (f < 2600) this.tone(f * 5.4, t, 0.07, v * 0.13, { bus: M, pan }); this.tone(f, t, d * 0.8, v * 0.5, { bus: this.echo }); }
  /** One eighth note of the band. */
  beat(): void {
    if (this.i % 8 === 0 && this.tune?.id !== this.want) { this.tune = TUNES[this.want] ?? null; this.i = 0; } const q = this.tune; if (!q) { this.next += 0.2; return; }
    const M = this.mus, B = this.felt, e = 30 / (q.bpm * (1 - this.night * 0.12) * (1 + this.danger * 0.12)), s = this.i % q.beats, t = this.next + (s ? this.rnd() * 0.007 : 0), bar = Math.floor(this.i / q.beats) % q.chords.length, chord = q.chords[bar], pass = Math.floor(this.i / (q.beats * q.chords.length)), m = q.tune[(bar + (pass % 2) * q.chords.length) % q.tune.length][s], quiet = pass % 4 === 3 && q.rest, loud = s === 0 ? 1.12 : s % 2 ? 0.84 : 0.96;
    if (m && !quiet) { this.box(m + 12, t, (0.17 - this.night * 0.04) * loud, 1.7, 0.12); // from the third time round a second voice joins, on the nearest chord note below
      if (pass % 4 >= 2 && s % 2 === 0) { let h = 0; for (const c of chord) for (const k of [-12, 0, 12]) if (c + k <= m - 3 && c + k > h) h = c + k; if (h) this.box(h + 12, t + 0.012, 0.062, 1.2, -0.35); } }
    if (s === 0) { const L = e * q.beats; this.tone(F(chord[0] - 12), t, L * 0.9, 0.24, { type: 'triangle', bus: B, a: 0.02 }); this.tone(F(chord[0] - 24), t, L * 0.8, 0.12, { bus: M, a: 0.03 }); chord.forEach((n, i) => { this.tone(F(n), t + i * 0.014, L * 1.1, 0.05, { type: 'triangle', bus: B, a: 0.09, pan: i * 0.3 - 0.3 }); this.tone(F(n) * 1.004, t + i * 0.014, L * 1.1, 0.022, { type: 'sawtooth', bus: B, a: 0.25, pan: 0.3 - i * 0.3 }); }); }
    const arp = q.arp[s % q.arp.length]; if (arp >= 0 && this.night < 0.6) this.tone(F(chord[arp % chord.length] + 12 * Math.floor(arp / chord.length)), t, quiet ? 0.5 : 0.3, quiet ? 0.09 : 0.06, { type: 'triangle', bus: B, pan: s % 2 ? 0.3 : -0.3 });
    if (s === q.beats / 2) this.tone(F(chord[chord.length > 2 ? 2 : 0] - 12), t, e * 2, 0.12, { type: 'triangle', bus: B, a: 0.01 });
    if (this.danger > 0.2 || q.drum) { const k = Math.max(this.danger, q.drum ?? 0); if (s % 2 === 0) this.tone(s % 4 === 0 ? 96 : 128, t, 0.15, 0.26 * k, { to: 46, bus: M }); if (s % 4 === 2) this.hiss(t, 0.09, 0.05 * k, 2100, { q: 0.8, bus: M }); if (s % 2 === 1) this.hiss(t, 0.035, 0.045 * k, 6200, { q: 0.9, bus: M, pan: 0.25 }); }
    this.next += e * (q.swing ? (this.i % 2 ? 1 - q.swing : 1 + q.swing) : 1); this.i++;
  }
}
