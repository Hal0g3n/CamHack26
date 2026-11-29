// Outcome and phase sounds, driven by the match store. Beats are scheduled by `beatScheduler`.
import type { RoundOutcome } from '../engine';
import { useMatchStore, type MatchView } from '../stores/matchStore';
import { playSound } from './play';
import {
  dizzySound,
  forfeitSound,
  hitSound,
  lifeLostSound,
  roleSwapSound,
  safeSound,
  uniqueSting,
  warningBeep,
  type Sound,
} from './sfx';

// A void has its own phase.
const REVEAL: Partial<Record<RoundOutcome['kind'], Sound>> = {
  HIT: hitSound,
  SAFE: safeSound,
  FORFEIT: forfeitSound,
};

function soundFor({ phase, lastResult, pauseReason }: MatchView): Sound | undefined {
  switch (phase) {
    case 'RESOLVE':
      return lastResult ? REVEAL[lastResult.outcome.kind] : undefined;
    case 'HIT_FEEDBACK':
      return lifeLostSound;
    case 'ROLE_SWAP':
      return roleSwapSound;
    case 'VOID':
      return warningBeep;
    case 'PAUSED':
      return pauseReason === 'RECALIBRATE' ? warningBeep : undefined;
    default:
      return undefined;
  }
}

/** The intro whose unique-round card is up, if any. */
const uniqueCard = ({ roundIntro, fasterCount }: MatchView) =>
  roundIntro?.unique && fasterCount === null ? roundIntro : null;

export function bindGameSounds(): () => void {
  return useMatchStore.subscribe((state, previous) => {
    // The unique-round card, which waits for any "FASTER" calls (`beatScheduler` plays those).
    const card = uniqueCard(state);
    if (card && card !== uniqueCard(previous)) playSound(uniqueSting);
    if (state.phase === previous.phase) return;
    const sound = soundFor(state);
    if (sound) playSound(sound);
    // Online, the rival's head goes dizzy when it is the one hit.
    const lost = state.lastResult?.outcome;
    if (
      state.phase === 'HIT_FEEDBACK' &&
      state.mode === 'VERSUS' &&
      lost?.kind === 'HIT' &&
      lost.lifeLostSeat !== state.mySeat
    ) {
      playSound(dizzySound);
    }
  });
}
