import { info } from './decks';
import { parseJsonl, toJsonl } from './jsonl';
import { localDate } from './schedule';
import { getData, merge, resetAll, settings, updateSettings } from './store';
import { savedChars } from './strokes';
import { h, icon, toast } from './ui';

function exportText(): string {
  const d = getData();
  return toJsonl({ added: d.added, reviews: d.reviews, pinyin: (c) => info(c)?.py });
}

/** Export, import, settings and reset. */
export function openData(container: HTMLElement): () => void {
  const d = getData();
  const count = Object.keys(d.added).length;

  // ---------------------------------------------------------------- export
  const download = h('button', { class: 'btn primary' }, icon('data'), 'Download .jsonl');
  download.addEventListener('click', () => {
    const blob = new Blob([exportText()], { type: 'application/x-ndjson' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `hanzi-${localDate()}.jsonl` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  const copy = h('button', { class: 'btn ghost' }, 'Copy');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(exportText());
      toast('Copied');
    } catch {
      toast('Couldn’t copy: use Download instead');
    }
  });
  const share = 'share' in navigator ? h('button', { class: 'btn ghost' }, 'Share…') : null;
  share?.addEventListener('click', async () => {
    const file = new File([exportText()], `hanzi-${localDate()}.jsonl`, { type: 'text/plain' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Hanzi practice history' });
      else await navigator.share({ text: exportText(), title: 'Hanzi practice history' });
    } catch {
      /* cancelled */
    }
  });

  // ---------------------------------------------------------------- import
  const paste = h('textarea', { class: 'import-text', rows: 4, placeholder: 'Paste exported lines here', 'aria-label': 'Lines to import', spellcheck: 'false' });
  const file = h('input', { type: 'file', accept: '.jsonl,.json,.txt,application/x-ndjson,text/plain', 'aria-label': 'Import file' });
  const importMsg = h('p', { class: 'fine', 'aria-live': 'polite' });
  const doImport = (text: string) => {
    const parsed = parseJsonl(text);
    if (!parsed.reviews.length && !Object.keys(parsed.added).length) {
      importMsg.textContent = parsed.errors.length ? `Nothing imported: ${parsed.errors.slice(0, 3).join('; ')}` : 'Nothing to import in that.';
      return;
    }
    const n = merge(parsed.added, parsed.reviews);
    importMsg.textContent = `Imported ${n.reviews} review${n.reviews === 1 ? '' : 's'} and ${n.chars} new character${n.chars === 1 ? '' : 's'}${parsed.errors.length ? ` (${parsed.errors.length} lines skipped)` : ''}.`;
    paste.value = '';
  };
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    if (f) doImport(await f.text());
    file.value = '';
  });
  const importBtn = h('button', { class: 'btn ghost', onclick: () => doImport(paste.value) }, 'Import pasted lines');

  // ---------------------------------------------------------------- settings
  const s = settings();
  const numbers = h('input', { type: 'checkbox', checked: s.numbers });
  numbers.addEventListener('change', () => updateSettings({ numbers: numbers.checked }));
  const leniency = h(
    'select',
    { 'aria-label': 'Stroke checking' },
    h('option', { value: '0.75' }, 'Strict'),
    h('option', { value: '1' }, 'Normal'),
    h('option', { value: '1.5' }, 'Forgiving'),
  );
  leniency.value = String(s.leniency);
  leniency.addEventListener('change', () => updateSettings({ leniency: Number(leniency.value) }));
  const batch = h('select', { 'aria-label': 'New characters at a time' }, ...[3, 5, 8, 10].map((n) => h('option', { value: String(n) }, String(n))));
  batch.value = String(s.batch);
  batch.addEventListener('change', () => updateSettings({ batch: Number(batch.value) }));

  const offline = h('p', { class: 'fine' }, 'Counting…');
  void savedChars().then((set) => (offline.textContent = `Stroke data for ${set.size} character${set.size === 1 ? '' : 's'} is saved on this device, so they can be practised offline.`));

  const reset = h('button', { class: 'btn ghost danger' }, icon('trash'), 'Delete all progress');
  reset.addEventListener('click', () => {
    if (!confirm('Delete every review and character from this device? Export first if you might want it back.')) return;
    resetAll();
    location.hash = '#/';
  });

  container.replaceChildren(
    h(
      'div',
      { class: 'screen data' },
      h('header', { class: 'topbar' }, h('a', { class: 'icon-btn', href: '#/', 'aria-label': 'Home' }, icon('back')), h('div', { class: 'top-title' }, h('span', { class: 'zh', lang: 'zh' }, '数据'), h('span', { class: 'en' }, 'Data and settings')), h('span', { class: 'icon-btn placeholder' })),
      h(
        'main',
        { class: 'data-main' },
        h('section', {}, h('h2', {}, 'Export'), h('p', {}, `${count} character${count === 1 ? '' : 's'} and ${d.reviews.length} review${d.reviews.length === 1 ? '' : 's'}, as JSON Lines: one line per character and per attempt.`), h('div', { class: 'row' }, download, copy, share)),
        h('section', {}, h('h2', {}, 'Import'), h('p', {}, 'Adds an export’s history to this device. Attempts already here are skipped, so importing twice is harmless.'), h('div', { class: 'row' }, h('label', { class: 'btn ghost file-btn' }, 'Choose a file…', file)), paste, h('div', { class: 'row' }, importBtn), importMsg),
        h(
          'section',
          {},
          h('h2', {}, 'Settings'),
          h('label', { class: 'setting' }, numbers, h('span', {}, 'Stroke numbers while watching and tracing')),
          h('label', { class: 'setting' }, h('span', {}, 'Stroke checking'), leniency),
          h('label', { class: 'setting' }, h('span', {}, 'New characters at a time'), batch),
        ),
        h('section', {}, h('h2', {}, 'Offline'), offline),
        h('section', {}, h('h2', {}, 'Reset'), h('p', {}, 'Everything is stored in this browser only.'), reset),
      ),
    ),
  );
  return () => {};
}
