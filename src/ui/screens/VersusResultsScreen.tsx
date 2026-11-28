import { useEffect, type ReactNode } from 'react';
import { playSound } from '../../audio/play';
import { loseSound, winSound } from '../../audio/sfx';
import { useMatchStore } from '../../stores/matchStore';
import { useOnlineStore, type ClosedReason } from '../../stores/onlineStore';
import { matchOverText, winnerText } from '../describe';
import { GlossButton } from '../kit/GlossButton';
import { Hearts } from '../kit/Hearts';
import { Page } from '../kit/Page';
import { Panel } from '../kit/Panel';
import { useRivalName } from '../useRivalName';

export function VersusResultsScreen({
  scene,
  closedText,
  onRematch,
  onNewRoom,
  onExit,
}: {
  scene: ReactNode;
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
  useEffect(() => playSound(won ? winSound : loseSound), [won]);
  const asked = room?.seats[mySeat]?.rematch ?? false;
  const rivalAsked = room?.seats[rivalSeat]?.rematch ?? false;
  // A dropped match has no winner and the room's own notice says why.
  const reason = over && !(closed && over.reason === 'ABANDONED');

  return (
    <Page title={over ? winnerText(over, mySeat, rival) : 'Match over'}>
      {scene}
      {closed && (
        <Panel role="alert" className="w-full">
          <p className="font-display text-3xl">{closedText[closed]}</p>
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
        <GlossButton onClick={onNewRoom}>New room</GlossButton>
      ) : (
        <>
          {rivalAsked && <p role="status">{rival} wants a rematch.</p>}
          <GlossButton disabled={asked} onClick={onRematch}>
            {asked ? `Waiting for ${rival}` : 'Rematch'}
          </GlossButton>
        </>
      )}
      <GlossButton variant="plain" onClick={onExit}>
        Exit
      </GlossButton>
    </Page>
  );
}
