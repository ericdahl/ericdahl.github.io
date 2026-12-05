// The webcam for stir mode. Frames stay on the device: they go from the <video> element
// straight to a GPU texture and are never drawn to a canvas, stored or sent anywhere.

export class CameraError extends Error {}

export class Camera {
  readonly video: HTMLVideoElement;
  private stream: MediaStream | null = null;
  private newFrame = false;
  private lastTime = -1;
  private frames = 0;

  constructor() {
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.autoplay = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('muted', '');
    v.className = 'camera-feed';
    v.setAttribute('aria-hidden', 'true');
    this.video = v;
  }

  get running(): boolean {
    return !!this.stream;
  }

  /** Frames received since start (for the readout and tests). */
  get frameCount(): number {
    return this.frames;
  }

  /** Must be called from a user gesture (a tap on Stir). */
  async start(): Promise<void> {
    if (this.stream) return;
    if (!window.isSecureContext) throw new CameraError('The camera only works over HTTPS.');
    if (!navigator.mediaDevices?.getUserMedia) throw new CameraError('This browser can’t use the camera here.');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
      });
    } catch (e) {
      throw new CameraError(cameraMessage(e));
    }
    this.stream = stream;
    this.video.srcObject = stream;
    // Keep it in the document (invisible) so iOS keeps decoding frames.
    if (!this.video.isConnected) document.body.append(this.video);
    try {
      await this.video.play();
    } catch {
      // autoplay of a muted inline video is allowed; if play() still rejects, frames usually arrive anyway
    }
    this.watchFrames();
  }

  stop(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.video.remove();
    this.frames = 0;
    this.lastTime = -1;
  }

  /** While the page is hidden, turn the camera off (its light goes out) without losing permission. */
  setPaused(paused: boolean): void {
    this.stream?.getVideoTracks().forEach((t) => (t.enabled = !paused));
  }

  /** True once per new camera frame. */
  takeFrame(): boolean {
    if (!this.stream) return false;
    if (typeof (this.video as { requestVideoFrameCallback?: unknown }).requestVideoFrameCallback !== 'function') {
      const t = this.video.currentTime;
      if (t !== this.lastTime) {
        this.lastTime = t;
        this.frames++;
        return true;
      }
      return false;
    }
    const f = this.newFrame;
    this.newFrame = false;
    return f;
  }

  private watchFrames(): void {
    const v = this.video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
    if (!v.requestVideoFrameCallback) return;
    const stream = this.stream;
    const tick = () => {
      if (this.stream !== stream) return;
      this.newFrame = true;
      this.frames++;
      v.requestVideoFrameCallback!(tick);
    };
    v.requestVideoFrameCallback(tick);
  }
}

export function cameraMessage(e: unknown): string {
  const name = e instanceof Error || (e && typeof e === 'object' && 'name' in e) ? String((e as { name: unknown }).name) : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera access was blocked. Allow the camera for this site in your browser’s settings, then tap Stir again.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found.';
    case 'NotReadableError':
    case 'AbortError':
      return 'The camera is busy or unavailable. Close other apps using it and try again.';
    default:
      return 'The camera couldn’t be started.';
  }
}
