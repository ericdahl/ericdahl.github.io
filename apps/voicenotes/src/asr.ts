import { MODEL_RATE, resample } from './audio';
import { planWindows, type Segment } from './chunks';
import type { Backend } from './models';
import type { BackendPref, TranscribeOptions, WorkerEvent, WorkerRequest } from './protocol';

/** The page's side of the Whisper worker: loads a model, transcribes audio window by window. */

export interface AsrStatus {
  state: 'idle' | 'downloading' | 'compiling' | 'ready' | 'error';
  model?: string;
  backend?: Backend;
  /** bytes, while downloading */
  loaded?: number;
  total?: number;
  /** the model came from the browser's cache rather than the network */
  cached?: boolean;
  fallback?: string;
  error?: string;
}

export type WindowCallback = (index: number, windows: number, segments: Segment[]) => void;

export interface Transcriber {
  readonly status: AsrStatus;
  onStatus(cb: (s: AsrStatus) => void): () => void;
  load(model: string, backend: BackendPref): Promise<void>;
  transcribe(samples: Float32Array, rate: number, options: TranscribeOptions, onWindow: WindowCallback): { done: Promise<void>; cancel(): void };
}

abstract class Base implements Transcriber {
  status: AsrStatus = { state: 'idle' };
  private listeners = new Set<(s: AsrStatus) => void>();
  onStatus(cb: (s: AsrStatus) => void) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
  protected set(s: AsrStatus) {
    this.status = s;
    for (const l of this.listeners) l(s);
  }
  abstract load(model: string, backend: BackendPref): Promise<void>;
  abstract transcribe(samples: Float32Array, rate: number, options: TranscribeOptions, onWindow: WindowCallback): { done: Promise<void>; cancel(): void };
}

class WorkerTranscriber extends Base {
  private worker: Worker | null = null;
  private loadWaiters: { model: string; resolve: () => void; reject: (e: Error) => void }[] = [];
  private jobs = new Map<number, { onWindow: WindowCallback; resolve: () => void; reject: (e: Error) => void }>();
  private nextJob = 1;
  private want: { model: string; backend: BackendPref } | null = null;

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (ev: MessageEvent<WorkerEvent>) => this.handle(ev.data);
    w.onerror = (ev) => {
      ev.preventDefault();
      const err = new Error(ev.message || 'The speech engine stopped.');
      this.set({ state: 'error', model: this.want?.model, error: err.message });
      for (const l of this.loadWaiters.splice(0)) l.reject(err);
      for (const j of this.jobs.values()) j.reject(err);
      this.jobs.clear();
      this.worker?.terminate();
      this.worker = null;
      this.want = null;
    };
    this.worker = w;
    return w;
  }

  private send(msg: WorkerRequest, transfer: Transferable[] = []) {
    this.ensureWorker().postMessage(msg, transfer);
  }

  private handle(e: WorkerEvent) {
    switch (e.type) {
      case 'loading':
        this.set({ state: 'downloading', model: e.model, backend: e.backend, cached: e.cached, loaded: 0, total: 0 });
        break;
      case 'progress':
        this.set({ ...this.status, state: 'downloading', loaded: e.loaded, total: e.total });
        break;
      case 'compiling':
        this.set({ ...this.status, state: 'compiling' });
        break;
      case 'ready':
        this.set({ state: 'ready', model: e.model, backend: e.backend, fallback: e.fallback });
        for (const l of this.loadWaiters.splice(0)) l.resolve();
        break;
      case 'window':
        this.jobs.get(e.job)?.onWindow(e.index, e.windows, e.segments);
        break;
      case 'done': {
        const j = this.jobs.get(e.job);
        this.jobs.delete(e.job);
        j?.resolve();
        break;
      }
      case 'error': {
        const err = new Error(e.message);
        if (e.job != null) {
          const j = this.jobs.get(e.job);
          this.jobs.delete(e.job);
          j?.reject(err);
        } else {
          this.want = null;
          this.set({ state: 'error', model: e.model, error: e.message });
          for (const l of this.loadWaiters.splice(0)) l.reject(err);
        }
        break;
      }
      case 'plan':
        break;
    }
  }

  load(model: string, backend: BackendPref): Promise<void> {
    if (this.want && this.want.model === model && this.want.backend === backend && this.status.state === 'ready') return Promise.resolve();
    this.want = { model, backend };
    return new Promise((resolve, reject) => {
      this.loadWaiters.push({ model, resolve, reject });
      this.send({ type: 'load', model, backend });
    });
  }

  transcribe(samples: Float32Array, rate: number, options: TranscribeOptions, onWindow: WindowCallback) {
    const job = this.nextJob++;
    const done = new Promise<void>((resolve, reject) => {
      this.jobs.set(job, { onWindow, resolve, reject });
    });
    this.send({ type: 'transcribe', job, samples, rate, options }, [samples.buffer]);
    return { done, cancel: () => this.send({ type: 'cancel', job }) };
  }
}

/**
 * Test stand-in (?fake-asr): no download, no model. Splits the audio into the same windows as the
 * real thing and returns made-up sentences, one per 3 seconds, so the UI can be tested quickly.
 */
export const FAKE_LINES = [
  'The quick brown fox jumps over the lazy dog.',
  'Remember to water the tomatoes on Friday.',
  'Call the bakery about the birthday cake.',
  'Pick up the dry cleaning before six.',
  'The meeting moved to Thursday afternoon.',
  'Try the new ramen place on Fifth Street.',
];

class FakeTranscriber extends Base {
  async load(model: string, backend: BackendPref) {
    if (this.status.state === 'ready' && this.status.model === model) return;
    const b: Backend = backend === 'webgpu' ? 'webgpu' : 'wasm';
    const total = 44_000_000;
    for (let i = 0; i <= 4; i++) {
      this.set({ state: 'downloading', model, backend: b, cached: false, loaded: (total * i) / 4, total });
      await sleep(40);
    }
    this.set({ state: 'ready', model, backend: b });
  }

  transcribe(samples: Float32Array, rate: number, _options: TranscribeOptions, onWindow: WindowCallback) {
    let stop = false;
    const done = (async () => {
      const audio = rate === MODEL_RATE ? samples : resample(samples, rate, MODEL_RATE);
      const windows = planWindows(audio);
      let line = 0;
      for (let i = 0; i < windows.length && !stop; i++) {
        await sleep(60);
        const w = windows[i];
        const segs: Segment[] = [];
        for (let t = w.start / MODEL_RATE; t < w.end / MODEL_RATE - 0.05; t += 3) {
          const end = Math.min(t + 3, w.end / MODEL_RATE);
          segs.push({ start: round2(t), end: round2(end), text: FAKE_LINES[line++ % FAKE_LINES.length] });
        }
        onWindow(i, windows.length, segs);
      }
    })();
    return { done, cancel: () => (stop = true) };
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const round2 = (x: number) => Math.round(x * 100) / 100;

export const fakeAsr = new URLSearchParams(location.search).has('fake-asr');
export const asr: Transcriber = fakeAsr ? new FakeTranscriber() : new WorkerTranscriber();
