// Plain-text wording. Arrows always come with names, never colour alone.
import type {
  Direction,
  MatchOver,
  Role,
  RoundOutcome,
  RoundReading,
  Seat,
  VoidReason,
} from '../engine';

const ARROWS: Record<Direction, string> = { UP: '↑', DOWN: '↓', LEFT: '←', RIGHT: '→' };

const VOID_TEXT: Record<VoidReason, string> = {
  TRACKING_LOST: 'Tracking lost',
  TAB_HIDDEN: 'The tab was hidden',
  SCHEDULE_MISSED: 'The round arrived too late',
  NET_TIMEOUT: 'No answer in time',
  DISCONNECT: 'Connection lost',
  FALSE_START_WARNING: 'Too early! This is your warning',
};

export const directionText = (d: Direction) => `${ARROWS[d]} ${d}`;

export function readingText(reading: RoundReading | null): string {
  if (!reading) return 'no answer';
  switch (reading.kind) {
    case 'DIRECTION':
      return directionText(reading.direction);
    case 'NEUTRAL':
      return reading.reason === 'FALSE_START'
        ? 'NEUTRAL (too early: false start)'
        : 'NEUTRAL (no turn)';
    case 'VOID':
      return VOID_TEXT[reading.reason];
  }
}

/** Who is reading a Versus result. Without it the wording is Endless: you always defend. */
export interface VersusView {
  mySeat: Seat;
  myRole: Role; // in that round
  rival: string;
}

export function outcomeText(outcome: RoundOutcome, versus?: VersusView): string {
  switch (outcome.kind) {
    case 'HIT':
      return versus && outcome.lifeLostSeat !== versus.mySeat
        ? `HIT! ${versus.rival} loses a life`
        : 'HIT! You lose a life';
    case 'SAFE':
      return versus?.myRole === 'ATTACKER' ? `SAFE! ${versus.rival} dodged` : 'SAFE! Dodged';
    case 'FORFEIT':
      if (!versus) return 'No attack';
      return versus.myRole === 'ATTACKER' ? 'You did not attack' : `${versus.rival} did not attack`;
    case 'VOID': {
      const causes = outcome.causes.map((c) => {
        if (!versus) return VOID_TEXT[c.reason];
        return `${c.seat === versus.mySeat ? 'You' : versus.rival}: ${VOID_TEXT[c.reason]}`;
      });
      return `Round void: ${causes.join(versus ? '; ' : ', ')}`;
    }
  }
}

const VOID_HINTS: Partial<Record<VoidReason, string>> = {
  TRACKING_LOST: 'Keep your whole face in view. Sit back a little and flick less far.',
  TAB_HIDDEN: 'Keep this tab visible.',
  SCHEDULE_MISSED: 'Check your connection.',
  NET_TIMEOUT: 'Check your connection.',
};

/** How to fix a void that counts against you, or `null`. */
export function voidHint(outcome: RoundOutcome, mySeat: Seat): string | null {
  if (outcome.kind !== 'VOID') return null;
  const mine = outcome.causes.find((c) => c.seat === mySeat);
  return (mine && VOID_HINTS[mine.reason]) ?? null;
}

export function winnerText(over: MatchOver, mySeat: Seat, rival: string): string {
  if (over.winnerSeat === null) return 'No winner';
  return over.winnerSeat === mySeat ? 'You win!' : `${rival} wins`;
}

export function matchOverText(over: MatchOver, mySeat: Seat, rival: string): string {
  const youLost = over.winnerSeat !== null && over.winnerSeat !== mySeat;
  const loser = youLost ? 'You' : rival;
  switch (over.reason) {
    case 'LIVES':
      return `${loser} ran out of lives.`;
    case 'ROUND_CAP':
      return 'The round limit was reached: more lives wins.';
    case 'SUDDEN_DEATH':
      return `${loser} lost the sudden-death life.`;
    case 'FORFEIT_LEAVE':
      return `${loser} left the match.`;
    case 'FORFEIT_DISCONNECT':
      return `${loser} disconnected.`;
    case 'FORFEIT_STALL':
      return `${loser} stalled: too many void rounds, or not ready in time.`;
    case 'ABANDONED':
      return 'The match was abandoned.';
  }
}

export function practiceText(reading: RoundReading): string {
  switch (reading.kind) {
    case 'DIRECTION': {
      const onset = Math.round(reading.onsetMs);
      return `${directionText(reading.direction)} ${onset < 0 ? '−' : '+'}${Math.abs(onset)} ms`;
    }
    case 'NEUTRAL':
      return reading.reason === 'FALSE_START' ? 'too early' : 'no turn';
    case 'VOID':
      return VOID_TEXT[reading.reason].toLowerCase();
  }
}

/** The opponent's name as shown. */
export const rivalName = (name: string | undefined) => name || 'RIVAL';
