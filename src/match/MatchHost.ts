import type {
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
    }
  | {
      type: 'ROUND_RESULT';
      roundId: number;
      readings: SeatPair<RoundReading | null>;
      outcome: RoundOutcome;
      state: MatchState;
      recalibrate: boolean;
    }
  | { type: 'PAUSED'; reason: 'USER' | 'RECALIBRATE' | 'DISCONNECT'; graceEndsMs?: number }
  | { type: 'RESUMED'; state: MatchState }
  | { type: 'MATCH_OVER'; over: MatchOver; state: MatchState }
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
