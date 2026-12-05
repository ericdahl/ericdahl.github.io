import { formatTime } from './audio';
import { modelStatus } from './modelStatus';
import { fmtDate, noteText, noteTitle, searchNotes, type Note } from './notes';
import { importFile, startRecording } from './recordView';
import * as store from './store';
import { h, icon } from './ui';

let lastQuery = '';

export function openList(view: HTMLElement): () => void {
  const search = h('input', {
    type: 'search',
    class: 'search',
    placeholder: 'Search notes',
    'aria-label': 'Search notes',
    autocomplete: 'off',
    enterkeyhint: 'search',
    value: lastQuery,
  });
  const searchWrap = h('label', { class: 'search-wrap' }, icon('search'), search);
  const list = h('ul', { class: 'notes' });
  const empty = h('div', { class: 'empty' });
  const fileInput = h('input', { type: 'file', accept: 'audio/*,video/*,.m4a,.mp3,.wav,.ogg,.oga,.opus,.webm,.flac,.aac', hidden: true, 'aria-label': 'Import audio file' });
  fileInput.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    fileInput.value = '';
    if (f) void importFile(f);
  });

  view.replaceChildren(
    h(
      'header',
      { class: 'top' },
      h('h1', {}, 'Voice notes'),
      h('a', { class: 'icon-btn', href: '#/settings', 'aria-label': 'Settings' }, icon('settings')),
    ),
    searchWrap,
    modelStatus(),
    list,
    empty,
    h(
      'div',
      { class: 'dock' },
      h('div', { class: 'dock-inner' },
        h('button', { class: 'dock-side', onclick: () => fileInput.click() }, icon('upload'), h('span', {}, 'Import')),
        h('button', { class: 'record-btn', 'aria-label': 'Record a voice note', onclick: () => void startRecording() }, icon('mic')),
        h('span', { class: 'dock-side spacer' }),
      ),
      fileInput,
    ),
  );

  const render = () => {
    const notes = store.list();
    searchWrap.hidden = notes.length === 0;
    const hits = searchNotes(notes, search.value);
    list.replaceChildren(...hits.map((hit) => card(hit.note, hit.snippet)));
    if (!notes.length) {
      empty.hidden = false;
      empty.replaceChildren(
        h('div', { class: 'empty-art' }, icon('mic')),
        h('h2', {}, 'Record a voice note'),
        h('p', {}, 'Tap the red button and talk. Whisper turns it into text right here on your device: no account, and the audio never leaves it.'),
        h('p', { class: 'muted' }, 'You can also import an audio file.'),
      );
    } else if (!hits.length) {
      empty.hidden = false;
      empty.replaceChildren(h('p', { class: 'muted' }, `No notes match “${search.value.trim()}”.`));
    } else empty.hidden = true;
  };

  let pending = 0;
  const schedule = () => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(render);
  };
  search.addEventListener('input', () => {
    lastQuery = search.value;
    render();
  });
  const off = store.subscribe(schedule);
  render();
  return () => {
    off();
    cancelAnimationFrame(pending);
  };
}

/** The text after the words already shown as the title (like a notes app: first line, then the rest). */
function preview(n: Note): string {
  const text = noteText(n);
  if (!text) return n.status === 'done' ? 'No speech found' : '';
  if (n.title?.trim()) return text;
  const shown = noteTitle(n).replace(/…$/, '');
  return text.startsWith(shown) ? text.slice(shown.length).replace(/^[\s,;:.]+/, '') : text;
}

function card(n: Note, snippet: [string, string, string] | null): HTMLElement {
  let body: Node | string;
  if (snippet) body = h('span', {}, snippet[0], h('mark', {}, snippet[1]), snippet[2]);
  else if (n.status === 'queued' || n.status === 'transcribing') body = h('span', { class: 'busy-text' }, n.progress ? `Transcribing… ${Math.round(n.progress * 100)}%` : 'Transcribing…');
  else if (n.status === 'error' && !n.segments.length) body = h('span', { class: 'warn-text' }, 'Not transcribed');
  else body = preview(n);
  return h(
    'li',
    {},
    h(
      'a',
      { class: 'note-card', href: `#/note/${encodeURIComponent(n.id)}` },
      h('div', { class: 'nc-head' }, h('span', { class: 'nc-title' }, noteTitle(n)), h('span', { class: 'nc-dur' }, formatTime(n.duration))),
      h('div', { class: 'nc-meta' }, fmtDate(n.createdAt), n.source === 'import' ? ' · imported' : ''),
      h('p', { class: 'nc-text' }, body),
    ),
  );
}
