// Out-of-sync rounds for Endless (docs/GAME_DESIGN.md §6.1.2). Pure: no DOM, clock or Math.random.
import { DEFAULT_CHAOS, type ChaosConfig, type TimingConfig } from './config';
import type { Rng } from './rng';
import type { Direction } from './types';

export type ChaosKind = 'LAG' | 'LIAR' | 'OFFBEAT' | 'DESYNC';
export const CHAOS_KINDS: readonly ChaosKind[] = ['LAG', 'LIAR', 'OFFBEAT', 'DESYNC']; // fixed order

export type ChaosRound =
  | { kind: 'LAG'; lagMs: number }
  /**
   * `shout` is called out on the second CHAM. It is drawn without looking at the AI's direction,
   * so it says nothing about it (fair AI): it is right only by chance.
   */
  | { kind: 'LIAR'; shout: Direction }
  | { kind: 'OFFBEAT'; extraMs: number }
  | { kind: 'DESYNC'; audioDelayMs: number };

/**
 * Decides whether the round about to be scheduled is out of sync. It uses its own RNG, so the AI's
 * stream is unchanged, and always draws exactly three numbers, so later rounds do not depend on
 * earlier outcomes. It never reads the AI's choice.
 */
export function rollChaos(
  rng: Rng,
  resolvedRounds: number,
  allowed: readonly Direction[],
  beatMs: number,
  config: ChaosConfig = DEFAULT_CHAOS,
): ChaosRound | null {
  const r1 = rng.next();
  const r2 = rng.next();
  const r3 = rng.next();
  if (resolvedRounds < config.afterRounds || r1 >= config.chance) return null;
  const kind = CHAOS_KINDS[Math.min(CHAOS_KINDS.length - 1, Math.floor(r2 * CHAOS_KINDS.length))]!;
  switch (kind) {
    case 'LAG':
      return { kind, lagMs: config.lagMs };
    case 'LIAR': {
      const shout = allowed[Math.min(allowed.length - 1, Math.floor(r3 * allowed.length))];
      return shout ? { kind, shout } : null;
    }
    case 'OFFBEAT':
      return {
        kind,
        extraMs: Math.round(config.offbeatMinMs + r3 * (config.offbeatMaxMs - config.offbeatMinMs)),
      };
    case 'DESYNC':
      return { kind, audioDelayMs: Math.round(beatMs * config.desyncBeatShare) };
  }
}

/** The round's timing with the out-of-sync changes. Judging (grace, window, drain) never changes. */
export function chaosTiming(timing: TimingConfig, chaos: ChaosRound | null): TimingConfig {
  if (chaos?.kind === 'OFFBEAT') return { ...timing, lastGapExtraMs: chaos.extraMs };
  if (chaos?.kind === 'DESYNC') return { ...timing, audioDelayMs: chaos.audioDelayMs };
  return timing;
}
