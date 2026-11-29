// How a dodge round is set up (GAME_DESIGN §6.1): the finger, the unique round, the tempo and the
// time before LOOK. Solo (`LocalMatchHost`) and battle royale (its referee) both use it, so a
// change here reaches both. Pure: no DOM, clock or Math.random.
import {
  DEFAULT_RULES,
  DEFAULT_TIMING,
  timingForRound,
  type RulesConfig,
  type TimingConfig,
} from './config';
import { createRng } from './rng';
import { DIRECTIONS, type Direction } from './types';
import {
  rollUniqueRound,
  uniqueCycle,
  uniqueSlot,
  type UniqueKind,
  type UniqueRound,
} from './unique';

/** A separate stream for unique rounds, so the finger's draws stay as in TEST_VECTORS. */
const UNIQUE_STREAM = 0x9e3779b9;

export interface RoundPlan {
  /** The finger's direction, fixed now. MULTI-FINGER's second finger is in `unique`. */
  direction: Direction;
  unique: UniqueRound | null;
  /** This round's timing: the batch's beat, plus the OFFBEAT pause. */
  timing: TimingConfig;
  /** The beat is faster than the last planned round's, so a "Faster!" banner plays first. */
  speedUp: boolean;
  /** From the end of any scheduling lead to LOOK: banners, READY, SET and the OFFBEAT pause. */
  countInMs: number;
}

/** A round's timing from what is sent to a battle royale player. */
export const roundTiming = (
  base: TimingConfig,
  beatMs: number,
  unique: UniqueRound | null,
): TimingConfig => ({
  ...base,
  beatMs,
  offbeatPauseMs: unique?.kind === 'OFFBEAT' ? unique.pauseMs : 0,
});

/** How long the "FASTER" banner lasts: its calls and then its rest, on the round's beat. */
export const speedUpMs = (timing: TimingConfig): number =>
  (timing.speedUpCalls + timing.speedUpRestBeats) * timing.beatMs;

/**
 * The "FASTER" banner's times, relative to T0: each call, and its end. It ends where READY starts,
 * or in a unique round where that round's card takes over, which then lasts until READY.
 */
export const fasterBannerMs = (
  timing: TimingConfig,
  unique: boolean,
): { callsMs: number[]; endMs: number } => {
  const readyMs = -timing.offbeatPauseMs - 2 * timing.beatMs;
  const endMs = readyMs - (unique ? timing.uniqueBannerMs : 0);
  const startMs = endMs - speedUpMs(timing);
  return {
    callsMs: Array.from({ length: timing.speedUpCalls }, (_, i) => startMs + i * timing.beatMs),
    endMs,
  };
};

/** One planner per run or battle. */
export function createRoundPlanner({
  seed,
  rules = DEFAULT_RULES,
  timing = DEFAULT_TIMING,
  allowed = DIRECTIONS,
  kinds,
}: {
  seed: number;
  rules?: RulesConfig;
  /** The base timing; the batch ramp applies on top. */
  timing?: TimingConfig;
  /** The directions in play. */
  allowed?: readonly Direction[];
  /** Unique rounds that may be rolled; empty turns them off. */
  kinds: readonly UniqueKind[];
}) {
  const uniqueRng = createRng((seed ^ UNIQUE_STREAM) >>> 0);
  /** The beat of the last planned round, for the "Faster!" banner. */
  let lastBeatMs: number | null = null;

  return {
    /**
     * Plans the round that follows `resolvedRounds` resolved rounds. `pickDirection` runs first, so
     * the finger is committed before the unique round is rolled, which never changes it.
     */
    next(resolvedRounds: number, pickDirection: () => Direction): RoundPlan {
      // 'ENDLESS' stands for the dodge ramp and unique rounds, which battle royale shares.
      const progress = { mode: 'ENDLESS', resolvedRounds } as const;
      const ramped = timingForRound(timing, progress, rules);
      const direction = pickDirection();
      const slot = uniqueSlot(seed, uniqueCycle(resolvedRounds, rules), rules);
      const unique = rollUniqueRound(
        progress,
        kinds,
        direction,
        uniqueRng,
        slot,
        rules,
        ramped,
        allowed,
      );
      const planned = roundTiming(ramped, ramped.beatMs, unique);
      const speedUp = lastBeatMs !== null && planned.beatMs < lastBeatMs;
      lastBeatMs = planned.beatMs;
      const bannerMs =
        (unique ? planned.uniqueBannerMs : 0) + (speedUp ? speedUpMs(planned) : 0);
      return {
        direction,
        unique,
        timing: planned,
        speedUp,
        countInMs: bannerMs + 2 * planned.beatMs + planned.offbeatPauseMs,
      };
    },
    /** A rematch starts at the first beat again, with no "Faster!" banner. */
    reset() {
      lastBeatMs = null;
    },
  };
}
