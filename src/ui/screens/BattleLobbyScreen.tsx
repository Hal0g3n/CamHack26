import { useState } from 'react';
import { DEFAULT_BATTLE, type SoloOptions } from '../../engine';
import { useBattleStore } from '../../stores/battleStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useConsoleNav } from '../dl/useConsoleNav';
import { RoomCode } from '../kit/RoomCode';
import { rivalName } from '../describe';
import { BattleFinale } from './BattleFinale';
import { GameSettingsMenu } from './GameSettingsMenu';

/** The battle royale room: the code to share, everyone's card, the last winner and Start. */
export function BattleLobbyScreen({
  onStart,
  onLeave,
}: {
  onStart: (options: SoloOptions) => void;
  onLeave: () => void;
}) {
  const finale = useBattleStore((s) => s.finale);
  const closeFinale = () => useBattleStore.setState({ finale: null });
  // The host's game settings popup, as in solo.
  const [menuWanted, setMenuWanted] = useState(false);
  const options = useSettingsStore((s) => s.battle);
  const setOptions = useSettingsStore((s) => s.setBattle);
  const code = useBattleStore((s) => s.code);
  const room = useBattleStore((s) => s.room);
  const mySeat = useBattleStore((s) => s.mySeat);
  const thumbs = useBattleStore((s) => s.thumbs);
  const players = room?.players ?? [];
  const isHost = mySeat === 0;
  const enough = players.length >= DEFAULT_BATTLE.minPlayers;
  // It closes by itself if too few players are left.
  const menuOpen = menuWanted && isHost && enough;
  // Esc or B closes the popup or the Wall of Shame first, then leaves.
  let back = onLeave;
  if (menuOpen) back = () => setMenuWanted(false);
  else if (finale) back = closeFinale;
  useConsoleNav(back);
  const nameOf = (seat: number, name: string) => (seat === mySeat ? 'You' : rivalName(name || `Player ${seat + 1}`));
  const winner = room?.winnerSeat === null || room?.winnerSeat === undefined ? null : players.find((p) => p.seat === room.winnerSeat);

  let status = 'Waiting for the host to start…';
  if (isHost) {
    status = enough
      ? `${players.length} players ready. Start when everyone's in!`
      : 'Waiting for friends to join…';
  }

  return (
    <>
    {menuOpen && (
      <GameSettingsMenu
        title="Battle royale"
        options={options}
        onChange={setOptions}
        note="These settings apply to everyone in the battle."
        onClose={() => setMenuWanted(false)}
        onStart={() => {
          setMenuWanted(false);
          onStart(options);
        }}
      />
    )}
    {finale && (
      <BattleFinale
        finale={finale}
        onClose={closeFinale}
        onRematch={
          isHost && enough
            ? () => {
                closeFinale();
                setMenuWanted(true);
              }
            : undefined
        }
      />
    )}
    <main className="dl-main" inert={finale !== null || menuOpen}>
      <section className="dl-card">
        <div className="dl-screenhead">
          <button type="button" className="dl-btn sm dl-back" data-nav onClick={onLeave}>
            <i className="dl-tri l" />
            Leave
          </button>
          <h2 className="dl-h2">Battle royale</h2>
        </div>
        {winner && (
          <div className="dl-winner" role="status">
            {thumbs[winner.seat] ? <img src={thumbs[winner.seat]} alt="" /> : <span className="ph" />}
            <div>
              <span style={{ fontWeight: 900 }}>Winner</span>
              <b>
                {nameOf(winner.seat, winner.name)}
                {winner.seat === mySeat ? '!' : ''}
              </b>
              <span className="dl-muted">
                {isHost ? 'Press Start for a rematch.' : 'Waiting for the host to start a rematch.'}
              </span>
            </div>
          </div>
        )}
        <p style={{ margin: 0, fontWeight: 900 }}>Room code. Send this to your friends:</p>
        {code && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <div className="dl-bcode" aria-hidden="true">
              {code}
            </div>
            <RoomCode code={code} />
          </div>
        )}
        <div className="dl-plist">
          {players.map((p) => (
            <div key={p.seat} className={`dl-pcard${p.seat === mySeat ? ' me' : ''}`}>
              {thumbs[p.seat] ? <img src={thumbs[p.seat]} alt="" /> : <span className="ph" />}
              <b>{nameOf(p.seat, p.name)}</b>
              <span>{p.seat === 0 ? 'Host' : 'Joined'}</span>
              {p.seat === mySeat && <em>You</em>}
            </div>
          ))}
          {Array.from({ length: Math.max(0, DEFAULT_BATTLE.minPlayers - players.length) }, (_, i) => (
            <div key={`empty-${i}`} className="dl-pcard empty">
              <span className="ph" />
              <b>Waiting…</b>
              <span>Share the code</span>
            </div>
          ))}
        </div>
        <p role="status" style={{ fontWeight: 900 }}>
          {status} ({players.length}/{DEFAULT_BATTLE.maxPlayers})
        </p>
        <div className="dl-btns">
          {isHost && (
            <button type="button" className="dl-btn go big" data-nav data-first disabled={!enough} onClick={() => setMenuWanted(true)}>
              {winner ? 'Rematch' : 'Start battle'}
            </button>
          )}
        </div>
        <p className="dl-muted">
          Everyone dodges the same finger. Keep this tab visible while you play. If everyone is caught in the same
          round, nobody loses a life. Rounds come in batches of 5: it gets faster after each one, and special
          rounds can be switched on or off when the host starts.
        </p>
      </section>
    </main>
    </>
  );
}
