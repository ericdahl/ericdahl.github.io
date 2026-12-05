// Small DOM helpers and icons.

type Attrs = Record<string, string | number | boolean | EventListener | undefined>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: (Node | string | null | undefined)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c != null) el.append(c);
  return el;
}

const PATHS: Record<string, string> = {
  // a spark: four-pointed star
  preset: 'M12 2.5c.6 4.6 2.9 6.9 7.5 7.5-4.6.6-6.9 2.9-7.5 7.5-.6-4.6-2.9-6.9-7.5-7.5 4.6-.6 6.9-2.9 7.5-7.5z M19 15.5c.25 1.9 1.1 2.75 3 3-1.9.25-2.75 1.1-3 3-.25-1.9-1.1-2.75-3-3 1.9-.25 2.75-1.1 3-3z',
  // arrows pointing out of a dot
  repel: 'M12 10.2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z M12 1.8l3 3.4h-2.2v2.6h-1.6V5.2H9z M12 22.2l-3-3.4h2.2v-2.6h1.6v2.6H15z M1.8 12l3.4-3v2.2h2.6v1.6H5.2V15z M22.2 12l-3.4 3v-2.2h-2.6v-1.6h2.6V9z',
  // an open hand
  stir: 'M8 11V5.5a1.5 1.5 0 0 1 3 0V10h.5V3.5a1.5 1.5 0 0 1 3 0V10h.5V5a1.5 1.5 0 0 1 3 0v8.5c0 4.4-2.8 8-7 8-3 0-4.6-1.5-6.4-4.2L2.9 13.6a1.5 1.5 0 0 1 2.4-1.8L8 14.5z',
  // a die
  random: 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z M8 6.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z M16 6.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z M12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z M8 14.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z M16 14.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
  // three sliders
  panel: 'M4 6h9 M17 6h3 M4 12h3 M11 12h9 M4 18h11 M19 18h1 M15 4v4 M9 10v4 M17 16v4',
  close: 'M6 6l12 12 M18 6L6 18',
};

const STROKED = new Set(['panel', 'close']);

export function icon(name: string): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icon');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', PATHS[name] ?? '');
  if (STROKED.has(name)) {
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '2');
    p.setAttribute('stroke-linecap', 'round');
  } else {
    p.setAttribute('fill', 'currentColor');
    p.setAttribute('fill-rule', 'evenodd');
  }
  svg.append(p);
  return svg;
}

let toastTimer = 0;
export function toast(text: string, kind: 'info' | 'error' = 'info', ms = 2600): void {
  let el = document.querySelector<HTMLElement>('.toast');
  if (!el) {
    el = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
    document.body.append(el);
  }
  el.textContent = text;
  el.classList.toggle('error', kind === 'error');
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('show'), kind === 'error' ? Math.max(ms, 7000) : ms);
}
