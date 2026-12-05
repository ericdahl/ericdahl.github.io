import * as db from './db';
import type { Note } from './notes';

/** Notes in memory, backed by IndexedDB, with change events for the views. */

let notes: Map<string, Note> | null = null;
const listeners = new Set<(id: string | null) => void>();

export async function init(): Promise<void> {
  if (notes) return;
  notes = new Map((await db.allNotes()).map((n) => [n.id, n]));
  // A transcription that was running when the page closed won't resume by itself.
  for (const n of notes.values()) {
    if (n.status === 'transcribing' || n.status === 'queued') {
      n.status = 'error';
      n.error = 'Transcription was interrupted.';
      n.progress = undefined;
      await db.putNote(n);
    }
  }
}

export function list(): Note[] {
  return [...(notes?.values() ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function get(id: string): Note | undefined {
  return notes?.get(id);
}

/** Called with the changed note's id, or null when everything changed. */
export function subscribe(fn: (id: string | null) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(id: string | null) {
  for (const l of listeners) l(id);
}

export async function add(note: Note, audio: Blob): Promise<void> {
  await db.addNote(note, audio);
  notes!.set(note.id, note);
  emit(note.id);
  void persist();
}

export async function update(id: string, patch: Partial<Note>): Promise<Note | undefined> {
  const n = notes?.get(id);
  if (!n) return undefined;
  Object.assign(n, patch, { updatedAt: new Date().toISOString() });
  emit(id);
  await db.putNote(n);
  return n;
}

export async function remove(id: string): Promise<void> {
  await db.deleteNote(id);
  notes?.delete(id);
  emit(null);
}

export async function removeAll(): Promise<void> {
  await db.clearAll();
  notes?.clear();
  emit(null);
}

export function audio(id: string): Promise<Blob | null> {
  return db.getAudio(id);
}

/** Asks the browser not to evict the notes under storage pressure (granted silently in most browsers). */
export async function persist(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
