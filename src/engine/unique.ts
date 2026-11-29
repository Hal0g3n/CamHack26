import { DEFAULT_RULES, DEFAULT_TIMING, type RulesConfig, type TimingConfig } from './config';
import { createRng, type Rng } from './rng';
import { DIRECTIONS, type Direction, type MatchState } from './types';

/** Endless unique rounds (GAME_DESIGN §6.1.1). */
export type UniqueKind = 'LAG' | 'LIAR' | 'OFFBEAT' | 'DESYNC';
export const UNIQUE_KINDS: readonly UniqueKind[] = ['LAG', 'LIAR', 'OFFBEAT', 'DESYNC']; // fixed order

export type UniqueRound =
  | { kind: 'LAG' }
  | { kind: 'LIAR'; lie: Direction }
  | { kind: 'OFFBEAT'; pauseMs: number }
  | { kind: 'DESYNC' };

/** A separate stream for the unique round's position in each batch. */
const SLOT_STREAM = 0x85ebca6b;

/**
 * The position (from 0) of the unique round in `batch` (from 1). It is never the first round. It
 * depends only on the seed and the batch, so a pause or a replayed void cannot move it.
 */
export function uniqueSlot(seed: number, batch: number, rules: RulesConfig = DEFAULT_RULES): number {
  const r = createRng(((seed ^ SLOT_STREAM) + batch) >>> 0).next();
  return 1 + Math.floor(r * (rules.batchSize - 1));
}

/**
 * This round's unique round, if it is at `slot` in its batch, after the AI has committed
 * `aiDirection`. Always draws exactly two numbers (kind, detail), so the stream does not depend on
 * the outcome. `kinds` keeps the order of `UNIQUE_KINDS`; empty means unique rounds are off.
 */
export function rollUniqueRound(
  state: Pick<MatchState, 'mode' | 'resolvedRounds'>,
  kinds: readonly UniqueKind[],
  aiDirection: Direction,
  rng: Rng,
  slot: number,
  rules: RulesConfig = DEFAULT_RULES,
  timing: TimingConfig = DEFAULT_TIMING,
  /** The directions in play (Left / right only: two). The lie is one of these. */
  allowed: readonly Direction[] = DIRECTIONS,
): UniqueRound | null {
  const r1 = rng.next();
  const r2 = rng.next();
  if (state.mode !== 'ENDLESS' || kinds.length === 0) return null;
  if (state.resolvedRounds % rules.batchSize !== slot) return null;
  const kind = kinds[Math.min(kinds.length - 1, Math.floor(r1 * kinds.length))]!;
  switch (kind) {
    case 'LIAR': {
      const others = allowed.filter((d) => d !== aiDirection);
      return { kind, lie: others[Math.min(others.length - 1, Math.floor(r2 * others.length))]! };
    }
    case 'OFFBEAT': {
      const { offbeatPauseMinMs: min, offbeatPauseMaxMs: max } = timing;
      return { kind, pauseMs: Math.round(min + r2 * (max - min)) };
    }
    default:
      return { kind };
  }
}
