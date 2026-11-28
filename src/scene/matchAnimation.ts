// Endless wiring: observes the match store and drives the AI's head and finger.
import { useMatchStore, type MatchView } from '../stores/matchStore';
import type { Phase } from '../match/phases';
import type { HeadAnimator } from './headAnimator';
import type { Shake } from './shake';

const WINDUP_PHASES: readonly Phase[] = ['BEAT_COUNTDOWN', 'ACTIVE_WINDOW', 'LOCK_IN'];

export function bindEndlessAnimation(animator: HeadAnimator, shake: Shake): () => void {
  const onChange = (state: MatchView, previous: MatchView) => {
    if (state.beat !== previous.beat && state.beat && state.beat !== 'LOOK!') {
      animator.trigger('windup');
    }
    if (state.phase === previous.phase) return;
    switch (state.phase) {
      case 'RESOLVE': {
        const attack = state.lastResult?.readings[1];
        // The AI's finger points; its head does not turn.
        if (attack?.kind === 'DIRECTION') animator.trigger('point', attack.direction);
        if (state.lastResult?.outcome.kind === 'SAFE') animator.trigger('miss');
        break;
      }
      case 'HIT_FEEDBACK':
        animator.trigger('idle');
        animator.trigger('smug');
        shake.shake();
        break;
      case 'MATCH_OVER':
        animator.trigger('victory');
        break;
      default:
        // The countdown, LOOK! and lock-in keep the wind-up pose. The countdown starts in the
        // same update as beat 3, so an idle here would undo that first wind-up.
        if (!WINDUP_PHASES.includes(state.phase)) animator.trigger('idle');
    }
  };
  return useMatchStore.subscribe(onChange);
}

const IMPACT_MS = 400; // the length of the `impact` clip (UI_AND_THEME §4.1)

/**
 * Versus wiring. The head shown is the rival's: on reveal it turns, its finger also points when it
 * attacked, and it reacts to the outcome.
 */
export function bindVersusAnimation(animator: HeadAnimator, shake: Shake): () => void {
  let dizzy: ReturnType<typeof setTimeout> | undefined;
  const onChange = (state: MatchView, previous: MatchView) => {
    if (state.beat !== previous.beat && state.beat && state.beat !== 'LOOK!') {
      animator.trigger('windup');
    }
    if (state.phase === previous.phase) return;
    clearTimeout(dizzy);
    const rival = state.mySeat === 0 ? 1 : 0;
    const result = state.lastResult;
    switch (state.phase) {
      case 'RESOLVE': {
        const reading = result?.readings[rival];
        if (reading?.kind === 'DIRECTION') {
          animator.trigger('snap', reading.direction);
          if (result?.myRole === 'DEFENDER') animator.trigger('point', reading.direction);
        }
        if (result?.outcome.kind === 'SAFE' && result.myRole === 'ATTACKER') {
          animator.trigger('dodge');
        }
        break;
      }
      case 'HIT_FEEDBACK':
        animator.trigger('idle');
        if (result?.outcome.kind === 'HIT' && result.outcome.lifeLostSeat === rival) {
          animator.trigger('impact');
          dizzy = setTimeout(() => animator.trigger('dizzy'), IMPACT_MS);
        } else {
          animator.trigger('smug');
          shake.shake();
        }
        break;
      default:
        if (!WINDUP_PHASES.includes(state.phase)) animator.trigger('idle');
    }
  };
  const off = useMatchStore.subscribe(onChange);
  return () => {
    clearTimeout(dizzy);
    off();
  };
}

/** Online results: the rival's head celebrates its win, or tumbles away after yours. */
export function playVersusEnd(animator: HeadAnimator): () => void {
  const { over, mySeat } = useMatchStore.getState();
  if (over && over.winnerSeat !== null) {
    animator.trigger(over.winnerSeat === mySeat ? 'ko' : 'victory');
  }
  return () => animator.trigger('idle');
}

/** The results screen: the AI celebrates. */
export function playVictory(animator: HeadAnimator): () => void {
  animator.trigger('victory');
  return () => animator.trigger('idle');
}
