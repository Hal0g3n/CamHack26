import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { clampRange, type Side, type Thresholds } from '../input/webcam/calibration';
import { DEFAULT_TRACKING } from '../input/webcam/config';
import { DEFAULT_SOLO, SOLO_CHOICES, type SoloOptions } from '../engine';

interface Settings {
  mute: boolean;
  volume: number; // 0 to 1
  reducedMotion: boolean | null; // null: follow prefers-reduced-motion
  bestScore: number;
  /** Calibrated head thresholds. Neutral is not saved: each session confirms it again. */
  calibration: Thresholds | null;
  /** The Endless pre-game options, kept for the next run. */
  solo: SoloOptions;
  /** The host's battle royale settings: the same choices as solo, saved separately. */
  battle: SoloOptions;
}

interface SettingsStore extends Settings {
  setMute(mute: boolean): void;
  setVolume(volume: number): void;
  setReducedMotion(reducedMotion: boolean | null): void;
  setCalibration(calibration: Thresholds): void;
  setSolo(change: Partial<SoloOptions>): void;
  setBattle(change: Partial<SoloOptions>): void;
  /** Saves `score` if it beats the best. Returns whether it did. */
  recordScore(score: number): boolean;
}

const DEFAULTS: Settings = {
  mute: false,
  volume: 0.8,
  reducedMotion: null,
  bestScore: 0,
  calibration: null,
  solo: DEFAULT_SOLO,
  battle: DEFAULT_SOLO,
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

function validSolo(stored: unknown): SoloOptions {
  const o = (typeof stored === 'object' && stored !== null ? stored : {}) as Partial<
    Record<keyof SoloOptions, unknown>
  >;
  const pick = <T>(value: unknown, choices: readonly T[], fallback: T): T =>
    choices.includes(value as T) ? (value as T) : fallback;
  return {
    lives: pick(o.lives, SOLO_CHOICES.lives, DEFAULT_SOLO.lives),
    speed: pick(o.speed, ['chill', 'normal', 'fast'] as const, DEFAULT_SOLO.speed),
    directions: pick(o.directions, SOLO_CHOICES.directions, DEFAULT_SOLO.directions),
    unique: typeof o.unique === 'boolean' ? o.unique : DEFAULT_SOLO.unique,
  };
}

/** Keeps each stored value only if it is valid. */
function sanitise(stored: unknown): Settings {
  const s = (typeof stored === 'object' && stored !== null ? stored : {}) as Partial<
    Record<keyof Settings, unknown>
  >;
  const { mute, volume, reducedMotion, bestScore } = s;
  return {
    mute: typeof mute === 'boolean' ? mute : DEFAULTS.mute,
    volume: typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : DEFAULTS.volume,
    reducedMotion: typeof reducedMotion === 'boolean' ? reducedMotion : null,
    bestScore:
      typeof bestScore === 'number' && Number.isInteger(bestScore) && bestScore >= 0
        ? bestScore
        : DEFAULTS.bestScore,
    calibration: validThresholds(s.calibration),
    solo: validSolo(s.solo),
    battle: validSolo(s.battle),
  };
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      ...DEFAULTS,
      setMute: (mute) => set({ mute }),
      setVolume: (volume) => set({ volume }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
      setCalibration: (calibration) => set({ calibration }),
      setSolo: (change) => set(({ solo }) => ({ solo: { ...solo, ...change } })),
      setBattle: (change) => set(({ battle }) => ({ battle: { ...battle, ...change } })),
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
