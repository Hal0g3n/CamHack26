import type { ReactNode } from 'react';
import type { RoundOutcome, RoundReading } from '../../engine';
import { readingText } from '../describe';
import { Banner, type BannerTone } from '../kit/Banner';
import { DirectionArrow } from '../kit/DirectionArrow';

/** One side's choice: an arrow with its name, or why there is no direction. */
export function Choice({ who, reading }: { who: string; reading: RoundReading | null }) {
  const direction =
    reading?.kind === 'DIRECTION'
      ? reading.direction
      : reading?.kind === 'NEUTRAL'
        ? 'NEUTRAL'
        : null;
  return (
    <div className="flex max-w-40 flex-col items-center">
      <p className="font-display text-base">{who}</p>
      <DirectionArrow
        direction={direction}
        size="sm"
        label={reading?.kind === 'DIRECTION' ? reading.direction : readingText(reading)}
      />
    </div>
  );
}

const icon = (path: string) => (
  <svg
    viewBox="0 0 24 24"
    className="mr-2 inline-block h-8 w-8 fill-white stroke-ink align-text-bottom"
    strokeWidth="1.5"
    aria-hidden="true"
  >
    <path d={path} />
  </svg>
);
const STAR = 'M12 1l3 7.5 8 .6-6 5.2 2 7.9-7-4.3-7 4.3 2-7.9-6-5.2 8-.6z';
const BROKEN_HEART =
  'M11 6C9 3 2 3 2 8.8c0 4.6 4 8.2 9 12.2l-2-6 4-3-3-3zM13 6l2 3-3 3 3 3-2 6c5-4 9-7.6 9-12.2C22 3 15 3 13 6z';

const LOOK: Record<RoundOutcome['kind'], { tone: BannerTone; icon: ReactNode }> = {
  HIT: { tone: 'pop', icon: icon(BROKEN_HEART) },
  SAFE: { tone: 'mint', icon: icon(STAR) },
  FORFEIT: { tone: 'white', icon: null },
  VOID: { tone: 'white', icon: null },
};

/** Both choices, then the outcome with any `NEUTRAL` or void reason. */
export function Reveal({
  mine,
  theirs,
  rival,
  kind,
  text,
  choices = true,
}: {
  mine: RoundReading | null;
  theirs: RoundReading | null;
  rival: string;
  kind: RoundOutcome['kind'];
  text: string;
  /** False when the choices are shown elsewhere (the Duel shows them under each camera). */
  choices?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      {choices && (
        <div className="flex justify-center gap-8">
          <Choice who="You" reading={mine} />
          <Choice who={rival} reading={theirs} />
        </div>
      )}
      <Banner tone={LOOK[kind].tone}>
        {LOOK[kind].icon}
        <span className={kind === 'VOID' ? 'text-xl' : ''}>{text}</span>
      </Banner>
    </div>
  );
}
