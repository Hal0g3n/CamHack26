// A battle royale player's view of the battle as a `MatchHost`, so the shared round controller,
// input and beats drive it. It only relays: the host's referee resolves every round. From this
// player's side it looks like Endless: seat 0 is "me" and seat 1 is the finger. There are no points.
import {
  DEFAULT_RULES,
  DEFAULT_TIMING,
  createMatch,
  endMatch,
  roundTiming,
  soloConfig,
  type MatchOver,
  type MatchState,
  type RoundReading,
  type TimingConfig,
} from '../engine';
import type { ClockSync } from '../net/clockSync';
import type { BattleSocket } from '../net/battleSocket';
import type { HostEvent, MatchHost } from './MatchHost';

export function createBattleMatchHost(socket: BattleSocket, clockSync: ClockSync): MatchHost {
  const listeners = new Set<(e: HostEvent) => void>();
  let mySeat = 0; // the room seat; the match view always uses seat 0
  let battleId = '';
  let state: MatchState | null = null;
  let baseTiming: TimingConfig = DEFAULT_TIMING;

  const emit = (event: HostEvent) => {
    for (const cb of [...listeners]) cb(event);
  };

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
      case 'battle_start': {
        battleId = msg.battleId;
        const me = msg.room.players.find((p) => p.seat === mySeat);
        state = createMatch('ENDLESS', 1, { ...DEFAULT_RULES, startingLives: msg.room.options.lives });
        // The settings give the base timing; each round sends its beat.
        baseTiming = soloConfig(msg.room.options).timing;
        // A player who joined mid-battle only watches.
        if (!me?.alive) state = endMatch(state, { winnerSeat: 1, reason: 'LIVES' });
        emit({ type: 'RESUMED', state });
        if (state.over) emit({ type: 'MATCH_OVER', over: state.over, state, immediate: true });
        break;
      }
      case 'round_schedule':
        if (msg.battleId !== battleId || !state || state.over) break;
        emit({
          type: 'ROUND_SCHEDULED',
          roundId: msg.roundId,
          t0Ms: msg.t0Server - clockSync.offsetMs(),
          attackerSeat: 1,
          timing: roundTiming(baseTiming, msg.beatMs, msg.unique),
          attackPreview: msg.arrow,
          ...(msg.unique && { unique: msg.unique }),
          ...(msg.speedUp && { speedUp: msg.speedUp }),
        });
        break;
      case 'round_result': {
        if (msg.battleId !== battleId || !state || state.over) break;
        const mine = msg.outcomes.find((o) => o.seat === mySeat);
        if (!mine) break;
        const lost = mine.livesAfter < state.lives[0];
        const next: MatchState = {
          ...state,
          roundId: msg.roundId + 1,
          lives: [mine.livesAfter, state.lives[1]],
          resolvedRounds: state.resolvedRounds + 1,
          over: mine.livesAfter <= 0 ? { winnerSeat: 1, reason: 'LIVES' } : null,
        };
        state = next;
        emit({
          type: 'ROUND_RESULT',
          roundId: msg.roundId,
          readings: [mine.reading, { kind: 'DIRECTION', direction: msg.arrow, onsetMs: 0 }],
          // Caught but saved (everyone was caught) costs nothing, so it reads as a dodge.
          outcome: { kind: lost ? 'HIT' : 'SAFE', lifeLostSeat: lost ? 0 : null },
          state: next,
          recalibrate: false,
          saved: mine.caught && !lost,
        });
        break;
      }
      case 'battle_over':
        if (msg.battleId === battleId) {
          finish({ winnerSeat: msg.winnerSeat === mySeat ? 0 : 1, reason: 'LIVES' });
        }
        break;
    }
  });
  socket.onClose(() => finish({ winnerSeat: null, reason: 'ABANDONED' }));

  return {
    mySeat: 0,
    subscribe(cb) {
      listeners.add(cb);
      // The battle can start before the battle screen is listening.
      if (state) {
        cb({ type: 'RESUMED', state });
        if (state.over) cb({ type: 'MATCH_OVER', over: state.over, state, immediate: true });
      }
      return () => void listeners.delete(cb);
    },
    markReady(roundId) {
      if (state && !state.over) socket.send({ t: 'ready', battleId, roundId });
    },
    submit(roundId: number, reading: RoundReading) {
      if (state && !state.over) socket.send({ t: 'round_commit', battleId, roundId, reading });
    },
    pause() {}, // online battles do not pause
    resume() {},
    rematch() {},
    leave: () => socket.send({ t: 'leave' }),
  };
}
