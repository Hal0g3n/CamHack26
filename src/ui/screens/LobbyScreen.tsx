import type { SeatView } from '../../protocol/messages';
import { useOnlineStore } from '../../stores/onlineStore';
import { ConnectionNotice } from '../hud/ConnectionNotice';
import { Button } from '../kit/Button';
import { Page } from '../kit/Page';
import { Panel } from '../kit/Panel';
import { RoomCode } from '../kit/RoomCode';
import { rivalName } from '../describe';

const status = (seat: SeatView) =>
  seat.ready ? 'Ready ✓' : seat.faceAcked ? 'Not ready yet' : 'Setting up…';

export function LobbyScreen({
  onReady,
  onLeave,
}: {
  onReady: () => void;
  onLeave: () => void;
}) {
  const { code, mySeat, room, rivalFace } = useOnlineStore();
  const mine = room?.seats[mySeat] ?? null;
  const rival = room?.seats[mySeat === 0 ? 1 : 0] ?? null;
  const canReady = Boolean(mine?.faceAcked && rival && rivalFace && !mine.ready);
  return (
    <Page title="Lobby">
      {code && <RoomCode code={code} />}
      {!(rival && rivalFace) && (
        <p role="status" className="font-display text-xl">
          {rival ? 'Receiving their face…' : 'Waiting for a rival. Share the code.'}
        </p>
      )}
      <Panel className="w-full">
        <p>
          YOU: {mine ? status(mine) : '…'}
          <br />
          {rivalName(rival?.name)}: {rival ? status(rival) : 'Not here yet'}
        </p>
      </Panel>
      <ConnectionNotice warnBad />
      <Button disabled={!canReady} onClick={onReady}>
        {mine?.ready ? 'Waiting for your rival' : 'Ready'}
      </Button>
      <p>Keep this tab visible while you play.</p>
      <Button variant="plain" size="sm" onClick={onLeave}>
        Leave
      </Button>
    </Page>
  );
}
