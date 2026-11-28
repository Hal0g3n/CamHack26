import { useMatchStore } from '../../stores/matchStore';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { Button } from '../kit/Button';
import { Page } from '../kit/Page';

export function ResultsScreen() {
  const goTo = useSessionStore((s) => s.goTo);
  const score = useMatchStore((s) => s.score);
  const newBest = useMatchStore((s) => s.newBest);
  const best = useSettingsStore((s) => s.bestScore);
  return (
    <Page title="Run over">
      <p className="text-3xl">Score: {score}</p>
      <p>Best: {best}</p>
      {newBest && <p className="font-display text-3xl text-gold">★ New best!</p>}
      <Button onClick={() => goTo('match')}>Play again</Button>
      <Button onClick={() => goTo('title')}>Exit</Button>
    </Page>
  );
}
