import { asr } from './asr';
import { notesJsonl, notesMarkdown } from './export';
import { downloadMB, LANGUAGES, modelLabel, SIZES, type Backend } from './models';
import { modelStatus } from './modelStatus';
import * as settings from './settings';
import * as store from './store';
import { confirmSheet, download, h, icon, mb, toast } from './ui';

const CACHE = 'transformers-cache';

let gpuProbe: Promise<boolean> | null = null;
function webgpu(): Promise<boolean> {
  gpuProbe ??= (async () => {
    try {
      const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
      return Boolean(gpu && (await gpu.requestAdapter()));
    } catch {
      return false;
    }
  })();
  return gpuProbe;
}

interface Cached {
  key: string;
  label: string;
  bytes: number;
  urls: Request[];
}

/** What transformers.js has put in Cache Storage, grouped by model (plus the ONNX Runtime WASM). */
async function cachedFiles(): Promise<Cached[]> {
  if (typeof caches === 'undefined') return [];
  const cache = await caches.open(CACHE);
  const groups = new Map<string, Cached>();
  for (const req of await cache.keys()) {
    const m = /huggingface\.co\/([^/]+\/[^/]+)\/resolve\//.exec(req.url);
    const key = m ? m[1] : /\.(wasm|mjs)(\?|$)/.test(req.url) ? 'runtime' : 'other';
    const label = m ? modelLabel(m[1]) : key === 'runtime' ? 'Speech engine (ONNX Runtime)' : 'Other files';
    const g = groups.get(key) ?? { key, label, bytes: 0, urls: [] };
    const res = await cache.match(req);
    g.bytes += Number(res?.headers.get('content-length') ?? 0);
    g.urls.push(req);
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label));
}

export function openSettings(view: HTMLElement): () => void {
  let s = settings.load();
  const update = (patch: Partial<settings.Settings>) => {
    s = { ...s, ...patch };
    settings.save(s);
    render();
  };

  const body = h('div', { class: 'settings' });
  view.replaceChildren(
    h('header', { class: 'top' }, h('a', { class: 'icon-btn', href: '#/', 'aria-label': 'Back to notes' }, icon('back')), h('h1', {}, 'Settings')),
    modelStatus(),
    body,
  );

  let hasGpu: boolean | null = null;
  let cached: Cached[] | null = null;
  let estimate: { usage?: number; quota?: number } | null = null;
  let persisted: boolean | null = null;

  const refresh = async () => {
    hasGpu = await webgpu();
    cached = await cachedFiles().catch(() => []);
    estimate = (await navigator.storage?.estimate?.().catch(() => null)) ?? null;
    persisted = (await navigator.storage?.persisted?.().catch(() => false)) ?? false;
    render();
  };

  const backend = (): Backend => (s.backend === 'auto' ? (hasGpu ? 'webgpu' : 'wasm') : s.backend);

  function radio<T extends string>(name: string, value: T, options: { id: T; label: string; note?: string }[], onPick: (v: T) => void) {
    return h(
      'div',
      { class: `choices${options.length === 3 ? ' three' : ''}`, role: 'radiogroup' },
      options.map((o) =>
        h(
          'label',
          { class: `choice${o.id === value ? ' on' : ''}` },
          h('input', { type: 'radio', name, value: o.id, checked: o.id === value, onchange: () => onPick(o.id) }),
          h('span', { class: 'choice-label' }, o.label),
          o.note && h('span', { class: 'choice-note' }, o.note),
        ),
      ),
    );
  }

  function render() {
    const be = backend();
    const model = settings.currentModel(s);
    const modelCached = cached?.find((c) => c.key === model);
    const sections: Node[] = [];

    sections.push(
      h(
        'section',
        { class: 'card' },
        h('h2', {}, 'Speech model'),
        h('p', { class: 'muted small' }, 'Whisper, by OpenAI, converted for the browser by Hugging Face. It is downloaded once and then runs entirely on this device.'),
        h('h3', {}, 'Size'),
        radio('size', s.size, SIZES.map((z) => ({ id: z.id, label: z.label, note: `${downloadMB(z.id, be)} MB · ${z.note}` })), (v) => update({ size: v })),
        h('h3', {}, 'Language'),
        radio('lang', s.englishOnly ? 'en' : 'multi', [
          { id: 'en', label: 'English only', note: 'Most accurate for English.' },
          { id: 'multi', label: 'Other languages', note: '99 languages, or translate them into English.' },
        ], (v) => update({ englishOnly: v === 'en' })),
        !s.englishOnly &&
          h(
            'div',
            { class: 'lang-row' },
            h('label', { class: 'field' }, h('span', {}, 'Spoken language'),
              h('select', { 'aria-label': 'Spoken language', onchange: (e: Event) => update({ language: (e.target as HTMLSelectElement).value }) },
                LANGUAGES.map(([code, name]) => h('option', { value: code, selected: code === s.language }, name)))),
            h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.translate, onchange: (e: Event) => update({ translate: (e.target as HTMLInputElement).checked }) }), h('span', {}, 'Translate into English')),
          ),
        h('h3', {}, 'Run on'),
        radio('backend', s.backend, [
          { id: 'auto', label: 'Automatic' },
          { id: 'webgpu', label: 'GPU', note: 'WebGPU' },
          { id: 'wasm', label: 'CPU', note: 'WebAssembly' },
        ], (v) => update({ backend: v })),
        h('p', { class: 'muted small' },
          hasGpu == null ? 'Checking for WebGPU…'
            : hasGpu ? 'WebGPU is available, so Automatic uses the GPU. The GPU model files are larger (higher precision) but transcribe faster.'
            : 'WebGPU isn’t available in this browser, so it runs on the CPU with WebAssembly (one thread).'),
        h('div', { class: 'model-line' },
          h('span', {}, icon(modelCached ? 'check' : 'download'), `${modelLabel(model)}: `, modelCached ? `downloaded (${mb(modelCached.bytes)})` : `not downloaded yet, about ${downloadMB(s.size, be)} MB`),
          !modelCached && h('button', {
            class: 'btn',
            onclick: async () => {
              try {
                await asr.load(model, s.backend);
                toast('Model ready');
              } catch {
                /* shown by the status line */
              }
              void refresh();
            },
          }, 'Download now'),
        ),
      ),
    );

    sections.push(
      h(
        'section',
        { class: 'card' },
        h('h2', {}, 'Downloaded files'),
        cached == null ? h('p', { class: 'muted small' }, 'Checking…')
          : !cached.length ? h('p', { class: 'muted small' }, 'Nothing downloaded yet.')
          : h('ul', { class: 'cache-list' }, cached.map((c) =>
              h('li', {}, h('span', { class: 'cl-name' }, c.label), h('span', { class: 'cl-size' }, c.bytes ? mb(c.bytes) : ''),
                h('button', {
                  class: 'btn small',
                  'aria-label': `Remove ${c.label}`,
                  onclick: async () => {
                    const cache = await caches.open(CACHE);
                    await Promise.all(c.urls.map((u) => cache.delete(u)));
                    toast(`Removed ${c.label}`);
                    void refresh();
                  },
                }, 'Remove')))),
        h('p', { class: 'muted small' }, 'Stored in this browser’s Cache Storage. Removing a model only frees space: it downloads again the next time it is needed.'),
      ),
    );

    const notes = store.list();
    const audioBytes = notes.reduce((a, n) => a + (n.audioBytes || 0), 0);
    sections.push(
      h(
        'section',
        { class: 'card' },
        h('h2', {}, 'Notes on this device'),
        h('p', {}, `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}, ${mb(audioBytes)} of audio.`, estimate?.usage && estimate.usage > audioBytes * 1.5 ? ` In all, with the downloaded models, this site uses ${mb(estimate.usage)}.` : ''),
        h('p', { class: 'muted small' },
          persisted ? 'Storage is persistent: the browser won’t clear your notes to free space.'
            : 'The browser may clear site data when the device runs low on space. Export now and then to keep a copy.'),
        persisted === false && h('button', {
          class: 'btn',
          onclick: async () => {
            const ok = await store.persist();
            toast(ok ? 'Storage is now persistent' : 'The browser said no (it decides on its own, often after you add the app to the home screen).');
            void refresh();
          },
        }, icon('lock'), 'Keep notes persistent'),
        h('div', { class: 'row-btns' },
          h('button', { class: 'btn', disabled: !notes.length, onclick: () => download(`voice-notes-${today()}.md`, notesMarkdown(store.list()), 'text/markdown') }, icon('download'), 'Markdown'),
          h('button', { class: 'btn', disabled: !notes.length, onclick: () => download(`voice-notes-${today()}.jsonl`, notesJsonl(store.list()), 'application/x-ndjson') }, icon('download'), 'JSON Lines'),
        ),
        h('button', {
          class: 'btn danger-text',
          disabled: !notes.length,
          onclick: async () => {
            if (!(await confirmSheet('Delete all notes?', `All ${notes.length} recordings and their text will be deleted from this device. This can’t be undone.`, 'Delete all'))) return;
            await store.removeAll();
            toast('All notes deleted');
            void refresh();
          },
        }, icon('trash'), 'Delete all notes'),
      ),
    );

    sections.push(
      h(
        'section',
        { class: 'card about' },
        h('h2', {}, 'Privacy'),
        h('p', {}, 'Recordings, transcripts and settings stay in this browser (IndexedDB and local storage). Besides this page itself and its speech engine, which come from this site, the only download is the Whisper model from huggingface.co, once. Nothing is uploaded: there is no account, server or analytics.'),
      ),
    );
    body.replaceChildren(...sections);
  }

  render();
  void refresh();
  const offAsr = asr.onStatus((st) => {
    if (st.state === 'ready') void refresh();
  });
  const off = store.subscribe(() => render());
  return () => {
    off();
    offAsr();
  };
}

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
