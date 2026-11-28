// Screen-edge and speed-line cues, all CSS. Each plays once per keyed event.
import { useEffectsEnabled } from '../../scene/quality';
import { useMatchStore } from '../../stores/matchStore';
import { SpeedLines } from '../kit/SpeedLines';

/** Speed lines over the 3D view on every beat. */
export function BeatLines() {
  const beat = useMatchStore((s) => s.beat);
  const roundId = useMatchStore((s) => s.roundId);
  const effects = useEffectsEnabled();
  return <SpeedLines pulseKey={effects ? beat && `${roundId}-${beat}` : null} />;
}

/**
 * A tangerine edge pulse on each beat and one magenta pulse per hit. Only the edges light up, at
 * most once per beat (450 ms or more), which keeps within three flashes a second.
 */
export function EdgePulse() {
  const beat = useMatchStore((s) => s.beat);
  const roundId = useMatchStore((s) => s.roundId);
  // Online, only your own hit pulses.
  const hit = useMatchStore(
    (s) =>
      s.phase === 'HIT_FEEDBACK' &&
      s.lastResult?.outcome.kind === 'HIT' &&
      s.lastResult.outcome.lifeLostSeat === s.mySeat,
  );
  if (!beat && !hit) return null;
  return (
    <div
      key={hit ? `hit-${roundId}` : `${roundId}-${beat}`}
      className={`edge-pulse pointer-events-none fixed inset-0 z-[5] ${hit ? 'edge-hit' : 'edge-beat'}`}
      aria-hidden="true"
    />
  );
}
