type Attrs = Record<string, string | boolean | number | ((e: Event) => void) | undefined | null>;
type Child = Node | string | number | null | undefined | false;

/** Tiny DOM builder: h('button', { class: 'x', onclick }, 'text', childNode). */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (typeof v === 'function') e.addEventListener(k.replace(/^on/, ''), v as EventListener);
    else if (k === 'hidden') e.hidden = Boolean(v);
    else if (k === 'value' && 'value' in e) (e as HTMLInputElement).value = String(v);
    else if (v === true) e.setAttribute(k, '');
    else e.setAttribute(k, String(v));
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    e.append(typeof c === 'number' ? String(c) : c);
  }
  return e;
}

const PATHS: Record<string, string> = {
  close: '<path d="M6 6l12 12M18 6L6 18" />',
  plus: '<path d="M12 5v14M5 12h14" />',
  minus: '<path d="M5 12h14" />',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />',
  train: '<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10" />',
  chart: '<path d="M5 19V11M10 19V6M15 19v-9M20 19v-5" />',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" />',
  flip: '<path d="M4 8h3l2-3h6l2 3h3v11H4z" /><path d="M9 12.5a3 3 0 015.2-2M15 13.5a3 3 0 01-5.2 2" /><path d="M14.5 8.8v1.9h-1.9M9.5 17.2v-1.9h1.9" />',
  sound: '<path d="M4 10v4h4l5 4V6L8 10z" /><path d="M16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11" />',
  mute: '<path d="M4 10v4h4l5 4V6L8 10z" /><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" />',
  play: '<path d="M8 5v14l11-7z" />',
  check: '<path d="M5 12.5l4.5 4.5L19 7" />',
  download: '<path d="M12 4v11M7 10l5 5 5-5" /><path d="M5 19h14" />',
  upload: '<path d="M12 15V4M7 9l5-5 5 5" /><path d="M5 19h14" />',
  copy: '<rect x="8" y="8" width="11" height="11" rx="2" /><path d="M5 15V6a1 1 0 011-1h9" />',
  share: '<path d="M12 4v11M8 8l4-4 4 4" /><path d="M6 12v7h12v-7" />',
  timer: '<circle cx="12" cy="13" r="7" /><path d="M12 13V9.5M10 3h4" />',
  info: '<circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8h.01" />',
  bolt: '<path d="M13 3L5 13h6l-1 8 8-10h-6z" />',
};

export function icon(name: string): SVGSVGElement {
  const tpl = document.createElement('template');
  tpl.innerHTML = `<svg class="icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] ?? ''}</svg>`;
  return tpl.content.firstElementChild as SVGSVGElement;
}

/** A bottom sheet (dialog). Returns a close function. */
export function sheet(title: string, body: (close: () => void) => Node | Node[], opts: { onClose?: () => void } = {}): () => void {
  const dlg = h('dialog', { class: 'sheet', 'aria-label': title });
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    dlg.close();
    dlg.remove();
    opts.onClose?.();
  };
  const head = h('div', { class: 'sheet-head' }, h('h2', {}, title), h('button', { class: 'icon-btn', 'aria-label': 'Close', onclick: close }, icon('close')));
  const content = body(close);
  dlg.append(head, h('div', { class: 'sheet-body' }, ...(Array.isArray(content) ? content : [content])));
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });
  document.body.append(dlg);
  dlg.showModal();
  return close;
}

let toastTimer = 0;
/** Short message at the bottom; with an action button such as "Undo". */
export function toast(msg: string, action?: { label: string; run: () => void }): void {
  document.querySelector('.toast')?.remove();
  clearTimeout(toastTimer);
  const t = h(
    'div',
    { class: 'toast', role: 'status' },
    h('span', {}, msg),
    action &&
      h('button', {
        onclick: () => {
          action.run();
          t.remove();
        },
      }, action.label),
  );
  document.body.append(t);
  toastTimer = window.setTimeout(() => t.remove(), action ? 6000 : 2500);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = h('textarea', { style: 'position:fixed;opacity:0' });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

export function download(name: string, text: string, type = 'application/x-ndjson'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** − value + control. */
export function stepper(label: string, value: number, opts: { min: number; max: number; step: number; format?: (v: number) => string; onchange: (v: number) => void }): HTMLElement {
  let v = value;
  const out = h('output', { class: 'step-val', 'aria-live': 'polite' });
  const fmt = opts.format ?? String;
  const set = (n: number) => {
    v = Math.max(opts.min, Math.min(opts.max, n));
    out.textContent = fmt(v);
    dec.disabled = v <= opts.min;
    inc.disabled = v >= opts.max;
    opts.onchange(v);
  };
  const dec = h('button', { class: 'step-btn', type: 'button', 'aria-label': `Less ${label.toLowerCase()}`, onclick: () => set(v - opts.step) }, icon('minus'));
  const inc = h('button', { class: 'step-btn', type: 'button', 'aria-label': `More ${label.toLowerCase()}`, onclick: () => set(v + opts.step) }, icon('plus'));
  const el = h('div', { class: 'stepper', role: 'group', 'aria-label': label }, h('span', { class: 'step-label' }, label), h('div', { class: 'step-ctl' }, dec, out, inc));
  out.textContent = fmt(v);
  dec.disabled = v <= opts.min;
  inc.disabled = v >= opts.max;
  return el;
}
