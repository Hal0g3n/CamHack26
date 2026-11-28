const LINES = Array.from({ length: 36 }, (_, i) => {
  const angle = (i / 36) * 2 * Math.PI + (i % 3) * 0.04;
  const inner = 40 + (i % 4) * 4; // they stay clear of the centre, where the head is
  const at = (radius: number) =>
    `${(50 + radius * Math.cos(angle)).toFixed(1)} ${(50 + radius * Math.sin(angle)).toFixed(1)}`;
  return `M${at(inner)}L${at(75)}`;
}).join('');

/** Radial comic lines over the parent. They flash once whenever `pulseKey` changes. */
export function SpeedLines({ pulseKey }: { pulseKey: string | null }) {
  if (pulseKey === null) return null;
  return (
    <svg
      key={pulseKey}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="speed-lines pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <path d={LINES} strokeWidth="0.6" className="fill-none stroke-ink/60" />
    </svg>
  );
}
