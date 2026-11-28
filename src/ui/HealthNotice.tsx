import { useEffect, useState } from 'react';
import type { DirectionInputProvider, InputHealth } from '../input/DirectionInputProvider';
import { GlossButton } from './kit/GlossButton';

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
    <div role="status" className="flex min-h-6 flex-col items-center gap-2">
      {!hidden && (
        <p className="rounded-2xl border-2 border-ink bg-magenta px-3 py-1 text-ink">
          <span aria-hidden="true">⚠ </span>
          {TEXT[health]}
        </p>
      )}
      {health === 'ERROR' && (
        <GlossButton variant="plain" size="sm" onClick={() => void input.start()}>
          Retry camera
        </GlossButton>
      )}
    </div>
  );
}
