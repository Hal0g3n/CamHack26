import { useState } from 'react';
import { DEFAULT_RULES } from '../../engine';

const HEART =
  'M12 21C6 17 2 13.4 2 8.8 2 5.6 4.4 3.5 7.2 3.5c2 0 3.8 1.1 4.8 2.8 1-1.7 2.8-2.8 4.8-2.8C19.6 3.5 22 5.6 22 8.8 22 13.4 18 17 12 21z';

/** One side's lives. A heart lost while shown cracks and drops from its slot. */
export function Hearts({ lives, total = DEFAULT_RULES.startingLives }: Props) {
  // The lives before the latest change, kept so that only newly lost hearts fall.
  const [seen, setSeen] = useState({ lives, before: lives });
  if (seen.lives !== lives) setSeen({ lives, before: seen.lives });
  return (
    <span role="img" aria-label={`${lives} of ${total} lives`} className="inline-flex gap-1">
      {Array.from({ length: total }, (_, i) => {
        const full = i < lives;
        return (
          <svg key={i} viewBox="0 0 24 24" className="h-8 w-8 overflow-visible" aria-hidden="true">
            <path
              d={HEART}
              strokeWidth="2.5"
              className={full ? 'fill-magenta stroke-ink' : 'fill-ink/40 stroke-white'}
            />
            {!full && i < seen.before && (
              <g className="heart-fall">
                <path d={HEART} strokeWidth="2.5" className="fill-magenta stroke-ink" />
                <path d="M12 5l-2.5 5 4 3-2.5 7" strokeWidth="2" className="fill-none stroke-ink" />
              </g>
            )}
          </svg>
        );
      })}
    </span>
  );
}

interface Props {
  lives: number;
  total?: number;
}
