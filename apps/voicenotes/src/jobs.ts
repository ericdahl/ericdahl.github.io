import { asr } from './asr';
import { appendSegments, type Segment } from './chunks';
import { decodeAudio } from './media';
import * as settings from './settings';
import * as store from './store';

/** Transcription queue: one note at a time, text saved after every 30-second window. */

const queue: string[] = [];
let running: { id: string; cancel: () => void } | null = null;

export function isQueued(id: string): boolean {
  return queue.includes(id) || running?.id === id;
}

export function enqueue(id: string): void {
  if (isQueued(id)) return;
  queue.push(id);
  void store.update(id, { status: 'queued', progress: 0, error: undefined });
  void pump();
}

export function cancel(id: string): void {
  const i = queue.indexOf(id);
  if (i >= 0) {
    queue.splice(i, 1);
    void store.update(id, { status: 'error', progress: undefined, error: 'Transcription was stopped.' });
  }
  if (running?.id === id) running.cancel();
}

async function pump(): Promise<void> {
  if (running) return;
  const id = queue.shift();
  if (!id) return;
  let stopped = false;
  running = { id, cancel: () => (stopped = true) };
  try {
    await transcribeNote(id, () => stopped, (c) => {
      if (running) running.cancel = () => ((stopped = true), c());
    });
  } finally {
    running = null;
    void pump();
  }
}

async function transcribeNote(id: string, isStopped: () => boolean, setCancel: (c: () => void) => void): Promise<void> {
  const s = settings.load();
  const model = settings.currentModel(s);
  const options = settings.transcribeOptions(s);
  try {
    const blob = await store.audio(id);
    if (!blob) throw new Error('The audio for this note is missing.');
    await store.update(id, { status: 'transcribing', progress: 0, error: undefined });
    const { samples, rate, duration } = await decodeAudio(blob);
    await store.update(id, { duration });
    await asr.load(model, s.backend);
    if (isStopped()) throw new Error('Transcription was stopped.');
    let segments: Segment[] = [];
    let first = true;
    const job = asr.transcribe(samples, rate, options, (index, windows, segs) => {
      // On a re-run the old transcript stays up until the first new window arrives.
      segments = appendSegments(segments, segs);
      const patch = { segments, progress: (index + 1) / windows, model, language: options.language, task: options.task };
      if (first) Object.assign(patch, { edited: false });
      first = false;
      void store.update(id, patch);
    });
    setCancel(job.cancel);
    await job.done;
    if (isStopped()) {
      await store.update(id, { status: 'error', progress: undefined, error: 'Transcription was stopped before the end.' });
      return;
    }
    await store.update(id, { status: 'done', progress: undefined, segments, model, language: options.language, task: options.task, ...(first ? { edited: false } : {}) });
  } catch (err) {
    console.error(err);
    await store.update(id, { status: 'error', progress: undefined, error: friendly(err) });
  }
}

function friendly(err: unknown): string {
  const msg = String((err as Error)?.message ?? err);
  if (/fetch|network|Failed to load|load model/i.test(msg)) return `Couldn't download the speech model. Check the connection and try again. (${msg})`;
  if (/decode|EncodingError|Unable to decode/i.test(msg)) return "Couldn't read this audio. The browser doesn't support its format.";
  if (/memory|allocation|OOM/i.test(msg)) return 'Ran out of memory. Try the Tiny model in Settings.';
  return msg;
}
