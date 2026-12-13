import type { Note } from './notes';

/**
 * IndexedDB: "notes" holds the note records (text, segments, times), "audio" the recordings.
 * Audio is stored as an ArrayBuffer plus its type rather than a Blob, which older Safari
 * versions could not keep reliably.
 */

const DB_NAME = 'voicenotes';
let dbp: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('notes')) db.createObjectStore('notes', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('audio')) db.createObjectStore('audio', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function tx<T>(stores: string[], mode: IDBTransactionMode, fn: (t: IDBTransaction) => IDBRequest<T> | void): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(stores, mode);
        const req = fn(t);
        t.oncomplete = () => resolve(req ? req.result : (undefined as T));
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error ?? new Error('Storage transaction aborted'));
      }),
  );
}

export function allNotes(): Promise<Note[]> {
  return tx<Note[]>(['notes'], 'readonly', (t) => t.objectStore('notes').getAll());
}

export function getNote(id: string): Promise<Note | undefined> {
  return tx<Note | undefined>(['notes'], 'readonly', (t) => t.objectStore('notes').get(id));
}

export function putNote(note: Note): Promise<void> {
  return tx(['notes'], 'readwrite', (t) => {
    t.objectStore('notes').put(note);
  });
}

export async function addNote(note: Note, audio: Blob): Promise<void> {
  const data = await audio.arrayBuffer();
  await tx(['notes', 'audio'], 'readwrite', (t) => {
    t.objectStore('audio').put({ id: note.id, type: audio.type || note.mimeType, data });
    t.objectStore('notes').put(note);
  });
}

export async function getAudio(id: string): Promise<Blob | null> {
  const rec = await tx<{ type: string; data: ArrayBuffer } | undefined>(['audio'], 'readonly', (t) => t.objectStore('audio').get(id));
  return rec ? new Blob([rec.data], { type: rec.type }) : null;
}

export function deleteNote(id: string): Promise<void> {
  return tx(['notes', 'audio'], 'readwrite', (t) => {
    t.objectStore('notes').delete(id);
    t.objectStore('audio').delete(id);
  });
}

export function clearAll(): Promise<void> {
  return tx(['notes', 'audio'], 'readwrite', (t) => {
    t.objectStore('notes').clear();
    t.objectStore('audio').clear();
  });
}
