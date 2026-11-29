import {
  DEFAULT_SOLO,
  DIRECTIONS,
  aiChoose,
  soloConfig,
  type SoloOptions,
  appendDodge,
  createMatch,
  createRng,
  endMatch,
  resolveRound,
  resumeAfterRecalibration,
  rollUniqueRound,
  timingForRound,
  uniqueCycle,
  uniqueSlot,
  type Direction,
  type RoundReading,
  type SeatPair,
  type UniqueKind,
  type UniqueRound,
} from '../engine';
import type { Clock } from './clock';
import type { HostEvent, MatchHost } from './MatchHost';

const LEFT_RIGHT: readonly Direction[] = ['LEFT', 'RIGHT'];

/** A separate stream for unique rounds, so the AI's draws stay as in TEST_VECTORS. */
const UNIQUE_STREAM = 0x9e3779b9;

/**
 * Endless: plays the server's role with the same engine and timeline. `options` are the pre-game
 * choices, fixed for the whole run (docs/GAME_DESIGN.md §6.1.2).
 */
export function createLocalMatchHost({
  seed,
  clock,
  options = DEFAULT_SOLO,
  uniqueKinds = [],
}: {
  seed: number;
  clock: Clock;
  options?: SoloOptions;
  /** Unique rounds that may be rolled; empty turns them off. */
  uniqueKinds?: readonly UniqueKind[];
}): MatchHost {
  const rng = createRng(seed);
  const uniqueRng = createRng((seed ^ UNIQUE_STREAM) >>> 0);
  const { rules, timing: baseTiming } = soloConfig(options);
  const allowed = options.directions === 2 ? LEFT_RIGHT : DIRECTIONS;
  const kinds = options.unique ? uniqueKinds : [];
  const listeners = new Set<(e: HostEvent) => void>();
  let state = createMatch('ENDLESS', 1, rules);
  let history: Direction[] = [];
  let open: { roundId: number; aiReading: RoundReading; unique: UniqueRound | null } | null = null;
  /** The beat of the last scheduled round, for the "Faster!" banner. */
  let lastBeatMs: number | null = null;
  let paused: 'USER' | 'RECALIBRATE' | null = null;

  const emit = (event: HostEvent) => {
    for (const cb of [...listeners]) cb(event);
  };

  return {
    mySeat: 0,
    subscribe(cb) {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    markReady(roundId) {
      if (state.over || paused || open || roundId !== state.roundId) return;
      const ramped = timingForRound(baseTiming, state, rules);
      // The AI commits first, before the round is announced; the unique round never changes it.
      const direction = aiChoose(history, state.dodges, rng, rules, allowed);
      const aiReading: RoundReading = { kind: 'DIRECTION', direction, onsetMs: 0 };
      const slot = uniqueSlot(seed, uniqueCycle(state.resolvedRounds, rules), rules);
      const unique = rollUniqueRound(
        state,
        kinds,
        direction,
        uniqueRng,
        slot,
        rules,
        ramped,
        allowed,
      );
      const timing =
        unique?.kind === 'OFFBEAT' ? { ...ramped, offbeatPauseMs: unique.pauseMs } : ramped;
      const speedUp = lastBeatMs !== null && timing.beatMs < lastBeatMs;
      lastBeatMs = timing.beatMs;
      open = { roundId, aiReading, unique };
      const bannerMs =
        (unique ? timing.uniqueBannerMs : 0) + (speedUp ? timing.speedUpBannerMs : 0);
      emit({
        type: 'ROUND_SCHEDULED',
        roundId,
        t0Ms:
          clock.now() +
          timing.localScheduleLeadMs +
          bannerMs +
          2 * timing.beatMs +
          timing.offbeatPauseMs,
        attackerSeat: state.attackerSeat,
        timing,
        attackPreview: direction,
        ...(unique && { unique }),
        ...(speedUp && { speedUp }),
      });
    },
    submit(roundId, reading) {
      if (open?.roundId !== roundId) return;
      const readings: SeatPair<RoundReading | null> = [reading, open.aiReading];
      const unique = open.unique !== null;
      const alsoPointed = open.unique?.kind === 'MULTI-FINGER' ? open.unique.second : undefined;
      open = null;
      // Left / right only: an up or down turn does not count as a dodge, so it is judged as no turn.
      const judged: RoundReading =
        reading.kind === 'DIRECTION' && !allowed.includes(reading.direction)
          ? { kind: 'NEUTRAL', reason: 'NO_TURN' }
          : reading;
      const result = resolveRound(state, [judged, readings[1]], rules, {
        unique,
        alsoPointed,
      });
      state = result.state;
      history = appendDodge(history, result.outcome, judged);
      if (result.recalibrate) paused = 'RECALIBRATE';
      emit({ type: 'ROUND_RESULT', roundId, readings, ...result });
      if (result.recalibrate) emit({ type: 'PAUSED', reason: 'RECALIBRATE' });
      else if (state.over) emit({ type: 'MATCH_OVER', over: state.over, state });
    },
    pause() {
      if (state.over || paused) return;
      paused = 'USER';
      open = null; // discarded without counting; the same roundId is scheduled again
      emit({ type: 'PAUSED', reason: 'USER' });
    },
    resume() {
      if (state.over || !paused) return;
      if (paused === 'RECALIBRATE') state = resumeAfterRecalibration(state);
      paused = null;
      emit({ type: 'RESUMED', state });
    },
    rematch() {
      if (!state.over) return;
      state = createMatch('ENDLESS', 1, rules);
      history = [];
      lastBeatMs = null;
      open = null;
      paused = null;
      emit({ type: 'RESUMED', state });
    },
    leave() {
      if (state.over) return;
      open = null;
      const over = { winnerSeat: 1, reason: 'FORFEIT_LEAVE' } as const;
      state = endMatch(state, over);
      emit({ type: 'MATCH_OVER', over, state });
    },
  };
}
