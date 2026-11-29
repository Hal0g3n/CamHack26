import type { CSSProperties } from 'react';
import { useEffectsEnabled } from '../quality';
import { useReducedMotion } from '../useReducedMotion';

const COLOURS = ['var(--color-yellow)', 'var(--color-pop)', 'var(--color-mint)', 'var(--color-sky)', 'var(--color-grape)', 'var(--color-orange)'];
const SHAPES = ['rect', 'circle', 'strip'] as const;
const COUNT = 42;

/** Fixed positions so the pieces do not jump on re-render: a cheap spread from the index. */
const PIECES = Array.from({ length: COUNT }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 53) % 1600) / 1000,
  duration: 2.6 + ((i * 29) % 15) / 10,
  drift: ((i * 41) % 120) - 60,
  spin: 360 + ((i * 67) % 540),
  colour: COLOURS[i % COLOURS.length],
  shape: SHAPES[i % SHAPES.length],
}));

/** Confetti falling over the whole window, for a win. Decorative only. */
export function Confetti() {
  const effects = useEffectsEnabled();
  const reduced = useReducedMotion();
  if (!effects || reduced) return null;
  return (
    <div className="dl-confetti" aria-hidden="true">
      {PIECES.map((p, i) => (
        <i
          key={i}
          className={p.shape}
          style={
            {
              left: `${p.left}%`,
              background: p.colour,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
              '--drift': `${p.drift}px`,
              '--spin': `${p.spin}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
