import { useEffect, useState } from 'react';
import type {
  DirectionInputProvider,
  InputFault,
  InputHealth,
} from '../input/DirectionInputProvider';
import { listCameras, openCamera, stopCamera } from '../vision/camera';
import { FAULT_TEXT } from './cameraProblems';
import { CameraSelect } from './kit/CameraSelect';
import { Button } from './kit/Button';

const TEXT: Record<Exclude<InputHealth, 'OK' | 'ERROR'>, string> = {
  NO_FACE: 'No face found. Face the camera.',
  LOW_FPS: 'Tracking is slow. Close other apps and tabs, or add more light.',
  NEEDS_CALIBRATION: 'Head tracking needs calibration.',
};

/** What went wrong, with a retry and a choice of camera. */
function Fault({ input, fault }: { input: DirectionInputProvider; fault: InputFault }) {
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  useEffect(() => {
    let live = true;
    listCameras().then(
      (found) => {
        if (live) setCameras(found);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [fault]);

  const reselect = (deviceId: string) => {
    stopCamera();
    // The tracker waits on this same opening, and reports it if it fails.
    openCamera(deviceId).catch(() => {});
    void input.start();
  };

  return (
    <>
      <p className="rounded-2xl border-3 border-ink bg-pop px-3 py-1 font-extrabold text-ink">
        <span aria-hidden="true">⚠ </span>
        {FAULT_TEXT[fault].title}. {FAULT_TEXT[fault].help}
      </p>
      <Button variant="plain" size="sm" onClick={() => void input.start()}>
        Retry camera
      </Button>
      {cameras.length > 1 && <CameraSelect cameras={cameras} onChoose={reselect} />}
    </>
  );
}

/** Plain words for any tracking problem. Re-renders only when the health changes. */
export function HealthNotice({
  input,
  hideNeedsCalibration = false,
}: {
  input: DirectionInputProvider;
  hideNeedsCalibration?: boolean;
}) {
  const [{ health, fault }, setState] = useState<{ health: InputHealth; fault: InputFault }>({
    health: 'OK',
    fault: 'tracking',
  });
  useEffect(
    () => input.onHealth((health) => setState({ health, fault: input.fault?.() ?? 'tracking' })),
    [input],
  );
  const hidden = health === 'OK' || (hideNeedsCalibration && health === 'NEEDS_CALIBRATION');
  return (
    <div role="status" className="flex min-h-6 flex-col items-center gap-2">
      {health === 'ERROR' ? (
        <Fault input={input} fault={fault} />
      ) : (
        !hidden && (
          <p className="rounded-2xl border-3 border-ink bg-pop px-3 py-1 font-extrabold text-ink">
            <span aria-hidden="true">⚠ </span>
            {TEXT[health as keyof typeof TEXT]}
          </p>
        )
      )}
    </div>
  );
}
