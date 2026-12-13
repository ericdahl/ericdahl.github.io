/// <reference lib="webworker" />
// Runs Whisper (transformers.js + ONNX Runtime Web) off the main thread.
import { env, pipeline, ModelRegistry, type ProgressInfo } from '@huggingface/transformers';
// ONNX Runtime's WebAssembly build, served from this site rather than a CDN. The "asyncify" build
// is the one ONNX Runtime uses with WebGPU; Safari before 26 without WebGPU needs the plain one.
import asyncifyMjs from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url';
import asyncifyWasm from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url';
import plainMjs from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';
import plainWasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { MODEL_RATE, resample } from './audio';
import { isSilent, planWindows, windowSegments, type RawChunk } from './chunks';
import { DTYPES, type Backend } from './models';
import type { BackendPref, WorkerEvent, WorkerRequest } from './protocol';

declare const self: DedicatedWorkerGlobalScope;

const post = (e: WorkerEvent) => self.postMessage(e);
const abs = (u: string) => new URL(u, self.location.href).href;

type Asr = ((audio: Float32Array, opts: Record<string, unknown>) => Promise<{ text: string; chunks?: RawChunk[] }>) & { dispose(): Promise<void> };

let current: { model: string; backend: Backend; asr: Asr } | null = null;
const cancelled = new Set<number>();

env.allowLocalModels = false;

async function webgpuAvailable(): Promise<boolean> {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    return Boolean(gpu && (await gpu.requestAdapter()));
  } catch {
    return false;
  }
}

function safariBelow26(): boolean {
  const ua = navigator.userAgent;
  const m = /Version\/(\d+)[\d.]* .*Safari\//.exec(ua);
  return Boolean(m && !/Chrome|Chromium|CriOS|FxiOS|Android/.test(ua) && Number(m[1]) < 26);
}

function configureWasm(backend: Backend) {
  const onnx = env.backends.onnx as { wasm?: { wasmPaths?: unknown; numThreads?: number } };
  if (!onnx.wasm) return;
  const plain = backend === 'wasm' && safariBelow26();
  onnx.wasm.wasmPaths = plain ? { mjs: abs(plainMjs), wasm: abs(plainWasm) } : { mjs: abs(asyncifyMjs), wasm: abs(asyncifyWasm) };
  // GitHub Pages can't send the headers for cross-origin isolation, so there are no WASM threads.
  if (!self.crossOriginIsolated) onnx.wasm.numThreads = 1;
}

async function loadModel(model: string, backend: Backend): Promise<Asr> {
  configureWasm(backend);
  const dtype = DTYPES[backend];
  let cached = false;
  try {
    cached = await ModelRegistry.is_cached(model, { dtype, device: backend });
  } catch {
    /* unknown: treat as a download */
  }
  post({ type: 'loading', model, backend, cached });
  let last = 0;
  let compiling = false;
  const progress_callback = (p: ProgressInfo) => {
    if (p.status === 'progress_total') {
      const now = performance.now();
      if (now - last > 120 || p.loaded >= p.total) {
        last = now;
        post({ type: 'progress', model, loaded: p.loaded, total: p.total });
      }
      if (p.total > 0 && p.loaded >= p.total && !compiling) {
        compiling = true;
        post({ type: 'compiling', model });
      }
    }
  };
  const asr = (await pipeline('automatic-speech-recognition', model, { device: backend, dtype, progress_callback } as never)) as unknown as Asr;
  return asr;
}

async function ensure(model: string, pref: BackendPref): Promise<void> {
  const backend: Backend = pref === 'auto' ? ((await webgpuAvailable()) ? 'webgpu' : 'wasm') : pref;
  if (current && current.model === model && current.backend === backend) {
    post({ type: 'ready', model, backend });
    return;
  }
  if (current) {
    await current.asr.dispose().catch(() => {});
    current = null;
  }
  try {
    current = { model, backend, asr: await loadModel(model, backend) };
    post({ type: 'ready', model, backend });
  } catch (err) {
    if (backend !== 'webgpu') throw err;
    // WebGPU can be listed but fail (old drivers, blocklisted GPU): fall back to the CPU.
    current = { model, backend: 'wasm', asr: await loadModel(model, 'wasm') };
    post({ type: 'ready', model, backend: 'wasm', fallback: String((err as Error)?.message ?? err) });
  }
}

async function transcribe(job: number, samples: Float32Array, rate: number, options: { language?: string; task?: string }) {
  if (!current) throw new Error('No model loaded');
  const audio = rate === MODEL_RATE ? samples : resample(samples, rate, MODEL_RATE);
  const windows = planWindows(audio);
  post({ type: 'plan', job, windows: windows.length, duration: audio.length / MODEL_RATE });
  const english = current.model.endsWith('.en');
  for (let i = 0; i < windows.length; i++) {
    if (cancelled.has(job)) {
      post({ type: 'done', job, cancelled: true });
      return;
    }
    const w = windows[i];
    let segments: ReturnType<typeof windowSegments> = [];
    if (!isSilent(audio, w)) {
      const opts: Record<string, unknown> = { return_timestamps: true };
      if (!english) {
        opts.language = options.language ?? 'en';
        opts.task = options.task ?? 'transcribe';
      }
      const out = await current.asr(audio.subarray(w.start, w.end), opts);
      const raw = out.chunks?.length ? out.chunks : [{ text: out.text, timestamp: [0, null] as [number, null] }];
      segments = windowSegments(raw, w.start / MODEL_RATE, (w.end - w.start) / MODEL_RATE);
    }
    post({ type: 'window', job, index: i, windows: windows.length, segments });
  }
  post({ type: 'done', job });
}

// Requests run one at a time, in order.
let chain = Promise.resolve();
self.onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;
  if (msg.type === 'cancel') {
    cancelled.add(msg.job);
    return;
  }
  chain = chain.then(async () => {
    try {
      if (msg.type === 'load') {
        await ensure(msg.model, msg.backend);
      } else if (msg.type === 'transcribe') {
        await transcribe(msg.job, msg.samples, msg.rate, msg.options);
      }
    } catch (err) {
      const message = String((err as Error)?.message ?? err);
      post(msg.type === 'transcribe' ? { type: 'error', job: msg.job, message } : { type: 'error', model: msg.model, message });
    }
  });
};
