import type { Beat } from '../../match/phases';

/** The beat numeral. It has its own space in every layout, so it never covers the head. */
export function Countdown({ beat }: { beat: Beat | null }) {
  const look = beat === 'LOOK!';
  return (
    <p
      className={`font-display leading-none text-ink [text-shadow:5px_5px_0_var(--color-white),8px_8px_0_var(--color-pop)] ${look ? 'text-[clamp(3rem,12vmin,6rem)]' : 'text-[clamp(5rem,18vmin,9rem)]'}`}
    >
      {beat && (
        <span key={beat} className="pop inline-block">
          {beat === 'WAIT' ? '…' : beat}
        </span>
      )}
    </p>
  );
}
