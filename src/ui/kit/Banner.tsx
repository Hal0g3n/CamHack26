import type { ReactNode } from 'react';

const TONE = {
  pop: 'bg-pop',
  mint: 'bg-mint',
  yellow: 'bg-yellow',
  sky: 'bg-sky',
  white: 'bg-white',
} as const;

export type BannerTone = keyof typeof TONE;

/** Slides in with squash and stretch. Give it a changing `key` to replay that. */
export function Banner({ tone, children }: { tone: BannerTone; children: ReactNode }) {
  return (
    <p
      className={`banner rounded-2xl border-4 border-ink px-6 py-2 font-display text-2xl text-ink shadow-hard ${TONE[tone]}`}
    >
      {children}
    </p>
  );
}
