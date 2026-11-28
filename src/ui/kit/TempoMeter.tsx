/** Endless: a metronome badge with the tempo. It pulses whenever `pulseKey` changes. */
export function TempoMeter({ beatMs, pulseKey }: { beatMs: number; pulseKey?: string | null }) {
  const bpm = Math.round(60000 / beatMs);
  return (
    <span
      key={pulseKey ?? 'rest'}
      role="img"
      aria-label={`Tempo ${bpm} beats per minute`}
      className={`inline-flex items-center gap-1 rounded-pill border-4 border-ink bg-cyan px-3 py-1 font-display text-lg text-ink ${pulseKey ? 'pop' : ''}`}
    >
      <span aria-hidden="true">♩ {bpm} BPM</span>
    </span>
  );
}
