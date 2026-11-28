// The player's side of an online match. It relays the referee's messages and never resolves a
// round itself.
import { DEFAULT_TIMING, endMatch, type MatchOver, type MatchState, type Seat } from '../engine';
import type { ClockSync } from '../net/clockSync';
import type { RoomSocket } from '../net/socket';
import type { HostEvent, MatchHost } from './MatchHost';

export function createRemoteMatchHost(socket: RoomSocket, clockSync: ClockSync): MatchHost {
  const listeners = new Set<(e: HostEvent) => void>();
  let mySeat: Seat = 0;
  let matchId = '';
  let state: MatchState | null = null;

  const emit = (event: HostEvent) => {
    for (const cb of [...listeners]) cb(event);
  };

  /** Ends the match outside a round result. A result that already ended it stands. */
  const finish = (over: MatchOver) => {
    if (!state || state.over) return;
    state = endMatch(state, over);
    emit({ type: 'MATCH_OVER', over, state, immediate: true });
  };

  socket.onMessage((msg) => {
    switch (msg.t) {
      case 'welcome':
        mySeat = msg.seat;
        break;
      case 'match_start':
        matchId = msg.match.matchId;
        state = msg.match;
        emit({ type: 'RESUMED', state });
        break;
      case 'round_schedule':
        if (msg.matchId !== matchId) break;
        emit({
          type: 'ROUND_SCHEDULED',
          roundId: msg.roundId,
          t0Ms: msg.t0Server - clockSync.offsetMs(),
          attackerSeat: msg.attackerSeat,
          timing: DEFAULT_TIMING,
        });
        break;
      case 'round_result':
        if (msg.matchId !== matchId) break;
        state = msg.match;
        emit({
          type: 'ROUND_RESULT',
          roundId: msg.roundId,
          readings: msg.readings,
          outcome: msg.outcome,
          state,
          recalibrate: false,
        });
        break;
      case 'match_over':
        finish({ winnerSeat: msg.winnerSeat, reason: msg.reason });
        break;
    }
  });
  // A dropped connection abandons the match (MULTIPLAYER §8).
  socket.onClose(() => finish({ winnerSeat: null, reason: 'ABANDONED' }));

  return {
    get mySeat() {
      return mySeat;
    },
    subscribe(cb) {
      listeners.add(cb);
      // The match can start, or even end, before the match screen is listening.
      if (state) {
        cb({ type: 'RESUMED', state });
        if (state.over) cb({ type: 'MATCH_OVER', over: state.over, state, immediate: true });
      }
      return () => void listeners.delete(cb);
    },
    markReady(roundId) {
      if (state && !state.over) socket.send({ t: 'ready', matchId, roundId });
    },
    submit(roundId, reading) {
      if (state && !state.over) socket.send({ t: 'round_commit', matchId, roundId, reading });
    },
    pause() {}, // online matches do not pause
    resume() {},
    rematch: () => socket.send({ t: 'rematch' }),
    leave: () => socket.send({ t: 'leave' }),
  };
}
