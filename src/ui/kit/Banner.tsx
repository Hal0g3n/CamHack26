import type { ReactNode } from 'react';

const TONE = {
  magenta: 'bg-magenta',
  lime: 'bg-lime',
  gold: 'bg-gold',
  cyan: 'bg-cyan',
  white: 'bg-white',
} as const;

export type BannerTone = keyof typeof TONE;

/** Slides in with squash and stretch. Give it a changing `key` to replay that. */
export function Banner({ tone, children }: { tone: BannerTone; children: ReactNode }) {
  return (
    <p
      className={`banner rounded-panel border-4 border-ink px-6 py-2 font-display text-3xl text-ink shadow-hard-sm ${TONE[tone]}`}
    >
      {children}
    </p>
  );
}
