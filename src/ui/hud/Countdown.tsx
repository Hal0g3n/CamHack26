import type { Beat } from '../../match/phases';

/** The beat word. It has its own space in every layout, so it never covers the head. */
export function Countdown({ beat }: { beat: Beat | null }) {
  return (
    <p className="font-display text-[clamp(3rem,12vmin,6rem)] leading-none text-ink [text-shadow:5px_5px_0_var(--color-white),8px_8px_0_var(--color-pop)]">
      {beat && (
        <span key={beat} className="pop inline-block">
          {beat === 'WAIT' ? '…' : beat}
        </span>
      )}
    </p>
  );
}
