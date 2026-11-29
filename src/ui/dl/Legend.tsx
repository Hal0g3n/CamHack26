/** One arrow, drawn so all four directions have the same stroke (the display font's arrows do not). */
function Arrow({ turn }: { turn: number }) {
  return (
    <svg viewBox="0 0 12 12" style={{ transform: `rotate(${turn}deg)` }}>
      <path d="M2 6h8M6.5 2.5 10 6l-3.5 3.5" />
    </svg>
  );
}

/** The controls bar along the bottom of every menu. */
export function Legend() {
  return (
    <div className="dl-legend" aria-hidden="true">
      <span>
        <kbd className="arrows">
          <Arrow turn={180} />
          <Arrow turn={-90} />
          <Arrow turn={0} />
          <Arrow turn={90} />
        </kbd>
        Move
      </span>
      <span>
        <kbd>Enter</kbd>Select
      </span>
      <span>
        <kbd>Esc</kbd>Back
      </span>
      <span>Controllers work too</span>
    </div>
  );
}
