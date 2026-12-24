import { formatTime } from './audio';
import { languageName, modelLabel } from './models';
import { noteText, noteTitle, type Note } from './notes';

/**
 * Exports. Markdown is for reading and pasting; JSON Lines is for tools (jq, a script, an AI):
 *
 *   {"type":"meta", ...}   what the file is, when it was exported, the time zone
 *   {"type":"note", ...}   one per note, with its full text and timed segments
 *
 * Field names carry their units. Audio is not included in either; "Save audio" downloads it.
 */

export const FORMAT_VERSION = 1;

function localStamp(iso: string, timeZone?: string): string {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
  const p = (t: string) => parts.find((x) => x.type === t)?.value ?? '';
  return `${p('year')}-${p('month')}-${p('day')} ${p('hour')}:${p('minute')}`;
}

function describe(n: Note): string {
  const bits = [formatTime(n.duration)];
  if (n.model) bits.push(modelLabel(n.model));
  if (n.language && !n.model?.endsWith('.en')) bits.push(n.task === 'translate' ? `${languageName(n.language)} → English` : languageName(n.language));
  if (n.edited) bits.push('edited');
  return bits.join(' · ');
}

export function noteMarkdown(n: Note, opts: { timeZone?: string; timestamps?: boolean } = {}): string {
  const lines = [`# ${noteTitle(n)}`, '', `${localStamp(n.createdAt, opts.timeZone)} · ${describe(n)}`, ''];
  if (!n.segments.length) lines.push('_No transcript._');
  else if (opts.timestamps === false) lines.push(noteText(n));
  else lines.push(n.segments.map((s) => `[${formatTime(s.start)}] ${s.text}`).join('\n\n'));
  return lines.join('\n') + '\n';
}

export function notesMarkdown(notes: Note[], opts: { timeZone?: string } = {}): string {
  return sortOldestFirst(notes).map((n) => noteMarkdown(n, opts)).join('\n---\n\n');
}

export function noteLine(n: Note) {
  return {
    type: 'note',
    id: n.id,
    created_at: n.createdAt,
    updated_at: n.updatedAt,
    title: noteTitle(n),
    title_is_custom: Boolean(n.title?.trim()),
    duration_s: Math.round(n.duration * 10) / 10,
    source: n.source,
    file_name: n.fileName ?? null,
    audio_type: n.mimeType,
    audio_bytes: n.audioBytes,
    model: n.model ?? null,
    language: n.language ?? null,
    task: n.task ?? null,
    edited: Boolean(n.edited),
    status: n.status,
    text: noteText(n),
    segments: n.segments.map((s) => ({ start_s: s.start, end_s: s.end, text: s.text })),
  };
}

export function notesJsonl(notes: Note[], opts: { now?: Date; timeZone?: string } = {}): string {
  const sorted = sortOldestFirst(notes);
  const meta = {
    type: 'meta',
    app: 'voicenotes',
    format_version: FORMAT_VERSION,
    exported_at: (opts.now ?? new Date()).toISOString(),
    time_zone: opts.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    note_count: sorted.length,
    notes: 'Voice notes transcribed on the device with Whisper. One "note" line per recording; times are seconds from its start. Audio is not included.',
  };
  return [meta, ...sorted.map(noteLine)].map((o) => JSON.stringify(o)).join('\n') + '\n';
}

function sortOldestFirst(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** "2026-12-05 voice note about apples.md" style names, safe on every OS. */
export function fileName(base: string, ext: string): string {
  const safe = base.replace(/[\\/:*?"<>|\u0000-\u001f…]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'voice note';
  return `${safe}.${ext}`;
}

export function audioExt(mime: string): string {
  if (mime.includes('mp4') || mime.includes('m4a') || mime.includes('aac')) return 'm4a';
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('ogg')) return 'ogg';
  if (mime.includes('wav')) return 'wav';
  if (mime.includes('mpeg') || mime.includes('mp3')) return 'mp3';
  if (mime.includes('flac')) return 'flac';
  return 'audio';
}
