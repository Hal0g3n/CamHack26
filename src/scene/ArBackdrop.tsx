// The player's own camera, mirrored, as plain video. It never leaves the device.
import { useEffect, useRef, useState } from 'react';
import type { DirectionInputProvider, InputHealth } from '../input/DirectionInputProvider';
import { openCamera } from '../vision/camera';

/**
 * Fills its positioned parent. It is the AR backdrop behind the transparent canvas, and the self
 * view's picture.
 */
export function ArBackdrop({ input }: { input: DirectionInputProvider }) {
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
      className="absolute inset-0 h-full w-full -scale-x-100 object-cover"
      muted
      playsInline
      aria-hidden="true"
    />
  );
}
