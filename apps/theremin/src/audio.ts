// The synth: a handful of voices into echo, a generated-reverb convolver and a limiter.

export type InstrumentId = 'theremin' | 'saw' | 'glass' | 'choir';
export type PinchMode = 'vibrato' | 'filter';

export const INSTRUMENTS: { id: InstrumentId; label: string; hint: string }[] = [
  { id: 'theremin', label: 'Theremin', hint: 'Sine with a singing vibrato' },
  { id: 'saw', label: 'Warm saw', hint: 'Detuned saws through a lowpass' },
  { id: 'glass', label: 'Glass', hint: 'Bright FM bell tone' },
  { id: 'choir', label: 'Choir', hint: 'Detuned "ah" pad' },
];

interface Spec {
  /** Overall level, so the instruments sound about equally loud. */
  level: number;
  /** Time constant for volume changes, seconds. */
  attack: number;
  cutoff: number;
  q: number;
  vibRate: number;
  /** Resting vibrato depth, cents. */
  vibDepth: number;
}

const SPECS: Record<InstrumentId, Spec> = {
  theremin: { level: 0.5, attack: 0.03, cutoff: 9000, q: 0.5, vibRate: 5.6, vibDepth: 14 },
  saw: { level: 0.4, attack: 0.03, cutoff: 2400, q: 5, vibRate: 5.2, vibDepth: 4 },
  glass: { level: 0.4, attack: 0.02, cutoff: 10000, q: 0.5, vibRate: 6, vibDepth: 6 },
  choir: { level: 0.75, attack: 0.12, cutoff: 5200, q: 0.7, vibRate: 4.8, vibDepth: 10 },
};

/** A tiny deterministic PRNG (mulberry32), so the reverb is the same every time. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A stereo impulse response for a convolver reverb: noise under an exponential decay, a
 * short pre-delay, and a one-pole lowpass that closes as the tail goes on, like a real room
 * losing its highs first.
 */
export function impulseResponse(sampleRate: number, seconds = 2.6, decay = 3.2, seed = 7): Float32Array[] {
  const length = Math.max(1, Math.floor(sampleRate * seconds));
  const pre = Math.floor(sampleRate * 0.012);
  const rand = rng(seed);
  const channels: Float32Array[] = [];
  for (let c = 0; c < 2; c++) {
    const data = new Float32Array(length);
    let lp = 0;
    for (let i = pre; i < length; i++) {
      const t = (i - pre) / (length - pre);
      const env = Math.pow(1 - t, decay);
      const k = 0.85 - 0.75 * t; // brighter at the start, darker in the tail
      lp += k * (rand() * 2 - 1 - lp);
      data[i] = lp * env;
    }
    channels.push(data);
  }
  return channels;
}

export class AudioEngine {
  readonly ctx: AudioContext;
  /** Voices connect here. */
  readonly input: GainNode;
  private readonly master: GainNode;
  private readonly echoSend: GainNode;
  private readonly reverbSend: GainNode;
  private readonly analyser: AnalyserNode;
  private readonly buf: Float32Array<ArrayBuffer>;

  constructor() {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx({ latencyHint: 'interactive' });
    const ctx = this.ctx;

    this.input = ctx.createGain();
    const bus = ctx.createGain();
    this.master = ctx.createGain();
    this.master.gain.value = 0.8;

    // Echo: a feedback delay, darker on every repeat.
    this.echoSend = ctx.createGain();
    const delay = ctx.createDelay(2);
    delay.delayTime.value = 0.34;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.38;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2800;
    this.input.connect(this.echoSend).connect(delay).connect(tone).connect(feedback).connect(delay);
    tone.connect(bus);

    // Reverb from a generated impulse response, also fed by the echo.
    this.reverbSend = ctx.createGain();
    const convolver = ctx.createConvolver();
    const ir = impulseResponse(ctx.sampleRate);
    const irBuf = ctx.createBuffer(2, ir[0].length, ctx.sampleRate);
    ir.forEach((ch, i) => irBuf.copyToChannel(ch as Float32Array<ArrayBuffer>, i));
    convolver.buffer = irBuf;
    this.input.connect(this.reverbSend).connect(convolver).connect(bus);
    tone.connect(convolver);

    this.input.connect(bus);

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.25;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.buf = new Float32Array(this.analyser.fftSize);
    bus.connect(limiter).connect(this.master).connect(ctx.destination);
    this.master.connect(this.analyser);
  }

  async resume(): Promise<void> {
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  setEcho(x: number): void {
    this.echoSend.gain.setTargetAtTime(x * 0.7, this.ctx.currentTime, 0.05);
  }

  setReverb(x: number): void {
    this.reverbSend.gain.setTargetAtTime(x * 0.9, this.ctx.currentTime, 0.05);
  }

  setVolume(x: number): void {
    this.master.gain.setTargetAtTime(x, this.ctx.currentTime, 0.05);
  }

  /** RMS of the output, for the level meter and for tests. */
  level(): number {
    this.analyser.getFloatTimeDomainData(this.buf);
    let sum = 0;
    for (const v of this.buf) sum += v * v;
    return Math.sqrt(sum / this.buf.length);
  }
}

interface Source {
  osc: OscillatorNode;
  ratio: number;
}

/** One sounding note. Create it once and keep calling `set`; `release` when done. */
export class Voice {
  readonly instrument: InstrumentId;
  private readonly ctx: AudioContext;
  private readonly spec: Spec;
  private readonly amp: GainNode;
  private readonly filter: BiquadFilterNode;
  private readonly lfo: OscillatorNode;
  private readonly vibrato: GainNode;
  private readonly sources: Source[] = [];
  private readonly fm: { gain: GainNode; ratio: number; index: number }[] = [];
  private freq = 220;
  private released = false;

  constructor(engine: AudioEngine, instrument: InstrumentId) {
    const ctx = engine.ctx;
    this.ctx = ctx;
    this.instrument = instrument;
    this.spec = SPECS[instrument];
    const now = ctx.currentTime;

    this.amp = ctx.createGain();
    this.amp.gain.value = 0;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = this.spec.cutoff;
    this.filter.Q.value = this.spec.q;
    this.filter.connect(this.amp).connect(engine.input);

    this.lfo = ctx.createOscillator();
    this.lfo.frequency.value = this.spec.vibRate;
    this.vibrato = ctx.createGain();
    this.vibrato.gain.value = this.spec.vibDepth;
    this.lfo.connect(this.vibrato);
    this.lfo.start(now);

    const add = (type: OscillatorType | PeriodicWave, ratio: number, gain: number, detune = 0, dest: AudioNode = this.filter): OscillatorNode => {
      const osc = ctx.createOscillator();
      if (type instanceof PeriodicWave) osc.setPeriodicWave(type);
      else osc.type = type;
      osc.frequency.value = this.freq * ratio;
      osc.detune.value = detune;
      this.vibrato.connect(osc.detune);
      const g = ctx.createGain();
      g.gain.value = gain;
      osc.connect(g).connect(dest);
      osc.start(now);
      this.sources.push({ osc, ratio });
      return osc;
    };

    switch (instrument) {
      case 'theremin': {
        // Mostly sine, with a touch of the 2nd and 3rd harmonics a real one has.
        const wave = ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.14, 0.05, 0.02]));
        add(wave, 1, 0.9);
        break;
      }
      case 'saw':
        add('sawtooth', 1, 0.5, -7);
        add('sawtooth', 1, 0.5, 7);
        add('square', 0.5, 0.25);
        break;
      case 'glass': {
        // Two-operator FM: a sine carrier modulated at 3x, plus a faint sparkle two octaves up.
        const carrier = add('sine', 1, 0.8);
        const mod = ctx.createOscillator();
        mod.type = 'sine';
        const modGain = ctx.createGain();
        mod.connect(modGain).connect(carrier.frequency);
        this.vibrato.connect(mod.detune);
        mod.start(now);
        this.sources.push({ osc: mod, ratio: 3 });
        this.fm.push({ gain: modGain, ratio: 3, index: 1.6 });
        add('sine', 4, 0.06);
        break;
      }
      case 'choir': {
        // Detuned saws through three "ah" formants.
        const formants: [number, number, number][] = [
          [730, 7, 1],
          [1100, 9, 0.55],
          [2450, 11, 0.3],
        ];
        const mix = ctx.createGain();
        for (const [f, q, g] of formants) {
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = f;
          bp.Q.value = q;
          const fg = ctx.createGain();
          fg.gain.value = g * 2;
          mix.connect(bp).connect(fg).connect(this.filter);
        }
        const low = ctx.createGain();
        low.gain.value = 0.4;
        mix.connect(low).connect(this.filter);
        for (const d of [-16, -6, 5, 15]) add('sawtooth', 1, 0.22, d, mix);
        add('triangle', 0.5, 0.05, 0, this.filter);
        break;
      }
    }
    this.applyFreq(this.freq, 0);
  }

  private applyFreq(freq: number, tau: number): void {
    const now = this.ctx.currentTime;
    for (const s of this.sources) {
      if (tau > 0) s.osc.frequency.setTargetAtTime(freq * s.ratio, now, tau);
      else s.osc.frequency.setValueAtTime(freq * s.ratio, now);
    }
    for (const m of this.fm) m.gain.gain.setTargetAtTime(freq * m.ratio * m.index, now, Math.max(tau, 0.001));
  }

  /**
   * @param freq Hz, already glided by the caller
   * @param gain 0..1
   * @param mod 0..1, from the pinch: deepens the vibrato or closes the filter
   */
  set(freq: number, gain: number, mod: number, mode: PinchMode): void {
    if (this.released) return;
    const now = this.ctx.currentTime;
    this.freq = freq;
    this.applyFreq(freq, 0.012);
    this.amp.gain.setTargetAtTime(gain * this.spec.level, now, gain > 0.001 ? this.spec.attack : 0.06);
    const vib = mode === 'vibrato' ? this.spec.vibDepth + mod * 70 : this.spec.vibDepth;
    const rate = mode === 'vibrato' ? this.spec.vibRate + mod * 1.6 : this.spec.vibRate;
    this.vibrato.gain.setTargetAtTime(vib, now, 0.05);
    this.lfo.frequency.setTargetAtTime(rate, now, 0.1);
    let cutoff = this.spec.cutoff;
    if (this.instrument === 'saw') cutoff = Math.min(cutoff, 500 + freq * 5);
    if (mode === 'filter') cutoff = Math.max(120, cutoff * 2 ** (-mod * 4.5));
    this.filter.frequency.setTargetAtTime(cutoff, now, 0.03);
  }

  /** Fade out and free the nodes. */
  release(): void {
    if (this.released) return;
    this.released = true;
    const now = this.ctx.currentTime;
    this.amp.gain.setTargetAtTime(0, now, 0.08);
    const end = now + 0.8;
    for (const s of this.sources) s.osc.stop(end);
    this.lfo.stop(end);
    this.lfo.onended = () => this.amp.disconnect();
  }
}
