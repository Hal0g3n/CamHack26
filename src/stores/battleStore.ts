import { create } from 'zustand';
import type { Direction, RoundReading } from '../engine';
import type { BattleOutcomeView, BattleRoomView } from '../protocol/battle';

export interface BattleResultView {
  roundId: number;
  arrow: Direction;
  /** MULTI-FINGER's second finger. */
  second: Direction | null;
  outcomes: BattleOutcomeView[];
  saved: boolean;
}

/** One player caught in one round of the current battle, for the Wall of Shame finale. */
export interface BattleCatch {
  seat: number;
  roundId: number;
  arrow: Direction;
  reading: RoundReading | null;
  livesAfter: number;
  /** Everyone was caught that round, so it cost nothing. */
  saved: boolean;
}

/** The Wall of Shame shown when a battle ends. */
export interface BattleFinale {
  winnerSeat: number | null;
  rounds: number;
  catches: BattleCatch[];
}

interface BattleRoomState {
  connecting: boolean;
  code: string | null;
  mySeat: number;
  room: BattleRoomView | null;
  /** Each player's face thumbnail, by seat. Kept in memory only, dropped with the room. */
  thumbs: Record<number, string>;
  lastResult: BattleResultView | null;
  /** This battle's catches so far. */
  catches: BattleCatch[];
  /** Set when a battle ends; the lobby shows it until dismissed. */
  finale: BattleFinale | null;
  /** The host left after a battle started. */
  closed: boolean;
}

interface BattleStore extends BattleRoomState {
  /** Why the last room ended or could not be joined (shown on the setup screen). */
  notice: string | null;
  resetRoom(): void;
}

const noRoom = (): BattleRoomState => ({
  connecting: false,
  code: null,
  mySeat: 0,
  room: null,
  thumbs: {},
  lastResult: null,
  catches: [],
  finale: null,
  closed: false,
});

export const useBattleStore = create<BattleStore>()((set) => ({
  ...noRoom(),
  notice: null,
  resetRoom: () => set(noRoom()),
}));
