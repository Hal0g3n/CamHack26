import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface Settings {
  mute: boolean;
  volume: number; // 0 to 1
  reducedMotion: boolean | null; // null: follow prefers-reduced-motion
  bestScore: number;
}

interface SettingsStore extends Settings {
  setMute(mute: boolean): void;
  setVolume(volume: number): void;
  setReducedMotion(reducedMotion: boolean | null): void;
  /** Saves `score` if it beats the best. Returns whether it did. */
  recordScore(score: number): boolean;
}

const DEFAULTS: Settings = { mute: false, volume: 0.8, reducedMotion: null, bestScore: 0 };
const VERSION = 1;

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
  };
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      ...DEFAULTS,
      setMute: (mute) => set({ mute }),
      setVolume: (volume) => set({ volume }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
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
