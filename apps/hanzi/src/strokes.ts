import type { StrokeData } from './types';

/**
 * Stroke data for one character, from the hanzi-writer-data package on jsDelivr (about 1–3 KB
 * each). Every character fetched is kept in Cache Storage, so characters practised once work
 * offline. Where Cache Storage isn't available, localStorage is used instead.
 */
export const DATA_URL = 'https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/';
const CACHE = 'hanzi-strokes-v1';
const LS_PREFIX = 'hanzi.strokes.';

const memory = new Map<string, Promise<StrokeData>>();

export function strokeUrl(char: string): string {
  return `${DATA_URL}${encodeURIComponent(char)}.json`;
}

export class NoStrokeData extends Error {
  constructor(public char: string) {
    super(`No stroke data for ${char}`);
  }
}

function hasCaches(): boolean {
  return typeof caches !== 'undefined' && typeof caches.open === 'function';
}

async function fromCache(url: string): Promise<StrokeData | null> {
  try {
    if (hasCaches()) {
      const hit = await (await caches.open(CACHE)).match(url);
      if (hit) return (await hit.json()) as StrokeData;
    }
  } catch {
    /* fall through */
  }
  try {
    const raw = localStorage.getItem(LS_PREFIX + url);
    if (raw) return JSON.parse(raw) as StrokeData;
  } catch {
    /* no storage */
  }
  return null;
}

async function toCache(url: string, res: Response, data: StrokeData): Promise<void> {
  try {
    if (hasCaches()) {
      await (await caches.open(CACHE)).put(url, res);
      return;
    }
  } catch {
    /* fall back */
  }
  try {
    localStorage.setItem(LS_PREFIX + url, JSON.stringify(data));
  } catch {
    /* full or blocked: it'll be fetched again next time */
  }
}

async function fetchStrokes(char: string): Promise<StrokeData> {
  const url = strokeUrl(char);
  const cached = await fromCache(url);
  if (cached) return cached;
  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    throw new Error(navigator.onLine === false ? `You're offline, and ${char} hasn't been practised on this device yet.` : `Couldn't download the strokes for ${char}.`);
  }
  if (res.status === 404) throw new NoStrokeData(char);
  if (!res.ok) throw new Error(`Couldn't download the strokes for ${char} (HTTP ${res.status}).`);
  const copy = res.clone();
  const data = (await res.json()) as StrokeData;
  if (!Array.isArray(data.strokes) || !Array.isArray(data.medians)) throw new NoStrokeData(char);
  await toCache(url, copy, data);
  return data;
}

export function loadStrokes(char: string): Promise<StrokeData> {
  let p = memory.get(char);
  if (!p) {
    p = fetchStrokes(char);
    memory.set(char, p);
    p.catch(() => memory.delete(char));
  }
  return p;
}

/** Characters whose stroke data is saved on this device. */
export async function savedChars(): Promise<Set<string>> {
  const out = new Set<string>();
  const add = (url: string) => {
    if (!url.startsWith(DATA_URL)) return;
    out.add(decodeURIComponent(url.slice(DATA_URL.length).replace(/\.json$/, '')));
  };
  try {
    if (hasCaches()) for (const req of await (await caches.open(CACHE)).keys()) add(req.url);
  } catch {
    /* ignore */
  }
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(LS_PREFIX)) add(k.slice(LS_PREFIX.length));
    }
  } catch {
    /* ignore */
  }
  return out;
}

/** Download (and so cache) stroke data for many characters, a few at a time. */
export async function prefetch(chars: string[], onProgress?: (done: number) => void): Promise<number> {
  let done = 0;
  let failed = 0;
  const queue = [...chars];
  const worker = async () => {
    for (let c = queue.shift(); c; c = queue.shift()) {
      try {
        await loadStrokes(c);
      } catch {
        failed++;
      }
      onProgress?.(++done);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return failed;
}
