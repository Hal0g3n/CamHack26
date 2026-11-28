import type { Ref } from 'react';
import type { DirectionState } from '../../engine';

const SIZE = { sm: 'h-8 w-8', lg: 'h-16 w-16' } as const;

/**
 * One chunky arrow, turned to the direction, with its name. For per-frame updates, pass `ref` and
 * call `setDirectionArrow` instead of re-rendering.
 */
export function DirectionArrow({
  direction,
  label = direction ?? '',
  size = 'lg',
  ref,
}: {
  direction: DirectionState | null; // null: nothing to show
  label?: string;
  size?: keyof typeof SIZE;
  ref?: Ref<HTMLSpanElement>;
}) {
  return (
    <span
      ref={ref}
      data-dir={direction ?? 'NONE'}
      className="dir-arrow inline-flex flex-col items-center font-display"
    >
      <svg viewBox="0 0 48 48" className={SIZE[size]} aria-hidden="true">
        <path
          d="M24 4 43 24H32v20H16V24H5z"
          strokeWidth="4"
          strokeLinejoin="round"
          className="dir-shape fill-white stroke-ink"
        />
        <circle cx="24" cy="24" r="10" strokeWidth="4" className="dir-dot fill-white stroke-ink" />
      </svg>
      <span data-label className={size === 'lg' ? 'text-2xl' : 'text-base'}>
        {label}
      </span>
    </span>
  );
}
