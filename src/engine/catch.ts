// Who is caught by the finger. Solo, Versus (`resolveRound`) and battle royale
// (`resolveBattleRound`) share it.
import type { Direction, RoundReading } from './types';

/**
 * Whether a dodger is caught: anything but a turn is caught, and so is a turn the way a finger
 * points. `second` is MULTI-FINGER's second finger.
 */
export const isCaught = (
  reading: RoundReading | null,
  finger: Direction,
  second?: Direction | null,
): boolean =>
  reading?.kind !== 'DIRECTION' || reading.direction === finger || reading.direction === second;

/** The finger to name for a catch: the second one if the turn matched it, otherwise the first. */
export const matchedFinger = (
  reading: RoundReading | null,
  finger: Direction,
  second?: Direction | null,
): Direction =>
  second && reading?.kind === 'DIRECTION' && reading.direction === second ? second : finger;
