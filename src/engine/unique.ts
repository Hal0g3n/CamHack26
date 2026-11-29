import { DEFAULT_RULES, DEFAULT_TIMING, type RulesConfig, type TimingConfig } from './config';
import type { Rng } from './rng';
import { DIRECTIONS, type Direction, type MatchState } from './types';

/** Endless unique rounds (GAME_DESIGN §6.1.1). */
export type UniqueKind = 'LAG' | 'LIAR' | 'OFFBEAT' | 'DESYNC';
export const UNIQUE_KINDS: readonly UniqueKind[] = ['LAG', 'LIAR', 'OFFBEAT', 'DESYNC']; // fixed order

export type UniqueRound =
  | { kind: 'LAG' }
  | { kind: 'LIAR'; lie: Direction }
  | { kind: 'OFFBEAT'; pauseMs: number }
  | { kind: 'DESYNC' };

/**
 * Rolls this round's unique round after the AI has committed `aiDirection`. Always draws exactly
 * three numbers (chance, kind, detail), so the stream does not depend on the outcome.
 * `kinds` keeps the order of `UNIQUE_KINDS`; empty means unique rounds are off.
 */
export function rollUniqueRound(
  state: Pick<MatchState, 'mode' | 'resolvedRounds'>,
  kinds: readonly UniqueKind[],
  aiDirection: Direction,
  rng: Rng,
  rules: RulesConfig = DEFAULT_RULES,
  timing: TimingConfig = DEFAULT_TIMING,
  /** The directions in play (Left / right only: two). The lie is one of these. */
  allowed: readonly Direction[] = DIRECTIONS,
): UniqueRound | null {
  const r1 = rng.next();
  const r2 = rng.next();
  const r3 = rng.next();
  if (state.mode !== 'ENDLESS' || kinds.length === 0) return null;
  if (state.resolvedRounds < rules.unique.minResolvedRounds || r1 >= rules.unique.chance) return null;
  const kind = kinds[Math.min(kinds.length - 1, Math.floor(r2 * kinds.length))]!;
  switch (kind) {
    case 'LIAR': {
      const others = allowed.filter((d) => d !== aiDirection);
      return { kind, lie: others[Math.min(others.length - 1, Math.floor(r3 * others.length))]! };
    }
    case 'OFFBEAT': {
      const { offbeatPauseMinMs: min, offbeatPauseMaxMs: max } = timing;
      return { kind, pauseMs: Math.round(min + r3 * (max - min)) };
    }
    default:
      return { kind };
  }
}
