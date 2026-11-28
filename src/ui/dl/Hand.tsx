import type { Direction } from '../../engine';

export type HandPose = 'fist' | 'shake' | Direction;

const SLEEVE = '#ff4f6d';
const SKIN = '#ffcf9e';
const INK = '#1d1a39';

/** The cartoon pointing hand. Points right; CSS turns it for the other directions. */
export function Hand({ pose, className = '' }: { pose: HandPose; className?: string }) {
  const state = pose === 'fist' ? '' : pose === 'shake' ? 'shake' : `point d-${pose}`;
  return (
    <svg className={`dl-hand ${state} ${className}`} viewBox="0 0 200 140" aria-hidden="true">
      <HandParts finger="finger" body="body" />
    </svg>
  );
}

/** The same hand, always pointing, for decoration. */
export function HandArt({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 140" aria-hidden="true">
      <HandParts finger="" body="" />
    </svg>
  );
}

/** The `body` group's frame always points right, so one jab works for every direction. */
function HandParts({ finger, body }: { finger: string; body: string }) {
  return (
    <g className={body}>
      <rect x="6" y="36" width="34" height="76" rx="9" fill={SLEEVE} stroke={INK} strokeWidth="5" />
      <rect className={finger} x="92" y="42" width="96" height="28" rx="14" fill={SKIN} stroke={INK} strokeWidth="5" />
      <rect x="32" y="38" width="80" height="74" rx="28" fill={SKIN} stroke={INK} strokeWidth="5" />
      <path d="M62 52v16M80 50v18" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <rect x="48" y="80" width="62" height="22" rx="11" fill={SKIN} stroke={INK} strokeWidth="5" />
    </g>
  );
}
