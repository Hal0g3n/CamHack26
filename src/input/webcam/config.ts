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
  readonly driftMaxDeg: number;
  readonly oneEuro: {
    readonly minCutoff: number;
    readonly beta: number;
    readonly dCutoff: number;
  };
  readonly captureGate: {
    readonly maxYawDeg: number;
    readonly maxPitchDeg: number;
    readonly maxRollDeg: number;
    readonly minEyeDistancePx: number;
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
  driftMaxDeg: 5,
  oneEuro: { minCutoff: 1.0, beta: 0.05, dCutoff: 1.0 },
  captureGate: {
    maxYawDeg: 8,
    maxPitchDeg: 8,
    maxRollDeg: 12,
    minEyeDistancePx: 90,
    minMeanLuma: 60,
    maxCentreOffset: 0.15,
  },
  captureCountMs: 700,
  testHoldStillMs: 5000,
} as const satisfies TrackingConfig;
