import type { Segment } from './chunks';
import type { Backend } from './models';

/** Messages between the page and the Whisper worker. */

export type BackendPref = Backend | 'auto';

export interface TranscribeOptions {
  /** Whisper language code; ignored by the English-only models */
  language?: string;
  task?: 'transcribe' | 'translate';
}

export type WorkerRequest =
  | { type: 'load'; model: string; backend: BackendPref }
  | { type: 'transcribe'; job: number; samples: Float32Array; rate: number; options: TranscribeOptions }
  | { type: 'cancel'; job: number };

export type WorkerEvent =
  | { type: 'loading'; model: string; backend: Backend; cached: boolean }
  | { type: 'progress'; model: string; loaded: number; total: number }
  | { type: 'compiling'; model: string }
  | { type: 'ready'; model: string; backend: Backend; fallback?: string }
  | { type: 'plan'; job: number; windows: number; duration: number }
  | { type: 'window'; job: number; index: number; windows: number; segments: Segment[] }
  | { type: 'done'; job: number; cancelled?: boolean }
  | { type: 'error'; job?: number; model?: string; message: string };
