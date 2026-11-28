// Plain-text wording. Arrows always come with names, never colour alone.
import type { Direction, RoundOutcome, RoundReading, VoidReason } from '../engine';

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

/** Endless wording: the player is seat 0 and always defends. */
export function outcomeText(outcome: RoundOutcome): string {
  switch (outcome.kind) {
    case 'HIT':
      return 'HIT! You lose a life';
    case 'SAFE':
      return 'SAFE! Dodged';
    case 'FORFEIT':
      return 'No attack';
    case 'VOID':
      return `Round void: ${outcome.causes.map((c) => VOID_TEXT[c.reason]).join(', ')}`;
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
