import { judgeWindow, type DirectionSample, type RoundReading, type RoundWindow } from '../engine';
import type { Clock, Scheduler } from '../match/clock';
import type { SampleBuffer } from './sampleBuffer';

// Extra history before the false-start zone: the held-turn check needs the frame just before it.
const LOOKBACK_BEATS = 1;

/**
 * The shared `readRound` contract (ARCHITECTURE §7.3). `onSample` must fire after the frame is
 * in `buffer`.
 */
export function readRoundFromBuffer(
  deps: {
    buffer: SampleBuffer;
    onSample: (cb: (s: DirectionSample) => void) => () => void;
    clock: Clock;
    scheduler: Scheduler;
  },
  w: RoundWindow,
  signal: AbortSignal,
): Promise<RoundReading> {
  const { buffer, onSample, scheduler } = deps;
  const endMs = w.t0Ms + w.timing.windowMs + w.timing.lockInDrainMs;
  const fromMs = w.t0Ms - (1 + LOOKBACK_BEATS) * w.timing.beatMs;

  return new Promise((resolve, reject) => {
    const abortError = () => new DOMException('Round read aborted', 'AbortError');
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    let done = false;
    const cleanUp = () => {
      done = true;
      offSample();
      cancelDeadline();
      signal.removeEventListener('abort', onAbort);
    };
    const finish = () => {
      if (done) return;
      cleanUp();
      resolve(judgeWindow(buffer.since(fromMs), w));
    };
    const onAbort = () => {
      cleanUp();
      reject(abortError());
    };
    const offSample = onSample((s) => {
      if (s.tMs > endMs) finish();
    });
    const cancelDeadline = scheduler.at(endMs + w.timing.lateFrameGraceMs, finish);
    signal.addEventListener('abort', onAbort);
  });
}
