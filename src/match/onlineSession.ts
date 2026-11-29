// One online room, from connecting to leaving. It lives outside React, so it survives screen
// changes, and it writes what the screens show to the online store.
import { decodeFace, encodeFace } from '../face/encode';
import { createClockSync, type ClockSync } from '../net/clockSync';
import { createLoopback } from '../net/link';
import {
  ConnectError,
  connectRoom,
  createRoomSocket,
  hostRoom,
  type ConnectProblem,
  type RoomSocket,
  type VideoChannel,
  type WrapLink,
} from '../net/socket';
import { DEFAULT_NET } from '../protocol/config';
import type { ErrorCode, FaceMeta, ServerMsg } from '../protocol/messages';
import { useOnlineStore, type ClosedReason } from '../stores/onlineStore';
import { performanceClock, timeoutScheduler } from './clock';
import type { MatchHost } from './MatchHost';
import { createRemoteMatchHost } from './RemoteMatchHost';
import { createReferee } from './referee';

const CONNECT_TEXT: Record<ConnectProblem, string> = {
  ROOM_NOT_FOUND: 'No room has that code. Check it and try again.',
  NO_BROKER: 'Could not reach the PeerJS service. Check your connection, then try again.',
  NO_ROUTE: 'Could not connect to the host. This network may block peer-to-peer connections.',
  UNSUPPORTED: 'This browser does not support peer-to-peer play.',
  NO_FREE_CODE: 'Could not create a room. Try again.',
};

const FATAL_TEXT: Partial<Record<ErrorCode, string>> = {
  ROOM_FULL: 'That room already has two players.',
  VERSION_MISMATCH: 'You and the host have different versions of the game. Both reload the page.',
};

export const CLOSED_TEXT: Record<ClosedReason, string> = {
  OPPONENT_LEFT: 'Opponent left',
  OPPONENT_DISCONNECTED: 'Opponent disconnected',
  CONNECTION_LOST: 'Connection lost',
};

export type RoomTarget = { kind: 'host' } | { kind: 'join'; code: string };

export interface OnlineSessionOptions {
  target: RoomTarget;
  name: string;
  /** The face to send. */
  face: HTMLCanvasElement;
  wrapLink?: WrapLink;
  /** In the room: show the lobby. */
  onLobby: () => void;
  /** Both pressed Ready, or both asked for a rematch. */
  onMatch: () => void;
  /** The room ended before a match: the notice says why. */
  onFailed: () => void;
}

export type OnlineSession = ReturnType<typeof createOnlineSession>;

export function createOnlineSession(options: OnlineSessionOptions) {
  const store = useOnlineStore;
  let socket: RoomSocket | null = null;
  let clockSync: ClockSync | null = null;
  let matchHost: MatchHost | null = null;
  let video: VideoChannel | null = null;
  let closeRoom = () => {};
  let left = false;
  let inMatch = false;
  let pendingFace: FaceMeta | null = null;
  let faceVersion = 0; // a newer face, or a departed opponent, cancels a decode in progress

  const tearDown = () => {
    left = true;
    clockSync?.stop();
    video?.stop();
    socket?.close();
    closeRoom();
  };

  const fail = (notice: string) => {
    if (left) return;
    tearDown();
    store.getState().resetRoom();
    store.setState({ notice });
    options.onFailed();
  };

  /** The room is gone. After a match has started its screens stay, and say why. */
  const closed = (reason: ClosedReason) => {
    if (left || store.getState().closed) return;
    const seen = !navigator.onLine ? 'CONNECTION_LOST' : reason;
    if (!inMatch) {
      fail(CLOSED_TEXT[seen]);
      return;
    }
    store.setState({ closed: seen });
    clockSync?.stop();
    video?.stop();
    socket?.close();
    closeRoom();
  };

  const receiveFace = async (meta: FaceMeta, bytes: ArrayBuffer) => {
    const version = ++faceVersion;
    try {
      const face = await decodeFace(bytes, meta);
      if (left || version !== faceVersion) {
        face.dispose();
        return;
      }
      store.getState().setRivalFace(face);
      socket?.send({ t: 'face_ack' });
    } catch (error) {
      console.error('The opponent face did not decode', error);
      if (version === faceVersion) fail('The opponent’s face photo could not be read.');
    }
  };

  const sendFace = async () => {
    try {
      const { meta, bytes } = await encodeFace(options.face);
      socket?.send({ t: 'face_meta', face: meta });
      socket?.sendBinary(bytes);
    } catch (error) {
      console.error('The face did not encode', error);
      fail('Your face photo could not be prepared for sending.');
    }
  };

  const onMessage = (msg: ServerMsg) => {
    if (left) return;
    switch (msg.t) {
      case 'welcome':
        store.setState({
          connecting: false,
          mySeat: msg.seat,
          code: msg.room.code,
          room: msg.room,
        });
        void sendFace();
        clockSync?.sample(DEFAULT_NET.syncJoinSamples);
        clockSync?.startHeartbeat();
        options.onLobby();
        break;
      case 'room_state': {
        const rival = msg.room.seats[store.getState().mySeat === 0 ? 1 : 0];
        // A guest who left the lobby takes their face with them.
        if (!rival && !inMatch) {
          faceVersion += 1;
          store.getState().setRivalFace(null);
        }
        store.setState({ room: msg.room });
        break;
      }
      case 'face_meta':
        pendingFace = msg.face;
        break;
      case 'match_start':
        inMatch = true;
        store.setState({ scheduleMissed: 0 });
        options.onMatch();
        break;
      case 'round_result': {
        if (!msg.match.over) clockSync?.sample(DEFAULT_NET.syncBetweenRounds);
        const { mySeat, scheduleMissed } = store.getState();
        const missed =
          msg.outcome.kind === 'VOID' &&
          msg.outcome.causes.some((c) => c.seat === mySeat && c.reason === 'SCHEDULE_MISSED');
        if (missed) store.setState({ scheduleMissed: scheduleMissed + 1 });
        break;
      }
      case 'room_closed':
        closed(msg.reason);
        break;
      case 'error': {
        const text = msg.fatal ? FATAL_TEXT[msg.code] : undefined;
        if (text) fail(text);
        else console.warn('The host reported an error:', msg.code);
        break;
      }
    }
  };

  const attach = (opened: RoomSocket) => {
    socket = opened;
    // The clock and the match host listen first, so they are up to date when a screen changes.
    clockSync = createClockSync(opened, performanceClock, timeoutScheduler);
    clockSync.onRtt((rttMs) => store.setState({ rttMs }));
    matchHost = createRemoteMatchHost(opened, clockSync);
    opened.onMessage(onMessage);
    opened.onBinary((bytes) => {
      const meta = pendingFace;
      pendingFace = null;
      if (meta) void receiveFace(meta, bytes);
    });
    opened.onClose(() => closed('OPPONENT_DISCONNECTED'));
    opened.send({ t: 'hello', name: options.name, build: DEFAULT_NET.protocolBuild });
  };

  const open = async () => {
    const { target, wrapLink } = options;
    if (target.kind === 'join') {
      const joined = await connectRoom(target.code, { wrapLink });
      if (left) {
        joined.video.stop();
        joined.socket.close();
      } else {
        video = joined.video;
        attach(joined.socket);
      }
      return;
    }
    // The host's own browser referees, and its player talks to it over a loopback.
    let referee: ReturnType<typeof createReferee> | null = null;
    const room = await hostRoom({ onGuest: (link) => referee?.connect(link), wrapLink });
    if (left) {
      room.close();
      return;
    }
    referee = createReferee({
      code: room.code,
      clock: performanceClock,
      scheduler: timeoutScheduler,
      seed: crypto.getRandomValues(new Uint32Array(1))[0]!,
    });
    closeRoom = room.close;
    video = room.video;
    const [mine, theirs] = createLoopback();
    referee.connect(theirs);
    attach(createRoomSocket(mine));
  };

  return {
    start() {
      store.getState().resetRoom();
      store.setState({ connecting: true, notice: null });
      open().catch((error: unknown) => {
        console.error('Could not open the room', error);
        fail(CONNECT_TEXT[error instanceof ConnectError ? error.problem : 'NO_BROKER']);
      });
    },
    /** The match as the round controller sees it. Present once in a room. */
    get matchHost() {
      return matchHost;
    },
    /** Live video with the opponent (MULTIPLAYER §6.1). Present once in a room. */
    get video() {
      return video;
    },
    lobbyReady: () => socket?.send({ t: 'lobby_ready' }),
    rematch: () => socket?.send({ t: 'rematch' }),
    /** Leaves for good. During a match this forfeits it. */
    leave() {
      if (!left) {
        socket?.send({ t: 'leave' });
        tearDown();
      }
      store.getState().resetRoom();
    },
  };
}
