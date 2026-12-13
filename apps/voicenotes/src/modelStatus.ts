import { asr, type AsrStatus } from './asr';
import { downloadMB, modelLabel, type Backend, type Size } from './models';
import { h, mb } from './ui';

/** A live line about the speech model: downloading (with size), preparing, or failed. Hidden when ready. */
export function modelStatus(opts: { compact?: boolean } = {}): HTMLElement {
  const el = h('div', { class: `model-status${opts.compact ? ' compact' : ''}`, role: 'status', hidden: true });
  const render = (s: AsrStatus) => {
    if (!el.isConnected && el.dataset.mounted) return off();
    el.dataset.mounted = '1';
    el.hidden = s.state === 'idle' || s.state === 'ready';
    el.classList.toggle('error', s.state === 'error');
    const name = s.model ? modelLabel(s.model) : 'the speech model';
    if (s.state === 'downloading') {
      const total = s.total || expected(s);
      const pct = total ? Math.min(100, ((s.loaded ?? 0) / total) * 100) : 0;
      const head = s.cached ? `Loading ${name} from this device…` : `Downloading ${name}`;
      const detail = s.cached ? '' : total ? `${mb(s.loaded ?? 0)} of ${mb(total)}` : 'Starting…';
      el.replaceChildren(
        h('div', { class: 'ms-line' }, h('span', { class: 'ms-name' }, head), h('span', { class: 'ms-num' }, detail)),
        h('div', { class: 'ms-bar' }, h('i', { style: `width:${pct.toFixed(1)}%` })),
        !s.cached && !opts.compact ? h('p', { class: 'ms-note' }, 'A one-time download from Hugging Face. It stays cached in this browser, so next time it loads offline.') : '',
      );
    } else if (s.state === 'compiling') {
      el.replaceChildren(h('div', { class: 'ms-line' }, h('span', { class: 'ms-name' }, `Preparing ${name}…`)), h('div', { class: 'ms-bar busy' }, h('i')));
    } else if (s.state === 'error') {
      el.replaceChildren(h('div', { class: 'ms-line' }, h('span', { class: 'ms-name' }, `Couldn't load ${name}`)), h('p', { class: 'ms-note' }, s.error ?? ''));
    }
  };
  const off = asr.onStatus(render);
  render(asr.status);
  return el;
}

function expected(s: AsrStatus): number {
  const m = /whisper-(tiny|base)/.exec(s.model ?? '');
  return m ? downloadMB(m[1] as Size, (s.backend ?? 'wasm') as Backend) * 1e6 : 0;
}
