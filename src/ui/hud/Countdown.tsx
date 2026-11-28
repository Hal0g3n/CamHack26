import type { Beat } from '../../match/phases';

/** The beat numeral. It has its own space in every layout, so it never covers the head. */
export function Countdown({ beat }: { beat: Beat | null }) {
  const look = beat === 'LOOK!';
  return (
    <p
      className={`display-outline font-display leading-none ${look ? 'text-[clamp(4rem,15vmin,8rem)] text-tangerine' : 'text-[clamp(6rem,22vmin,14rem)] landscape:text-[clamp(5rem,22vmin,10rem)]'}`}
    >
      {beat && (
        <span key={beat} className="pop inline-block">
          {beat}
        </span>
      )}
    </p>
  );
}
