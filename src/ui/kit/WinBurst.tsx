import { useMemo, type CSSProperties } from 'react';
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
    size: 22 + ((i * 13) % 26),
    spin: 180 + ((i * 47) % 360),
    delay: wave * 0.45 + ((i * 3) % 5) * 0.03,
    colour: COLOURS[i % COLOURS.length],
  };
});

/**
 * How far a star must fly from the window's centre, at `angle` (0 = straight up, clockwise), to
 * pass the window's edge completely.
 */
function toEdge(angle: number, size: number, width: number, height: number): number {
  const rad = (angle * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rad));
  const cos = Math.abs(Math.cos(rad));
  const x = sin > 1e-6 ? width / 2 / sin : Infinity;
  const y = cos > 1e-6 ? height / 2 / cos : Infinity;
  return Math.min(x, y) + size;
}

/** Stars shooting out from the centre of the window to its edges, in waves, for a win. */
export function WinBurst() {
  const effects = useEffectsEnabled();
  const reduced = useReducedMotion();
  const distances = useMemo(
    () => STARS.map((s) => toEdge(s.angle, s.size, window.innerWidth, window.innerHeight)),
    [],
  );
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
              marginLeft: -s.size / 2,
              marginTop: -s.size / 2,
              animationDelay: `${s.delay}s`,
              '--a': `${s.angle}deg`,
              '--d': `${distances[i]}px`,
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
