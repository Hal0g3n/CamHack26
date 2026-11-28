import type { ReactNode } from 'react';
import { useSettingsStore } from '../../stores/settingsStore';
import { GlossButton } from '../kit/GlossButton';
import { Page } from '../kit/Page';

export function TitleScreen({
  scene,
  onEndless,
  onOnline,
  onSettings,
  onAbout,
}: {
  scene: ReactNode;
  /** `undefined` while input is loading. */
  onEndless: (() => void) | undefined;
  onOnline: () => void;
  onSettings: () => void;
  onAbout: () => void;
}) {
  const best = useSettingsStore((s) => s.bestScore);
  return (
    <Page title="Look Away!">
      {scene}
      <GlossButton disabled={!onEndless} onClick={onEndless}>
        Endless
      </GlossButton>
      <GlossButton variant="primary" onClick={onOnline}>
        Online
      </GlossButton>
      <div className="flex flex-wrap justify-center gap-2">
        <GlossButton variant="plain" size="sm" onClick={onSettings}>
          Settings
        </GlossButton>
        <GlossButton variant="plain" size="sm" onClick={onAbout}>
          About &amp; privacy
        </GlossButton>
      </div>
      <p className="font-display text-2xl">Best score: {best}</p>
      <p>Your camera video stays on your device.</p>
    </Page>
  );
}
