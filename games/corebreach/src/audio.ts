// Every sound is synthesised with the Web Audio API: oscillators, filtered noise and
// envelopes. Positional sounds are panned and attenuated relative to the listener.

import type { Vec3 } from './sim/vec';

export class Audio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private noise!: AudioBuffer;
  private hum: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  private listener = { x: 0, y: 0, z: 0, yaw: 0 };
  private volume = 0.7;
  private muted = false;
  private lastPlay = new Map<string, number>();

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
    comp.ratio.value = 6;
    this.master.connect(comp).connect(ctx.destination);
    this.sfx = ctx.createGain();
    this.sfx.connect(this.master);
    const len = ctx.sampleRate * 1.5;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.startHum();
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

  /** The reactor's drone, louder as you approach the core. */
  setHum(intensity: number): void {
    if (!this.ctx || !this.hum) return;
    const d = Math.hypot(this.listener.x, this.listener.z);
    const near = Math.max(0, 1 - d / 30);
    this.hum.gain.gain.setTargetAtTime(0.05 + near * 0.12 * intensity, this.ctx.currentTime, 0.2);
    this.hum.filter.frequency.setTargetAtTime(160 + near * 260, this.ctx.currentTime, 0.2);
  }

  private startHum(): void {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 200;
    filter.Q.value = 4;
    for (const f of [41, 55.2, 82.5]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 10;
      o.connect(filter);
      o.start();
    }
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    n.loop = true;
    const ng = ctx.createGain();
    ng.gain.value = 0.15;
    n.connect(ng).connect(filter);
    n.start();
    filter.connect(gain).connect(this.master);
    this.hum = { gain, filter };
  }

  // ---- Building blocks ---------------------------------------------------------------

  /** A pan and gain node for a sound at a world position (or none for UI/self sounds). */
  private out(at?: Vec3, gain = 1, maxDist = 45): AudioNode | null {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    let level = gain;
    let pan = 0;
    if (at) {
      const dx = at.x - this.listener.x;
      const dz = at.z - this.listener.z;
      const d = Math.hypot(dx, at.y - this.listener.y, dz);
      if (d > maxDist) return null;
      level *= 1 / (1 + d * 0.12);
      // Right vector for yaw: (cos, 0, -sin).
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

  private tone(dest: AudioNode, type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private hiss(dest: AudioNode, type: BiquadFilterType, f0: number, f1: number, dur: number, vol: number, q = 1, delay = 0): void {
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
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f).connect(g).connect(dest);
    n.start(t, Math.random());
    n.stop(t + dur + 0.02);
  }

  // ---- Sounds ------------------------------------------------------------------------

  pulse(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.5)!;
    this.tone(o, 'square', 1400 + Math.random() * 200, 220, 0.09, 0.25);
    this.tone(o, 'sawtooth', 700, 90, 0.07, 0.2);
    this.hiss(o, 'highpass', 4000, 1500, 0.05, 0.25);
  }

  rail(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.8)!;
    this.tone(o, 'sawtooth', 2400, 60, 0.55, 0.35);
    this.tone(o, 'sine', 90, 30, 0.5, 0.6);
    this.hiss(o, 'bandpass', 6000, 300, 0.6, 0.5, 2);
  }

  denied(): void {
    if (!this.ctx || !this.throttle('denied', 0.25)) return;
    const o = this.out(undefined, 0.4)!;
    this.tone(o, 'square', 180, 160, 0.08, 0.2);
    this.tone(o, 'square', 140, 130, 0.08, 0.2, 0.09);
  }

  overheat(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.6)!;
    this.hiss(o, 'highpass', 3000, 6000, 1.1, 0.35);
    this.tone(o, 'triangle', 880, 440, 0.3, 0.2);
  }

  recovered(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.4)!;
    this.tone(o, 'sine', 600, 1200, 0.12, 0.25);
  }

  hit(killed: boolean): void {
    if (!this.ctx || !this.throttle('hit', 0.03)) return;
    const o = this.out(undefined, 0.35)!;
    this.tone(o, 'sine', killed ? 1500 : 2200, killed ? 900 : 2000, killed ? 0.12 : 0.04, 0.3);
  }

  droneExplode(at: Vec3, big: boolean): void {
    if (!this.ctx) return;
    const o = this.out(at, big ? 1.6 : 1.1, 80);
    if (!o) return;
    this.hiss(o, 'lowpass', 3000, 80, big ? 1.1 : 0.6, 0.9);
    this.tone(o, 'sine', 140, 30, big ? 0.9 : 0.5, 0.9);
    this.tone(o, 'square', 400, 40, 0.25, 0.15);
  }

  blast(at: Vec3): void {
    if (!this.ctx) return;
    const o = this.out(at, 2.2, 90);
    if (!o) return;
    this.hiss(o, 'lowpass', 5000, 60, 1.4, 1);
    this.tone(o, 'sine', 110, 25, 1.2, 1);
  }

  enemyShot(at: Vec3, heavy: boolean): void {
    if (!this.ctx) return;
    const o = this.out(at, heavy ? 0.9 : 0.6);
    if (!o) return;
    this.tone(o, heavy ? 'sawtooth' : 'square', heavy ? 500 : 900, heavy ? 120 : 300, 0.18, 0.25);
  }

  boltImpact(at: Vec3): void {
    if (!this.ctx || !this.throttle('impact', 0.04)) return;
    const o = this.out(at, 0.5, 30);
    if (!o) return;
    this.hiss(o, 'bandpass', 2500, 600, 0.12, 0.4, 3);
  }

  hurt(toHealth: boolean): void {
    if (!this.ctx || !this.throttle('hurt', 0.06)) return;
    const o = this.out(undefined, 0.6)!;
    if (toHealth) {
      this.tone(o, 'sawtooth', 220, 70, 0.25, 0.4);
      this.hiss(o, 'lowpass', 1200, 200, 0.2, 0.5);
    } else {
      this.tone(o, 'sine', 900, 500, 0.12, 0.3);
      this.hiss(o, 'bandpass', 3000, 1500, 0.1, 0.3, 4);
    }
  }

  shieldBreak(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.7)!;
    this.tone(o, 'triangle', 1800, 200, 0.4, 0.4);
    this.hiss(o, 'highpass', 6000, 2000, 0.35, 0.4);
  }

  shieldUp(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.3)!;
    this.tone(o, 'sine', 400, 900, 0.3, 0.25);
  }

  spawn(at: Vec3): void {
    if (!this.ctx) return;
    const o = this.out(at, 1.2, 80);
    if (!o) return;
    this.tone(o, 'sawtooth', 60, 600, 0.8, 0.3);
    this.hiss(o, 'bandpass', 200, 3000, 0.8, 0.3, 5);
  }

  jump(): void {
    if (!this.ctx) return;
    this.hiss(this.out(undefined, 0.2)!, 'bandpass', 600, 1200, 0.12, 0.3, 2);
  }

  land(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.4)!;
    this.tone(o, 'sine', 120, 50, 0.12, 0.5);
    this.hiss(o, 'lowpass', 800, 100, 0.1, 0.3);
  }

  dash(): void {
    if (!this.ctx) return;
    this.hiss(this.out(undefined, 0.5)!, 'bandpass', 400, 3000, 0.25, 0.6, 1.5);
  }

  pad(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.6)!;
    this.tone(o, 'sine', 200, 900, 0.45, 0.5);
    this.hiss(o, 'bandpass', 300, 2500, 0.5, 0.4, 2);
  }

  pickup(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.5)!;
    [660, 880, 1320].forEach((f, i) => this.tone(o, 'sine', f, f, 0.15, 0.3, i * 0.06));
  }

  waveStart(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.5)!;
    for (let i = 0; i < 3; i++) {
      this.tone(o, 'square', 440, 440, 0.18, 0.18, i * 0.3);
      this.tone(o, 'square', 330, 330, 0.12, 0.15, i * 0.3 + 0.15);
    }
  }

  waveClear(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.5)!;
    [523, 659, 784, 1046].forEach((f, i) => this.tone(o, 'triangle', f, f, 0.25, 0.3, i * 0.09));
  }

  death(): void {
    if (!this.ctx) return;
    const o = this.out(undefined, 0.9)!;
    this.tone(o, 'sawtooth', 300, 30, 1.6, 0.5);
    this.hiss(o, 'lowpass', 2000, 50, 1.8, 0.6);
  }

  click(): void {
    if (!this.ctx) return;
    this.tone(this.out(undefined, 0.3)!, 'sine', 1000, 800, 0.05, 0.2);
  }
}
