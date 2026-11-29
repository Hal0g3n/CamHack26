// One battle royale room, from connecting to leaving. Like the Duel session, it lives outside React
// and writes what the screens show to the battle store.
import { matchedFinger, type SoloOptions } from '../engine';
import { faceThumb } from '../face/thumb';
import { createBattleSocket, type BattleSocket } from '../net/battleSocket';
import { createClockSync, type ClockSync } from '../net/clockSync';
import { createLoopback } from '../net/link';
import { ConnectError, connectLink, hostRoom, type ConnectProblem, type WrapLink } from '../net/socket';
import { BATTLE_BUILD, BATTLE_PEER_PREFIX, type BattleServerMsg } from '../protocol/battle';
import { DEFAULT_NET } from '../protocol/config';
import { useBattleStore } from '../stores/battleStore';
import { createBattleMatchHost } from './BattleMatchHost';
import { createBattleReferee } from './battleReferee';
import { performanceClock, timeoutScheduler } from './clock';
import type { MatchHost } from './MatchHost';
import type { RoomTarget } from './onlineSession';

const CONNECT_TEXT: Record<ConnectProblem, string> = {
  ROOM_NOT_FOUND: 'No battle room has that code. Check it with your friend.',
  NO_BROKER: 'Could not reach the PeerJS service. Check your connection, then try again.',
  NO_ROUTE: 'Could not connect to the host. Some uni or school Wi-Fi blocks this; a phone hotspot usually works.',
  UNSUPPORTED: 'This browser does not support peer-to-peer play.',
  NO_FREE_CODE: 'Could not create a room. Try again.',
};

const ERROR_TEXT: Record<string, string> = {
  ROOM_FULL: 'That battle room is full.',
  VERSION_MISMATCH: 'You and the host have different versions of the game. Both reload the page.',
};

export interface BattleSessionOptions {
  target: RoomTarget;
  name: string;
  face: HTMLCanvasElement;
  wrapLink?: WrapLink;
  onLobby: () => void;
  onBattle: () => void;
  /** A battle ended: back to the lobby, which shows the winner. */
  onOver: () => void;
  onFailed: () => void;
}

export type BattleSession = ReturnType<typeof createBattleSession>;

export function createBattleSession(options: BattleSessionOptions) {
  const store = useBattleStore;
  let socket: BattleSocket | null = null;
  let clockSync: ClockSync | null = null;
  let matchHost: MatchHost | null = null;
  let closeRoom = () => {};
  let left = false;
  let inBattle = false;

  const tearDown = () => {
    left = true;
    clockSync?.stop();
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

  const closed = () => {
    if (left) return;
    if (!inBattle) {
      fail('The host closed the room.');
      return;
    }
    store.setState({ closed: true });
    clockSync?.stop();
    socket?.close();
    closeRoom();
  };

  const onMessage = (msg: BattleServerMsg) => {
    if (left) return;
    switch (msg.t) {
      case 'welcome': {
        store.setState({ connecting: false, mySeat: msg.seat, code: msg.room.code, room: msg.room });
        try {
          const thumb = faceThumb(options.face);
          store.setState((s) => ({ thumbs: { ...s.thumbs, [msg.seat]: thumb } }));
          socket?.send({ t: 'thumb', thumb });
        } catch (error) {
          console.error('The face thumbnail did not encode', error);
        }
        clockSync?.sample(DEFAULT_NET.syncJoinSamples);
        clockSync?.startHeartbeat();
        options.onLobby();
        break;
      }
      case 'room_state':
        store.setState({ room: msg.room });
        break;
      case 'thumb':
        store.setState((s) => ({ thumbs: { ...s.thumbs, [msg.seat]: msg.thumb } }));
        break;
      case 'battle_start':
        inBattle = true;
        store.setState({ room: msg.room, lastResult: null, catches: [], finale: null });
        options.onBattle();
        break;
      case 'round_result':
        store.setState((s) => ({
          room: msg.room,
          lastResult: {
            roundId: msg.roundId,
            arrow: msg.arrow,
            second: msg.second,
            outcomes: msg.outcomes,
            saved: msg.saved,
          },
          catches: [
            ...s.catches,
            ...msg.outcomes
              .filter((o) => o.caught)
              .map((o) => ({
                seat: o.seat,
                roundId: msg.roundId,
                // The finger this player matched, for their poster.
                arrow: matchedFinger(o.reading, msg.arrow, msg.second),
                reading: o.reading,
                livesAfter: o.livesAfter,
                saved: msg.saved,
              })),
          ],
        }));
        clockSync?.sample(DEFAULT_NET.syncBetweenRounds);
        break;
      case 'battle_over':
        inBattle = false;
        store.setState((s) => ({
          room: msg.room,
          finale: {
            winnerSeat: msg.winnerSeat,
            rounds: s.lastResult?.roundId ?? 0,
            catches: s.catches,
          },
        }));
        options.onOver();
        break;
      case 'room_closed':
        closed();
        break;
      case 'error': {
        const text = msg.fatal ? ERROR_TEXT[msg.code] : undefined;
        if (text) fail(text);
        else console.warn('The host reported an error:', msg.code);
        break;
      }
    }
  };

  const attach = (opened: BattleSocket) => {
    socket = opened;
    clockSync = createClockSync(opened, performanceClock, timeoutScheduler);
    // The match host listens first, so it is up to date when a screen changes.
    matchHost = createBattleMatchHost(opened, clockSync);
    opened.onMessage(onMessage);
    opened.onClose(closed);
    opened.send({ t: 'hello', name: options.name, build: BATTLE_BUILD });
  };

  const open = async () => {
    const { target, wrapLink } = options;
    if (target.kind === 'join') {
      const link = await connectLink(target.code, { wrapLink, prefix: BATTLE_PEER_PREFIX });
      if (left) link.close();
      else attach(createBattleSocket(link));
      return;
    }
    let referee: ReturnType<typeof createBattleReferee> | null = null;
    const room = await hostRoom({ onGuest: (link) => referee?.connect(link), wrapLink, prefix: BATTLE_PEER_PREFIX });
    if (left) {
      room.close();
      return;
    }
    referee = createBattleReferee({
      code: room.code,
      clock: performanceClock,
      scheduler: timeoutScheduler,
      seed: crypto.getRandomValues(new Uint32Array(1))[0]!,
    });
    // Later than the queued Leave, so the referee can tell the guests first.
    closeRoom = () =>
      setTimeout(() => {
        referee?.close();
        room.close();
      }, 0);
    // The host's own player talks to its referee over a loopback, and so takes seat 0.
    const [mine, theirs] = createLoopback();
    referee.connect(theirs);
    attach(createBattleSocket(mine));
  };

  return {
    start() {
      store.getState().resetRoom();
      store.setState({ connecting: true, notice: null });
      open().catch((error: unknown) => {
        console.error('Could not open the battle room', error);
        fail(CONNECT_TEXT[error instanceof ConnectError ? error.problem : 'NO_BROKER']);
      });
    },
    get matchHost() {
      return matchHost;
    },
    /** Host only: start a battle with everyone in the room. */
    startBattle: (chosen: SoloOptions) => socket?.send({ t: 'start', options: chosen }),
    leave() {
      if (!left) {
        socket?.send({ t: 'leave' });
        tearDown();
      }
      store.getState().resetRoom();
    },
  };
}
