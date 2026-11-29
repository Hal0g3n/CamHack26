import type {
  ChaosRound,
  Direction,
  MatchOver,
  MatchState,
  RoundOutcome,
  RoundReading,
  Seat,
  SeatPair,
  TimingConfig,
} from '../engine';

export type HostEvent =
  | {
      type: 'ROUND_SCHEDULED';
      roundId: number;
      t0Ms: number;
      attackerSeat: Seat;
      timing: TimingConfig;
      /** Endless only: the AI's committed direction, shown no earlier than T0 + windowMs. Never set online. */
      attackPreview?: Direction;
      /** Endless only: this round is out of sync (docs/GAME_DESIGN.md §6.1.2). Never set online. */
      chaos?: ChaosRound | null;
    }
  | {
      type: 'ROUND_RESULT';
      roundId: number;
      readings: SeatPair<RoundReading | null>;
      outcome: RoundOutcome;
      state: MatchState;
      recalibrate: boolean;
    }
  | { type: 'PAUSED'; reason: 'USER' | 'RECALIBRATE' }
  | { type: 'RESUMED'; state: MatchState }
  // immediate: the match ended outside a round result, so no result phases play first
  | { type: 'MATCH_OVER'; over: MatchOver; state: MatchState; immediate?: boolean }
  | { type: 'ERROR'; code: string; fatal: boolean };

/** Implemented locally and over the network. */
export interface MatchHost {
  readonly mySeat: Seat;
  subscribe(cb: (e: HostEvent) => void): () => void;
  markReady(roundId: number): void;
  submit(roundId: number, reading: RoundReading): void;
  pause(): void; // Endless only; no-op online
  resume(): void; // Endless only (also after recalibration)
  rematch(): void; // Endless: play again
  leave(): void;
}
