import { DEFAULT_RULES, predictorWeight, type RulesConfig } from './config';
import type { Rng } from './rng';
import { DIRECTIONS, type Direction, type RoundOutcome, type RoundReading } from './types';

export type DirectionDistribution = Record<Direction, number>;

// Prediction shape from GAME_DESIGN §6.1.
const MARKOV_MIN_OBSERVATIONS = 2;
const FREQUENCY_WINDOW = 10;
const UNIFORM: DirectionDistribution = { UP: 0.25, DOWN: 0.25, LEFT: 0.25, RIGHT: 0.25 };

/** Add-one smoothed share of each direction. */
function smoothed(observed: readonly Direction[]): DirectionDistribution {
  const share = (d: Direction) =>
    (observed.filter((o) => o === d).length + 1) / (observed.length + DIRECTIONS.length);
  return { UP: share('UP'), DOWN: share('DOWN'), LEFT: share('LEFT'), RIGHT: share('RIGHT') };
}

export function predictDodge(history: readonly Direction[]): DirectionDistribution | null {
  if (history.length === 0) return null;

  if (history.length >= 2) {
    const a = history[history.length - 2];
    const b = history[history.length - 1];
    const followers = history.filter(
      (_, i) => i >= 2 && history[i - 2] === a && history[i - 1] === b,
    );
    if (followers.length >= MARKOV_MIN_OBSERVATIONS) return smoothed(followers);
  }

  return smoothed(history.slice(-FREQUENCY_WINDOW));
}

/**
 * Always draws exactly two numbers, so the RNG stream does not depend on the history.
 * `allowed` narrows the choice (Endless "left / right only"): the distribution is cut to those
 * directions and scaled back to 1. With all four, the result is the same as before.
 */
export function aiChoose(
  history: readonly Direction[],
  dodges: number,
  rng: Rng,
  rules: RulesConfig = DEFAULT_RULES,
  allowed: readonly Direction[] = DIRECTIONS,
): Direction {
  const r1 = rng.next();
  const r2 = rng.next();
  const prediction = r1 < predictorWeight(dodges, rules) ? predictDodge(history) : null;
  const distribution = prediction ?? UNIFORM;
  const order = DIRECTIONS.filter((d) => allowed.includes(d));
  // With all four, no scaling at all, so the old results stay bit-for-bit (TEST_VECTORS).
  const total = order.length === DIRECTIONS.length ? 1 : order.reduce((sum, d) => sum + distribution[d], 0);
  let cumulative = 0;
  for (const direction of order) {
    cumulative += distribution[direction] / total;
    if (r2 < cumulative) return direction;
  }
  return order[order.length - 1] ?? 'RIGHT'; // only reachable through floating-point rounding
}

export function appendDodge(
  history: readonly Direction[],
  outcome: RoundOutcome,
  playerReading: RoundReading | null,
): Direction[] {
  if (outcome.kind === 'VOID' || playerReading?.kind !== 'DIRECTION') return [...history];
  return [...history, playerReading.direction];
}
