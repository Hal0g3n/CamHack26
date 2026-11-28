// The One Euro filter: heavier smoothing when still, less lag when moving.
import type { TrackingConfig } from './config';

export interface OneEuroFilter {
  /** `tMs` is the sample's capture time. */
  filter(value: number, tMs: number): number;
  reset(): void;
}

const smoothing = (cutoffHz: number, dtS: number) => 1 / (1 + 1 / (2 * Math.PI * cutoffHz * dtS));

export function createOneEuroFilter({
  minCutoff,
  beta,
  dCutoff,
}: TrackingConfig['oneEuro']): OneEuroFilter {
  let lastMs: number | null = null;
  let smoothed = 0;
  let speed = 0; // smoothed units per second

  return {
    filter(value, tMs) {
      if (lastMs === null) {
        lastMs = tMs;
        smoothed = value;
        speed = 0;
        return smoothed;
      }
      const dtS = (tMs - lastMs) / 1000;
      if (dtS <= 0) return smoothed;
      lastMs = tMs;
      speed += smoothing(dCutoff, dtS) * ((value - smoothed) / dtS - speed);
      smoothed += smoothing(minCutoff + beta * Math.abs(speed), dtS) * (value - smoothed);
      return smoothed;
    },
    reset() {
      lastMs = null;
    },
  };
}
