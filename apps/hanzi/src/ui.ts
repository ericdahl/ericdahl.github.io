type Attrs = Record<string, string | boolean | number | ((e: Event) => void) | undefined>;
type Child = Node | string | null | undefined | false;

/** Children without the empty ones, for append()/replaceChildren(). */
export function kids(...list: Child[]): (Node | string)[] {
  return list.filter((c): c is Node | string => c != null && c !== false);
}

/** Tiny DOM builder: h('button', { class: 'x', onclick }, 'text', childNode). */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (typeof v === 'function') e.addEventListener(k.replace(/^on/, ''), v as EventListener);
    else if (k === 'hidden') e.hidden = Boolean(v);
    else if (v === true) e.setAttribute(k, '');
    else e.setAttribute(k, String(v));
  }
  for (const c of children) {
    if (c == null || c === false) continue;
    e.append(c);
  }
  return e;
}

const PATHS: Record<string, string> = {
  back: '<path d="M15 5l-7 7 7 7" />',
  close: '<path d="M6 6l12 12M18 6L6 18" />',
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" />',
  step: '<path d="M6 6l7 6-7 6z" fill="currentColor" /><path d="M17 5v14" />',
  replay: '<path d="M4 12a8 8 0 108-8 8.5 8.5 0 00-6 2.5L4 8.5" /><path d="M4 4v4.5h4.5" />',
  hint: '<path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z" />',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" />',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5" />',
  next: '<path d="M5 12h14M13 6l6 6-6 6" />',
  sound: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" /><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11" />',
  plus: '<path d="M12 5v14M5 12h14" />',
  brush: '<path d="M14.5 4.5l5 5L11 18l-5-5z" /><path d="M6 13l-2.5 6.5L10 17" />',
  data: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5" /><path d="M5 19h14" />',
  flame: '<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.2 2.2-5.3 3.6-7.4.4 1.8 1.4 3 2.6 3.6C11.7 7.6 13 5 15.6 3c-.3 3 1.3 4.9 2.3 6.6.8 1.3 1.1 2.6 1.1 4 0 4.3-3 7.4-7 7.4z" />',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />',
  grid: '<rect x="4" y="4" width="16" height="16" rx="2" /><path d="M4 4l16 16M20 4L4 20M12 4v16M4 12h16" opacity=".45" />',
};

export function icon(name: string): SVGSVGElement {
  const tpl = document.createElement('template');
  tpl.innerHTML = `<svg class="ico" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] ?? ''}</svg>`;
  return tpl.content.firstElementChild as SVGSVGElement;
}

const MARKS: Record<string, number> = {};
for (const [tone, chars] of [[1, 'āēīōūǖĀĒĪŌŪǕ'], [2, 'áéíóúǘÁÉÍÓÚǗ'], [3, 'ǎěǐǒǔǚǍĚǏǑǓǙ'], [4, 'àèìòùǜÀÈÌÒÙǛ']] as const) {
  for (const c of chars) MARKS[c] = tone;
}

/** Tone of a pinyin syllable written with tone marks: 1-4, or 5 for the neutral tone. */
export function toneOf(syllable: string): number {
  for (const c of syllable.normalize('NFC')) {
    const t = MARKS[c];
    if (t) return t;
  }
  return 5;
}

/** Pinyin with each syllable coloured by tone, as in Tīngdú. */
export function pinyinEl(py: string, cls = 'pinyin'): HTMLElement {
  const el = h('span', { class: cls, lang: 'zh-Latn' });
  py.split(' ').forEach((s, i) => {
    if (i) el.append(' ');
    el.append(h('span', { class: `t${toneOf(s)}` }, s));
  });
  return el;
}

let toastTimer = 0;

/** A short message at the bottom of the screen. */
export function toast(text: string): void {
  document.querySelector('.toast')?.remove();
  const el = h('div', { class: 'toast', role: 'status' }, text);
  document.body.append(el);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.remove(), 3500);
}

/** Say a character or word with the device's Mandarin voice, if it has one. */
export function speak(text: string): void {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'zh-CN';
  const voice = speechSynthesis.getVoices().find((v) => /^zh[-_]CN/i.test(v.lang)) ?? speechSynthesis.getVoices().find((v) => /^zh/i.test(v.lang));
  if (voice) u.voice = voice;
  u.rate = 0.8;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

export function canSpeak(): boolean {
  return 'speechSynthesis' in window;
}
