// Webcam capture (ARCHITECTURE §5.5). Everything here stays on the device.
import type { FaceLandmarkerResult, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { DEFAULT_TRACKING } from '../input/webcam/config';
import { matrixToRotation, poseFromRotation } from '../input/webcam/pose';
import { detectFrame, type LoadedFaceLandmarker } from '../vision/faceLandmarker';
import {
  NOSE_OFFSET_LIMIT,
  applyMatrix,
  eyeAlignTransform,
  fitFaceTransform,
  type Point,
} from './align';
import { captureHint, framingHint, type GateInput } from './captureGate';
import { CANONICAL_SIZE, composeCanonical, createCanvas, createFaceAsset } from './compose';
import type { FaceAsset, FaceSource } from './FaceSource';
import { orderOvalLoop } from './oval';

const NOSE_TIP = 1;
const LUMA_SAMPLE_SIZE = 24;

type Connections = LoadedFaceLandmarker['connections'];

function pixel(
  landmarks: readonly NormalizedLandmark[],
  index: number,
  width: number,
  height: number,
): Point {
  const p = landmarks[index];
  if (!p) throw new Error(`Missing face landmark ${index}`);
  return { x: p.x * width, y: p.y * height };
}

function eyeCentres(
  landmarks: readonly NormalizedLandmark[],
  connections: Connections,
  width: number,
  height: number,
): [Point, Point] {
  const centre = (edges: readonly { start: number }[]): Point => {
    const points = edges.map((e) => pixel(landmarks, e.start, width, height));
    return {
      x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
      y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
    };
  };
  return [
    centre(connections.FACE_LANDMARKS_LEFT_EYE),
    centre(connections.FACE_LANDMARKS_RIGHT_EYE),
  ];
}

/** Mean brightness (0–255) of the middle of the face. */
function createLumaMeter() {
  const { ctx } = createCanvas(LUMA_SAMPLE_SIZE);
  return (frame: CanvasImageSource, centre: Point, halfSize: number): number => {
    ctx.clearRect(0, 0, LUMA_SAMPLE_SIZE, LUMA_SAMPLE_SIZE);
    ctx.drawImage(
      frame,
      centre.x - halfSize,
      centre.y - halfSize,
      halfSize * 2,
      halfSize * 2,
      0,
      0,
      LUMA_SAMPLE_SIZE,
      LUMA_SAMPLE_SIZE,
    );
    const { data } = ctx.getImageData(0, 0, LUMA_SAMPLE_SIZE, LUMA_SAMPLE_SIZE);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum += 0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!;
    }
    return sum / (data.length / 4);
  };
}

export interface CameraFaceSource extends FaceSource {
  /** The hint for a viewfinder frame, or `null` when capture is allowed. */
  checkFrame(tMs: number): string | null;
  /** As `checkFrame`, without the head angle limits. */
  checkFraming(tMs: number): string | null;
  capture(): Promise<FaceAsset & { offCentre: boolean }>;
}

export function createCameraFaceSource(
  video: HTMLVideoElement,
  { landmarker, connections }: LoadedFaceLandmarker,
): CameraFaceSource {
  const meanLuma = createLumaMeter();

  const gateInput = (
    result: FaceLandmarkerResult,
    frame: CanvasImageSource,
    width: number,
    height: number,
  ): GateInput | null => {
    const landmarks = result.faceLandmarks[0];
    const matrix = result.facialTransformationMatrixes[0];
    if (!landmarks || !matrix) return null;
    const [a, b] = eyeCentres(landmarks, connections, width, height);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const eyeDistancePx = Math.hypot(a.x - b.x, a.y - b.y);
    return {
      pose: poseFromRotation(matrixToRotation(matrix.data)),
      centre: { x: mid.x / width, y: mid.y / height },
      eyeDistancePx,
      // A square from just above the eyes to about the mouth.
      meanLuma: meanLuma(frame, { x: mid.x, y: mid.y + eyeDistancePx * 0.4 }, eyeDistancePx * 0.7),
    };
  };

  const check = (tMs: number, hint: typeof captureHint) => {
    const { videoWidth: width, videoHeight: height } = video;
    if (!width) return 'Starting the camera…';
    const result = detectFrame(landmarker, video, tMs);
    return hint(gateInput(result, video, width, height), DEFAULT_TRACKING.captureGate);
  };

  return {
    checkFrame: (tMs) => check(tMs, captureHint),
    checkFraming: (tMs) => check(tMs, framingHint),
    async capture() {
      // Snapshot the unmirrored frame and find landmarks on exactly that image.
      const { videoWidth: width, videoHeight: height } = video;
      const snapshot = createCanvas(width, height);
      snapshot.ctx.drawImage(video, 0, 0, width, height);
      try {
        const result = detectFrame(landmarker, snapshot.canvas, performance.now());
        const landmarks = result.faceLandmarks[0];
        const hint = captureHint(
          gateInput(result, snapshot.canvas, width, height),
          DEFAULT_TRACKING.captureGate,
        );
        if (hint || !landmarks) throw new CaptureRejected(hint ?? 'No face found.');

        const ovalPx = orderOvalLoop(connections.FACE_LANDMARKS_FACE_OVAL).map((i) =>
          pixel(landmarks, i, width, height),
        );
        const [a, b] = eyeCentres(landmarks, connections, width, height);
        const transform = fitFaceTransform(
          eyeAlignTransform(a, b, CANONICAL_SIZE),
          ovalPx,
          { width, height },
          CANONICAL_SIZE,
        );
        const oval = ovalPx.map((p): [number, number] => {
          const q = applyMatrix(transform, p);
          return [q.x / CANONICAL_SIZE, q.y / CANONICAL_SIZE];
        });
        const nose = applyMatrix(transform, pixel(landmarks, NOSE_TIP, width, height));
        const { canvas, skinColour } = composeCanonical(snapshot.canvas, transform, oval);
        return {
          ...createFaceAsset(canvas, skinColour),
          offCentre: Math.abs(nose.x / CANONICAL_SIZE - 0.5) > NOSE_OFFSET_LIMIT,
        };
      } finally {
        snapshot.canvas.width = 0; // the raw frame is not kept
      }
    },
  };
}

/** The snapshot itself failed the gate. */
export class CaptureRejected extends Error {}
