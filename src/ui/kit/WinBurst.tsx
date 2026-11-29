import type { CSSProperties } from 'react';
import { useEffectsEnabled } from '../quality';
import { useReducedMotion } from '../useReducedMotion';

const STAR = 'M0-10l2.9 6 6.6.9-4.8 4.6 1.2 6.5L0 4.9-5.9 8l1.2-6.5-4.8-4.6 6.6-.9z';
const COLOURS = ['var(--color-yellow)', 'var(--color-pop)', 'var(--color-mint)', 'var(--color-sky)', 'var(--color-orange)'];
const PER_WAVE = 16;
const WAVES = 3;

/** Fixed spread from the index, so the burst looks the same on every render. */
const STARS = Array.from({ length: PER_WAVE * WAVES }, (_, i) => {
  const wave = Math.floor(i / PER_WAVE);
  const k = i % PER_WAVE;
  return {
    angle: (k / PER_WAVE) * 360 + wave * 11 + ((i * 7) % 9),
    distance: 34 + ((i * 23) % 28), // vmin: most of the way to the window's edge
    size: 22 + ((i * 13) % 26),
    spin: 180 + ((i * 47) % 360),
    delay: wave * 0.45 + ((i * 3) % 5) * 0.03,
    colour: COLOURS[i % COLOURS.length],
  };
});

/** Stars shooting out from the centre of the window to near its edges, in waves, for a win. */
export function WinBurst() {
  const effects = useEffectsEnabled();
  const reduced = useReducedMotion();
  if (!effects || reduced) return null;
  return (
    <div className="dl-winburst" aria-hidden="true">
      {STARS.map((s, i) => (
        <svg
          key={i}
          viewBox="-11 -11 22 22"
          style={
            {
              width: s.size,
              height: s.size,
              animationDelay: `${s.delay}s`,
              '--a': `${s.angle}deg`,
              '--d': `${s.distance}vmin`,
              '--spin': `${s.spin}deg`,
            } as CSSProperties
          }
        >
          <path d={STAR} fill={s.colour} stroke="var(--color-ink)" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      ))}
    </div>
  );
}
