// The slow-device fallback (ARCHITECTURE §9): decorative effects go before inference rate.
// Quality only steps down, until a reload.
import { create } from 'zustand';

export interface QualityConfig {
  /** From this level there are no speed lines or star bursts. */
  readonly noEffectsLevel: QualityLevel;
}

export type QualityLevel = 0 | 1 | 2;

export const DEFAULT_QUALITY = { noEffectsLevel: 2 } as const satisfies QualityConfig;

export const useQualityStore = create<{ level: QualityLevel }>()(() => ({ level: 0 }));

export function stepQualityDown(): void {
  useQualityStore.setState(({ level }) => ({ level: Math.min(level + 1, 2) as QualityLevel }));
}

/** Whether the decorative effects are still drawn. */
export const useEffectsEnabled = () =>
  useQualityStore((s) => s.level < DEFAULT_QUALITY.noEffectsLevel);
