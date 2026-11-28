import type { DirectionInputProvider } from '../../input/DirectionInputProvider';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { GlossButton } from '../kit/GlossButton';
import { Page } from '../kit/Page';
import { Panel } from '../kit/Panel';

export function EndlessStartScreen({
  input,
}: {
  input: DirectionInputProvider | null | undefined;
}) {
  const goTo = useSessionStore((s) => s.goTo);
  const hasFace = useSessionStore((s) => s.ownFace !== null);
  const calibrated = useSessionStore((s) => s.calibrated);
  const best = useSettingsStore((s) => s.bestScore);
  const needsCalibration = input?.capabilities.needsCalibration ?? false;
  const ready = Boolean(input) && (!needsCalibration || calibrated);
  return (
    <Page title="Endless">
      <Panel className="w-full">
        <p className="font-display text-3xl">Dodge the finger! Turn ON the beat.</p>
        <p>Best score: {best}</p>
      </Panel>
      {input === null && <p role="status">Input did not load. Reload the page.</p>}
      {input && !input.capabilities.needsCamera && (
        <p>Keyboard mode: press an arrow during the countdown to turn on the beat.</p>
      )}
      <GlossButton disabled={!ready} onClick={() => goTo('match')}>
        Start run
      </GlossButton>
      <GlossButton variant="primary" disabled={!ready} onClick={() => goTo('practice')}>
        Practice
      </GlossButton>
      <GlossButton variant="primary" size="sm" onClick={() => goTo('faceCapture')}>
        {hasFace ? 'Retake photo' : 'Take your face photo'}
      </GlossButton>
      {needsCalibration && (
        <GlossButton variant="primary" size="sm" onClick={() => goTo('calibration')}>
          {calibrated ? 'Recalibrate' : 'Calibrate'}
        </GlossButton>
      )}
      <GlossButton variant="plain" size="sm" onClick={() => goTo('title')}>
        Back
      </GlossButton>
    </Page>
  );
}
