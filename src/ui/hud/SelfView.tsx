import { useEffect, useRef } from 'react';
import type { DirectionState } from '../../engine';
import type { DirectionInputProvider } from '../../input/DirectionInputProvider';
import { ArBackdrop } from '../../scene/ArBackdrop';
import { DirectionArrow } from '../kit/DirectionArrow';
import { setDirectionArrow } from '../kit/setDirectionArrow';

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
    <div className="relative h-24 w-32 shrink-0 short:h-16 short:w-24 overflow-hidden rounded-2xl border-4 border-white bg-ink">
      {input.capabilities.needsCamera && <ArBackdrop input={input} />}
      <div className="absolute inset-0 flex items-end justify-center [text-shadow:0_1px_3px_var(--color-ink)]">
        <DirectionArrow ref={arrowRef} direction={null} size="sm" label="…" />
      </div>
    </div>
  );
}
