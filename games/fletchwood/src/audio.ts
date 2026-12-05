// Every sound is synthesised with the Web Audio API: oscillators, filtered noise and
// envelopes. Nothing is loaded. Positional sounds are panned and attenuated.

import type { Surface } from './sim/game';
import type { Vec3 } from './sim/vec';

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
const note = (base: number, semis: number) => base * 2 ** (semis / 12);

export class Audio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private amb!: GainNode;
  private noise!: AudioBuffer;
  private wind: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  private creak: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  private listener = { x: 0, y: 0, z: 0, yaw: 0 };
  private volume = 0.7;
  private muted = false;
  private lastPlay = new Map<string, number>();
  private nextBird = 0;

  /** Must be called from a user gesture. */
  start(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.applyVolume();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 5;
    this.master.connect(comp).connect(ctx.destination);
    this.sfx = ctx.createGain();
    this.sfx.connect(this.master);
    this.amb = ctx.createGain();
    this.amb.gain.value = 1;
    this.amb.connect(this.master);
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    // Slightly pink: a running average takes the hiss off.
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.6 + (Math.random() * 2 - 1) * 0.4;
      data[i] = last * 1.6;
    }
    this.startWind();
    this.startCreak();
  }

  setVolume(v: number): void {
    this.volume = v;
    this.applyVolume();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.applyVolume();
    return this.muted;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  private applyVolume(): void {
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
  }

  suspend(): void {
    void this.ctx?.suspend();
  }

  resume(): void {
    void this.ctx?.resume();
  }

  setListener(p: Vec3, yaw: number): void {
    this.listener = { x: p.x, y: p.y, z: p.z, yaw };
  }

  // ---- Ambience -----------------------------------------------------------------------

  private startWind(): void {
    const ctx = this.ctx!;
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    n.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.value = 0.06;
    n.connect(filter).connect(gain).connect(this.amb);
    n.start();
    this.wind = { gain, filter };
  }

  private startCreak(): void {
    const ctx = this.ctx!;
    // A rough sawtooth through a narrow band: the bow's limbs and string under load.
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 38;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 500;
    filter.Q.value = 6;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    o.connect(filter).connect(gain).connect(this.sfx);
    o.start();
    this.creak = { gain, filter };
  }

  /** Called every frame: wind gusts, birdsong, and the creak of the bow under draw. */
  update(time: number, draw: number, drawing: boolean, windStrength: number): void {
    if (!this.ctx || !this.wind || !this.creak) return;
    const t = this.ctx.currentTime;
    const gust = 0.5 + 0.5 * Math.sin(time * 0.31) * Math.sin(time * 0.13 + 1);
    this.wind.gain.gain.setTargetAtTime(0.035 + gust * 0.05 + windStrength * 0.03, t, 0.4);
    this.wind.filter.frequency.setTargetAtTime(350 + gust * 500, t, 0.4);
    // Creak rises in pitch with the draw, and only sounds while the string is moving.
    const moving = drawing && draw < 0.999;
    this.creak.gain.gain.setTargetAtTime(moving ? 0.05 + draw * 0.05 : 0, t, moving ? 0.03 : 0.05);
    this.creak.filter.frequency.setTargetAtTime(380 + draw * 500, t, 0.05);
    if (time > this.nextBird) {
      this.nextBird = time + 1.5 + Math.random() * 4;
      this.bird();
    }
  }

  private bird(): void {
    const a = Math.random() * Math.PI * 2;
    const at = { x: this.listener.x + Math.sin(a) * 20, y: this.listener.y + 6, z: this.listener.z + Math.cos(a) * 20 };
    const o = this.out(at, 0.5, 80);
    if (!o) return;
    const kind = Math.floor(Math.random() * 3);
    const base = 2200 + Math.random() * 1600;
    const n = kind === 0 ? 3 + Math.floor(Math.random() * 4) : kind === 1 ? 2 : 6;
    for (let i = 0; i < n; i++) {
      const d = i * (kind === 2 ? 0.07 : 0.16);
      if (kind === 0) this.tone(o, 'sine', base * 1.1, base * 0.8, 0.09, 0.08, d);
      else if (kind === 1) this.tone(o, 'sine', base * (i ? 0.75 : 1), base * (i ? 0.7 : 1.2), 0.22, 0.08, d * 1.6);
      else this.tone(o, 'sine', base * 1.3, base * 1.5, 0.04, 0.05, d);
    }
  }

  // ---- Building blocks ---------------------------------------------------------------

  /** A pan and gain node for a sound at a world position (or none for sounds of your own). */
  private out(at?: Vec3, gain = 1, maxDist = 60): AudioNode | null {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    let level = gain;
    let pan = 0;
    if (at) {
      const dx = at.x - this.listener.x;
      const dz = at.z - this.listener.z;
      const d = Math.hypot(dx, at.y - this.listener.y, dz);
      if (d > maxDist) return null;
      level *= 1 / (1 + d * 0.08);
      const right = (dx * Math.cos(this.listener.yaw) - dz * Math.sin(this.listener.yaw)) / Math.max(1, Math.hypot(dx, dz));
      pan = Math.max(-0.85, Math.min(0.85, right));
    }
    g.gain.value = level;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p).connect(this.sfx);
    } else {
      g.connect(this.sfx);
    }
    return g;
  }

  private throttle(key: string, gap: number): boolean {
    const t = this.ctx!.currentTime;
    if ((this.lastPlay.get(key) ?? -1) + gap > t) return false;
    this.lastPlay.set(key, t);
    return true;
  }

  private tone(dest: AudioNode, type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0, attack = 0.005): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private hiss(dest: AudioNode, type: BiquadFilterType, f0: number, f1: number, dur: number, vol: number, q = 1, delay = 0, attack = 0.004): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f).connect(g).connect(dest);
    n.start(t, Math.random() * 1.5);
    n.stop(t + dur + 0.02);
  }

  /** A plucked string: a bright attack that mellows. */
  private pluck(dest: AudioNode, f: number, dur: number, vol: number, delay = 0): void {
    this.tone(dest, 'triangle', f, f * 0.998, dur, vol, delay);
    this.tone(dest, 'sine', f * 2, f * 2, dur * 0.5, vol * 0.4, delay);
  }

  // ---- Bow ---------------------------------------------------------------------------

  drawStart(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.5)!;
    // Arrow sliding against the rest.
    this.hiss(o, 'bandpass', 2500, 1800, 0.25, 0.08, 3);
  }

  fullDraw(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.4)!;
    this.tone(o, 'square', 1800, 1200, 0.02, 0.05);
  }

  release(draw: number): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.9)!;
    // The string's twang, the limbs' thump, and the arrow leaving.
    this.tone(o, 'triangle', 150 + draw * 40, 95, 0.32, 0.4);
    this.tone(o, 'sine', 300 + draw * 60, 200, 0.18, 0.2);
    this.tone(o, 'sine', 70, 40, 0.12, 0.5);
    this.hiss(o, 'bandpass', 3000, 900, 0.22, 0.35 * (0.4 + draw), 1.5);
  }

  letDown(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.4)!;
    this.hiss(o, 'bandpass', 1400, 600, 0.3, 0.08, 4);
  }

  nocked(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.4)!;
    this.tone(o, 'square', 2600, 2000, 0.015, 0.06);
    this.hiss(o, 'highpass', 5000, 4000, 0.03, 0.05);
  }

  // ---- Impacts -----------------------------------------------------------------------

  impact(surface: Surface, at: Vec3, ring: number): void {
    if (!this.ctx) return;
    const o = this.out(at, 1.4, 90);
    if (!o) return;
    switch (surface) {
      case 'target':
      case 'back':
        // A dull thunk into straw.
        this.tone(o, 'sine', 180, 70, 0.18, 0.7);
        this.hiss(o, 'lowpass', 1800, 300, 0.14, 0.5, 1);
        break;
      case 'bell': {
        const f = 880 + Math.random() * 40;
        for (const [k, v, d] of [
          [1, 0.35, 2.4],
          [2.76, 0.18, 1.4],
          [5.4, 0.08, 0.8],
          [0.5, 0.12, 2],
        ])
          this.tone(o, 'sine', f * k, f * k * 0.999, d, v);
        this.tone(o, 'square', 3000, 2000, 0.02, 0.1);
        break;
      }
      case 'tree':
        this.tone(o, 'triangle', 420, 260, 0.1, 0.5);
        this.hiss(o, 'bandpass', 1600, 900, 0.07, 0.4, 3);
        break;
      case 'foliage':
        this.hiss(o, 'highpass', 3000, 1500, 0.45, 0.25, 0.7, 0, 0.05);
        break;
      case 'ground':
        this.tone(o, 'sine', 110, 50, 0.12, 0.5);
        this.hiss(o, 'lowpass', 900, 200, 0.12, 0.35);
        break;
      case 'rock':
        this.tone(o, 'square', 1900, 1300, 0.05, 0.18);
        this.hiss(o, 'highpass', 5000, 3000, 0.08, 0.3);
        break;
      default:
        break;
    }
    void ring;
  }

  /** Your own reward for a scoring hit, in your ear: higher for better rings. */
  scored(ring: number, streak: number): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.5)!;
    const base = 523.25 * 2 ** (Math.min(streak, 8) / 24);
    const steps = ring === 0 ? [0, 4, 7, 12] : ring <= 1 ? [0, 4, 7] : ring <= 3 ? [0, 4] : [0];
    steps.forEach((s, i) => this.pluck(o, note(base, s), 0.35, 0.18, i * 0.06));
  }

  // ---- Game ---------------------------------------------------------------------------

  countdown(n: number): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.6)!;
    this.tone(o, 'triangle', 660, 640, 0.12, 0.3);
    this.hiss(o, 'bandpass', 2000, 1800, 0.04, 0.2, 4);
    void n;
  }

  go(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.7)!;
    this.pluck(o, 523.25, 0.5, 0.3);
    this.pluck(o, 783.99, 0.6, 0.25, 0.08);
    this.tone(o, 'sawtooth', 261.6, 262, 0.5, 0.06, 0, 0.05);
  }

  stationClear(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.7)!;
    PENTA.slice(0, 6).forEach((s, i) => this.pluck(o, note(392, s), 0.5, 0.18, i * 0.07));
  }

  warn(seconds: number): void {
    if (!this.ctx || !this.throttle('warn', 0.4)) return;
    const o = this.out(undefined, 0.7)!;
    // A woodblock tick, more urgent as it runs down.
    const f = seconds <= 3 ? 1100 : 900;
    this.tone(o, 'sine', f, f * 0.85, 0.08, 0.35);
    this.hiss(o, 'bandpass', f * 2, f * 2, 0.03, 0.2, 6);
  }

  timeUp(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 1)!;
    // A low gong.
    for (const [k, v] of [
      [1, 0.4],
      [2.3, 0.15],
      [3.9, 0.08],
    ])
      this.tone(o, 'sine', 98 * k, 96 * k, 3, v, 0, 0.02);
    this.hiss(o, 'lowpass', 500, 100, 1, 0.2);
  }

  finish(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.8)!;
    // A horn call: a rising major arpeggio, held.
    [0, 4, 7, 12, 16].forEach((s, i) => {
      this.tone(o, 'sawtooth', note(261.63, s), note(261.63, s), i === 4 ? 1.4 : 0.4, 0.07, i * 0.14, 0.04);
      this.pluck(o, note(523.25, s), 0.6, 0.12, i * 0.14);
    });
  }

  step(sprint: boolean): void {
    if (!this.ctx) return;
    const o = this.out(undefined, sprint ? 0.5 : 0.35)!;
    this.hiss(o, 'bandpass', 1400 + Math.random() * 600, 700, 0.09, 0.25, 1.2);
    this.tone(o, 'sine', 90, 60, 0.05, 0.1);
  }

  jump(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.3)!;
    this.hiss(o, 'bandpass', 900, 1600, 0.12, 0.15, 1);
  }

  land(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.6)!;
    this.tone(o, 'sine', 110, 50, 0.12, 0.4);
    this.hiss(o, 'lowpass', 1200, 300, 0.12, 0.3);
  }

  click(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.4)!;
    this.tone(o, 'triangle', 880, 700, 0.06, 0.2);
  }
}
