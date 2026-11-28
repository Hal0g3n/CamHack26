import { useEffect, type ReactNode } from 'react';
import { playSound } from '../../audio/play';
import { loseSound, winSound } from '../../audio/sfx';
import { useMatchStore } from '../../stores/matchStore';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { GlossButton } from '../kit/GlossButton';
import { StarBurst } from '../hud/StarBurst';
import { Badge } from '../kit/Badge';
import { Page } from '../kit/Page';
import { Panel } from '../kit/Panel';

export function ResultsScreen({ scene }: { scene: ReactNode }) {
  const goTo = useSessionStore((s) => s.goTo);
  const score = useMatchStore((s) => s.score);
  const newBest = useMatchStore((s) => s.newBest);
  const best = useSettingsStore((s) => s.bestScore);
  useEffect(() => playSound(newBest ? winSound : loseSound), [newBest]);
  return (
    <Page title="Run over">
      {scene}
      <Panel className="w-full">
        <p className="font-display text-4xl">Score: {score}</p>
        <p>Best: {best}</p>
      </Panel>
      {newBest && (
        <div className="relative isolate py-4">
          <StarBurst />
          <Badge
            tone="gold"
            icon={<path d="M12 1l3 7.5 8 .6-6 5.2 2 7.9-7-4.3-7 4.3 2-7.9-6-5.2 8-.6z" />}
          >
            New best!
          </Badge>
        </div>
      )}
      <GlossButton onClick={() => goTo('match')}>Play again</GlossButton>
      <GlossButton variant="plain" onClick={() => goTo('title')}>
        Exit
      </GlossButton>
    </Page>
  );
}
