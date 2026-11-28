/** Endless: the dodge count, popping on each change, with the best score beside it. */
export function ScoreCounter({ score, best }: { score: number; best: number }) {
  return (
    <span
      role="img"
      aria-label={`Score ${score}, best ${best}`}
      className="inline-flex items-baseline gap-3 font-display"
    >
      <span className="text-3xl" aria-hidden="true">
        SCORE{' '}
        <span key={score} className="pop inline-block text-gold">
          {score}
        </span>
      </span>
      <span className="text-xl" aria-hidden="true">
        BEST {best}
      </span>
    </span>
  );
}
