import type { Landmarks } from './geometry';

/**
 * MediaPipe PoseLandmarker (lite model) in VIDEO mode. The library is bundled from npm; its WASM
 * runtime comes from jsDelivr at the same version and the model from Google's model bucket, both
 * fetched the first time the camera starts and then served from the browser cache.
 */

export const MP_VERSION = '1.3.0';
export const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
export const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export interface PoseDetector {
  /** Landmarks of the most prominent person in the frame, or null. */
  detect(video: HTMLVideoElement, t: number): Landmarks | null;
  delegate: 'GPU' | 'CPU';
}

let loading: Promise<PoseDetector> | null = null;

export function loadPose(): Promise<PoseDetector> {
  loading ??= create().catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}

async function create(): Promise<PoseDetector> {
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  const make = (delegate: 'GPU' | 'CPU') =>
    PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  let delegate: 'GPU' | 'CPU' = 'GPU';
  let lm: Awaited<ReturnType<typeof make>>;
  try {
    lm = await make('GPU');
  } catch {
    // no WebGL2 (or a GPU the runtime won't use): the CPU path is slower but works everywhere
    delegate = 'CPU';
    lm = await make('CPU');
  }
  let last = -1;
  return {
    delegate,
    detect(video, t) {
      // timestamps must strictly increase
      const ts = Math.max(t, last + 1);
      last = ts;
      const res = lm.detectForVideo(video, ts);
      return res.landmarks[0] ?? null;
    },
  };
}
