// Pure calibration maths and the state of each held or turning step (ARCHITECTURE §5.4).
import type { Direction, DirectionState } from '../../engine';
import type { TrackingConfig } from './config';
import type { Mat3 } from './pose';

/** Degrees from neutral that count as `n = 1`, per side. */
export interface Thresholds {
  readonly left: number;
  readonly right: number;
  readonly up: number;
  readonly down: number;
}

export type Side = keyof Thresholds;

export const SIDE_OF: Record<Direction, Side> = {
  LEFT: 'left',
  RIGHT: 'right',
  UP: 'up',
  DOWN: 'down',
};

export const clampRange = (side: Side, cfg: TrackingConfig): readonly [number, number] =>
  side === 'left' || side === 'right' ? cfg.yawClampDeg : cfg.pitchClampDeg;

export const defaultThresholds = (cfg: TrackingConfig): Thresholds => ({
  left: cfg.defaultYawDeg,
  right: cfg.defaultYawDeg,
  up: cfg.defaultPitchDeg,
  down: cfg.defaultPitchDeg,
});

/** False when `thresholdFactor × peak` is under the minimum, so the turn must be retried. */
export const isPeakBigEnough = (side: Side, peakDeg: number, cfg: TrackingConfig): boolean =>
  cfg.thresholdFactor * peakDeg >= clampRange(side, cfg)[0];

/** `peaks` are the largest comfortable turns, in degrees. */
export function computeThresholds(peaks: Thresholds, cfg: TrackingConfig): Thresholds {
  const one = (side: Side) => {
    const [min, max] = clampRange(side, cfg);
    return Math.min(Math.max(cfg.thresholdFactor * peaks[side], min), max);
  };
  return { left: one('left'), right: one('right'), up: one('up'), down: one('down') };
}

type Vec3 = [number, number, number];

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normalised = (v: Vec3): Vec3 => {
  const length = Math.hypot(...v) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
};
const columnOf = (r: Mat3, c: 0 | 1 | 2): Vec3 => [r[c]!, r[c + 3]!, r[c + 6]!];

function median(values: number[]): number {
  values.sort((a, b) => a - b);
  const mid = values.length >> 1;
  return values.length % 2 ? values[mid]! : (values[mid - 1]! + values[mid]!) / 2;
}

/** The element-wise median, made a proper rotation again (forward first, then up). */
function medianRotation(rotations: readonly Mat3[]): Mat3 {
  const m = Array.from({ length: 9 }, (_, i) =>
    median(rotations.map((r) => r[i]!)),
  ) as unknown as Mat3;
  const forward = normalised(columnOf(m, 2));
  const rawUp = columnOf(m, 1);
  const along = dot(rawUp, forward);
  const up = normalised([
    rawUp[0] - along * forward[0],
    rawUp[1] - along * forward[1],
    rawUp[2] - along * forward[2],
  ]);
  const right: Vec3 = [
    up[1] * forward[2] - up[2] * forward[1],
    up[2] * forward[0] - up[0] * forward[2],
    up[0] * forward[1] - up[1] * forward[0],
  ];
  return [
    right[0], up[0], forward[0],
    right[1], up[1], forward[1],
    right[2], up[2], forward[2],
  ]; // prettier-ignore
}

/** The neutral rotation, and whether the head was still enough to use it. */
export function neutralFromSamples(
  rotations: readonly Mat3[],
  cfg: TrackingConfig,
): { neutral: Mat3; steady: boolean } {
  const neutral = medianRotation(rotations);
  const centre = columnOf(neutral, 2);
  const minCos = Math.cos((cfg.neutralSpreadMaxDeg * Math.PI) / 180);
  const near = rotations.filter((r) => dot(columnOf(r, 2), centre) >= minCos).length;
  return { neutral, steady: near >= cfg.neutralSpreadFraction * rotations.length };
}

export type NeutralHoldResult =
  | { kind: 'HOLDING'; progress: number }
  | { kind: 'UNSTEADY' } // the hold starts again
  | { kind: 'DONE'; neutral: Mat3 };

export function createNeutralHold(cfg: TrackingConfig) {
  let held: Mat3[] = [];
  let firstMs = 0;
  let lastMs = 0;

  return {
    /** `rotation` is read only when `tracked`, and is copied. */
    step(frame: { tMs: number; tracked: boolean; rotation: Mat3 }): NeutralHoldResult {
      if (held.length && frame.tMs - lastMs > cfg.neutralGapMs) held = [];
      if (frame.tracked) {
        if (!held.length) firstMs = frame.tMs;
        lastMs = frame.tMs;
        held.push([...frame.rotation]);
      }
      const heldMs = held.length ? lastMs - firstMs : 0;
      if (heldMs < cfg.neutralHoldMs) {
        return { kind: 'HOLDING', progress: heldMs / cfg.neutralHoldMs };
      }
      const { neutral, steady } = neutralFromSamples(held, cfg);
      held = [];
      return steady ? { kind: 'DONE', neutral } : { kind: 'UNSTEADY' };
    },
  };
}

/**
 * One calibration turn. It starts once the head, having been inside `turnStartDeg`, goes past it,
 * and ends when the head is back under `turnReturnFraction` of the peak.
 */
export function createTurnCapture(cfg: TrackingConfig) {
  let armed = false; // seen inside the start angle, so a head still returning does not count
  let started = false;
  let peak = 0;

  return {
    /** `angleDeg` is the angle towards the asked direction, for tracked frames only. */
    step(angleDeg: number): { done: boolean; peakDeg: number } {
      if (angleDeg <= cfg.turnStartDeg) armed = true;
      else if (armed) started = true;
      peak = Math.max(peak, angleDeg);
      const done = started && angleDeg < peak * cfg.turnReturnFraction;
      return { done, peakDeg: peak };
    },
    /** The largest angle seen, for forcing the turn to finish. */
    peakDeg: () => peak,
  };
}

/** Passes after `testHoldStillMs` of continuous tracked `NEUTRAL`. */
export function createHoldStill(cfg: TrackingConfig) {
  let sinceMs: number | null = null;
  let lastMs = 0;

  return {
    step(frame: { tMs: number; tracked: boolean; state: DirectionState }): number {
      if (sinceMs !== null && frame.tMs - lastMs > cfg.neutralGapMs) sinceMs = null;
      if (frame.tracked) {
        if (frame.state !== 'NEUTRAL') sinceMs = null;
        else sinceMs ??= frame.tMs;
        lastMs = frame.tMs;
      }
      return sinceMs === null ? 0 : Math.min((lastMs - sinceMs) / cfg.testHoldStillMs, 1);
    },
  };
}
