import {
  DEFAULT_TIMING,
  fasterBannerMs,
  roleOf,
  type Direction,
  type MatchState,
  type RoundReading,
  type TimingConfig,
  type UniqueRound,
} from '../engine';
import type { DirectionInputProvider } from '../input/DirectionInputProvider';
import { useMatchStore } from '../stores/matchStore';
import type { Clock, Scheduler } from './clock';
import type { HostEvent, MatchHost } from './MatchHost';
import { beatAt, countdownStartMs, phaseAt } from './phases';

export interface RoundAudio {
  /**
   * Schedules one round's beats, each `delayMs` late (DESYNC), and any "FASTER" calls at
   * `fasterCallsMs` from T0, never late. Returns a cancel function.
   */
  scheduleRoundBeats(
    t0Ms: number,
    timing: TimingConfig,
    delayMs?: number,
    fasterCallsMs?: readonly number[],
  ): () => void;
}

export interface RoundControllerDeps {
  host: MatchHost;
  input: DirectionInputProvider;
  clock: Clock;
  scheduler: Scheduler;
  audio?: RoundAudio;
  /** Online: a schedule that arrives after READY was due voids the round. */
  voidLateSchedule?: boolean;
}

const TICK_MS = 16;

/** Drives the presentation phases of each round (ARCHITECTURE §6, §7.3). */
export function createRoundController(deps: RoundControllerDeps) {
  const { host, input, clock, scheduler, audio } = deps;
  const store = useMatchStore;

  let nextRoundId = 1;
  let waiting = false; // in READY, not yet marked ready
  let held = false; // a calibration is open over the match
  let neutralSinceMs: number | null = null;
  let open: {
    roundId: number;
    t0Ms: number;
    timing: TimingConfig;
    abort: AbortController;
    submitted: boolean;
    /** Solo and battle royale: the finger, written to the store from T0 + attackRevealMs. */
    attackPreview: Direction | null;
    /** The "FASTER" banner's times from T0; null without a speed-up. */
    faster: ReturnType<typeof fasterBannerMs> | null;
  } | null = null;
  /** Timers and sounds of the current step; all are cancelled together. */
  let cancels: (() => void)[] = [];
  /** The last scheduled round's timing; its result pauses follow it (Versus is slower). */
  let lastTiming: TimingConfig = DEFAULT_TIMING;
  let unsubscribe: (() => void)[] = [];

  const after = (delayMs: number, cb: () => void) => {
    cancels.push(scheduler.at(clock.now() + delayMs, cb));
  };

  const reset = () => {
    open?.abort.abort();
    open = null;
    waiting = false;
    for (const cancel of cancels) cancel();
    cancels = [];
  };

  const enterReady = () => {
    reset();
    waiting = true;
    neutralSinceMs = null;
    store.setState({
      phase: 'READY',
      beat: null,
      facePrompt: false,
      readySent: false,
      roundScheduled: false,
      roundId: nextRoundId,
      ownReading: null,
      attackPreview: null,
      unique: null,
      roundIntro: null,
      fasterCount: null,
      lastResult: null,
      pauseReason: null,
    });
    after(DEFAULT_TIMING.readyPromptMs, () => {
      if (waiting) store.setState({ facePrompt: true });
    });
  };

  const submit = (reading: RoundReading) => {
    const round = open;
    if (!round || round.submitted) return;
    round.submitted = true;
    store.setState({ ownReading: reading });
    host.submit(round.roundId, reading);
  };

  const voidForHiddenTab = () => {
    const round = open;
    if (!round || round.submitted || !document.hidden) return;
    const now = clock.now();
    const endMs = round.t0Ms + round.timing.windowMs + round.timing.lockInDrainMs;
    if (now > endMs) return;
    const startMs = countdownStartMs(round.t0Ms, round.timing);
    if (now < startMs) {
      cancels.push(scheduler.at(startMs, voidForHiddenTab));
      return;
    }
    round.abort.abort();
    submit({ kind: 'VOID', reason: 'TAB_HIDDEN' });
  };

  const tick = () => {
    const round = open;
    if (!round || round.submitted) return;
    const now = clock.now();
    const phase = phaseAt(now, round.t0Ms, round.timing);
    const beat = beatAt(now, round.t0Ms, round.timing);
    const current = store.getState();
    const attackPreview = now >= round.t0Ms + round.timing.attackRevealMs ? round.attackPreview : null;
    const { faster } = round;
    const fasterCount =
      faster && now < round.t0Ms + faster.endMs
        ? faster.callsMs.filter((o) => now >= round.t0Ms + o).length
        : null;
    // Write only on a change, so React renders only on discrete events.
    if (
      current.phase !== phase ||
      current.beat !== beat ||
      current.attackPreview !== attackPreview ||
      current.fasterCount !== fasterCount
    )
      store.setState({ phase, beat, attackPreview, fasterCount });
    cancels.push(scheduler.at(now + TICK_MS, tick));
  };

  const schedule = (event: Extract<HostEvent, { type: 'ROUND_SCHEDULED' }>) => {
    if (event.roundId !== nextRoundId) return;
    reset();
    const { roundId, t0Ms, timing, attackerSeat } = event;
    const unique: UniqueRound | null = event.unique ?? null;
    const round = {
      roundId,
      t0Ms,
      timing,
      abort: new AbortController(),
      submitted: false,
      attackPreview: event.attackPreview ?? null,
      faster: event.speedUp ? fasterBannerMs(timing, unique !== null) : null,
    };
    open = round;
    lastTiming = timing;
    const role = attackerSeat === host.mySeat ? 'ATTACKER' : 'DEFENDER';
    store.setState({
      role,
      roundId,
      beatMs: timing.beatMs,
      facePrompt: false,
      readySent: false,
      roundScheduled: true,
      // Written by tick() from T0 + attackRevealMs.
      attackPreview: null,
      unique,
      // Set with the intro, so a unique card never shows before the calls.
      fasterCount: round.faster ? 0 : null,
      roundIntro: unique || event.speedUp ? { unique, speedUp: event.speedUp ?? false } : null,
    });
    if (deps.voidLateSchedule && clock.now() > countdownStartMs(t0Ms, timing)) {
      submit({ kind: 'VOID', reason: 'SCHEDULE_MISSED' });
      return;
    }

    input.readRound({ roundId, role, t0Ms, timing }, round.abort.signal).then(
      (reading) => {
        if (open === round) submit(reading);
      },
      (error: unknown) => {
        if (!round.abort.signal.aborted) console.error('readRound failed', error);
      },
    );
    if (audio) {
      const delayMs =
        unique?.kind === 'DESYNC' ? Math.round(timing.beatMs * timing.desyncBeatFraction) : 0;
      cancels.push(audio.scheduleRoundBeats(t0Ms, timing, delayMs, round.faster?.callsMs));
    }
    tick();
    voidForHiddenTab();
  };

  const showResult = (event: Extract<HostEvent, { type: 'ROUND_RESULT' }>) => {
    if (event.roundId !== nextRoundId) return;
    const { state, outcome, readings, recalibrate } = event;
    // Keep any scheduled sounds (the window-close click) when the result is immediate.
    if (outcome.kind === 'VOID') reset();
    else {
      open = null;
      waiting = false;
    }
    nextRoundId = state.roundId;
    // The role in the round just played: the state already names the next attacker.
    const myRole = store.getState().role;

    const finish = () => {
      if (state.over) {
        reset();
        store.setState({ phase: 'MATCH_OVER', over: state.over, beat: null });
      } else if (recalibrate) {
        reset();
        store.setState({ phase: 'PAUSED', pauseReason: 'RECALIBRATE', beat: null });
      } else {
        enterReady();
      }
    };

    store.setState({
      ...matchFields(state),
      roundIntro: null,
      lastResult: {
        readings,
        outcome,
        myRole,
        points: state.score - store.getState().score,
        saved: event.saved ?? false,
      },
      roundScheduled: false,
      phase: outcome.kind === 'VOID' ? 'VOID' : 'RESOLVE',
      beat: null,
    });

    if (outcome.kind === 'VOID') {
      after(lastTiming.voidNoticeMs, finish);
      return;
    }
    after(lastTiming.resolveRevealMs, () => {
      // Duel rule: roles swap after every Versus round, a hit included.
      const swap = () => {
        if (state.mode === 'VERSUS' && !state.over && roleOf(state, host.mySeat) !== myRole) {
          store.setState({ phase: 'ROLE_SWAP', role: roleOf(state, host.mySeat) });
          after(lastTiming.roleSwapMs, finish);
        } else finish();
      };
      if (outcome.kind === 'HIT') {
        store.setState({ phase: 'HIT_FEEDBACK' });
        after(lastTiming.hitFeedbackMs, swap);
      } else {
        swap();
      }
    });
  };

  const onHostEvent = (event: HostEvent) => {
    switch (event.type) {
      case 'ROUND_SCHEDULED':
        schedule(event);
        break;
      case 'ROUND_RESULT':
        showResult(event);
        break;
      case 'PAUSED':
        // RECALIBRATE follows a result; the pause starts after the void notice.
        if (event.reason === 'RECALIBRATE') break;
        reset();
        store.setState({ phase: 'PAUSED', pauseReason: event.reason, beat: null });
        break;
      case 'RESUMED':
        nextRoundId = event.state.roundId;
        store.setState({
          ...matchFields(event.state),
          role: roleOf(event.state, host.mySeat),
          over: null,
        });
        enterReady();
        break;
      case 'MATCH_OVER':
        // Otherwise the result phases end the match, so the last hit is shown.
        if (!event.immediate && event.over.reason !== 'FORFEIT_LEAVE') break;
        reset();
        store.setState({
          ...matchFields(event.state),
          phase: 'MATCH_OVER',
          over: event.over,
          beat: null,
        });
        break;
      case 'ERROR':
        console.error('Match host error', event.code);
        break;
    }
  };

  return {
    start() {
      store.getState().reset();
      store.setState({ mySeat: host.mySeat });
      nextRoundId = 1;
      unsubscribe = [
        host.subscribe(onHostEvent),
        input.onSample((sample) => {
          if (!waiting) return;
          if (held || !sample.tracked || sample.state !== 'NEUTRAL' || document.hidden) {
            neutralSinceMs = null;
            return;
          }
          neutralSinceMs ??= sample.tMs;
          if (sample.tMs - neutralSinceMs >= DEFAULT_TIMING.readyHoldMs) {
            waiting = false;
            store.setState({ readySent: true });
            host.markReady(nextRoundId);
          }
        }),
      ];
      document.addEventListener('visibilitychange', voidForHiddenTab);
      enterReady();
    },
    /** Holds back `ready` while true. */
    setHeld(value: boolean) {
      held = value;
    },
    stop() {
      reset();
      for (const off of unsubscribe) off();
      unsubscribe = [];
      document.removeEventListener('visibilitychange', voidForHiddenTab);
    },
  };
}

const matchFields = (state: MatchState) => ({
  mode: state.mode,
  suddenDeath: state.suddenDeath,
  voidConsecutive: state.voidConsecutive,
  voidTotal: state.voidTotal,
  lives: state.lives,
  score: state.score,
  dodges: state.dodges,
});
