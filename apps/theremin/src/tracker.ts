// Camera and hand tracking. MediaPipe's JS is bundled but only loaded when the camera is
// first used; its WASM and the hand model come from their CDNs at the same version.
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import type { Point } from './gestures';

export const WASM_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${__MEDIAPIPE_VERSION__}/wasm`;
export const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export class TrackerError extends Error {
  constructor(
    message: string,
    public readonly kind: 'unsupported' | 'denied' | 'nocamera' | 'busy' | 'model',
  ) {
    super(message);
  }
}

/** Opens the front camera. Must be called from a user gesture on iOS. */
export async function openCamera(video: HTMLVideoElement): Promise<MediaStream> {
  if (!window.isSecureContext) throw new TrackerError('The camera only works over HTTPS.', 'unsupported');
  if (!navigator.mediaDevices?.getUserMedia) throw new TrackerError("This browser can't use a camera here.", 'unsupported');
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
    });
  } catch (e) {
    const name = (e as DOMException)?.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') throw new TrackerError('Camera access was blocked.', 'denied');
    if (name === 'NotFoundError' || name === 'OverconstrainedError') throw new TrackerError('No camera was found.', 'nocamera');
    if (name === 'NotReadableError' || name === 'AbortError') throw new TrackerError('The camera is in use by another app.', 'busy');
    throw new TrackerError(`The camera didn't start (${name || e}).`, 'unsupported');
  }
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  await video.play().catch(() => {});
  if (video.readyState < 2) {
    await new Promise<void>((resolve) => video.addEventListener('loadeddata', () => resolve(), { once: true }));
  }
  return stream;
}

export function stopCamera(video: HTMLVideoElement): void {
  const stream = video.srcObject as MediaStream | null;
  stream?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
}

let landmarker: Promise<HandLandmarker> | null = null;

async function create(): Promise<HandLandmarker> {
  const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
  const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
  const options = (delegate: 'GPU' | 'CPU') => ({
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: 'VIDEO' as const,
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  try {
    return await HandLandmarker.createFromOptions(fileset, options('GPU'));
  } catch {
    return await HandLandmarker.createFromOptions(fileset, options('CPU'));
  }
}

/** Loads the hand tracker once; later calls get the same one. */
export function loadLandmarker(): Promise<HandLandmarker> {
  landmarker ??= create().catch((e) => {
    landmarker = null;
    throw new TrackerError(`Couldn't load the hand tracker. It downloads about 12 MB the first time, so it needs a connection. (${(e as Error)?.message ?? e})`, 'model');
  });
  return landmarker;
}

export interface Hand {
  landmarks: Point[];
}

/** Runs the tracker on the video's current frame, if it's a new one. */
export class HandTracker {
  private lastVideoTime = -1;
  private lastTs = 0;
  hands: Hand[] = [];
  /** performance.now() of the last frame that was actually analysed. */
  updatedAt = 0;

  constructor(
    private readonly lm: HandLandmarker,
    private readonly video: HTMLVideoElement,
  ) {}

  /** Returns true when there's a fresh result. */
  update(now: number): boolean {
    const v = this.video;
    if (v.readyState < 2 || !v.videoWidth || v.currentTime === this.lastVideoTime) return false;
    this.lastVideoTime = v.currentTime;
    const ts = Math.max(now, this.lastTs + 1); // MediaPipe needs strictly increasing timestamps
    this.lastTs = ts;
    const result = this.lm.detectForVideo(v, ts);
    this.hands = result.landmarks.map((l) => ({ landmarks: l }));
    this.updatedAt = now;
    return true;
  }
}
