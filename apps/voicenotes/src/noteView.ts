import { asr } from './asr';
import { formatTime } from './audio';
import { segmentAt, type Segment } from './chunks';
import { audioExt, fileName, noteMarkdown, notesJsonl } from './export';
import * as jobs from './jobs';
import { languageName, modelLabel } from './models';
import { modelStatus } from './modelStatus';
import { fmtDate, noteText, noteTitle } from './notes';
import * as settings from './settings';
import * as store from './store';
import { confirmSheet, copyText, download, h, icon, share, sheet, toast } from './ui';

export function openNote(view: HTMLElement, id: string): () => void {
  const note = store.get(id);
  if (!note) {
    view.replaceChildren(
      h('header', { class: 'top' }, h('a', { class: 'icon-btn', href: '#/', 'aria-label': 'Back to notes' }, icon('back')), h('h1', {}, 'Not found')),
      h('p', { class: 'muted' }, 'This note was deleted.'),
    );
    return () => {};
  }

  const audio = h('audio', { preload: 'metadata' });
  let url = '';
  void store.audio(id).then((blob) => {
    if (!blob) return;
    url = URL.createObjectURL(blob);
    audio.src = url;
  });

  // ----- header -----
  const titleEl = h('h1', { class: 'note-title' });
  const metaEl = h('div', { class: 'note-meta' });
  const editBtn = h('button', { class: 'icon-btn', 'aria-label': 'Edit text', onclick: () => startEdit() }, icon('edit'));
  const header = h(
    'header',
    { class: 'top note-top' },
    h('a', { class: 'icon-btn', href: '#/', 'aria-label': 'Back to notes' }, icon('back')),
    h('div', { class: 'top-actions' },
      editBtn,
      h('button', { class: 'icon-btn', 'aria-label': 'Share', onclick: () => void shareNote(id) }, icon('share')),
      h('button', { class: 'icon-btn', 'aria-label': 'More', onclick: () => moreSheet(id) }, icon('more')),
    ),
  );

  // ----- player -----
  const playBtn = h('button', { class: 'play', 'aria-label': 'Play' }, icon('play'));
  const scrub = h('input', { type: 'range', class: 'scrub', min: 0, max: 1000, step: 1, value: 0, 'aria-label': 'Position' });
  const cur = h('span', { class: 'p-time' }, '0:00');
  const total = h('span', { class: 'p-time' }, formatTime(note.duration));
  const rateBtn = h('button', { class: 'rate', 'aria-label': 'Playback speed' }, '1×');
  const player = h('div', { class: 'player' }, audio, playBtn, h('div', { class: 'p-track' }, scrub, h('div', { class: 'p-times' }, cur, total)), rateBtn);

  // ----- transcript -----
  const status = h('div', { class: 'tx-status' });
  const segList = h('div', { class: 'segments', role: 'list' });
  const editor = h('div', { class: 'editor', hidden: true });

  view.replaceChildren(header, h('div', { class: 'note-head' }, titleEl, metaEl), player, modelStatus(), status, segList, editor);

  // Duration: MediaRecorder WebM files often report Infinity, so the note's own duration wins.
  const duration = () => (Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : store.get(id)?.duration || note.duration);

  let active = -1;
  let editing = false;
  let userScrolledAt = 0;
  const onScroll = () => (userScrolledAt = performance.now());
  window.addEventListener('wheel', onScroll, { passive: true });
  window.addEventListener('touchmove', onScroll, { passive: true });

  const renderHead = () => {
    const n = store.get(id);
    if (!n) return;
    titleEl.textContent = noteTitle(n);
    const bits = [fmtDate(n.createdAt), formatTime(n.duration)];
    if (n.model) bits.push(modelLabel(n.model) + (n.language && !n.model.endsWith('.en') ? ` · ${languageName(n.language)}${n.task === 'translate' ? ' → English' : ''}` : ''));
    if (n.edited) bits.push('edited');
    metaEl.textContent = bits.join(' · ');
    total.textContent = formatTime(duration());
  };

  const renderStatus = () => {
    const n = store.get(id);
    if (!n) return;
    status.replaceChildren();
    status.className = 'tx-status';
    const modelBusy = asr.status.state === 'downloading' || asr.status.state === 'compiling';
    if ((n.status === 'queued' || n.status === 'transcribing') && !n.progress && modelBusy) {
      // the model status line above already shows the download
    } else if (n.status === 'queued' || n.status === 'transcribing') {
      const pct = Math.round((n.progress ?? 0) * 100);
      status.append(
        h('div', { class: 'ms-line' }, h('span', { class: 'ms-name' }, n.status === 'queued' ? 'Waiting to transcribe…' : 'Transcribing on this device…'), h('span', { class: 'ms-num' }, n.progress ? `${pct}%` : '')),
        h('div', { class: `ms-bar${n.progress ? '' : ' busy'}` }, h('i', { style: n.progress ? `width:${pct}%` : '' })),
      );
    } else if (n.status === 'error') {
      status.classList.add('error');
      status.append(
        h('p', {}, n.error ?? 'Transcription failed.'),
        h('button', { class: 'btn primary', onclick: () => jobs.enqueue(id) }, icon('redo'), 'Transcribe'),
      );
    } else if (n.status === 'done' && !n.segments.length) {
      status.append(h('p', { class: 'muted' }, 'No speech was found in this recording.'));
    }
    status.hidden = !status.childElementCount;
    editBtn.disabled = n.status === 'queued' || n.status === 'transcribing';
  };

  const renderSegments = () => {
    const n = store.get(id);
    if (!n || editing) return;
    const known = segList.children.length;
    // Append new segments as windows finish; rebuild if earlier ones changed.
    const same = known <= n.segments.length && [...segList.children].every((el, i) => (el as HTMLElement).dataset.key === key(n.segments[i]));
    if (!same) segList.replaceChildren();
    for (let i = segList.children.length; i < n.segments.length; i++) segList.append(segRow(n.segments[i], i));
    active = -1;
    highlight();
  };

  const key = (s: Segment) => `${s.start}|${s.text}`;

  const segRow = (s: Segment, i: number) =>
    h(
      'div',
      { class: 'seg', role: 'listitem', 'data-i': i, 'data-key': key(s) },
      h('button', { class: 'seg-time', 'aria-label': `Play from ${formatTime(s.start)}`, onclick: () => seek(s.start, true) }, formatTime(s.start)),
      h('span', { class: 'seg-text', onclick: () => seek(s.start, true) }, s.text),
    );

  const seek = (t: number, play: boolean) => {
    audio.currentTime = Math.max(0, t);
    updateTime();
    if (play) void audio.play().catch(() => {});
  };

  const updateTime = () => {
    const d = duration();
    const t = audio.currentTime;
    cur.textContent = formatTime(t);
    syncPlay();
    if (document.activeElement !== scrub) scrub.value = String(d ? Math.round((t / d) * 1000) : 0);
    highlight();
  };

  const highlight = () => {
    const n = store.get(id);
    if (!n || editing) return;
    const started = audio.currentTime > 0 || !audio.paused;
    const i = started ? segmentAt(n.segments, audio.currentTime) : -1;
    if (i === active) return;
    segList.children[active]?.classList.remove('on');
    active = i;
    const el = segList.children[i] as HTMLElement | undefined;
    if (!el) return;
    el.classList.add('on');
    if (!audio.paused && performance.now() - userScrolledAt > 4000) {
      const r = el.getBoundingClientRect();
      if (r.top < 80 || r.bottom > innerHeight - 40) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };

  let raf = 0;
  const tick = () => {
    updateTime();
    raf = audio.paused ? 0 : requestAnimationFrame(tick);
  };
  let shown: boolean | null = null;
  const syncPlay = () => {
    if (shown === audio.paused) return;
    shown = audio.paused;
    playBtn.replaceChildren(icon(audio.paused ? 'play' : 'pause'));
    playBtn.setAttribute('aria-label', audio.paused ? 'Play' : 'Pause');
  };
  syncPlay();
  audio.addEventListener('play', () => {
    syncPlay();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  });
  for (const ev of ['pause', 'ended', 'playing']) audio.addEventListener(ev, () => {
    syncPlay();
    updateTime();
  });
  audio.addEventListener('timeupdate', updateTime);
  audio.addEventListener('loadedmetadata', renderHead);
  playBtn.onclick = () => {
    if (audio.paused) void audio.play().catch(() => toast("Can't play this audio."));
    else audio.pause();
  };
  scrub.addEventListener('input', () => {
    audio.currentTime = (Number(scrub.value) / 1000) * duration();
    cur.textContent = formatTime(audio.currentTime);
    highlight();
  });
  const rates = [1, 1.25, 1.5, 2, 0.75];
  rateBtn.onclick = () => {
    const next = rates[(rates.indexOf(audio.playbackRate) + 1) % rates.length] ?? 1;
    audio.playbackRate = next;
    rateBtn.textContent = `${next}×`;
  };

  // ----- editing -----
  const startEdit = () => {
    const n = store.get(id);
    if (!n || editing) return;
    editing = true;
    audio.pause();
    const titleInput = h('input', { class: 'edit-title', 'aria-label': 'Title', placeholder: noteTitle({ ...n, title: undefined }), value: n.title ?? '' });
    const areas = n.segments.map((s) =>
      h('label', { class: 'edit-seg' }, h('span', { class: 'seg-time' }, formatTime(s.start)), grow(h('textarea', { rows: 1, 'aria-label': `Text at ${formatTime(s.start)}` }), s.text)),
    );
    const save = async () => {
      const segments = n.segments
        .map((s, i) => ({ ...s, text: (areas[i].querySelector('textarea') as HTMLTextAreaElement).value.replace(/\s+/g, ' ').trim() }))
        .filter((s) => s.text);
      const changed = segments.length !== n.segments.length || segments.some((s, i) => s.text !== n.segments[i].text);
      await store.update(id, { title: titleInput.value.trim() || undefined, segments, edited: n.edited || changed });
      stop();
      toast('Saved');
    };
    const stop = () => {
      editing = false;
      editor.hidden = true;
      editor.replaceChildren();
      view.classList.remove('editing');
      renderAll();
    };
    editor.replaceChildren(
      h('div', { class: 'edit-bar' }, h('button', { class: 'btn', onclick: stop }, 'Cancel'), h('strong', {}, 'Edit note'), h('button', { class: 'btn primary', onclick: () => void save() }, 'Save')),
      h('label', { class: 'field' }, h('span', {}, 'Title'), titleInput),
      h('p', { class: 'muted small' }, 'Leave the title empty to use the first words. Each part keeps its time, so tapping it still plays from there.'),
      ...areas,
    );
    view.classList.add('editing');
    editor.hidden = false;
    for (const a of editor.querySelectorAll('textarea')) fit(a);
    window.scrollTo(0, 0);
  };

  const renderAll = () => {
    renderHead();
    renderStatus();
    renderSegments();
  };
  renderAll();
  if (new URLSearchParams(location.hash.split('?')[1] ?? '').has('edit')) startEdit();

  const off = store.subscribe((changed) => {
    if (changed !== id && changed !== null) return;
    if (!store.get(id)) {
      location.hash = '#/';
      return;
    }
    renderAll();
  });

  const offAsr = asr.onStatus(renderStatus);

  return () => {
    off();
    offAsr();
    view.classList.remove('editing');
    cancelAnimationFrame(raf);
    audio.pause();
    audio.removeAttribute('src');
    if (url) URL.revokeObjectURL(url);
    window.removeEventListener('wheel', onScroll);
    window.removeEventListener('touchmove', onScroll);
  };
}

function grow(t: HTMLTextAreaElement, value: string): HTMLTextAreaElement {
  t.value = value;
  t.addEventListener('input', () => fit(t));
  return t;
}

function fit(t: HTMLTextAreaElement) {
  t.style.height = 'auto';
  t.style.height = `${t.scrollHeight + 2}px`;
}

async function shareNote(id: string) {
  const n = store.get(id);
  if (!n) return;
  const text = noteText(n);
  if (await share({ title: noteTitle(n), text: text || noteTitle(n) })) return;
  if (await copyText(text)) toast('Sharing isn’t available here, so the text was copied.');
}

function moreSheet(id: string) {
  const n = store.get(id);
  if (!n) return;
  const busy = jobs.isQueued(id);
  sheet(noteTitle(n), (close) => {
    const item = (ic: string, label: string, run: () => void | Promise<void>, cls = '') =>
      h('button', {
        class: `menu-item ${cls}`,
        onclick: () => {
          close();
          void run();
        },
      }, icon(ic), h('span', {}, label));
    return h(
      'div',
      { class: 'menu' },
      item('copy', 'Copy text', async () => toast((await copyText(noteText(n))) ? 'Copied' : 'Couldn’t copy')),
      item('copy', 'Copy as Markdown', async () => toast((await copyText(noteMarkdown(n))) ? 'Copied Markdown' : 'Couldn’t copy')),
      item('download', 'Download Markdown (.md)', () => download(fileName(noteTitle(n), 'md'), noteMarkdown(n), 'text/markdown')),
      item('download', 'Download JSON Lines (.jsonl)', () => download(fileName(noteTitle(n), 'jsonl'), notesJsonl([n]), 'application/x-ndjson')),
      item('download', 'Save audio', async () => {
        const blob = await store.audio(id);
        if (blob) download(fileName(noteTitle(n), audioExt(blob.type || n.mimeType)), blob);
      }),
      item('share', 'Share audio…', async () => {
        const blob = await store.audio(id);
        if (!blob) return;
        const file = new File([blob], fileName(noteTitle(n), audioExt(blob.type || n.mimeType)), { type: blob.type || n.mimeType });
        if (!(await share({ title: noteTitle(n), files: [file] }))) toast('This browser can’t share files. Use Save audio instead.');
      }),
      !busy &&
        item('redo', `Transcribe again with ${modelLabel(settings.currentModel())}`, async () => {
          if (n.edited && !(await confirmSheet('Transcribe again?', 'Your edits to the text will be replaced.', 'Transcribe'))) return;
          jobs.enqueue(id);
        }),
      busy && item('close', 'Stop transcribing', () => jobs.cancel(id)),
      item('trash', 'Delete note', async () => {
        if (!(await confirmSheet('Delete this note?', 'The recording and its text will be deleted from this device.', 'Delete'))) return;
        jobs.cancel(id);
        await store.remove(id);
        location.hash = '#/';
        toast('Note deleted');
      }, 'danger'),
    );
  });
}
