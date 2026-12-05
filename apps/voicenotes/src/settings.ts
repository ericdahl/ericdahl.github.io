import { defaultLanguage, modelId, type Size } from './models';
import type { BackendPref, TranscribeOptions } from './protocol';

export interface Settings {
  size: Size;
  englishOnly: boolean;
  /** Whisper language code for the multilingual models */
  language: string;
  translate: boolean;
  backend: BackendPref;
}

const KEY = 'voicenotes:settings';

export function defaults(): Settings {
  const lang = defaultLanguage(navigator.language);
  return { size: 'tiny', englishOnly: lang === 'en', language: lang, translate: false, backend: 'auto' };
}

export function load(): Settings {
  try {
    return { ...defaults(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return defaults();
  }
}

export function save(s: Settings): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function currentModel(s = load()): string {
  return modelId(s.size, s.englishOnly);
}

export function transcribeOptions(s = load()): TranscribeOptions {
  return s.englishOnly ? {} : { language: s.language, task: s.translate ? 'translate' : 'transcribe' };
}
