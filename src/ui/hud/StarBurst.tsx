import { useEffectsEnabled } from '../quality';

const RAYS = Array.from({ length: 12 }, (_, i) => (i / 12) * 360);

/** Yellow stars bursting from the centre of the parent, behind its content. */
export function StarBurst() {
  const effects = useEffectsEnabled();
  if (!effects) return null;
  return (
    <svg
      viewBox="-50 -50 100 100"
      className="star-burst pointer-events-none absolute top-1/2 left-1/2 -z-10 h-48 w-48 -translate-x-1/2 -translate-y-1/2"
      aria-hidden="true"
    >
      {RAYS.map((angle) => (
        <path
          key={angle}
          d="M0-48l2.4 5 5.4.7-4 3.7 1 5.4-4.8-2.7-4.8 2.7 1-5.4-4-3.7 5.4-.7z"
          transform={`rotate(${angle})`}
          className="fill-yellow stroke-ink"
        />
      ))}
    </svg>
  );
}
