import { useEffect, useState } from 'react';
import { scheduleRoundBeats } from '../../audio/beatScheduler';
import type { DirectionInputProvider } from '../../input/DirectionInputProvider';
import { performanceClock, timeoutScheduler } from '../../match/clock';
import { startPractice, type PracticeView } from '../../match/practice';
import { useSessionStore } from '../../stores/sessionStore';
import { Button } from '../kit/Button';
import { Page } from '../kit/Page';
import { practiceText } from '../describe';
import { HealthNotice } from '../HealthNotice';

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
      <p>Turn ON the beat!</p>
      <HealthNotice input={input} />
      <p className="min-h-24 font-display text-7xl">{view.beat}</p>
      <p className="min-h-8 text-2xl" aria-live="polite">
        {view.reading && practiceText(view.reading)}
      </p>
      <Button onClick={() => goTo('endlessStart')}>Skip practice</Button>
    </Page>
  );
}
