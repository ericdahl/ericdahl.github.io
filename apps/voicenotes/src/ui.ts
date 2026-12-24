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
  back: '<path d="M15 5l-7 7 7 7" />',
  close: '<path d="M6 6l12 12M18 6L6 18" />',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />',
  search: '<circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" />',
  copy: '<rect x="8" y="8" width="11" height="11" rx="2" /><path d="M5 15V6a1 1 0 011-1h9" />',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z" />',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" />',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21" />',
  stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none" />',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke-linejoin="round" />',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="3" />',
  share: '<path d="M12 4v11M8 8l4-4 4 4" /><path d="M6 12v6.5a1.5 1.5 0 001.5 1.5h9a1.5 1.5 0 001.5-1.5V12" />',
  download: '<path d="M12 4v11M7 10l5 5 5-5" /><path d="M5 19h14" />',
  upload: '<path d="M12 15V4M7 9l5-5 5 5" /><path d="M5 19h14" />',
  more: '<circle cx="6" cy="12" r="1.3" fill="currentColor" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /><circle cx="18" cy="12" r="1.3" fill="currentColor" />',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5" />',
  redo: '<path d="M19 8v4h-4" /><path d="M18.5 12A7 7 0 105 15" />',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" />',
  chip: '<rect x="7" y="7" width="10" height="10" rx="2" /><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" />',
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

/** A yes/no question in a sheet. */
export function confirmSheet(title: string, message: string, action: string, danger = true): Promise<boolean> {
  return new Promise((resolve) => {
    let answered = false;
    sheet(
      title,
      (close) => [
        h('p', { class: 'sheet-text' }, message),
        h(
          'div',
          { class: 'sheet-actions' },
          h('button', { class: 'btn', onclick: close }, 'Cancel'),
          h('button', {
            class: `btn ${danger ? 'danger' : 'primary'}`,
            onclick: () => {
              answered = true;
              close();
            },
          }, action),
        ),
      ],
      { onClose: () => resolve(answered) },
    );
  });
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
  toastTimer = window.setTimeout(() => t.remove(), action ? 6000 : 2800);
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

export function download(name: string, data: string | Blob, type = 'text/plain'): void {
  const blob = typeof data === 'string' ? new Blob([data], { type }) : data;
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Web Share with text (and optionally files). Returns false when sharing isn't available. */
export async function share(data: { title?: string; text?: string; files?: File[] }): Promise<boolean> {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (!nav.share) return false;
  if (data.files && !nav.canShare?.({ files: data.files })) return false;
  try {
    await nav.share(data);
  } catch (e) {
    if ((e as DOMException).name !== 'AbortError') toast("Couldn't share.");
  }
  return true;
}

export function mb(bytes: number): string {
  if (bytes < 1e6) return `${Math.max(0.1, Math.round(bytes / 1e5) / 10)} MB`;
  return `${Math.round(bytes / 1e6)} MB`;
}
