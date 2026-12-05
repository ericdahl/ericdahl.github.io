/** Camera, sound, speech and wake lock: the browser APIs, each with a fallback when missing. */

export type Facing = 'user' | 'environment';

/** Why the camera can't work here, or null if it might. */
export function cameraUnsupported(): string | null {
  if (!window.isSecureContext) return 'The camera needs a secure (https) page.';
  if (!navigator.mediaDevices?.getUserMedia) return "This browser can't use the camera. Try a current Safari, Chrome or Firefox.";
  if (typeof WebAssembly !== 'object') return "This browser can't run the pose model (no WebAssembly).";
  return null;
}

export async function openCamera(facing: Facing): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: facing }, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
      audio: false,
    });
  } catch (e) {
    // some cameras reject the size hints; ask again with none
    if ((e as Error).name === 'OverconstrainedError') return navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: false });
    throw e;
  }
}

export function cameraErrorMessage(e: unknown): string {
  const name = (e as Error)?.name ?? '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera access was blocked. Allow the camera for this site in your browser settings, then try again. Or watch the demo.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera found. Plug one in, or watch the demo.';
    case 'NotReadableError':
    case 'AbortError':
      return 'The camera is busy in another app or tab. Close it there and try again.';
    default:
      return `The camera didn't start (${name || String(e)}).`;
  }
}

export function stopStream(s: MediaStream | null): void {
  s?.getTracks().forEach((t) => t.stop());
}

/** Beeps (Web Audio) and spoken counts (speechSynthesis). Unlock from a tap before use. */
export class Coach {
  voice = true;
  beepOn = true;
  private ctx: AudioContext | null = null;
  private lastSaid = new Map<string, number>();

  /** Call from a user gesture: iOS only lets audio and speech start from one. */
  unlock(): void {
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC && !this.ctx) this.ctx = new AC();
      void this.ctx?.resume();
    } catch {
      this.ctx = null;
    }
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      speechSynthesis.speak(u);
    }
  }

  get audioReady(): boolean {
    return this.ctx?.state === 'running';
  }

  /** A short tone. */
  beep(freq = 880, ms = 110, delayMs = 0, gain = 0.25): void {
    if (!this.beepOn || !this.ctx) return;
    const c = this.ctx;
    const t0 = c.currentTime + delayMs / 1000;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + ms / 1000);
    osc.connect(g).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + ms / 1000 + 0.02);
  }

  repSound(): void {
    this.beep(880, 110);
  }
  halfSound(): void {
    this.beep(330, 160, 0, 0.2);
  }
  doneSound(): void {
    this.beep(660, 140);
    this.beep(990, 220, 150);
  }

  /** Say something; the same phrase isn't repeated within `gapMs`. Counts interrupt older speech. */
  say(text: string, opts: { interrupt?: boolean; gapMs?: number } = {}): void {
    if (!this.voice || !('speechSynthesis' in window)) return;
    const now = performance.now();
    if (opts.gapMs && now - (this.lastSaid.get(text) ?? -Infinity) < opts.gapMs) return;
    this.lastSaid.set(text, now);
    if (opts.interrupt) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.1;
    speechSynthesis.speak(u);
  }

  quiet(): void {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
}

/** Keeps the screen on while counting, re-acquired when the page comes back into view. */
export class Awake {
  private sentinel: WakeLockSentinel | null = null;
  private want = false;
  readonly supported = 'wakeLock' in navigator;

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (this.want && document.visibilityState === 'visible') void this.acquire();
    });
  }

  async on(): Promise<void> {
    this.want = true;
    await this.acquire();
  }

  async off(): Promise<void> {
    this.want = false;
    const s = this.sentinel;
    this.sentinel = null;
    await s?.release().catch(() => {});
  }

  get held(): boolean {
    return !!this.sentinel && !this.sentinel.released;
  }

  private async acquire(): Promise<void> {
    if (!this.supported || this.held) return;
    try {
      this.sentinel = await navigator.wakeLock.request('screen');
    } catch {
      // refused (low battery, not visible): the screen may sleep, nothing else to do
    }
  }
}
