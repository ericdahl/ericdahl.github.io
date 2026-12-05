// Web Audio: one AudioContext (created on a tap), the microphone → pitch tracker graph,
// and the hummed target contour.
import workletUrl from './pitch-worklet.ts?worker&url';
import type { Target } from './pinyin';
import { fromLevel, hz, type Range } from './range';
import { chaoCurve, weight } from './score';
import { PitchTracker, type PitchFrame } from './yin';

type Ctor = typeof AudioContext;

let ctx: AudioContext | null = null;

export function audioSupported(): boolean {
  return typeof window !== 'undefined' && !!(window.AudioContext || (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext);
}

/** The shared context. Call from a user gesture the first time (iOS and Chrome require it). */
export function context(): AudioContext {
  if (!ctx) {
    const C: Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: Ctor }).webkitAudioContext;
    ctx = new C({ latencyHint: 'interactive' });
  }
  if (ctx.state !== 'running') void ctx.resume();
  return ctx;
}

export class MicError extends Error {}

function micMessage(e: unknown): string {
  const name = (e as { name?: string })?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Microphone access was blocked. Allow it for this site (in the address bar’s site settings, or on iPhone in Settings → Safari → Microphone), then tap the button again.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No microphone was found. Plug one in or check the system sound settings.';
  if (name === 'NotReadableError') return 'The microphone is busy in another app. Close it there and try again.';
  return `The microphone couldn’t start (${name ?? String(e)}).`;
}

/** Microphone → high-pass → low-pass → pitch tracker (AudioWorklet, or ScriptProcessor on old browsers). */
export class Mic {
  private stream: MediaStream | null = null;
  private nodes: AudioNode[] = [];
  private worklet: AudioWorkletNode | null = null;
  private fallback: { node: ScriptProcessorNode; tracker: PitchTracker } | null = null;
  private running = false;
  onFrames: (frames: PitchFrame[]) => void = () => {};

  get ready(): boolean {
    return !!this.stream && this.stream.getAudioTracks().some((t) => t.readyState === 'live');
  }

  async start(): Promise<void> {
    if (this.ready) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new MicError(
        window.isSecureContext ? 'This browser can’t record audio. Try a current Safari, Chrome or Firefox.' : 'The microphone only works over HTTPS. Open the https:// address of this page.',
      );
    }
    if (!audioSupported()) throw new MicError('This browser doesn’t support Web Audio, which the pitch tracking needs.');
    const ac = context();
    try {
      // Echo cancellation and noise suppression smear pitch, so ask for the raw signal.
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
      });
    } catch (e) {
      throw new MicError(micMessage(e));
    }
    await ac.resume();
    const src = ac.createMediaStreamSource(this.stream);
    const hp = new BiquadFilterNode(ac, { type: 'highpass', frequency: 60, Q: 0.7 });
    const lp = new BiquadFilterNode(ac, { type: 'lowpass', frequency: 3800, Q: 0.7 });
    // Keeps the analyser pulled by the graph without making a sound.
    const mute = new GainNode(ac, { gain: 0 });
    src.connect(hp).connect(lp);
    if (ac.audioWorklet) {
      await ac.audioWorklet.addModule(workletUrl);
      this.worklet = new AudioWorkletNode(ac, 'pitch-tracker', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
      this.worklet.port.onmessage = (e: MessageEvent<PitchFrame[]>) => this.onFrames(e.data);
      lp.connect(this.worklet).connect(mute);
    } else {
      const node = ac.createScriptProcessor(1024, 1, 1);
      const tracker = new PitchTracker(ac.sampleRate);
      node.onaudioprocess = (e) => {
        if (!this.running) return;
        const frames = tracker.push(e.inputBuffer.getChannelData(0));
        if (frames.length) this.onFrames(frames);
      };
      this.fallback = { node, tracker };
      lp.connect(node).connect(mute);
    }
    mute.connect(ac.destination);
    this.nodes = [src, hp, lp, mute];
    // If the OS takes the mic away (a call, another app), start over next time.
    for (const t of this.stream.getAudioTracks()) t.addEventListener('ended', () => this.stop());
  }

  /** Starts or stops analysis; frame times restart from zero on each start. */
  run(on: boolean): void {
    this.running = on;
    this.worklet?.port.postMessage({ run: on });
    this.fallback?.tracker.reset();
  }

  stop(): void {
    this.run(false);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    for (const n of [...this.nodes, this.worklet, this.fallback?.node]) n?.disconnect();
    this.nodes = [];
    this.worklet = null;
    this.fallback = null;
  }
}

/** Seconds each syllable lasts when hummed or drawn, before the gap. */
export const SECONDS_PER_WEIGHT = 0.4;
export const GAP = 0.09;

export function plannedDuration(tgts: Target[]): number {
  return tgts.reduce((a, t) => a + weight(t.shape) * SECONDS_PER_WEIGHT, 0) + GAP * (tgts.length - 1);
}

let wave: PeriodicWave | null = null;

/**
 * Hums the target contour (a voiced "mmm") in the speaker's range. Returns its length in
 * seconds and the AudioContext time it starts, so the plot can follow along.
 */
export function hum(tgts: Target[], range: Range): { start: number; duration: number; stop: () => void } {
  const ac = context();
  if (!wave) {
    // A glottal-ish source: harmonics falling off at about 9 dB an octave.
    const n = 24;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let h = 1; h < n; h++) imag[h] = 1 / h ** 1.5;
    wave = ac.createPeriodicWave(real, imag);
  }
  const osc = new OscillatorNode(ac, { periodicWave: wave });
  const nasal = new BiquadFilterNode(ac, { type: 'lowpass', frequency: 1100, Q: 0.9 });
  const gain = new GainNode(ac, { gain: 0 });
  osc.connect(nasal).connect(gain).connect(ac.destination);

  const start = ac.currentTime + 0.06;
  let t = start;
  const peak = 0.32;
  tgts.forEach((tg, i) => {
    const dur = weight(tg.shape) * SECONDS_PER_WEIGHT;
    const curve = Float32Array.from(chaoCurve(tg.chao, 48), (lv) => hz(fromLevel(lv, range)));
    if (i === 0) osc.frequency.value = curve[0];
    osc.frequency.setValueCurveAtTime(curve, t, dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(peak * (tg.shape === 'neutral' ? 0.7 : 1), t + 0.035);
    gain.gain.setValueAtTime(peak * (tg.shape === 'neutral' ? 0.7 : 1), t + dur - 0.07);
    gain.gain.linearRampToValueAtTime(0, t + dur);
    t += dur + (i < tgts.length - 1 ? GAP : 0);
  });
  osc.start(start);
  osc.stop(t + 0.05);
  osc.onended = () => gain.disconnect();
  return {
    start,
    duration: t - start,
    stop: () => {
      try {
        gain.gain.cancelScheduledValues(ac.currentTime);
        gain.gain.setTargetAtTime(0, ac.currentTime, 0.015);
        osc.stop(ac.currentTime + 0.08);
      } catch {
        /* already stopped */
      }
    },
  };
}

export function now(): number {
  return ctx?.currentTime ?? 0;
}
