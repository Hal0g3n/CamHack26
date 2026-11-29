// Screen-edge and speed-line cues, all CSS. Each plays once per keyed event.
import { useEffectsEnabled } from '../quality';
import { useMatchStore } from '../../stores/matchStore';
import { SpeedLines } from '../kit/SpeedLines';

/** Speed lines over the arena on every beat. */
export function BeatLines() {
  const beat = useMatchStore((s) => s.beat);
  const roundId = useMatchStore((s) => s.roundId);
  const effects = useEffectsEnabled();
  return <SpeedLines pulseKey={effects ? beat && `${roundId}-${beat}` : null} />;
}

/** Beats faster than this would flash more than three times a second, so they get no edge pulse. */
const MIN_FLASH_INTERVAL_MS = 334;

/**
 * An orange edge pulse on each beat and one pink pulse per hit. Only the edges light up, at
 * most once per beat, and beats shorter than `MIN_FLASH_INTERVAL_MS` skip the pulse, which keeps
 * within three flashes a second.
 */
export function EdgePulse() {
  const rawBeat = useMatchStore((s) => s.beat);
  const beatMs = useMatchStore((s) => s.beatMs);
  const beat = beatMs >= MIN_FLASH_INTERVAL_MS ? rawBeat : null;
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
