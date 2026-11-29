import type { TimingConfig } from './config';

export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
export const DIRECTIONS: readonly Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT']; // fixed order
export type DirectionState = Direction | 'NEUTRAL';
export type Role = 'ATTACKER' | 'DEFENDER';
export type Seat = 0 | 1; // Endless: player 0, AI 1
export type SeatPair<T> = [T, T];
export type MatchMode = 'ENDLESS' | 'VERSUS';

export interface DirectionSample {
  tMs: number; // capture time, performance.now() domain
  tracked: boolean; // false: no face; state is 'NEUTRAL' and must be ignored
  state: DirectionState;
  /**
   * Unsmoothed angles over the thresholds (`+ny` right, `+np` up), for the lost-flick rule.
   * Absent on untracked frames and from inputs without angles.
   */
  ny?: number;
  np?: number;
}

export type NeutralReason = 'NO_TURN' | 'FALSE_START';
export type ReadingVoidReason = 'TRACKING_LOST' | 'TAB_HIDDEN' | 'SCHEDULE_MISSED';
export type VoidReason = ReadingVoidReason | 'NET_TIMEOUT' | 'DISCONNECT' | 'FALSE_START_WARNING';

export type RoundReading =
  | { kind: 'DIRECTION'; direction: Direction; onsetMs: number } // onset relative to T0
  | { kind: 'NEUTRAL'; reason: NeutralReason }
  | { kind: 'VOID'; reason: ReadingVoidReason };

export interface VoidCause {
  seat: Seat;
  reason: VoidReason;
}

export type RoundOutcome =
  | { kind: 'HIT' | 'SAFE' | 'FORFEIT'; lifeLostSeat: Seat | null }
  | { kind: 'VOID'; causes: VoidCause[] }; // in seat order

export type MatchOverReason =
  | 'LIVES'
  | 'ROUND_CAP'
  | 'SUDDEN_DEATH'
  | 'FORFEIT_LEAVE'
  | 'FORFEIT_DISCONNECT'
  | 'FORFEIT_STALL'
  | 'ABANDONED';
export interface MatchOver {
  winnerSeat: Seat | null;
  reason: MatchOverReason;
}

export interface MatchState {
  mode: MatchMode;
  roundId: number; // id of the next round; starts at 1; +1 after every round
  attackerSeat: Seat; // Endless: always 1
  lives: SeatPair<number>;
  falseStartWarned: SeatPair<boolean>;
  voidConsecutive: SeatPair<number>;
  voidTotal: SeatPair<number>;
  resolvedRounds: number;
  suddenDeath: boolean; // Versus only
  score: number; // Endless: points (see dodgePoints); Versus: 0
  dodges: number; // Endless: SAFE rounds, which drive the AI predictor; Versus: 0
  over: MatchOver | null;
}

export interface RoundWindow {
  roundId: number;
  role: Role;
  t0Ms: number;
  timing: TimingConfig;
}
export interface RoundResolution {
  state: MatchState;
  outcome: RoundOutcome;
  recalibrate: boolean;
}
