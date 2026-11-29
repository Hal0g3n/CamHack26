import {
  DEFAULT_CHAOS,
  DEFAULT_SOLO,
  DIRECTIONS,
  aiChoose,
  chaosTiming,
  rollChaos,
  soloConfig,
  type ChaosRound,
  type SoloOptions,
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

const LEFT_RIGHT: readonly Direction[] = ['LEFT', 'RIGHT'];

/**
 * Endless: plays the server's role with the same engine and timeline. `options` are the pre-game
 * choices, fixed for the whole run (docs/GAME_DESIGN.md §6.1.1).
 */
export function createLocalMatchHost({
  seed,
  clock,
  options = DEFAULT_SOLO,
}: {
  seed: number;
  clock: Clock;
  options?: SoloOptions;
}): MatchHost {
  const rng = createRng(seed);
  // Its own stream, so out-of-sync rounds never change the AI's choices.
  const chaosRng = createRng((seed ^ 0x9e3779b9) >>> 0);
  const { rules, timing: baseTiming } = soloConfig(options);
  const allowed = options.directions === 2 ? LEFT_RIGHT : DIRECTIONS;
  const listeners = new Set<(e: HostEvent) => void>();
  let state = createMatch('ENDLESS', 1, rules);
  let history: Direction[] = [];
  let open: { roundId: number; aiReading: RoundReading; chaos: ChaosRound | null } | null = null;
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
      const rampTiming = timingForRound(baseTiming, state, rules);
      // The AI commits first, before the round is announced.
      const direction = aiChoose(history, state.score, rng, rules, allowed);
      const aiReading: RoundReading = { kind: 'DIRECTION', direction, onsetMs: 0 };
      const chaos = options.outOfSync
        ? rollChaos(chaosRng, state.resolvedRounds, allowed, rampTiming.beatMs)
        : null;
      const timing = chaosTiming(rampTiming, chaos);
      open = { roundId, aiReading, chaos };
      // An out-of-sync round shows its banner before the countdown starts.
      const leadMs = timing.localScheduleLeadMs + (chaos ? DEFAULT_CHAOS.bannerMs : 0);
      emit({
        type: 'ROUND_SCHEDULED',
        roundId,
        t0Ms: clock.now() + leadMs + 3 * timing.beatMs + (timing.lastGapExtraMs ?? 0),
        attackerSeat: state.attackerSeat,
        timing,
        attackPreview: aiReading.direction,
        chaos,
      });
    },
    submit(roundId, reading) {
      if (open?.roundId !== roundId) return;
      const readings: SeatPair<RoundReading | null> = [reading, open.aiReading];
      const { chaos } = open;
      open = null;
      // Left / right only: an up or down turn does not count as a dodge, so it is judged as no turn.
      const judged: RoundReading =
        reading.kind === 'DIRECTION' && !allowed.includes(reading.direction)
          ? { kind: 'NEUTRAL', reason: 'NO_TURN' }
          : reading;
      const result = resolveRound(state, [judged, readings[1]], rules);
      // A dodge in an out-of-sync round scores extra.
      if (chaos && result.outcome.kind === 'SAFE') {
        result.state = { ...result.state, score: result.state.score + DEFAULT_CHAOS.bonusScore };
      }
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
