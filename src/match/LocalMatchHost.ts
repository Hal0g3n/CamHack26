import {
  DEFAULT_TIMING,
  aiChoose,
  appendDodge,
  createMatch,
  createRng,
  endMatch,
  resolveRound,
  resumeAfterRecalibration,
  rollUniqueRound,
  timingForRound,
  type Direction,
  type RoundReading,
  type SeatPair,
  type UniqueKind,
  type UniqueRound,
} from '../engine';
import type { Clock } from './clock';
import type { HostEvent, MatchHost } from './MatchHost';

/** A separate stream for unique rounds, so the AI's draws stay as in TEST_VECTORS. */
const UNIQUE_STREAM = 0x9e3779b9;

/** Endless: plays the server's role with the same engine and timeline. */
export function createLocalMatchHost({
  seed,
  clock,
  uniqueKinds = [],
}: {
  seed: number;
  clock: Clock;
  /** Unique rounds that may be rolled; empty turns them off. */
  uniqueKinds?: readonly UniqueKind[];
}): MatchHost {
  const rng = createRng(seed);
  const uniqueRng = createRng((seed ^ UNIQUE_STREAM) >>> 0);
  const listeners = new Set<(e: HostEvent) => void>();
  let state = createMatch('ENDLESS', 1);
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
      const ramped = timingForRound(DEFAULT_TIMING, state);
      // The AI commits first, before the round is announced; the unique round never changes it.
      const direction = aiChoose(history, state.dodges, rng);
      const aiReading: RoundReading = { kind: 'DIRECTION', direction, onsetMs: 0 };
      const unique = rollUniqueRound(state, uniqueKinds, direction, uniqueRng);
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
          3 * timing.beatMs +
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
      open = null;
      const result = resolveRound(state, readings, undefined, { unique });
      state = result.state;
      history = appendDodge(history, result.outcome, reading);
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
      state = createMatch('ENDLESS', 1);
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
