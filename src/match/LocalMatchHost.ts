import {
  DEFAULT_TIMING,
  aiChoose,
  appendDodge,
  createMatch,
  createRng,
  endMatch,
  resolveRound,
  resumeAfterRecalibration,
  timingForRound,
  type Direction,
  type RoundReading,
  type SeatPair,
} from '../engine';
import type { Clock } from './clock';
import type { HostEvent, MatchHost } from './MatchHost';

/** Endless: plays the server's role with the same engine and timeline. */
export function createLocalMatchHost({ seed, clock }: { seed: number; clock: Clock }): MatchHost {
  const rng = createRng(seed);
  const listeners = new Set<(e: HostEvent) => void>();
  let state = createMatch('ENDLESS', 1);
  let history: Direction[] = [];
  let open: { roundId: number; aiReading: RoundReading } | null = null;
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
      const timing = timingForRound(DEFAULT_TIMING, state);
      // The AI commits first, before the round is announced.
      const aiReading: RoundReading = {
        kind: 'DIRECTION',
        direction: aiChoose(history, state.score, rng),
        onsetMs: 0,
      };
      open = { roundId, aiReading };
      emit({
        type: 'ROUND_SCHEDULED',
        roundId,
        t0Ms: clock.now() + timing.localScheduleLeadMs + 3 * timing.beatMs,
        attackerSeat: state.attackerSeat,
        timing,
        attackPreview: aiReading.direction,
      });
    },
    submit(roundId, reading) {
      if (open?.roundId !== roundId) return;
      const readings: SeatPair<RoundReading | null> = [reading, open.aiReading];
      open = null;
      const result = resolveRound(state, readings);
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
