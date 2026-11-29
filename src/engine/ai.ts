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

/** Always draws exactly two numbers, so the RNG stream does not depend on the history. */
export function aiChoose(
  history: readonly Direction[],
  dodges: number,
  rng: Rng,
  rules: RulesConfig = DEFAULT_RULES,
): Direction {
  const r1 = rng.next();
  const r2 = rng.next();
  const prediction = r1 < predictorWeight(dodges, rules) ? predictDodge(history) : null;
  const distribution = prediction ?? UNIFORM;
  let cumulative = 0;
  for (const direction of DIRECTIONS) {
    cumulative += distribution[direction];
    if (r2 < cumulative) return direction;
  }
  return 'RIGHT'; // only reachable through floating-point rounding
}

export function appendDodge(
  history: readonly Direction[],
  outcome: RoundOutcome,
  playerReading: RoundReading | null,
): Direction[] {
  if (outcome.kind === 'VOID' || playerReading?.kind !== 'DIRECTION') return [...history];
  return [...history, playerReading.direction];
}
