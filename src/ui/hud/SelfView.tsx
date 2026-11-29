import { useEffect, useRef, type RefObject } from 'react';
import { DEFAULT_TIMING, type DirectionState } from '../../engine';
import type { DirectionInputProvider } from '../../input/DirectionInputProvider';
import { useMatchStore } from '../../stores/matchStore';
import type { Killcam } from '../dl/killcam';
import { DirectionArrow } from '../kit/DirectionArrow';
import { setDirectionArrow } from '../kit/setDirectionArrow';
import { CameraVideo } from './CameraVideo';

/** The LAG round runs from scheduling until its result. */
const lagging = () => {
  const s = useMatchStore.getState();
  return s.unique?.kind === 'LAG' && s.lastResult === null;
};

/**
 * The self view with the live arrow, written straight to the DOM. Tracking problems are described
 * by the `HealthNotice` beside it. In keyboard mode there is no video. With `lag`, a LAG unique
 * round shows frames `lagMs` late instead and hides the live arrow.
 */
export function SelfView({
  input,
  lag,
}: {
  input: DirectionInputProvider;
  lag?: RefObject<Killcam | null>;
}) {
  const arrowRef = useRef<HTMLSpanElement>(null);
  const lagRef = useRef<HTMLCanvasElement>(null);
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

  // A rAF loop that writes to the canvas only: no React state per frame.
  useEffect(() => {
    if (!lag) return;
    let raf = 0;
    let shown = false;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const canvas = lagRef.current;
      if (!canvas) return;
      const on = lagging();
      if (on !== shown) {
        shown = on;
        canvas.hidden = !on;
        if (arrowRef.current) arrowRef.current.style.visibility = on ? 'hidden' : '';
      }
      if (!on) return;
      const frame = lag.current?.frameAt(performance.now() - DEFAULT_TIMING.lagMs);
      const ctx = canvas.getContext('2d');
      if (!frame || !ctx) return;
      ctx.drawImage(frame.canvas, 0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ff4f6d';
      ctx.font = '400 40px Bungee, Impact, sans-serif';
      ctx.fillText(`LAG +${(DEFAULT_TIMING.lagMs / 1000).toFixed(2)}s`, 18, 52);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [lag]);

  return (
    <div className="relative h-24 w-32 shrink-0 short:h-16 short:w-24 overflow-hidden rounded-2xl border-4 border-ink bg-ink text-white shadow-hard">
      {input.capabilities.needsCamera && <CameraVideo input={input} />}
      {lag && (
        <canvas
          ref={lagRef}
          width={480}
          height={360}
          hidden
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      <div className="absolute inset-0 flex items-end justify-center [text-shadow:0_1px_3px_var(--color-ink)]">
        <DirectionArrow ref={arrowRef} direction={null} size="sm" label="…" />
      </div>
    </div>
  );
}
