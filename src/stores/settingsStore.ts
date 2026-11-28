import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { clampRange, type Side, type Thresholds } from '../input/webcam/calibration';
import { DEFAULT_TRACKING } from '../input/webcam/config';

interface Settings {
  mute: boolean;
  volume: number; // 0 to 1
  reducedMotion: boolean | null; // null: follow prefers-reduced-motion
  arBackdrop: boolean;
  bestScore: number;
  /** Calibrated head thresholds. Neutral is not saved: each session confirms it again. */
  calibration: Thresholds | null;
}

interface SettingsStore extends Settings {
  setMute(mute: boolean): void;
  setVolume(volume: number): void;
  setReducedMotion(reducedMotion: boolean | null): void;
  setArBackdrop(arBackdrop: boolean): void;
  setCalibration(calibration: Thresholds): void;
  /** Saves `score` if it beats the best. Returns whether it did. */
  recordScore(score: number): boolean;
}

const DEFAULTS: Settings = {
  mute: false,
  volume: 0.8,
  reducedMotion: null,
  arBackdrop: false,
  bestScore: 0,
  calibration: null,
};
const VERSION = 1;

function validThresholds(stored: unknown): Thresholds | null {
  if (typeof stored !== 'object' || stored === null) return null;
  const t = stored as Partial<Record<Side, unknown>>;
  const valid = (side: Side) => {
    const value = t[side];
    const [min, max] = clampRange(side, DEFAULT_TRACKING);
    return typeof value === 'number' && value >= min && value <= max ? value : null;
  };
  const [left, right, up, down] = [valid('left'), valid('right'), valid('up'), valid('down')];
  return left === null || right === null || up === null || down === null
    ? null
    : { left, right, up, down };
}

/** Keeps each stored value only if it is valid. */
function sanitise(stored: unknown): Settings {
  const s = (typeof stored === 'object' && stored !== null ? stored : {}) as Partial<
    Record<keyof Settings, unknown>
  >;
  const { mute, volume, reducedMotion, arBackdrop, bestScore } = s;
  return {
    mute: typeof mute === 'boolean' ? mute : DEFAULTS.mute,
    volume: typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : DEFAULTS.volume,
    reducedMotion: typeof reducedMotion === 'boolean' ? reducedMotion : null,
    arBackdrop: typeof arBackdrop === 'boolean' ? arBackdrop : DEFAULTS.arBackdrop,
    bestScore:
      typeof bestScore === 'number' && Number.isInteger(bestScore) && bestScore >= 0
        ? bestScore
        : DEFAULTS.bestScore,
    calibration: validThresholds(s.calibration),
  };
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      ...DEFAULTS,
      setMute: (mute) => set({ mute }),
      setVolume: (volume) => set({ volume }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
      setArBackdrop: (arBackdrop) => set({ arBackdrop }),
      setCalibration: (calibration) => set({ calibration }),
      recordScore(score) {
        if (score <= get().bestScore) return false;
        set({ bestScore: score });
        return true;
      },
    }),
    {
      name: 'lookaway.settings',
      version: VERSION,
      migrate: () => DEFAULTS, // data from another version is discarded
      merge: (stored, current) => ({ ...current, ...sanitise(stored) }),
    },
  ),
);
