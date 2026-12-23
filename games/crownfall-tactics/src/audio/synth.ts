import { TUNES, score, type Hit, type Inst } from './tunes';
import type { Sound } from './sound';

type Ctx = BaseAudioContext;
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** Voices, effects and a sequencer, all made out of oscillators and noise. */
export class Band {
  out: GainNode;
  music: GainNode;
  sfx: GainNode;
  wet: GainNode;
  private noise: AudioBuffer;
  private long: AudioBuffer;
  /** Everything a place sounds like goes through here. */
  air: GainNode;
  constructor(public ac: Ctx) {
    this.out = ac.createGain();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -15; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.out.connect(comp).connect(ac.destination);
    this.music = ac.createGain(); this.sfx = ac.createGain(); this.music.connect(this.out); this.sfx.connect(this.out);
    const len = Math.floor(ac.sampleRate * 2.4), ir = ac.createBuffer(2, len, ac.sampleRate);
    let r = 7; const rnd = () => { r = (r * 16807) % 2147483647; return (r / 2147483647) * 2 - 1; };
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += (rnd() - lp) * (0.55 - t * 0.42); d[i] = lp * (1 - t) ** 3.2 * (i < 400 ? i / 400 : 1); } }
    const v = ac.createConvolver(); v.buffer = ir;
    this.wet = ac.createGain(); this.wet.connect(v); const vg = ac.createGain(); vg.gain.value = 0.9; v.connect(vg).connect(this.out);
    this.air = ac.createGain(); this.air.connect(this.out);
    // A long, soft-edged roar that loops without a seam
    const ln = ac.sampleRate * 7, lap = ac.sampleRate; this.long = ac.createBuffer(2, ln, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const q = this.long.getChannelData(c), raw = new Float32Array(ln + lap); for (let i = 0; i < raw.length; i++) raw[i] = rnd(); for (let i = 0; i < ln; i++) q[i] = i < lap ? raw[i] * Math.sqrt(i / lap) + raw[ln + i] * Math.sqrt(1 - i / lap) : raw[i]; }
    this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const n = this.noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = rnd();
  }
  private env(t: number, a: number, peak: number, hold: number, rel: number): GainNode {
    const g = this.ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + Math.max(a, hold)); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a, hold) + rel);
    return g;
  }
  private osc(type: OscillatorType, f: number, t: number, end: number, to: AudioNode, det = 0): OscillatorNode {
    const o = this.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(to); o.start(t); o.stop(end); return o;
  }
  private hiss(t: number, end: number, to: AudioNode, rate = 1): AudioBufferSourceNode {
    const s = this.ac.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(t, (t * 7.3) % 0.9); s.stop(end); return s;
  }
  private filter(type: BiquadFilterType, f: number, q: number, to: AudioNode): BiquadFilterNode { const b = this.ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; }
  private pan(p: number, to: AudioNode): AudioNode { if (!p) return to; const s = this.ac.createStereoPanner(); s.pan.value = p; s.connect(to); return s; }

  note(h: Hit, t: number, sec: number, to: AudioNode): void {
    const f = hz(h.n), d = h.d * sec, v = h.v * 0.32, dst = this.pan(h.pan, to);
    const V: Record<Inst, () => void> = {
      lute: () => { const g = this.env(t, 0.004, v * 1.1, 0, Math.min(1.5, 0.4 + d)); const lp = this.filter('lowpass', f * 6, 0.8, g); lp.frequency.setValueAtTime(Math.min(9000, f * 9), t); lp.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.35); g.connect(dst); this.osc('sawtooth', f, t, t + 2, lp); this.osc('triangle', f, t, t + 2, lp, 6); },
      harp: () => { const g = this.env(t, 0.005, v * 1.3, 0, Math.min(2.4, 0.8 + d)); g.connect(dst); const lp = this.filter('lowpass', Math.min(7000, f * 5), 0.4, g); this.osc('triangle', f, t, t + 3, lp); const g2 = this.env(t, 0.003, 0.3, 0, 0.35); g2.connect(lp); this.osc('sine', f * 2, t, t + 1, g2); },
      flute: () => { const g = this.env(t, 0.06, v * 1.05, Math.max(0.08, d - 0.05), 0.12); g.connect(dst); const e = t + d + 0.3; const o = this.osc('sine', f, t, e, g); const o2g = this.ac.createGain(); o2g.gain.value = 0.24; o2g.connect(g); const o2 = this.osc('triangle', f, t, e, o2g); const l = this.ac.createOscillator(), lg = this.ac.createGain(); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(d > 0.5 ? 9 : 2, t + Math.min(0.5, d)); l.connect(lg); lg.connect(o.detune); lg.connect(o2.detune); l.start(t); l.stop(e); const bg = this.ac.createGain(); bg.gain.value = 0.05; bg.connect(g); this.hiss(t, e, this.filter('bandpass', f * 2, 2, bg)); },
      fiddle: () => { const g = this.env(t, 0.07, v * 0.85, Math.max(0.1, d - 0.04), 0.14); g.connect(dst); const e = t + d + 0.3, lp = this.filter('lowpass', Math.min(6500, f * 5.5), 0.7, g), pk = this.filter('peaking', 1100, 1.2, lp); pk.gain.value = 5; for (const c of [-6, 5]) { const o = this.osc('sawtooth', f, t, e, pk, c); const l = this.ac.createOscillator(), lg = this.ac.createGain(); l.frequency.value = 5.7; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(d > 0.35 ? 13 : 3, t + Math.min(0.4, d)); l.connect(lg).connect(o.detune); l.start(t); l.stop(e); } },
      strings: () => { const g = this.env(t, Math.min(0.35, d * 0.3), v * 0.7, Math.max(0.2, d - 0.1), 0.45); g.connect(dst); const lp = this.filter('lowpass', Math.min(2600, 700 + f * 2.2), 0.3, g); for (const c of [-11, 0, 9]) this.osc('sawtooth', f, t, t + d + 0.7, lp, c); },
      horn: () => { const g = this.env(t, 0.05, v * 1.05, Math.max(0.1, d - 0.08), 0.16); g.connect(dst); const lp = this.filter('lowpass', f * 2, 0.9, g); lp.frequency.setValueAtTime(f * 1.4, t); lp.frequency.linearRampToValueAtTime(Math.min(3200, f * 4.6), t + 0.09); lp.frequency.linearRampToValueAtTime(f * 3, t + Math.max(0.12, d)); for (const c of [-4, 4]) this.osc('sawtooth', f, t, t + d + 0.3, lp, c); },
      bass: () => { const g = this.env(t, 0.008, v * 1.25, Math.max(0.03, d * 0.5), 0.22); g.connect(dst); const lp = this.filter('lowpass', 520, 0.8, g); this.osc('triangle', f, t, t + d + 0.5, g); this.osc('sawtooth', f, t, t + d + 0.5, lp); },
      pulse: () => { const g = this.env(t, 0.006, v * 0.9, d * 0.4, 0.1); g.connect(dst); const lp = this.filter('lowpass', 2200, 1.4, g); lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(600, t + 0.16); this.osc('sawtooth', f, t, t + d + 0.2, lp, -5); this.osc('sawtooth', f, t, t + d + 0.2, lp, 6); },
      choir: () => { const g = this.env(t, Math.min(0.3, d * 0.25), v * 1.1, Math.max(0.2, d - 0.1), 0.6); g.connect(dst); const e = t + d + 0.8; for (const [ff, q, a] of [[620, 5, 1], [1080, 7, 0.55], [2500, 8, 0.2]]) { const ag = this.ac.createGain(); ag.gain.value = a * 2.1; ag.connect(g); const b = this.filter('bandpass', ff, q, ag); for (const c of [-13, 2, 12]) this.osc('sawtooth', f, t, e, b, c); } const low = this.ac.createGain(); low.gain.value = 0.22; low.connect(g); this.osc('sine', f, t, e, low); },
      bell: () => { for (const [m, a, r] of [[1, 1, 3.2], [2.02, 0.5, 2], [2.76, 0.42, 1.5], [5.4, 0.16, 0.6]]) { const g = this.env(t, 0.003, v * a, 0, r); g.connect(dst); this.osc('sine', f * m, t, t + r + 0.1, g); } },
      drum: () => { const g = this.env(t, 0.003, v * 2.3, 0.01, 0.26); g.connect(dst); const o = this.osc('sine', 118, t, t + 0.4, g); o.frequency.exponentialRampToValueAtTime(44, t + 0.14); const c = this.env(t, 0.001, v * 0.6, 0, 0.03); c.connect(dst); this.hiss(t, t + 0.05, this.filter('lowpass', 1400, 0.5, c)); },
      tom: () => { const g = this.env(t, 0.003, v * 2, 0.01, 0.3); g.connect(dst); const o = this.osc('sine', 178, t, t + 0.45, g); o.frequency.exponentialRampToValueAtTime(88, t + 0.2); },
      snare: () => { const g = this.env(t, 0.001, v * 1.6, 0.005, 0.13); g.connect(dst); this.hiss(t, t + 0.2, this.filter('bandpass', 2300, 0.6, g)); const b = this.env(t, 0.001, v, 0, 0.07); b.connect(dst); this.osc('triangle', 196, t, t + 0.1, b); },
      shake: () => { const g = this.env(t, 0.006, v * 1.4, 0.005, 0.05); g.connect(dst); this.hiss(t, t + 0.1, this.filter('highpass', 6200, 0.6, g)); },
      clang: () => { for (const m of [1, 1.48, 2.11, 2.93]) { const g = this.env(t, 0.002, v * 0.5, 0, 0.9); g.connect(dst); this.osc('square', 331 * m, t, t + 1, this.filter('bandpass', 331 * m, 9, g)); } },
    };
    V[h.inst]();
  }

  // ---- places

  /** A steady bed of noise that swells and falls. */
  private bed(to: AudioNode, type: BiquadFilterType, f: number, q: number, v: number, rate: number, depth: number, sway = 0): AudioScheduledSourceNode[] {
    const t = this.ac.currentTime, s = this.ac.createBufferSource(); s.buffer = this.long; s.loop = true;
    const g = this.ac.createGain(); g.gain.value = v; g.connect(to);
    const b = this.filter(type, f, q, g); s.connect(b); s.start(t, (f * 0.013) % 6);
    const out: AudioScheduledSourceNode[] = [s];
    for (const [hz1, amt, at] of [[rate, v * depth, g.gain], [rate * 0.61, sway, b.frequency]] as const) if (amt) { const o = this.ac.createOscillator(), k = this.ac.createGain(); o.frequency.value = hz1; k.gain.value = amt; o.connect(k).connect(at); o.start(t); out.push(o); }
    return out;
  }
  /** Start a place. Returns how to stop it and what it does now and then. */
  ambience(layers: string[]): { bus: GainNode; stop: () => void; now: { at: number; gap: [number, number]; go: (t: number) => void }[] } {
    const t = this.ac.currentTime, bus = this.ac.createGain(); bus.gain.setValueAtTime(0.0001, t); bus.gain.linearRampToValueAtTime(1, t + 2.5); bus.connect(this.air);
    const send = this.ac.createGain(); send.gain.value = 0.3; bus.connect(send); send.connect(this.wet);
    const on: AudioScheduledSourceNode[] = [], now: { at: number; gap: [number, number]; go: (t: number) => void }[] = [];
    const r = (a: number, b: number) => a + Math.random() * (b - a), side = () => this.pan(r(-0.8, 0.8), bus);
    const often = (a: number, b: number, go: (t: number) => void) => now.push({ at: t + r(1, b), gap: [a, b], go });
    const L: Record<string, () => void> = {
      breeze: () => { on.push(...this.bed(bus, 'bandpass', 420, 0.5, 0.05, 0.09, 0.55, 160), ...this.bed(bus, 'highpass', 5200, 0.3, 0.006, 0.13, 0.8)); },
      gale: () => { on.push(...this.bed(bus, 'bandpass', 520, 1.1, 0.11, 0.11, 0.6, 260), ...this.bed(bus, 'bandpass', 1150, 5, 0.05, 0.07, 0.9, 380)); },
      rain: () => { on.push(...this.bed(bus, 'highpass', 2600, 0.3, 0.055, 0.07, 0.15), ...this.bed(bus, 'bandpass', 800, 0.4, 0.03, 0.05, 0.2)); often(7, 22, (q) => { const g = this.env(q, 0.5, 0.2, 0.4, r(2, 4)); g.connect(side()); this.hiss(q, q + 6, this.filter('lowpass', 130, 0.6, g), 0.5); }); },
      river: () => { on.push(...this.bed(bus, 'bandpass', 950, 0.7, 0.032, 0.5, 0.25, 200)); often(0.25, 0.9, (q) => this.ping(q, r(420, 900), 0.09, 0.012, side(), 'sine', 1.5)); },
      sea: () => { on.push(...this.bed(bus, 'lowpass', 620, 0.4, 0.09, 0.12, 0.7, 220), ...this.bed(bus, 'highpass', 3000, 0.3, 0.012, 0.12, 0.9)); often(9, 24, (q) => { const to = side(); for (let i = 0; i < 3; i++) this.ping(q + i * 0.28, r(1150, 1350), 0.22, 0.016, to, 'triangle', 0.72); }); },
      fire: () => { on.push(...this.bed(bus, 'lowpass', 260, 0.5, 0.05, 0.9, 0.3)); often(0.08, 0.6, (q) => { const g = this.env(q, 0.001, r(0.02, 0.08), 0, 0.03); g.connect(side()); this.hiss(q, q + 0.06, this.filter('bandpass', r(1400, 4200), 2, g)); }); },
      rumble: () => { on.push(...this.bed(bus, 'lowpass', 95, 0.7, 0.3, 0.17, 0.4)); often(3, 8, (q) => { for (const m of [1, 1.51, 2.3]) this.ping(q, 640 * m, 0.7, 0.012, side(), 'sine'); }); },
      hum: () => { on.push(...this.bed(bus, 'bandpass', 150, 3, 0.09, 0.06, 0.5, 20)); for (const f of [73.4, 110.2]) { const o = this.ac.createOscillator(), g = this.ac.createGain(); o.frequency.value = f; g.gain.value = 0.012; o.connect(g).connect(bus); o.start(t); on.push(o); } },
      birds: () => often(1.6, 6, (q) => { const to = side(), f = r(2300, 4300), n = 2 + Math.floor(r(0, 4)), v = r(0.008, 0.02), up = r(0.8, 1.3); for (let i = 0; i < n; i++) this.ping(q + i * r(0.09, 0.15), f * r(0.94, 1.08), 0.07, v, to, 'sine', up); }),
      crickets: () => { for (const [f, gap] of [[4300, 0.9], [4720, 1.25]]) { const to = this.pan(f > 4500 ? 0.6 : -0.5, bus); often(gap, gap * 1.5, (q) => { for (let i = 0; i < 4; i++) this.ping(q + i * 0.045, f, 0.022, 0.009, to, 'triangle'); }); } often(14, 34, (q) => { const to = side(); this.ping(q, 392, 0.3, 0.02, to, 'sine', 0.93); this.ping(q + 0.5, 370, 0.7, 0.02, to, 'sine', 0.9); }); },
      frogs: () => often(1.5, 6, (q) => { const to = side(), f = r(150, 230), n = 1 + Math.floor(r(0, 3)); for (let i = 0; i < n; i++) { const g = this.env(q + i * 0.3, 0.02, 0.03, 0.06, 0.06); g.connect(to); this.osc('sawtooth', f, q + i * 0.3, q + i * 0.3 + 0.2, this.filter('bandpass', f * 4, 4, g)); } }),
      drips: () => often(1.4, 5, (q) => this.ping(q, r(900, 1900), 0.12, 0.03, side(), 'sine', 1.35)),
    };
    for (const l of layers) L[l]?.();
    return { bus, now, stop: () => { const e = this.ac.currentTime; bus.gain.cancelScheduledValues(e); bus.gain.setValueAtTime(bus.gain.value, e); bus.gain.linearRampToValueAtTime(0.0001, e + 1.6); for (const s of on) s.stop(e + 1.7); setTimeout(() => { bus.disconnect(); send.disconnect(); }, 2200); } };
  }

  // ---- effects: small recipes over a few shared tools

  private whoosh(t: number, a: number, b: number, d: number, v: number, to: AudioNode, q = 1.2): void { const g = this.env(t, d * 0.35, v, d * 0.4, d * 0.6); g.connect(to); const f = this.filter('bandpass', a, q, g); f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + d); this.hiss(t, t + d * 1.5, f); }
  private thump(t: number, a: number, b: number, d: number, v: number, to: AudioNode): void { const g = this.env(t, 0.003, v, 0.01, d); g.connect(to); const o = this.osc('sine', a, t, t + d + 0.1, g); o.frequency.exponentialRampToValueAtTime(b, t + d * 0.6); }
  private ping(t: number, f: number, d: number, v: number, to: AudioNode, type: OscillatorType = 'sine', slide = 1): void { const g = this.env(t, 0.004, v, 0.01, d); g.connect(to); const o = this.osc(type, f, t, t + d + 0.1, g); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t + d); }
  private crackle(t: number, d: number, v: number, to: AudioNode, f = 2600): void { for (let i = 0; i < d * 26; i++) { const at = t + ((i * 0.6180339) % 1) * d, g = this.env(at, 0.001, v * (0.4 + ((i * 0.37) % 0.6)), 0, 0.03); g.connect(to); this.hiss(at, at + 0.05, this.filter('bandpass', f * (0.6 + ((i * 0.73) % 1)), 3, g)); } }
  private chord(t: number, ns: number[], gap: number, d: number, v: number, to: AudioNode, type: OscillatorType = 'triangle'): void { ns.forEach((n, i) => this.ping(t + i * gap, hz(n), d, v, to, type)); }

  effect(id: string, t: number, pan: number, tone = 0): void {
    const dry = this.pan(pan, this.sfx), send = this.ac.createGain(); send.gain.value = 0.35; send.connect(this.wet);
    const o = this.ac.createGain(); o.connect(dry); o.connect(send);
    const w = this.whoosh.bind(this), th = this.thump.bind(this), p = this.ping.bind(this), cr = this.crackle.bind(this), ch = this.chord.bind(this);
    const steel = (at: number, v: number) => { for (const [f, d] of [[2093, 0.3], [3140, 0.22], [4699, 0.16], [1480, 0.2]]) p(at, f, d, v * 0.12, o, 'square', 0.985); w(at, 5000, 2600, 0.07, v * 0.5, o); };
    const F: Record<string, () => void> = {
      step: () => { w(t, 700, 380, 0.05, 0.12, dry as AudioNode & AudioNode); th(t, 120, 70, 0.04, 0.1, o); }, land: () => { th(t, 150, 60, 0.09, 0.3, o); w(t, 900, 300, 0.09, 0.16, o); },
      leap: () => { w(t, 300, 2400, 0.4, 0.4, o); }, blink: () => { p(t, 1400, 0.2, 0.1, o, 'sine', 0.35); w(t, 4200, 700, 0.2, 0.3, o); },
      charge: () => { p(t, 220, 0.7, 0.1, o, 'triangle', 2.1); p(t + 0.04, 331, 0.7, 0.08, o, 'sine', 2.1); w(t, 500, 3000, 0.7, 0.12, o, 3); }, song: () => ch(t, [62, 65, 69, 74], 0.11, 0.7, 0.13, o),
      do_swing: () => w(t + 0.1, 900, 3600, 0.16, 0.34, o), do_thrust: () => w(t + 0.08, 1500, 4200, 0.12, 0.32, o), do_shoot: () => { w(t, 400, 900, 0.24, 0.1, o, 6); p(t + 0.3, 210, 0.12, 0.28, o, 'triangle', 0.6); w(t + 0.32, 3000, 1500, 0.12, 0.26, o); }, do_throw: () => w(t + 0.12, 700, 2200, 0.16, 0.25, o), do_cast: () => { w(t, 800, 4200, 0.45, 0.2, o, 2.4); p(t, 523, 0.5, 0.08, o, 'sine', 1.5); }, do_punch: () => w(t + 0.05, 600, 1700, 0.1, 0.3, o), do_point: () => p(t + 0.1, 660, 0.1, 0.05, o), do_sing: () => ch(t, [69, 72, 76], 0.08, 0.5, 0.1, o), do_bite: () => w(t, 240, 700, 0.18, 0.35, o, 2.4), do_land: () => {},
      hit: () => { th(t, 170, 55, 0.11, 0.6, o); w(t, 2400, 700, 0.07, 0.5, o); }, crit: () => { th(t, 210, 38, 0.3, 0.85, o); steel(t, 1.1); w(t, 3400, 400, 0.2, 0.6, o); }, dot: () => { w(t, 1300, 500, 0.12, 0.2, o); p(t, 190, 0.14, 0.14, o, 'triangle', 0.7); }, fall: () => { th(t, 120, 38, 0.36, 0.6, o); th(t + 0.12, 90, 34, 0.2, 0.4, o); w(t + 0.05, 800, 160, 0.3, 0.3, o); },
      miss: () => w(t, 1300, 500, 0.2, 0.22, o), parry: () => steel(t, 1), heal: () => ch(t, [72, 76, 79, 84], 0.055, 0.5, 0.11, o, 'sine'), bless: () => ch(t, [76, 81, 88], 0.05, 0.36, 0.09, o, 'sine'), curse: () => ch(t, [57, 56, 50], 0.06, 0.4, 0.13, o, 'sawtooth'), react: () => { p(t, 880, 0.12, 0.13, o, 'square', 1.5); }, slam: () => { th(t, 130, 28, 0.55, 1, o); w(t, 700, 110, 0.45, 0.7, o, 0.5); cr(t + 0.06, 0.4, 0.3, o, 700); },
      raise: () => { ch(t, [62, 69, 74, 78, 81], 0.08, 0.9, 0.12, o, 'sine'); w(t, 600, 5000, 0.8, 0.12, o, 2); }, gone: () => { p(t, 740, 1.3, 0.11, o, 'sine', 0.5); p(t + 0.1, 554, 1.3, 0.09, o, 'sine', 0.5); w(t, 3000, 300, 1, 0.1, o, 2); }, coin: () => { p(t, 1975, 0.09, 0.13, o, 'square'); p(t + 0.07, 2637, 0.3, 0.12, o, 'square'); }, win_small: () => ch(t, [74, 78, 81, 86], 0.07, 0.4, 0.12, o),
      turn: () => ch(t, [69, 74], 0.07, 0.24, 0.11, o), hover: () => p(t, 1046, 0.03, 0.035, dry), ok: () => { p(t, 784, 0.07, 0.09, dry, 'triangle'); p(t + 0.045, 1175, 0.09, 0.08, dry, 'triangle'); }, back: () => { p(t, 784, 0.06, 0.08, dry, 'triangle'); p(t + 0.045, 523, 0.1, 0.08, dry, 'triangle'); }, deny: () => { p(t, 175, 0.11, 0.12, dry, 'square', 0.9); }, voice: () => { const f = tone * (0.94 + Math.random() * 0.13), g = this.env(t, 0.008, 0.075, 0.03, 0.045); g.connect(o); this.osc('sawtooth', f, t, t + 0.12, this.filter('bandpass', 520 + tone * 1.7, 2.2, g)); this.osc('triangle', f, t, t + 0.12, this.filter('lowpass', 900, 0.5, g)); },
      step_wood: () => { th(t, 190, 110, 0.045, 0.16, o); w(t, 900, 500, 0.03, 0.08, o); }, step_stone: () => { w(t, 2600, 1500, 0.025, 0.13, o); th(t, 240, 150, 0.025, 0.07, o); }, step_wet: () => { w(t, 700, 1900, 0.09, 0.2, o, 1.6); p(t + 0.03, 520, 0.05, 0.03, o, 'sine', 1.5); }, step_snow: () => { w(t, 1500, 3200, 0.07, 0.15, o, 0.8); w(t + 0.05, 2600, 1200, 0.05, 0.1, o, 0.8); },
      type: () => p(t, 420 + ((t * 977) % 60), 0.018, 0.028, dry, 'triangle'),
      bell: () => { for (const [m, a, r] of [[1, 0.5, 4.5], [2.01, 0.3, 3], [2.74, 0.26, 2.2], [4.1, 0.12, 1.2], [0.5, 0.3, 4]]) p(t, 196 * m, r, a * 0.55, o); th(t, 300, 180, 0.05, 0.2, o); },
      fx_slash: () => { steel(t, 0.5); w(t, 4200, 1400, 0.1, 0.36, o); }, fx_pierce: () => { w(t, 5000, 2200, 0.08, 0.4, o); steel(t, 0.3); }, fx_arc: () => { w(t, 1000, 4800, 0.24, 0.45, o); steel(t + 0.05, 0.4); }, fx_flurry: () => { for (let i = 0; i < 3; i++) { th(t + i * 0.09, 190, 70, 0.07, 0.4, o); w(t + i * 0.09, 2200, 900, 0.06, 0.3, o); } }, fx_thud: () => { th(t, 150, 50, 0.16, 0.7, o); }, fx_bite: () => { w(t, 1800, 500, 0.09, 0.5, o); cr(t, 0.1, 0.4, o, 1600); },
      fx_break: () => { steel(t, 1); cr(t + 0.03, 0.3, 0.45, o, 3200); }, fx_arrow: () => { w(t, 3600, 1900, 0.2, 0.5, o, 3); }, fx_volley: () => { for (let i = 0; i < 7; i++) w(t + i * 0.06, 3800, 1700, 0.18, 0.42, o, 3); }, fx_stone: () => { w(t, 900, 1500, 0.2, 0.18, o); th(t + 0.22, 260, 110, 0.07, 0.4, o); }, fx_wave: () => { th(t, 95, 40, 0.4, 0.7, o); w(t, 300, 1500, 0.42, 0.55, o, 0.7); }, fx_quake: () => { for (let i = 0; i < 4; i++) th(t + i * 0.09, 110 - i * 12, 30, 0.3, 0.6, o); cr(t, 0.7, 0.4, o, 600); w(t, 400, 90, 0.7, 0.5, o, 0.5); }, fx_ground: () => { th(t, 130, 45, 0.3, 0.6, o); cr(t, 0.4, 0.4, o, 900); }, fx_land: () => { th(t, 160, 34, 0.4, 0.9, o); steel(t, 0.5); }, fx_whip: () => { w(t, 700, 5200, 0.12, 0.4, o); w(t + 0.12, 5000, 2500, 0.04, 0.6, o); },
      fx_fire1: () => { w(t, 260, 1400, 0.45, 0.6, o, 0.6); cr(t, 0.5, 0.4, o); th(t, 110, 42, 0.3, 0.45, o); }, fx_fire2: () => { w(t, 200, 1800, 0.7, 0.75, o, 0.5); cr(t, 0.8, 0.5, o); th(t, 100, 34, 0.5, 0.7, o); }, fx_fire3: () => { w(t, 160, 2200, 1.1, 0.9, o, 0.45); cr(t, 1.2, 0.55, o); th(t, 95, 28, 0.9, 0.95, o); },
      fx_frost1: () => { ch(t, [88, 91, 95, 98], 0.05, 0.4, 0.09, o, 'sine'); cr(t, 0.4, 0.35, o, 5200); w(t, 6000, 2600, 0.4, 0.18, o, 3); }, fx_frost2: () => { ch(t, [86, 88, 91, 95, 98, 100], 0.05, 0.6, 0.1, o, 'sine'); cr(t, 0.7, 0.45, o, 5000); th(t + 0.3, 160, 50, 0.3, 0.5, o); }, fx_frost3: () => { ch(t, [74, 81, 86, 88, 93, 98, 100], 0.07, 1, 0.1, o, 'sine'); cr(t, 1.1, 0.5, o, 4600); th(t + 0.45, 140, 32, 0.7, 0.9, o); w(t, 7000, 700, 1.1, 0.3, o, 1.2); },
      fx_storm1: () => { cr(t, 0.12, 0.9, o, 4200); w(t, 7000, 500, 0.28, 0.75, o, 0.5); th(t + 0.03, 140, 40, 0.35, 0.6, o); }, fx_storm2: () => { cr(t, 0.18, 1, o, 4200); w(t, 8000, 260, 0.5, 0.95, o, 0.4); th(t + 0.04, 120, 30, 0.7, 0.9, o); }, fx_storm3: () => { for (const q of [0, 0.16, 0.34]) { cr(t + q, 0.14, 1, o, 4200); w(t + q, 8000, 240, 0.5, 0.8, o, 0.4); th(t + q, 120, 28, 0.6, 0.8, o); } },
      fx_light: () => { ch(t, [74, 81, 86, 90], 0.03, 0.8, 0.12, o, 'sine'); w(t, 1500, 7000, 0.5, 0.2, o, 2); }, fx_beam: () => { p(t, 880, 0.8, 0.16, o, 'sawtooth', 1.06); p(t, 1320, 0.8, 0.1, o, 'sine', 1.04); w(t, 2000, 7000, 0.7, 0.3, o, 1.4); }, fx_dark: () => { p(t, 110, 0.8, 0.24, o, 'sawtooth', 0.6); p(t, 116, 0.8, 0.2, o, 'sawtooth', 0.58); w(t, 900, 150, 0.7, 0.35, o, 1.4); }, fx_darkbig: () => { p(t, 82, 1.6, 0.34, o, 'sawtooth', 0.55); p(t, 87, 1.6, 0.3, o, 'sawtooth', 0.55); w(t, 1500, 90, 1.4, 0.7, o, 0.7); th(t + 0.5, 90, 26, 1, 1, o); }, fx_drain: () => { p(t, 330, 0.7, 0.14, o, 'sawtooth', 0.45); w(t, 600, 2400, 0.6, 0.2, o, 4); }, fx_moon: () => { ch(t, [62, 69, 74, 81, 86], 0.04, 1, 0.12, o, 'sine'); steel(t + 0.1, 0.5); w(t, 800, 6000, 0.6, 0.35, o); },
      fx_heal: () => ch(t, [72, 79, 84, 88], 0.06, 0.6, 0.11, o, 'sine'), fx_heal2: () => { ch(t, [67, 72, 76, 79, 84, 88, 91], 0.06, 0.9, 0.11, o, 'sine'); w(t, 900, 5000, 0.9, 0.12, o, 2); }, fx_raise: () => ch(t, [60, 67, 72, 76, 84], 0.09, 1, 0.13, o, 'sine'), fx_cleanse: () => { ch(t, [84, 88, 91, 96], 0.04, 0.4, 0.09, o, 'sine'); w(t, 2500, 6500, 0.4, 0.14, o, 3); }, fx_guard: () => { p(t, 294, 0.5, 0.17, o, 'triangle', 1.02); steel(t, 0.4); }, fx_ward: () => { ch(t, [69, 76, 81], 0.03, 0.7, 0.12, o, 'sine'); }, fx_buff: () => ch(t, [69, 74, 78], 0.06, 0.34, 0.12, o), fx_mp: () => ch(t, [81, 86, 93], 0.05, 0.4, 0.1, o, 'sine'), fx_time: () => { for (let i = 0; i < 5; i++) p(t + i * 0.1, i % 2 ? 1400 : 1900, 0.04, 0.16, o, 'square'); p(t, 440, 0.7, 0.08, o, 'sine', 1.5); }, fx_shout: () => { p(t, 210, 0.3, 0.26, o, 'sawtooth', 1.3); w(t, 500, 1100, 0.28, 0.3, o, 2.2); }, fx_coin: () => { for (let i = 0; i < 4; i++) p(t + i * 0.06, 1900 + ((i * 431) % 900), 0.14, 0.11, o, 'square'); }, fx_dust: () => w(t, 2600, 900, 0.3, 0.35, o), fx_song: () => ch(t, [62, 65, 69, 74], 0.09, 0.8, 0.12, o),
    };
    (F[id] ?? (id.startsWith('fx_') ? F.fx_thud : undefined))?.();
  }
}

/** The live version: waits for a first touch, then keeps the band a little ahead of the clock. */
export class Synth implements Sound {
  private ac: AudioContext | null = null;
  private band: Band | null = null;
  private vm = 0.6;
  private vs = 0.8;
  private want: string | null = null;
  private now: { id: string; bus: GainNode; send: GainNode; hits: Hit[]; beats: number; sec: number; loop: boolean; t0: number; i: number } | null = null;
  private last = new Map<string, number>();
  private asleep = false;
  private air: ReturnType<Band['ambience']> | null = null;
  private airNow = '';
  private airWant: string[] = [];

  /** Browsers only allow sound after a click or a key. */
  wake(): void {
    if (!this.ac) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      try { this.ac = new AC(); this.band = new Band(this.ac); } catch { this.ac = null; return; }
      this.volumes(this.vm, this.vs);
      if (this.airWant.length) { const w = this.airWant; this.airNow = ''; this.ambient(w); }
      if (this.want) { const w = this.want; this.want = null; this.music(w); }
    }
    if (this.ac.state !== 'running' && !this.asleep) this.ac.resume().catch(() => { /* not from this touch; the next one */ });
  }
  rest(on: boolean): void { this.asleep = on; if (this.ac) (on ? this.ac.suspend() : this.ac.resume()).catch(() => { /* a later touch wakes it */ }); }
  volumes(m: number, s: number): void {
    this.vm = m; this.vs = s;
    if (!this.band) return;
    this.band.music.gain.value = m * 0.95; this.band.sfx.gain.value = s * 0.9; this.band.air.gain.value = s * 1.7;
  }
  ambient(layers: string[]): void {
    this.airWant = layers;
    const key = layers.join();
    if (!this.band || key === this.airNow) return;
    this.airNow = key;
    this.air?.stop();
    this.air = layers.length ? this.band.ambience(layers) : null;
  }
  play(id: string, pan = 0, hz = 0): void {
    if (!this.ac || !this.band || this.vs <= 0 || this.ac.state !== 'running') return;
    const t = this.ac.currentTime;
    // The same sound twice in a breath is only louder
    if (t - (this.last.get(id) ?? -1) < 0.035) return;
    this.last.set(id, t);
    this.band.effect(id, t + 0.005, pan, hz);
  }
  music(id: string | null): void {
    if (this.want === id) return;
    this.want = id;
    if (!this.ac || !this.band) return;
    const t = this.ac.currentTime;
    if (this.now) { const o = this.now; for (const g of [o.bus, o.send]) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 1.1); } setTimeout(() => { o.bus.disconnect(); o.send.disconnect(); }, 2600); this.now = null; }
    const tune = id ? TUNES[id] : undefined;
    if (!tune) return;
    const s = score(tune), bus = this.ac.createGain(), send = this.ac.createGain();
    bus.connect(this.band.music); send.connect(this.band.wet); bus.connect(send); send.gain.value = (tune.wet ?? 0.25) * this.vm; bus.gain.value = 1;
    this.now = { id: id!, bus, send, hits: s.hits, beats: s.beats, sec: 60 / tune.bpm, loop: tune.loop, t0: t + (id === 'victory' ? 0.05 : 0.5), i: 0 };
  }
  update(): void {
    if (this.air && this.ac?.state === 'running' && this.vs > 0) for (const e of this.air.now) if (e.at < this.ac.currentTime + 0.05) { e.go(Math.max(e.at, this.ac.currentTime + 0.01)); e.at = Math.max(e.at, this.ac.currentTime) + e.gap[0] + Math.random() * (e.gap[1] - e.gap[0]); }
    const n = this.now;
    if (!n || !this.ac || !this.band || this.ac.state !== 'running') return;
    const till = this.ac.currentTime + 0.35;
    if (n.t0 + n.beats * n.sec < this.ac.currentTime - 1 && n.loop) { n.t0 = this.ac.currentTime + 0.1; n.i = 0; } // slept through it
    for (;;) {
      if (n.i >= n.hits.length) { if (!n.loop) return; n.t0 += n.beats * n.sec; n.i = 0; }
      const h = n.hits[n.i], t = n.t0 + h.t * n.sec;
      if (t > till) return;
      if (t > this.ac.currentTime - 0.06) this.band.note(h, Math.max(t, this.ac.currentTime), n.sec, n.bus);
      n.i++;
    }
  }
}
