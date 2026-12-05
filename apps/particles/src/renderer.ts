import type { DeviceHints } from './adaptive';

export type RendererKind = 'webgpu' | 'webgl';

export interface CameraInput {
  video: HTMLVideoElement;
  /** A new camera frame arrived since the last render. */
  fresh: boolean;
}

export interface FrameInput {
  sim: Float32Array; // packed with packSim
  simCount: number; // particles to simulate and draw
  keep: number; // fraction of the trail buffer kept this frame
  camera: CameraInput | null;
}

export interface Renderer {
  readonly kind: RendererKind;
  /** Particles allocated; simCount never exceeds it. */
  readonly capacity: number;
  /** Called once if the GPU device or GL context is lost (not on destroy()). */
  onLost: ((reason: string) => void) | null;
  resize(widthPx: number, heightPx: number): void;
  render(f: FrameInput): void;
  /** Mean length of the camera motion field, read back from the GPU (for tests). */
  readMotion(): Promise<number>;
  /** Make the device or context go away as if the GPU reset. */
  simulateLoss(): void;
  destroy(): void;
}

/** Given what the GPU can do, how many particles to allocate. */
export type CountChooser = (hints: DeviceHints) => number;
