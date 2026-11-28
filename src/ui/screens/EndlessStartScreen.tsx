import type { DirectionInputProvider } from '../../input/DirectionInputProvider';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { Button } from '../kit/Button';
import { Page } from '../kit/Page';

export function EndlessStartScreen({
  input,
}: {
  input: DirectionInputProvider | null | undefined;
}) {
  const goTo = useSessionStore((s) => s.goTo);
  const best = useSettingsStore((s) => s.bestScore);
  return (
    <Page title="Endless">
      <p>Dodge the finger! Turn ON the beat.</p>
      <p>Best score: {best}</p>
      {input === null && <p role="status">Webcam input arrives in Phase 3.</p>}
      {input && !input.capabilities.needsCamera && (
        <p>Keyboard mode: press an arrow during the countdown to turn on the beat.</p>
      )}
      <Button disabled={!input} onClick={() => goTo('match')}>
        Start run
      </Button>
      <Button disabled={!input} onClick={() => goTo('practice')}>
        Practice
      </Button>
      <Button onClick={() => goTo('faceCapture')}>Take your face photo</Button>
      <Button onClick={() => goTo('title')}>Back</Button>
    </Page>
  );
}
