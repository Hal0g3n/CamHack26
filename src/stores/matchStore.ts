import { create } from 'zustand';
import {
  DEFAULT_RULES,
  DEFAULT_TIMING,
  type MatchOver,
  type Role,
  type RoundOutcome,
  type RoundReading,
  type SeatPair,
} from '../engine';
import type { Beat, Phase } from '../match/phases';

export interface MatchView {
  phase: Phase;
  role: Role;
  lives: SeatPair<number>;
  score: number;
  roundId: number;
  beatMs: number;
  beat: Beat | null;
  facePrompt: boolean;
  ownReading: RoundReading | null;
  lastResult: { readings: SeatPair<RoundReading | null>; outcome: RoundOutcome } | null;
  pauseReason: 'USER' | 'RECALIBRATE' | 'DISCONNECT' | null;
  over: MatchOver | null;
  newBest: boolean;
}

const initial = (): MatchView => ({
  phase: 'LOBBY',
  role: 'DEFENDER',
  lives: [DEFAULT_RULES.startingLives, DEFAULT_RULES.startingLives],
  score: 0,
  roundId: 1,
  beatMs: DEFAULT_TIMING.beatMs,
  beat: null,
  facePrompt: false,
  ownReading: null,
  lastResult: null,
  pauseReason: null,
  over: null,
  newBest: false,
});

export const useMatchStore = create<MatchView & { reset(): void }>()((set) => ({
  ...initial(),
  reset: () => set(initial()),
}));
