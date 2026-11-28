import type { ReactNode } from 'react';
import { useMatchStore } from '../../stores/matchStore';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { GlossButton } from '../kit/GlossButton';
import { Page } from '../kit/Page';

export function ResultsScreen({ scene }: { scene: ReactNode }) {
  const goTo = useSessionStore((s) => s.goTo);
  const score = useMatchStore((s) => s.score);
  const newBest = useMatchStore((s) => s.newBest);
  const best = useSettingsStore((s) => s.bestScore);
  return (
    <Page title="Run over">
      {scene}
      <p className="text-3xl">Score: {score}</p>
      <p>Best: {best}</p>
      {newBest && <p className="font-display text-3xl text-gold">★ New best!</p>}
      <GlossButton onClick={() => goTo('match')}>Play again</GlossButton>
      <GlossButton onClick={() => goTo('title')}>Exit</GlossButton>
    </Page>
  );
}
