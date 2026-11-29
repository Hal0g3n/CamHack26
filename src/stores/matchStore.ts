import { create } from 'zustand';
import {
  DEFAULT_RULES,
  DEFAULT_SOLO,
  type ChaosRound,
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
} from '../engine';
import type { Beat, Phase } from '../match/phases';

export interface MatchView {
  mode: MatchMode;
  mySeat: Seat;
  phase: Phase;
  role: Role;
  lives: SeatPair<number>;
  score: number;
  roundId: number;
  beatMs: number;
  beat: Beat | null;
  facePrompt: boolean;
  /** This player is ready and the round is not yet scheduled. */
  readySent: boolean;
  suddenDeath: boolean;
  voidConsecutive: SeatPair<number>;
  voidTotal: SeatPair<number>;
  ownReading: RoundReading | null;
  /** Endless only: the AI's committed direction for the open round. Show it from `LOCK_IN` on. */
  attackPreview: Direction | null;
  /** Endless only: the open round is out of sync. Kept through its result. */
  chaos: ChaosRound | null;
  /** Endless only: the pre-game options of this run. */
  solo: SoloOptions;
  /** `myRole` is the role in that round: `role` moves on at the role swap. */
  lastResult: {
    readings: SeatPair<RoundReading | null>;
    outcome: RoundOutcome;
    myRole: Role;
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
  roundId: 1,
  beatMs: DEFAULT_TIMING.beatMs,
  beat: null,
  facePrompt: false,
  readySent: false,
  suddenDeath: false,
  voidConsecutive: [0, 0],
  voidTotal: [0, 0],
  ownReading: null,
  attackPreview: null,
  chaos: null,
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
