// Recording formats, file names, camera errors, and getting a file off the device's
// screen and into the user's hands (share sheet on phones, a download elsewhere).

const MP4 = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4'];
const WEBM = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

/**
 * The MediaRecorder type to ask for. Apple browsers get MP4 first: Photos and Messages
 * on iOS won't take WebM even where Safari can record it. Everything else gets WebM,
 * which is what Chrome and Firefox record natively. Returns '' if nothing is supported,
 * which means "let the browser choose".
 */
export function pickRecorderMime(isTypeSupported: (t: string) => boolean, preferMp4: boolean): string {
  const order = preferMp4 ? [...MP4, ...WEBM] : [...WEBM, ...MP4];
  for (const t of order) {
    try {
      if (isTypeSupported(t)) return t;
    } catch {
      // some browsers throw on unknown codecs strings
    }
  }
  return '';
}

/** True for Safari and every iOS browser (all WebKit), which is where MP4 matters. */
export function isAppleWebKit(ua: string): boolean {
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  return /AppleWebKit/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Android|Edg\//.test(ua);
}

export function extensionFor(mime: string): string {
  if (mime.startsWith('video/mp4')) return 'mp4';
  if (mime.startsWith('video/webm')) return 'webm';
  if (mime.startsWith('video/quicktime')) return 'mov';
  if (mime === 'image/png') return 'png';
  if (mime === 'image/jpeg') return 'jpg';
  return 'bin';
}

/** mirror-2026-12-05-143012-kaleidoscope.png */
export function fileName(effectId: string, ext: string, d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  return `mirror-${stamp}-${effectId}.${ext}`;
}

/** 7 → "0:07" */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A sentence for the start screen when the camera can't be opened. */
export function describeCameraError(err: unknown): string {
  const name = (err as { name?: string } | null)?.name ?? '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return 'Camera access was blocked. Allow the camera for this site in your browser’s settings, then try again.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found on this device.';
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'The camera is busy or unavailable. Close other apps or tabs using it, then try again.';
    case 'Unsupported':
      return 'This browser can’t open the camera from a web page. Try a current Safari, Chrome or Firefox over HTTPS.';
    default:
      return `The camera couldn’t be started${name ? ` (${name})` : ''}. Try again, or reload the page.`;
  }
}

/** Phones and tablets get the share sheet; desktops get a download. */
export function preferShare(file: File, nav: Navigator = navigator): boolean {
  if (typeof nav.share !== 'function' || typeof nav.canShare !== 'function') return false;
  if (!matchMedia('(pointer: coarse)').matches) return false;
  try {
    return nav.canShare({ files: [file] });
  } catch {
    return false;
  }
}

/** 'needs-tap': the share sheet wants a fresh tap (the one that started this has
 *  expired while the file was being made); call again from a click handler. */
export type SaveResult = 'shared' | 'downloaded' | 'cancelled' | 'needs-tap';

export async function saveFile(blob: Blob, name: string): Promise<SaveResult> {
  const file = new File([blob], name, { type: blob.type });
  if (preferShare(file)) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (e) {
      const n = (e as Error).name;
      if (n === 'AbortError') return 'cancelled';
      if (n === 'NotAllowedError') return 'needs-tap';
      // anything else: fall back to a download
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.style.display = 'none';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'downloaded';
}
