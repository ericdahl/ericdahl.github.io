import { joinText, type Segment } from './chunks';

export type NoteStatus = 'queued' | 'transcribing' | 'done' | 'error';

export interface Note {
  id: string;
  /** ISO time the recording started (or the file was imported) */
  createdAt: string;
  updatedAt: string;
  /** seconds */
  duration: number;
  /** set when the user renames the note; otherwise the title is the first words */
  title?: string;
  segments: Segment[];
  status: NoteStatus;
  /** 0..1 while transcribing */
  progress?: number;
  error?: string;
  /** Hugging Face model id that wrote the transcript, and its language/task */
  model?: string;
  language?: string;
  task?: 'transcribe' | 'translate';
  /** true once the user has edited the text */
  edited?: boolean;
  source: 'recording' | 'import';
  fileName?: string;
  mimeType: string;
  audioBytes: number;
}

export function newId(): string {
  return `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function noteText(n: Note): string {
  return joinText(n.segments);
}

/** The user's title, or the first sentence if it's short, or the first words (up to ~48 characters). */
export function noteTitle(n: Note): string {
  if (n.title?.trim()) return n.title.trim();
  const text = noteText(n);
  if (!text) return n.fileName ?? (n.status === 'done' ? 'Silent note' : 'New voice note');
  const sentence = /^(.{6,60}?[.!?])(\s|$)/u.exec(text);
  if (sentence) return capitalize(sentence[1].replace(/\.$/, ''));
  const words = text.split(/\s+/);
  let t = '';
  for (const w of words) {
    if (t && (t + ' ' + w).length > 48) {
      t += '…';
      break;
    }
    t = t ? `${t} ${w}` : w;
  }
  return capitalize(t.replace(/[,;:.]+…$/, '…').replace(/[,;:]$/, ''));
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export interface SearchHit {
  note: Note;
  /** a slice of the text around the first match, split so the match can be highlighted */
  snippet: [string, string, string] | null;
}

/** Notes containing every word of the query (ignoring case and accents), newest first. */
export function searchNotes(notes: Note[], query: string): SearchHit[] {
  const sorted = [...notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const terms = fold(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return sorted.map((note) => ({ note, snippet: null }));
  const hits: SearchHit[] = [];
  for (const note of sorted) {
    const text = noteText(note);
    const hay = fold(`${note.title ?? ''} ${text}`);
    if (!terms.every((t) => hay.includes(t))) continue;
    hits.push({ note, snippet: snippet(text, terms[0]) });
  }
  return hits;
}

function snippet(text: string, term: string): [string, string, string] | null {
  // Folding can change the length ("é" → "e"), so fold one character at a time and keep where each lands.
  let folded = '';
  const at: number[] = [];
  for (const ch of text) {
    for (let k = 0; k < ch.length; k++) at.push(folded.length);
    folded += fold(ch);
  }
  at.push(folded.length);
  const i = folded.indexOf(term);
  if (i < 0) return null;
  let a = 0;
  while (a < text.length && at[a + 1] <= i) a++;
  let b = a;
  while (b < text.length && at[b] < i + term.length) b++;
  const from = Math.max(0, text.lastIndexOf(' ', Math.max(0, a - 40)) + 1);
  let to = text.indexOf(' ', Math.min(text.length, b + 60));
  if (to < 0) to = text.length;
  return [(from > 0 ? '…' : '') + text.slice(from, a), text.slice(a, b), text.slice(b, to) + (to < text.length ? '…' : '')];
}

export function fmtDate(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const sameDay = d.toDateString() === now.toDateString();
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (sameDay) return `Today, ${time}`;
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `Yesterday, ${time}`;
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  if (d.getFullYear() !== now.getFullYear()) opts.year = 'numeric';
  return `${d.toLocaleDateString(undefined, opts)}, ${time}`;
}
