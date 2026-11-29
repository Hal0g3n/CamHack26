import { useEffect } from 'react';
import { playSound } from '../../audio/play';
import { loseSound } from '../../audio/sfx';
import { playWinFanfare } from '../../audio/winFanfare';
import { useMatchStore } from '../../stores/matchStore';
import { useOnlineStore, type ClosedReason } from '../../stores/onlineStore';
import { matchOverText, winnerText } from '../describe';
import { Button } from '../kit/Button';
import { Confetti } from '../kit/Confetti';
import { WinBurst } from '../kit/WinBurst';
import { Hearts } from '../kit/Hearts';
import { Page } from '../kit/Page';
import { Panel } from '../kit/Panel';
import { useFocusOnMount } from '../useFocusOnMount';
import { useRivalName } from '../useRivalName';

export function VersusResultsScreen({
  closedText,
  onRematch,
  onNewRoom,
  onExit,
}: {
  closedText: Record<ClosedReason, string>;
  onRematch: () => void;
  onNewRoom: () => void;
  onExit: () => void;
}) {
  const over = useMatchStore((s) => s.over);
  const lives = useMatchStore((s) => s.lives);
  const mySeat = useMatchStore((s) => s.mySeat);
  const closed = useOnlineStore((s) => s.closed);
  const room = useOnlineStore((s) => s.room);
  const rival = useRivalName();
  const rivalSeat = mySeat === 0 ? 1 : 0;
  const won = over?.winnerSeat === mySeat;
  const winHeading = useFocusOnMount<HTMLHeadingElement>();
  useEffect(() => (won ? playWinFanfare() : playSound(loseSound)), [won]);
  const asked = room?.seats[mySeat]?.rematch ?? false;
  const rivalAsked = room?.seats[rivalSeat]?.rematch ?? false;
  // A dropped match has no winner and the room's own notice says why.
  const reason = over && !(closed && over.reason === 'ABANDONED');

  return (
    // A win has its own big heading below, so the page title is left out.
    <Page title={won ? undefined : over ? winnerText(over, mySeat, rival) : 'Match over'}>
      {won && (
        <>
          <Confetti />
          <WinBurst />
          <Panel className="w-full text-center">
            <h2 ref={winHeading} tabIndex={-1} className="font-display text-4xl focus:outline-hidden">
              YOU WIN!
            </h2>
            <p>Nice dodging. {rival} never stood a chance.</p>
          </Panel>
        </>
      )}
      {closed && (
        <Panel role="alert" className="w-full">
          <p className="font-display text-2xl">{closedText[closed]}</p>
        </Panel>
      )}
      <Panel className="flex w-full flex-col items-center gap-2">
        {reason && <p>{matchOverText(over, mySeat, rival)}</p>}
        <p className="flex items-center gap-2">
          <span className="font-display text-xl">YOU</span>
          <Hearts lives={lives[mySeat]} />
        </p>
        <p className="flex items-center gap-2">
          <span className="font-display text-xl">{rival}</span>
          <Hearts lives={lives[rivalSeat]} />
        </p>
      </Panel>
      {closed ? (
        <Button onClick={onNewRoom}>New room</Button>
      ) : (
        <>
          {rivalAsked && <p role="status">{rival} wants a rematch.</p>}
          <Button disabled={asked} onClick={onRematch}>
            {asked ? `Waiting for ${rival}` : 'Rematch'}
          </Button>
        </>
      )}
      <Button variant="plain" onClick={onExit}>
        Exit
      </Button>
    </Page>
  );
}
