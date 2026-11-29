import { create } from 'zustand';
import type { Direction } from '../engine';
import type { BattleOutcomeView, BattleRoomView } from '../protocol/battle';

export interface BattleResultView {
  roundId: number;
  arrow: Direction;
  outcomes: BattleOutcomeView[];
  saved: boolean;
}

interface BattleRoomState {
  connecting: boolean;
  code: string | null;
  mySeat: number;
  room: BattleRoomView | null;
  /** Each player's face thumbnail, by seat. Kept in memory only, dropped with the room. */
  thumbs: Record<number, string>;
  lastResult: BattleResultView | null;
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
  closed: false,
});

export const useBattleStore = create<BattleStore>()((set) => ({
  ...noRoom(),
  notice: null,
  resetRoom: () => set(noRoom()),
}));
