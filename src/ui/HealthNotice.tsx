import { useEffect, useState } from 'react';
import type { DirectionInputProvider, InputHealth } from '../input/DirectionInputProvider';

const TEXT: Record<Exclude<InputHealth, 'OK'>, string> = {
  NO_FACE: 'No face found. Face the camera.',
  LOW_FPS: 'Tracking is slow. Close other apps and tabs, or add more light.',
  NEEDS_CALIBRATION: 'Head tracking needs calibration.',
  ERROR: 'The camera or head tracking stopped.',
};

/** Plain words for any tracking problem. Re-renders only when the health changes. */
export function HealthNotice({
  input,
  hideNeedsCalibration = false,
}: {
  input: DirectionInputProvider;
  hideNeedsCalibration?: boolean;
}) {
  const [health, setHealth] = useState<InputHealth>('OK');
  useEffect(() => input.onHealth(setHealth), [input]);
  const hidden = health === 'OK' || (hideNeedsCalibration && health === 'NEEDS_CALIBRATION');
  return (
    <div role="status" className="min-h-6">
      {!hidden && <p>⚠ {TEXT[health]}</p>}
      {health === 'ERROR' && (
        <button type="button" className="underline" onClick={() => void input.start()}>
          Retry camera
        </button>
      )}
    </div>
  );
}
