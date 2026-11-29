import {
  DEFAULT_SOLO,
  DIRECTIONS,
  aiChoose,
  createRoundPlanner,
  soloConfig,
  type SoloOptions,
  appendDodge,
  createMatch,
  createRng,
  endMatch,
  resolveRound,
  resumeAfterRecalibration,
  type Direction,
  type RoundReading,
  type SeatPair,
  type UniqueKind,
  type UniqueRound,
} from '../engine';
import type { Clock } from './clock';
import type { HostEvent, MatchHost } from './MatchHost';

const LEFT_RIGHT: readonly Direction[] = ['LEFT', 'RIGHT'];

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
  const { rules, timing: baseTiming } = soloConfig(options);
  const allowed = options.directions === 2 ? LEFT_RIGHT : DIRECTIONS;
  const planner = createRoundPlanner({
    seed,
    rules,
    timing: baseTiming,
    allowed,
    kinds: options.unique ? uniqueKinds : [],
  });
  const listeners = new Set<(e: HostEvent) => void>();
  let state = createMatch('ENDLESS', 1, rules);
  let history: Direction[] = [];
  let open: { roundId: number; aiReading: RoundReading; unique: UniqueRound | null } | null = null;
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
      // The AI commits first, before the round is announced.
      const { direction, unique, timing, speedUp, countInMs } = planner.next(
        state.resolvedRounds,
        () => aiChoose(history, state.dodges, rng, rules, allowed),
      );
      open = { roundId, aiReading: { kind: 'DIRECTION', direction, onsetMs: 0 }, unique };
      emit({
        type: 'ROUND_SCHEDULED',
        roundId,
        t0Ms: clock.now() + timing.localScheduleLeadMs + countInMs,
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
      planner.reset();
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
