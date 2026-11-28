import type { ReactNode } from 'react';
import { useSettingsStore } from '../../stores/settingsStore';
import { Button } from '../kit/Button';
import { Page } from '../kit/Page';

export function TitleScreen({
  scene,
  onEndless,
}: {
  scene: ReactNode;
  /** `undefined` while input is loading. */
  onEndless: (() => void) | undefined;
}) {
  const best = useSettingsStore((s) => s.bestScore);
  return (
    <Page title="Look Away!">
      {scene}
      <Button disabled={!onEndless} onClick={onEndless}>
        Endless
      </Button>
      <Button disabled>Online (coming later)</Button>
      <p>Best score: {best}</p>
    </Page>
  );
}
