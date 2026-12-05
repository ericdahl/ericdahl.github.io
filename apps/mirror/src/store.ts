// The only thing kept between visits: which effect was on, slider positions, and
// which camera. No images or video are ever stored.

export interface Settings {
  effect: string;
  facing: 'user' | 'environment';
  params: Record<string, Record<string, number>>;
}

const KEY = 'mirror:v1';

export function loadSettings(): Settings {
  const base: Settings = { effect: 'funhouse', facing: 'user', params: {} };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (raw && typeof raw === 'object') {
      if (typeof raw.effect === 'string') base.effect = raw.effect;
      if (raw.facing === 'environment') base.facing = 'environment';
      if (raw.params && typeof raw.params === 'object') base.params = raw.params;
    }
  } catch {
    // private mode or bad JSON: defaults
  }
  return base;
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // storage full or disabled; not worth bothering anyone about
  }
}
