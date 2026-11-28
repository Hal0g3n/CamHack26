import type { CameraProblem } from '../../vision/camera';
import { GlossButton } from '../kit/GlossButton';
import { Page } from '../kit/Page';
import { Panel } from '../kit/Panel';

export type CameraStatus =
  | { step: 'explain' }
  | { step: 'loading'; message: string }
  | { step: 'camera-failed'; problem: CameraProblem | 'unplugged' }
  | { step: 'model-failed' };

const PROBLEMS: Record<CameraProblem | 'unplugged', { title: string; help: string }> = {
  insecure: {
    title: 'This page is not secure',
    help: 'Browsers only allow the camera over HTTPS or on localhost.',
  },
  unsupported: {
    title: 'This browser cannot use the camera',
    help: 'Try a current version of Chrome or Edge.',
  },
  denied: {
    title: 'Camera access is blocked',
    help: 'Click the camera or lock icon in the address bar, allow the camera, then retry. If it was only dismissed, retry and choose Allow. Your system privacy settings can block it too.',
  },
  'not-found': { title: 'No camera found', help: 'Connect a camera, then retry.' },
  'in-use': {
    title: 'The camera is busy',
    help: 'Close other apps or tabs that use it, or pick another camera.',
  },
  unplugged: {
    title: 'The camera was disconnected',
    help: 'Reconnect it, or pick another camera.',
  },
  unknown: { title: 'The camera did not start', help: 'Retry, or pick another camera.' },
};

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
          <p className="font-display text-3xl">{PROBLEMS[status.problem].title}</p>
          <p>{PROBLEMS[status.problem].help}</p>
        </Panel>
      )}
      {status.step === 'model-failed' && (
        <Panel role="alert" className="w-full">
          <p className="font-display text-3xl">Face tracking did not load</p>
          <p>Check your connection, then retry.</p>
        </Panel>
      )}
      {(canRetry || status.step === 'model-failed') && (
        <GlossButton onClick={() => onStart()}>Retry</GlossButton>
      )}
      {canRetry && cameras.length > 1 && (
        <label className="flex flex-col gap-1">
          Use another camera
          <select
            className="min-h-12 rounded-pill border-4 border-ink bg-white px-4 text-ink"
            defaultValue=""
            onChange={(e) => onStart(e.target.value)}
          >
            <option value="" disabled>
              Choose…
            </option>
            {cameras.map((camera, i) => (
              <option key={camera.deviceId} value={camera.deviceId}>
                {camera.label || `Camera ${i + 1}`}
              </option>
            ))}
          </select>
        </label>
      )}
      <GlossButton variant="plain" size="sm" onClick={onBack}>
        Back
      </GlossButton>
    </Page>
  );
}
