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

/** The results screen: the AI celebrates. */
export function playVictory(animator: HeadAnimator): () => void {
  animator.trigger('victory');
  return () => animator.trigger('idle');
}
