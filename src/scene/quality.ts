// The slow-device fallback (ARCHITECTURE §9): pixel ratio and effects go before inference rate.
// Quality only steps down, until a reload.
import { create } from 'zustand';

export interface QualityConfig {
  readonly windowMs: number;
  readonly slowP95Ms: number; // a window with a higher p95 frame time is slow
  readonly slowWindows: number; // slow windows in a row before one step down
  readonly warmUpMs: number; // ignored after a 3D view appears
  readonly maxGapMs: number; // a longer frame is a pause (such as a hidden tab), not a slow one
  /** The device pixel ratio cap at each level. */
  readonly maxPixelRatio: readonly [number, number, number];
  /** From this level there are no particles, speed lines, star bursts or camera shake. */
  readonly noEffectsLevel: QualityLevel;
}

export type QualityLevel = 0 | 1 | 2;

export const DEFAULT_QUALITY = {
  windowMs: 2000,
  slowP95Ms: 22,
  slowWindows: 2,
  warmUpMs: 3000,
  maxGapMs: 250,
  maxPixelRatio: [2, 1, 1],
  noEffectsLevel: 2,
} as const satisfies QualityConfig;

const MAX_SAMPLES = 1024; // more than any display draws in one window

/** Fed every frame time. Returns `true` when quality should step down. Allocates nothing per frame. */
export function createFrameMonitor(cfg: QualityConfig = DEFAULT_QUALITY) {
  const samples = new Float32Array(MAX_SAMPLES);
  let count = 0;
  let warmUpMs = 0;
  let windowMs = 0;
  let slow = 0;
  return (frameMs: number): boolean => {
    if (frameMs > cfg.maxGapMs) return false;
    if (warmUpMs < cfg.warmUpMs) {
      warmUpMs += frameMs;
      return false;
    }
    if (count < MAX_SAMPLES) samples[count++] = frameMs;
    windowMs += frameMs;
    if (windowMs < cfg.windowMs) return false;
    const p95 = samples.subarray(0, count).sort()[Math.ceil(count * 0.95) - 1]!;
    count = 0;
    windowMs = 0;
    slow = p95 > cfg.slowP95Ms ? slow + 1 : 0;
    if (slow < cfg.slowWindows) return false;
    slow = 0;
    return true;
  };
}

export const useQualityStore = create<{ level: QualityLevel }>()(() => ({ level: 0 }));

export function stepQualityDown(): void {
  useQualityStore.setState(({ level }) => ({ level: Math.min(level + 1, 2) as QualityLevel }));
}

/** Whether the decorative effects are still drawn. */
export const useEffectsEnabled = () =>
  useQualityStore((s) => s.level < DEFAULT_QUALITY.noEffectsLevel);
