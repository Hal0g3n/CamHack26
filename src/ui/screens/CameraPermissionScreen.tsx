import type { CameraProblem } from '../../vision/camera';
import { FAULT_TEXT } from '../cameraProblems';
import { ReloadMessage } from '../ErrorBoundary';
import { CameraSelect } from '../kit/CameraSelect';
import { GlossButton } from '../kit/GlossButton';
import { Page } from '../kit/Page';
import { Panel } from '../kit/Panel';

export type CameraStatus =
  | { step: 'explain' }
  | { step: 'loading'; message: string }
  | { step: 'camera-failed'; problem: CameraProblem | 'unplugged' }
  | { step: 'model-failed' };

/** Why the camera is needed, plus every loading and failure state. */
export function CameraPermissionScreen({
  status,
  cameras,
  onStart,
  onBack,
  title = 'Your face',
  reason = 'We use your camera to put your face on the floating helmet.',
}: {
  title?: string;
  reason?: string;
  status: CameraStatus;
  cameras: MediaDeviceInfo[];
  onStart: (deviceId?: string) => void;
  onBack: () => void;
}) {
  const canRetry =
    status.step === 'camera-failed' &&
    status.problem !== 'insecure' &&
    status.problem !== 'unsupported';
  return (
    <Page title={title}>
      {status.step === 'explain' && (
        <>
          <Panel className="w-full">
            <p>{reason}</p>
            <p>The video stays on your device.</p>
          </Panel>
          <GlossButton onClick={() => onStart()}>Allow camera</GlossButton>
        </>
      )}
      {status.step === 'loading' && (
        <div role="status" className="flex flex-col items-center gap-2">
          <progress aria-label={status.message} />
          <p>{status.message}</p>
        </div>
      )}
      {status.step === 'camera-failed' && (
        <Panel role="alert" className="w-full">
          <p className="font-display text-3xl">{FAULT_TEXT[status.problem].title}</p>
          <p>{FAULT_TEXT[status.problem].help}</p>
        </Panel>
      )}
      {status.step === 'model-failed' && (
        <>
          <Panel role="alert" className="w-full">
            <p className="font-display text-3xl">{FAULT_TEXT.model.title}</p>
            <p>Check your connection, then retry.</p>
          </Panel>
          {/* Some browsers keep a failed download until the page is reloaded. */}
          <ReloadMessage text="Still failing?" />
        </>
      )}
      {(canRetry || status.step === 'model-failed') && (
        <GlossButton onClick={() => onStart()}>Retry</GlossButton>
      )}
      {canRetry && cameras.length > 1 && <CameraSelect cameras={cameras} onChoose={onStart} />}
      <GlossButton variant="plain" size="sm" onClick={onBack}>
        Back
      </GlossButton>
    </Page>
  );
}
