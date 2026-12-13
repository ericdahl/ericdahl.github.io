import { asr } from './asr';
import { formatTime } from './audio';
import * as jobs from './jobs';
import { decodeAudio, micErrorMessage, Recorder, recordingSupport } from './media';
import { modelStatus } from './modelStatus';
import { newId, type Note } from './notes';
import * as settings from './settings';
import * as store from './store';
import { confirmSheet, h, icon, sheet, toast } from './ui';

/** Recordings stop and save at an hour, which keeps the decoded audio (16 kHz floats) near 230 MB. */
const MAX_SECONDS = 60 * 60;

function problem(title: string, message: string) {
  sheet(title, (close) => [h('p', { class: 'sheet-text' }, message), h('div', { class: 'sheet-actions' }, h('button', { class: 'btn primary', onclick: close }, 'OK'))]);
}

/** Starts recording. Call from a tap: the mic and the AudioContext must start from a user gesture. */
export async function startRecording(): Promise<void> {
  const unsupported = recordingSupport();
  if (unsupported) return problem("Can't record here", unsupported);
  let rec: Recorder;
  try {
    rec = await Recorder.start();
  } catch (e) {
    return problem('Microphone unavailable', micErrorMessage(e));
  }
  const startedAt = new Date().toISOString();
  // Get the model ready while the user talks.
  const s = settings.load();
  asr.load(settings.currentModel(s), s.backend).catch(() => {});

  const time = h('div', { class: 'rec-time', 'aria-live': 'off' }, '0:00');
  const canvas = h('canvas', { class: 'rec-wave', 'aria-hidden': 'true' });
  const state = h('div', { class: 'rec-state' }, h('span', { class: 'dot' }), h('span', {}, 'Recording'));
  const pauseBtn = h('button', { class: 'rec-side', 'aria-label': 'Pause' }, icon('pause'));
  const stopBtn = h('button', { class: 'rec-stop', 'aria-label': 'Stop and save' }, icon('stop'));
  const cancelBtn = h('button', { class: 'rec-side', 'aria-label': 'Discard recording' }, icon('trash'));
  const hint = h('p', { class: 'rec-hint' });
  const overlay = h(
    'div',
    { class: 'recorder', role: 'dialog', 'aria-label': 'Recording' },
    h('div', { class: 'rec-top' }, state),
    h('div', { class: 'rec-mid' }, time, canvas, hint),
    h('div', { class: 'rec-controls' }, cancelBtn, stopBtn, pauseBtn),
    h('div', { class: 'rec-model' }, modelStatus({ compact: true })),
  );
  document.body.append(overlay);
  document.body.classList.add('recording');

  const levels: number[] = [];
  let raf = 0;
  let lastPush = 0;
  let finished = false;

  const draw = (now: number) => {
    raf = requestAnimationFrame(draw);
    const t = rec.elapsed();
    time.textContent = formatTime(t);
    if (now - lastPush > 50) {
      lastPush = now;
      levels.push(rec.level());
      if (levels.length > 400) levels.shift();
    }
    hint.textContent = rec.paused ? 'Paused' : rec.wakeLocked ? 'The screen stays on while recording.' : '';
    paint(canvas, levels);
    if (t >= MAX_SECONDS) void finish(true);
  };
  raf = requestAnimationFrame(draw);

  const close = () => {
    cancelAnimationFrame(raf);
    overlay.remove();
    document.body.classList.remove('recording');
  };

  async function finish(save: boolean) {
    if (finished) return;
    finished = true;
    if (!save) {
      rec.cancel();
      close();
      return;
    }
    stopBtn.disabled = true;
    const blob = await rec.stop();
    close();
    if (!blob.size) return toast('Nothing was recorded.');
    // The exact length is set once the transcription decodes the audio.
    const duration = rec.elapsed();
    const note: Note = {
      id: newId(),
      createdAt: startedAt,
      updatedAt: new Date().toISOString(),
      duration,
      segments: [],
      status: 'queued',
      source: 'recording',
      mimeType: blob.type,
      audioBytes: blob.size,
    };
    await store.add(note, blob);
    location.hash = `#/note/${note.id}`;
    jobs.enqueue(note.id);
  }


  stopBtn.onclick = () => void finish(true);
  cancelBtn.onclick = () => {
    if (rec.elapsed() < 3) return void finish(false);
    void confirmSheet('Discard recording?', 'The audio recorded so far will be deleted.', 'Discard').then((yes) => {
      if (yes) void finish(false);
    });
  };
  pauseBtn.onclick = () => {
    if (rec.paused) rec.resume();
    else rec.pause();
    pauseBtn.replaceChildren(icon(rec.paused ? 'mic' : 'pause'));
    pauseBtn.setAttribute('aria-label', rec.paused ? 'Resume' : 'Pause');
    state.classList.toggle('paused', rec.paused);
    state.lastElementChild!.textContent = rec.paused ? 'Paused' : 'Recording';
  };
}

/** Scrolling level bars, newest on the right. */
function paint(canvas: HTMLCanvasElement, levels: number[]) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = canvas.clientWidth;
  const hgt = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(hgt * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hgt * dpr);
  }
  const g = canvas.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, hgt);
  const color = getComputedStyle(canvas).color;
  g.fillStyle = color;
  const step = 6;
  const bar = 3;
  const n = Math.floor(w / step);
  const mid = hgt / 2;
  for (let i = 0; i < n; i++) {
    const v = levels[levels.length - n + i] ?? 0;
    const bh = Math.max(3, v * hgt * 0.9);
    const x = i * step + (w - n * step) / 2;
    g.globalAlpha = 0.35 + 0.65 * (i / n);
    if (g.roundRect) {
      g.beginPath();
      g.roundRect(x, mid - bh / 2, bar, bh, 1.5);
      g.fill();
    } else g.fillRect(x, mid - bh / 2, bar, bh);
  }
  g.globalAlpha = 1;
}

/** Imports an audio (or video) file as a note and transcribes it. */
export async function importFile(file: File): Promise<void> {
  let duration: number;
  try {
    duration = (await decodeAudio(file)).duration;
  } catch {
    return problem("Can't read this file", `${file.name} isn't an audio format this browser can decode. Try MP3, M4A, WAV, WebM or Ogg.`);
  }
  const note: Note = {
    id: newId(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    duration,
    segments: [],
    status: 'queued',
    source: 'import',
    fileName: file.name.replace(/\.[^.]+$/, ''),
    mimeType: file.type || 'audio/*',
    audioBytes: file.size,
  };
  await store.add(note, file);
  location.hash = `#/note/${note.id}`;
  jobs.enqueue(note.id);
}
