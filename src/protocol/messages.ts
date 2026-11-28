// Messages between a player ("client") and the referee ("server"). docs/MULTIPLAYER.md §7.
import type {
  MatchOverReason,
  MatchState,
  RoundOutcome,
  RoundReading,
  Seat,
  SeatPair,
} from '../engine';

export type Frame = string | ArrayBuffer;

/** One end of a connection: ordered frames in both directions. */
export interface Link {
  send(frame: Frame): void;
  onFrame(cb: (frame: Frame) => void): () => void;
  /** Fires once if the link ends for any reason but this end's `close()`. */
  onClose(cb: () => void): () => void;
  /** Frames already sent are still delivered. */
  close(): void;
}

export type FaceMeta = {
  size: 256 | 384 | 512;
  mime: 'image/webp' | 'image/jpeg';
  bytes: number;
};

export type ClientBody =
  | { t: 'hello'; name: string; build: string }
  | { t: 'ping'; id: number; c0: number }
  | { t: 'rtt_report'; rttMs: number }
  | { t: 'face_meta'; face: FaceMeta } // binary frame follows
  | { t: 'face_ack' }
  | { t: 'lobby_ready' }
  | { t: 'ready'; matchId: string; roundId: number }
  | { t: 'round_commit'; matchId: string; roundId: number; reading: RoundReading }
  | { t: 'rematch' }
  | { t: 'leave' };

export type MatchSnapshot = MatchState & { matchId: string }; // mode is always 'VERSUS'

export interface SeatView {
  name: string;
  hasFace: boolean;
  faceAcked: boolean;
  ready: boolean; // pressed Ready in the lobby
  rematch: boolean; // asked for a rematch
}

export interface RoomView {
  code: string;
  phase: 'LOBBY' | 'IN_MATCH' | 'MATCH_OVER';
  seats: [SeatView | null, SeatView | null];
}

export type ErrorCode =
  | 'ROOM_FULL'
  | 'BAD_MESSAGE'
  | 'VERSION_MISMATCH'
  | 'FACE_REJECTED'
  | 'STALE_ROUND'
  | 'COMMIT_REJECTED';

export type ServerBody =
  | { t: 'welcome'; seat: Seat; room: RoomView }
  | { t: 'room_state'; room: RoomView }
  | { t: 'pong'; id: number; c0: number; s: number }
  | { t: 'face_meta'; seat: Seat; face: FaceMeta } // binary frame follows
  | { t: 'match_start'; match: MatchSnapshot } // also after a rematch
  | {
      t: 'round_schedule';
      matchId: string;
      roundId: number;
      t0Server: number;
      attackerSeat: Seat;
    }
  | { t: 'commit_ack'; roundId: number }
  | {
      t: 'round_result';
      matchId: string;
      roundId: number;
      readings: SeatPair<RoundReading | null>; // null: no commit arrived
      outcome: RoundOutcome;
      match: MatchSnapshot;
    }
  | { t: 'match_over'; winnerSeat: Seat | null; reason: MatchOverReason }
  | { t: 'room_closed'; reason: 'OPPONENT_LEFT' | 'OPPONENT_DISCONNECTED' }
  | { t: 'error'; code: ErrorCode; fatal: boolean };

// Distributes over the union, so each member keeps its own fields.
type Versioned<T> = T extends unknown ? T & { v: 1 } : never;

export type ClientMsg = Versioned<ClientBody>;
export type ServerMsg = Versioned<ServerBody>;
