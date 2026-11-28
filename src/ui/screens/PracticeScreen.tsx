import { useEffect, useState } from 'react';
import { scheduleRoundBeats } from '../../audio/beatScheduler';
import type { DirectionInputProvider } from '../../input/DirectionInputProvider';
import { performanceClock, timeoutScheduler } from '../../match/clock';
import { startPractice, type PracticeView } from '../../match/practice';
import { useSessionStore } from '../../stores/sessionStore';
import { GlossButton } from '../kit/GlossButton';
import { Page } from '../kit/Page';
import { practiceText } from '../describe';
import { HealthNotice } from '../HealthNotice';
import { Countdown } from '../hud/Countdown';
import { SelfView } from '../hud/SelfView';
import { Panel } from '../kit/Panel';

export function PracticeScreen({ input }: { input: DirectionInputProvider }) {
  const goTo = useSessionStore((s) => s.goTo);
  const [view, setView] = useState<PracticeView>({ beat: null, reading: null });

  useEffect(() => {
    void input.start();
    const stop = startPractice({
      input,
      clock: performanceClock,
      scheduler: timeoutScheduler,
      audio: { scheduleRoundBeats },
      onChange: setView,
    });
    return () => {
      stop();
      input.stop();
    };
  }, [input]);

  return (
    <Page title="Practice">
      <p className="font-display text-3xl">Turn ON the beat!</p>
      <HealthNotice input={input} />
      <div className="flex h-60 items-center justify-center">
        <Countdown beat={view.beat} />
      </div>
      <Panel className="flex min-h-20 w-full flex-col items-center justify-center">
        <p className="font-display text-3xl" aria-live="polite">
          {view.reading && practiceText(view.reading)}
        </p>
      </Panel>
      <SelfView input={input} />
      <GlossButton onClick={() => goTo('endlessStart')}>Skip practice</GlossButton>
    </Page>
  );
}
