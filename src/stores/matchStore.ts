import { create } from 'zustand';
import {
  DEFAULT_RULES,
  DEFAULT_SOLO,
  DEFAULT_TIMING,
  type Direction,
  type MatchMode,
  type MatchOver,
  type Role,
  type RoundOutcome,
  type RoundReading,
  type Seat,
  type SeatPair,
  type SoloOptions,
  type UniqueRound,
} from '../engine';
import type { Beat, Phase } from '../match/phases';

export interface MatchView {
  mode: MatchMode;
  mySeat: Seat;
  phase: Phase;
  role: Role;
  lives: SeatPair<number>;
  score: number;
  dodges: number;
  roundId: number;
  beatMs: number;
  beat: Beat | null;
  facePrompt: boolean;
  /** This player is ready and the round is not yet scheduled. */
  readySent: boolean;
  /** A round is scheduled and its countdown has not started or is running (the intro card). */
  roundScheduled: boolean;
  suddenDeath: boolean;
  voidConsecutive: SeatPair<number>;
  voidTotal: SeatPair<number>;
  ownReading: RoundReading | null;
  /** Solo and battle royale: the finger, set from T0 + `attackRevealMs` until the next round. */
  attackPreview: Direction | null;
  /** Solo and battle royale: the scheduled round is a unique round; kept until the next round is ready. */
  unique: UniqueRound | null;
  /** Solo and battle royale: banners for the scheduled round, shown in the READY phase, before the countdown. */
  roundIntro: { unique: UniqueRound | null; speedUp: boolean } | null;
  /**
   * Solo and battle royale: how many "FASTER"s have been called while the speed-up banner is up;
   * null otherwise. A unique round's card waits until it is null.
   */
  fasterCount: number | null;
  /** Solo and battle royale: the settings of this run or battle. */
  solo: SoloOptions;
  /** `myRole` is the role in that round: `role` moves on at the role swap. */
  lastResult: {
    readings: SeatPair<RoundReading | null>;
    outcome: RoundOutcome;
    myRole: Role;
    /** Endless: what the round added to the score. */
    points: number;
    /** Battle royale: caught, but saved because everyone was caught. */
    saved: boolean;
  } | null;
  pauseReason: 'USER' | 'RECALIBRATE' | null;
  over: MatchOver | null;
  newBest: boolean;
}

const initial = (): MatchView => ({
  mode: 'ENDLESS',
  mySeat: 0,
  phase: 'LOBBY',
  role: 'DEFENDER',
  lives: [DEFAULT_RULES.startingLives, DEFAULT_RULES.startingLives],
  score: 0,
  dodges: 0,
  roundId: 1,
  beatMs: DEFAULT_TIMING.beatMs,
  beat: null,
  facePrompt: false,
  readySent: false,
  roundScheduled: false,
  suddenDeath: false,
  voidConsecutive: [0, 0],
  voidTotal: [0, 0],
  ownReading: null,
  attackPreview: null,
  unique: null,
  roundIntro: null,
  fasterCount: null,
  solo: DEFAULT_SOLO,
  lastResult: null,
  pauseReason: null,
  over: null,
  newBest: false,
});

export const useMatchStore = create<MatchView & { reset(): void }>()((set) => ({
  ...initial(),
  reset: () => set(initial()),
}));
