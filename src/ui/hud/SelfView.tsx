import { useEffect, useRef, useState } from 'react';
import type { DirectionState } from '../../engine';
import type { DirectionInputProvider, InputHealth } from '../../input/DirectionInputProvider';
import { openCamera } from '../../vision/camera';
import { DirectionArrow } from '../kit/DirectionArrow';
import { setDirectionArrow } from '../kit/setDirectionArrow';

/** The small mirrored camera view. */
function CameraPreview({ input }: { input: DirectionInputProvider }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [health, setHealth] = useState<InputHealth>('OK');
  useEffect(() => input.onHealth(setHealth), [input]);

  // Runs again on a health change, so a reopened stream is picked up.
  useEffect(() => {
    const video = ref.current;
    // After a camera failure, only the player's retry may reopen it.
    if (!video || health === 'ERROR') return;
    let live = true;
    openCamera().then(
      (stream) => {
        if (!live || video.srcObject === stream) return;
        video.srcObject = stream;
        video.play().catch((e: unknown) => console.warn('Video did not start', e));
      },
      () => {}, // the tracker reports camera problems
    );
    return () => {
      live = false;
    };
  }, [health]);

  return (
    <video
      ref={ref}
      className="h-full w-full -scale-x-100 object-cover"
      muted
      playsInline
      aria-hidden="true"
    />
  );
}

/**
 * The self view with the live arrow, written straight to the DOM. Tracking problems are described
 * by the `HealthNotice` beside it. In keyboard mode there is no video.
 */
export function SelfView({ input }: { input: DirectionInputProvider }) {
  const arrowRef = useRef<HTMLSpanElement>(null);
  useEffect(
    () =>
      input.onSample(({ tracked, state }) => {
        const direction: DirectionState | null = tracked ? state : null;
        if (arrowRef.current) {
          setDirectionArrow(arrowRef.current, direction, direction ?? 'No face');
        }
      }),
    [input],
  );
  return (
    <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-2xl border-4 border-white bg-ink">
      {input.capabilities.needsCamera && <CameraPreview input={input} />}
      <div className="absolute inset-0 flex items-end justify-center [text-shadow:0_1px_3px_var(--color-ink)]">
        <DirectionArrow ref={arrowRef} direction={null} size="sm" label="…" />
      </div>
    </div>
  );
}
