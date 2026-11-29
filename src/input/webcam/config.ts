/** Classifier, smoothing, calibration and capture numbers (ARCHITECTURE §7.2). */
export interface TrackingConfig {
  readonly cameraLatencyMs: number;
  readonly enter: number;
  readonly exit: number;
  readonly defaultYawDeg: number;
  readonly defaultPitchDeg: number;
  readonly yawClampDeg: readonly [number, number];
  readonly pitchClampDeg: readonly [number, number];
  readonly thresholdFactor: number;
  readonly neutralHoldMs: number;
  readonly neutralSpreadMaxDeg: number;
  /** Share of the held frames that must be within `neutralSpreadMaxDeg` of the median. */
  readonly neutralSpreadFraction: number;
  /** A face lost for longer than this restarts a neutral or hold-still hold. */
  readonly neutralGapMs: number;
  /** A calibration turn starts past this angle. */
  readonly turnStartDeg: number;
  /** A calibration turn ends when the head is back under this share of its peak. */
  readonly turnReturnFraction: number;
  readonly driftMaxDeg: number;
  readonly driftMaxDegPerS: number;
  /** `NO_FACE` after this long without a tracked frame. */
  readonly noFaceMs: number;
  /** `LOW_FPS` when the rate over this window is under `minFps`. */
  readonly fpsWindowMs: number;
  readonly minFps: number;
  readonly oneEuro: {
    readonly minCutoff: number;
    readonly beta: number;
    readonly dCutoff: number;
  };
  /** MediaPipe's minimum scores (its default is 0.5). Lower keeps hold of a turning face. */
  readonly confidence: {
    readonly detection: number;
    readonly presence: number;
    readonly tracking: number;
  };
  readonly captureGate: {
    readonly maxYawDeg: number;
    readonly maxPitchDeg: number;
    readonly maxRollDeg: number;
    /** For the face photo. */
    readonly minEyeDistancePx: number;
    /** Calibration framing: min and max, so players sit far enough back to flick in view. */
    readonly framingEyeDistancePx: readonly [number, number];
    readonly minMeanLuma: number;
    /** Largest offset of the eye midpoint from the frame centre, per axis, as a frame fraction. */
    readonly maxCentreOffset: number;
  };
  /** Length of each count in the 3-2-1 snap. */
  readonly captureCountMs: number;
  readonly testHoldStillMs: number;
}

export const DEFAULT_TRACKING = {
  cameraLatencyMs: 60,
  enter: 1.0,
  exit: 0.6,
  defaultYawDeg: 18,
  defaultPitchDeg: 12,
  yawClampDeg: [12, 30],
  pitchClampDeg: [8, 22],
  thresholdFactor: 0.6,
  neutralHoldMs: 1500,
  neutralSpreadMaxDeg: 2,
  neutralSpreadFraction: 0.95,
  neutralGapMs: 150,
  turnStartDeg: 5,
  turnReturnFraction: 0.5,
  driftMaxDeg: 5,
  driftMaxDegPerS: 0.5,
  noFaceMs: 500,
  fpsWindowMs: 2000,
  minFps: 24,
  oneEuro: { minCutoff: 1.0, beta: 0.05, dCutoff: 4.0 },
  confidence: { detection: 0.3, presence: 0.3, tracking: 0.3 },
  captureGate: {
    maxYawDeg: 8,
    maxPitchDeg: 8,
    maxRollDeg: 12,
    minEyeDistancePx: 90,
    framingEyeDistancePx: [55, 100],
    minMeanLuma: 60,
    maxCentreOffset: 0.15,
  },
  captureCountMs: 700,
  testHoldStillMs: 5000,
} as const satisfies TrackingConfig;
