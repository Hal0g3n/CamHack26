import { useEffect, useState } from 'react';
import { DEFAULT_RULES } from '../../engine';
import { useMatchStore, type MatchView } from '../../stores/matchStore';
import { outcomeText, readingText } from '../describe';

const ROLE_TEXT = { ATTACKER: 'You attack.', DEFENDER: 'You dodge.' } as const;

// Screen readers would read the arrow characters out.
const spoken = (text: string) => text.replace(/[←→↑↓]\s*/g, '');

const status = ({ lives, score }: MatchView) =>
  `${lives[0]} of ${DEFAULT_RULES.startingLives} lives. Score ${score}.`;

/** What to announce for a change: role, outcome, lives and score. Never single beats. */
function announcement(state: MatchView, previous: MatchView): string | null {
  const started = previous.phase === 'LOBBY' && state.phase === 'READY';
  if (started || (state.role !== previous.role && state.phase !== 'LOBBY')) {
    return `${ROLE_TEXT[state.role]} ${status(state)}`;
  }
  const result = state.lastResult;
  if (result && result !== previous.lastResult) {
    const [mine, theirs] = result.readings;
    return spoken(
      `You: ${readingText(mine)}. AI: ${readingText(theirs)}. ${outcomeText(result.outcome)}. ${status(state)}`,
    );
  }
  return null;
}

/** One polite live region, kept on every screen so that its changes are always heard. */
export function LiveRegion() {
  const [message, setMessage] = useState('');
  useEffect(() => {
    let live = true;
    // A repeated message must still change the text, or it is not read again.
    const say = (text: string) => setMessage((old) => (old === text ? `${text}\u00a0` : text));
    const off = useMatchStore.subscribe((state, previous) => {
      if (state.phase === 'MATCH_OVER' && previous.phase !== 'MATCH_OVER') {
        // The best score is recorded just after the phase changes.
        queueMicrotask(() => {
          if (!live) return;
          const end = useMatchStore.getState();
          say(`Run over. Score ${end.score}.${end.newBest ? ' New best!' : ''}`);
        });
        return;
      }
      const text = announcement(state, previous);
      if (text) say(text);
    });
    return () => {
      live = false;
      off();
    };
  }, []);
  return (
    <p className="sr-only" aria-live="polite" aria-atomic="true">
      {message}
    </p>
  );
}
