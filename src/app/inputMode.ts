import type { FaceAsset } from '../face/FaceSource';
import { performanceClock, timeoutScheduler } from '../match/clock';
import type { DirectionInputProvider } from '../input/DirectionInputProvider';

export interface LoadedInput {
  /** `null` when this build has no input yet (webcam: Phase 3). */
  input: DirectionInputProvider | null;
  /** A stand-in face in keyboard mode. */
  face: FaceAsset | null;
}

export async function loadInput(): Promise<LoadedInput> {
  if (import.meta.env.DEV && import.meta.env.VITE_INPUT_MODE === 'keyboard') {
    const { createKeyboardProvider } = await import('../input/dev/KeyboardProvider');
    const { createDummyFaceSource } = await import('../face/dev/DummyFaceSource');
    return {
      input: createKeyboardProvider({ clock: performanceClock, scheduler: timeoutScheduler }),
      face: await createDummyFaceSource().capture(),
    };
  }
  return { input: null, face: null };
}
