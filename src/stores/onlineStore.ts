import { create } from 'zustand';
import type { Seat } from '../engine';
import type { FaceAsset } from '../face/FaceSource';
import type { RoomView } from '../protocol/messages';

/** Why the room closed after a match had started. */
export type ClosedReason = 'OPPONENT_LEFT' | 'OPPONENT_DISCONNECTED' | 'CONNECTION_LOST';

export interface RoomState {
  connecting: boolean;
  /** The room code once in a room; otherwise `null`. */
  code: string | null;
  mySeat: Seat;
  room: RoomView | null;
  rivalFace: FaceAsset | null;
  closed: ClosedReason | null;
  /** The best recent round trip to the referee. */
  rttMs: number | null;
  /** This match's own rounds voided because the schedule arrived too late. */
  scheduleMissed: number;
}

interface OnlineStore extends RoomState {
  /** Which online game the setup screen is for. */
  mode: 'duel' | 'battle';
  /** Setup choices, kept between rooms. */
  name: string;
  avatar: 'photo' | 'stock' | null; // null: not chosen; a captured photo is then the default
  /** Shown on the Online screen: why the last room ended or could not be joined. */
  notice: string | null;
  /** Replaces the opponent's face and disposes the old one. */
  setRivalFace(face: FaceAsset | null): void;
  resetRoom(): void;
}

const noRoom = (): Omit<RoomState, 'rivalFace'> => ({
  connecting: false,
  code: null,
  mySeat: 0,
  room: null,
  closed: null,
  rttMs: null,
  scheduleMissed: 0,
});

export const useOnlineStore = create<OnlineStore>()((set, get) => ({
  ...noRoom(),
  rivalFace: null,
  mode: 'duel',
  name: '',
  avatar: null,
  notice: null,
  setRivalFace: (rivalFace) =>
    set((s) => {
      if (s.rivalFace !== rivalFace) s.rivalFace?.dispose();
      return { rivalFace };
    }),
  resetRoom() {
    get().setRivalFace(null);
    set(noRoom());
  },
}));
