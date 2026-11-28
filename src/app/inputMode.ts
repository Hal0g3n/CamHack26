import type { FaceAsset } from '../face/FaceSource';
import { performanceClock, timeoutScheduler } from '../match/clock';
import type { DirectionInputProvider } from '../input/DirectionInputProvider';
import type { WebcamHeadTracker } from '../input/webcam/WebcamHeadTracker';

export interface LoadedInput {
  input: DirectionInputProvider;
  /** The same object as `input`, with its calibration controls. `null` in keyboard mode. */
  tracker: WebcamHeadTracker | null;
  /** A stand-in face in keyboard mode. */
  face: FaceAsset | null;
}

export async function loadInput(): Promise<LoadedInput> {
  const deps = { clock: performanceClock, scheduler: timeoutScheduler };
  if (import.meta.env.DEV && import.meta.env.VITE_INPUT_MODE === 'keyboard') {
    const { createKeyboardProvider } = await import('../input/dev/KeyboardProvider');
    const { createDummyFaceSource } = await import('../face/dev/DummyFaceSource');
    return {
      input: createKeyboardProvider({
        ...deps,
        bot: new URLSearchParams(window.location.search).get('bot') === 'random',
      }),
      tracker: null,
      face: await createDummyFaceSource().capture(),
    };
  }
  // Loaded lazily: the camera code is not needed on the title screen.
  const { createWebcamHeadTracker } = await import('../input/webcam/WebcamHeadTracker');
  const tracker = createWebcamHeadTracker(deps);
  return { input: tracker, tracker, face: null };
}
