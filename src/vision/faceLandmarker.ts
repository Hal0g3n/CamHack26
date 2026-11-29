// Lazy MediaPipe loader. All assets are served by this app.
import type { FaceLandmarker, FaceLandmarkerResult, ImageSource } from '@mediapipe/tasks-vision';
import { DEFAULT_TRACKING } from '../input/webcam/config';

export interface LoadedFaceLandmarker {
  landmarker: FaceLandmarker;
  /** The class, for its landmark connection lists. */
  connections: typeof FaceLandmarker;
}

/** The start of the model's SHA-256 (public/mediapipe/README.md). Change it with the file. */
const MODEL_VERSION = '64184e22';

let loading: Promise<LoadedFaceLandmarker> | null = null;

async function create(): Promise<LoadedFaceLandmarker> {
  const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
  const base = `${import.meta.env.BASE_URL}mediapipe`;
  const fileset = await FilesetResolver.forVisionTasks(`${base}/wasm/${__MEDIAPIPE_VERSION__}`);
  const build = (delegate: 'GPU' | 'CPU') =>
    FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: `${base}/face_landmarker.task?v=${MODEL_VERSION}`, delegate },
      runningMode: 'VIDEO',
      numFaces: 1,
      minFaceDetectionConfidence: DEFAULT_TRACKING.confidence.detection,
      minFacePresenceConfidence: DEFAULT_TRACKING.confidence.presence,
      minTrackingConfidence: DEFAULT_TRACKING.confidence.tracking,
      outputFacialTransformationMatrixes: true,
    });
  const landmarker = await build('GPU').catch((error: unknown) => {
    console.warn('GPU delegate failed; using the CPU', error);
    return build('CPU');
  });
  return { landmarker, connections: FaceLandmarker };
}

/** Shared and loaded on first use. A failed load can be retried. */
export function loadFaceLandmarker(): Promise<LoadedFaceLandmarker> {
  loading ??= create().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

let lastTimestamp = 0;

/** `detectForVideo` with the strictly increasing timestamps it requires. */
export function detectFrame(
  landmarker: FaceLandmarker,
  source: ImageSource,
  tMs: number,
): FaceLandmarkerResult {
  lastTimestamp = Math.max(tMs, lastTimestamp + 1);
  return landmarker.detectForVideo(source, lastTimestamp);
}
