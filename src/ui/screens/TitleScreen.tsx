import type { ReactNode } from 'react';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { Button } from '../kit/Button';
import { Page } from '../kit/Page';

export function TitleScreen({ placeholder }: { placeholder: ReactNode }) {
  const goTo = useSessionStore((s) => s.goTo);
  const best = useSettingsStore((s) => s.bestScore);
  return (
    <Page title="Look Away!">
      {placeholder}
      <Button onClick={() => goTo('endlessStart')}>Endless</Button>
      <Button disabled>Online (coming later)</Button>
      <p>Best score: {best}</p>
    </Page>
  );
}
