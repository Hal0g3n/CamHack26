import type { SeatView } from '../../protocol/messages';
import { useOnlineStore } from '../../stores/onlineStore';
import { useSessionStore } from '../../stores/sessionStore';
import { ConnectionNotice } from '../hud/ConnectionNotice';
import { useConsoleNav } from '../dl/useConsoleNav';
import { FacePhoto } from '../kit/FacePhoto';
import { RoomCode } from '../kit/RoomCode';
import { rivalName } from '../describe';

const status = (seat: SeatView) =>
  seat.ready ? 'Ready ✓' : seat.faceAcked ? 'Not ready yet' : 'Setting up…';

/** The 1v1 Duel room: the code to share, both players' cards, then Ready. */
export function LobbyScreen({
  onReady,
  onLeave,
}: {
  onReady: () => void;
  onLeave: () => void;
}) {
  useConsoleNav(onLeave);
  const { code, mySeat, room, rivalFace, avatar } = useOnlineStore();
  const ownFace = useSessionStore((s) => s.ownFace);
  const mine = room?.seats[mySeat] ?? null;
  const rival = room?.seats[mySeat === 0 ? 1 : 0] ?? null;
  const canReady = Boolean(mine?.faceAcked && rival && rivalFace && !mine.ready);
  return (
    <main className="dl-main">
      <section className="dl-card">
        <div className="dl-screenhead">
          <button type="button" className="dl-btn sm dl-back" data-nav onClick={onLeave}>
            <i className="dl-tri l" />
            Leave
          </button>
          <h2 className="dl-h2">1v1 Duel</h2>
        </div>
        <p style={{ margin: 0, fontWeight: 900 }}>Room code. Send this to your opponent:</p>
        {code && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <div className="dl-bcode" aria-hidden="true">
              {code}
            </div>
            <RoomCode code={code} />
          </div>
        )}
        <div className="dl-plist">
          <div className="dl-pcard me">
            {avatar !== 'stock' && ownFace ? <FacePhoto face={ownFace} className="h-24 w-24" /> : <span className="ph" />}
            <b>You</b>
            <span>{mine ? status(mine) : '…'}</span>
            <em>You</em>
          </div>
          <div className={`dl-pcard${rival ? '' : ' empty'}`}>
            {rival && rivalFace ? <FacePhoto face={rivalFace} alt="Opponent's face photo" className="h-24 w-24" /> : <span className="ph" />}
            <b>{rival ? rivalName(rival.name) : 'Waiting…'}</b>
            <span>{rival ? status(rival) : 'Share the code'}</span>
          </div>
        </div>
        <p role="status" style={{ fontWeight: 900 }}>
          {!rival
            ? 'Waiting for your opponent to join…'
            : !rivalFace
              ? 'Receiving their face…'
              : mine?.ready
                ? 'Waiting for your opponent to press Ready…'
                : 'Opponent here. Press Ready!'}
        </p>
        <ConnectionNotice warnBad />
        <div className="dl-btns">
          <button type="button" className="dl-btn go big" data-nav data-first disabled={!canReady} onClick={onReady}>
            {mine?.ready ? 'Waiting…' : 'Ready'}
          </button>
        </div>
        <p className="dl-muted">Keep this tab visible while you play. Roles swap every round; first to 3 catches wins.</p>
      </section>
    </main>
  );
}
