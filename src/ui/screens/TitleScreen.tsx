import type { ReactNode } from 'react';
import { useSettingsStore } from '../../stores/settingsStore';
import { GlossButton } from '../kit/GlossButton';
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
      <GlossButton disabled={!onEndless} onClick={onEndless}>
        Endless
      </GlossButton>
      <GlossButton disabled>Online (coming later)</GlossButton>
      <p>Best score: {best}</p>
    </Page>
  );
}
