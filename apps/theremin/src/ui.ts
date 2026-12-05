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
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" />',
  touch: '<path d="M9 12V5a2 2 0 014 0v6l4.4.9a2 2 0 011.6 2.3l-.8 4.2A3 3 0 0115.3 21H11a3 3 0 01-2.4-1.2l-3.1-4.2a1.6 1.6 0 012.3-2.2z" />',
  sliders: '<path d="M4 7h9M18 7h2M4 17h3M12 17h8" /><circle cx="15.5" cy="7" r="2.5" /><circle cx="9.5" cy="17" r="2.5" />',
  close: '<path d="M6 6l12 12M18 6L6 18" />',
  rec: '<circle cx="12" cy="12" r="6" fill="currentColor" stroke="none" />',
  stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none" />',
  loop: '<path d="M17 3l3 3-3 3" /><path d="M4 12V10a4 4 0 014-4h12" /><path d="M7 21l-3-3 3-3" /><path d="M20 12v2a4 4 0 01-4 4H4" />',
  theremin: '<path d="M2 12c2.2-6.5 5-6.5 7 0s4.8 6.5 7 0 4.5-5 6-3" />',
  saw: '<path d="M2 17l6-10v10l6-10v10l6-10v5" />',
  glass: '<path d="M12 3l2 5.5L19.5 10.5 14 12.5 12 18l-2-5.5L4.5 10.5 10 8.5z" /><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z" />',
  choir: '<circle cx="12" cy="12" r="8.5" /><ellipse cx="12" cy="14.5" rx="2.6" ry="2.8" /><path d="M8.5 9.5h.01M15.5 9.5h.01" />',
};

export function icon(name: string): SVGSVGElement {
  const tpl = document.createElement('template');
  tpl.innerHTML = `<svg class="icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] ?? ''}</svg>`;
  return tpl.content.firstElementChild as SVGSVGElement;
}

/** A row of mutually exclusive buttons. */
export function segmented<T extends string | number>(label: string, options: { value: T; label: string }[], current: T, onPick: (v: T) => void): HTMLElement {
  const group = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
  const buttons = options.map((o) =>
    h(
      'button',
      {
        type: 'button',
        role: 'radio',
        'aria-checked': String(o.value === current),
        onclick: () => {
          for (const b of buttons) b.setAttribute('aria-checked', String(b === btn(o.value)));
          onPick(o.value);
        },
      },
      o.label,
    ),
  );
  const btn = (v: T) => buttons[options.findIndex((o) => o.value === v)];
  group.append(...buttons);
  return group;
}
