// Dev only (ARCHITECTURE §7.6). The marker must stay a load-time side effect.
import { useOnlineStore } from '../../stores/onlineStore';

console.info('__LOOKAWAY_DEV_ONLY__ botReady');

/** Presses Ready in the lobby and Rematch after each match. Returns a stop function. */
export function startBotReady(actions: { lobbyReady(): void; rematch(): void }): () => void {
  // The referee ignores a repeat, so every change may send again.
  return useOnlineStore.subscribe(({ room, mySeat, rivalFace }) => {
    const mine = room?.seats[mySeat];
    if (!room || !mine || !room.seats[mySeat === 0 ? 1 : 0]) return;
    if (room.phase === 'LOBBY' && mine.faceAcked && rivalFace && !mine.ready) actions.lobbyReady();
    else if (room.phase === 'MATCH_OVER' && !mine.rematch) actions.rematch();
  });
}
