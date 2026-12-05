import { downmix, MODEL_RATE } from './audio';

/** Microphone recording, decoding, and keeping the screen on. Browser-only. */

type AnyWindow = Window & { webkitAudioContext?: typeof AudioContext; webkitOfflineAudioContext?: typeof OfflineAudioContext };

export function isSafari(ua = navigator.userAgent): boolean {
  return /Safari\//.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Android/.test(ua);
}

/** The recording format: AAC in MP4 on Safari, Opus in WebM on Chrome and Firefox. */
export function pickMimeType(isSupported: (t: string) => boolean, safari = isSafari()): string {
  const mp4 = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4'];
  const webm = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
  for (const t of safari ? [...mp4, ...webm] : [...webm, ...mp4]) if (isSupported(t)) return t;
  return '';
}

export function recordingSupport(): string | null {
  if (!window.isSecureContext) return 'Recording needs a secure (https) page.';
  if (!navigator.mediaDevices?.getUserMedia) return "This browser can't use the microphone.";
  if (typeof MediaRecorder === 'undefined') return "This browser can't record audio (no MediaRecorder).";
  if (!window.AudioContext && !(window as AnyWindow).webkitAudioContext) return "This browser has no Web Audio, which the level meter and decoding need.";
  return null;
}

export function micErrorMessage(err: unknown): string {
  const name = (err as DOMException)?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Microphone access was blocked. Allow it for this site in the browser’s settings (the icon next to the address, or Settings › Safari › Microphone on iPhone), then try again.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No microphone was found.';
  if (name === 'NotReadableError' || name === 'AbortError') return 'The microphone is in use by another app, or the system blocked it.';
  return `Couldn't start the microphone: ${(err as Error)?.message ?? err}`;
}

export class Recorder {
  readonly ctx: AudioContext;
  readonly analyser: AnalyserNode;
  readonly mimeType: string;
  private rec: MediaRecorder;
  private parts: Blob[] = [];
  private startedAt = performance.now();
  private pausedAt: number | null = null;
  private pausedTotal = 0;
  private buf: Float32Array<ArrayBuffer>;
  private wake = new WakeLock();

  private constructor(ctx: AudioContext, private stream: MediaStream) {
    this.ctx = ctx;
    const src = ctx.createMediaStreamSource(stream);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    src.connect(this.analyser);
    // Some engines only pull an analyser that leads somewhere; route it to a muted output.
    const mute = ctx.createGain();
    mute.gain.value = 0;
    this.analyser.connect(mute).connect(ctx.destination);
    this.buf = new Float32Array(this.analyser.fftSize);
    this.mimeType = pickMimeType((t) => MediaRecorder.isTypeSupported(t));
    this.rec = new MediaRecorder(stream, this.mimeType ? { mimeType: this.mimeType, audioBitsPerSecond: 64_000 } : {});
    this.rec.ondataavailable = (e) => {
      if (e.data.size) this.parts.push(e.data);
    };
    this.rec.start(1000);
    void this.wake.acquire();
  }

  /**
   * Must be called straight from a tap: the AudioContext is created before the first await,
   * which iOS Safari requires.
   */
  static async start(): Promise<Recorder> {
    const W = window as AnyWindow;
    const ctx = new (window.AudioContext ?? W.webkitAudioContext!)();
    void ctx.resume();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      return new Recorder(ctx, stream);
    } catch (e) {
      void ctx.close();
      throw e;
    }
  }

  get wakeLocked(): boolean {
    return this.wake.held;
  }

  get paused(): boolean {
    return this.pausedAt != null;
  }

  /** Seconds recorded, not counting pauses. */
  elapsed(): number {
    const now = this.pausedAt ?? performance.now();
    return (now - this.startedAt - this.pausedTotal) / 1000;
  }

  /** Loudness 0..1 (RMS scaled so speech sits in the middle). */
  level(): number {
    if (this.paused) return 0;
    this.analyser.getFloatTimeDomainData(this.buf);
    let s = 0;
    for (const x of this.buf) s += x * x;
    const rms = Math.sqrt(s / this.buf.length);
    // ~ -60 dBFS → 0, ~ -10 dBFS → 1
    const db = 20 * Math.log10(rms + 1e-9);
    return Math.min(1, Math.max(0, (db + 60) / 50));
  }

  pause() {
    if (this.rec.state !== 'recording') return;
    this.rec.pause();
    this.pausedAt = performance.now();
  }

  resume() {
    if (this.rec.state !== 'paused' || this.pausedAt == null) return;
    this.rec.resume();
    this.pausedTotal += performance.now() - this.pausedAt;
    this.pausedAt = null;
  }

  stop(): Promise<Blob> {
    return new Promise((resolve) => {
      this.rec.onstop = () => {
        this.release();
        resolve(new Blob(this.parts, { type: this.rec.mimeType || this.mimeType || 'audio/webm' }));
      };
      if (this.rec.state === 'inactive') this.rec.onstop(new Event('stop'));
      else this.rec.stop();
    });
  }

  cancel() {
    this.rec.onstop = null;
    if (this.rec.state !== 'inactive') this.rec.stop();
    this.release();
  }

  private release() {
    for (const t of this.stream.getTracks()) t.stop();
    void this.ctx.close().catch(() => {});
    void this.wake.release();
  }
}

/** Screen Wake Lock, re-taken when the page becomes visible again (the browser drops it when hidden). */
class WakeLock {
  private sentinel: { release(): Promise<void>; released?: boolean } | null = null;
  private wanted = false;
  private onVis = () => {
    if (this.wanted && document.visibilityState === 'visible') void this.acquire();
  };

  get held(): boolean {
    return Boolean(this.sentinel && !this.sentinel.released);
  }

  async acquire() {
    this.wanted = true;
    document.addEventListener('visibilitychange', this.onVis);
    try {
      const wl = (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void>; released?: boolean }> } }).wakeLock;
      if (wl && !this.held) this.sentinel = await wl.request('screen');
    } catch {
      /* not allowed (battery saver, iframe): recording works anyway */
    }
  }

  async release() {
    this.wanted = false;
    document.removeEventListener('visibilitychange', this.onVis);
    await this.sentinel?.release().catch(() => {});
    this.sentinel = null;
  }
}

/**
 * Decodes a recording or an imported file to mono samples. Web Audio decodes and resamples to the
 * context's rate: 16 kHz, Whisper's rate, which also keeps an hour of audio to 230 MB. Where a
 * browser refuses a 16 kHz context it decodes at 48 kHz and the worker resamples (audio.ts).
 */
export async function decodeAudio(blob: Blob): Promise<{ samples: Float32Array; rate: number; duration: number }> {
  const W = window as AnyWindow;
  const Offline = window.OfflineAudioContext ?? W.webkitOfflineAudioContext!;
  let ctx: OfflineAudioContext;
  try {
    ctx = new Offline(1, 1, MODEL_RATE);
  } catch {
    ctx = new Offline(1, 1, 48_000);
  }
  const data = await blob.arrayBuffer();
  const buf = await new Promise<AudioBuffer>((resolve, reject) => {
    // Old Safari only has the callback form.
    const p = ctx.decodeAudioData(data, resolve, reject);
    if (p && typeof p.then === 'function') p.then(resolve, reject);
  });
  const channels = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
  const samples = downmix(channels);
  return { samples: samples === channels[0] ? samples.slice() : samples, rate: buf.sampleRate, duration: buf.duration };
}
