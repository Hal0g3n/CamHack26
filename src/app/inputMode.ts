import { performanceClock, timeoutScheduler } from '../match/clock';
import type { DirectionInputProvider } from '../input/DirectionInputProvider';

/** The input for this build, or `null` when none exists yet (webcam: Phase 3). */
export async function loadInput(): Promise<DirectionInputProvider | null> {
  if (import.meta.env.DEV && import.meta.env.VITE_INPUT_MODE === 'keyboard') {
    const { createKeyboardProvider } = await import('../input/dev/KeyboardProvider');
    return createKeyboardProvider({ clock: performanceClock, scheduler: timeoutScheduler });
  }
  return null;
}
