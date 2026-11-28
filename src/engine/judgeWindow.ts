import type { Direction, DirectionSample, RoundReading, RoundWindow } from './types';

const TRACKING_LOST: RoundReading = { kind: 'VOID', reason: 'TRACKING_LOST' };
const FALSE_START: RoundReading = { kind: 'NEUTRAL', reason: 'FALSE_START' };

interface Lock {
  direction: Direction;
  onsetMs: number;
  confirmedMs: number;
}

/**
 * Judges one round's frames (GAME_DESIGN §4.1, §4.2, §5.2).
 * `samples` are sorted by capture time. All times below are relative to T0.
 */
export function judgeWindow(samples: readonly DirectionSample[], w: RoundWindow): RoundReading {
  const { timing } = w;
  const drainEndMs = timing.windowMs + timing.lockInDrainMs;
  const frames = samples
    .filter((s) => s.tracked)
    .map((s) => ({ t: s.tMs - w.t0Ms, state: s.state }))
    .filter((f) => f.t <= drainEndMs);

  const zoneStart = frames.findIndex((f) => f.t >= -timing.beatMs);
  let lock: Lock | null = null;

  if (zoneStart >= 0) {
    // A turn already held as the false-start zone opens.
    const first = frames[zoneStart];
    const before = frames[zoneStart - 1];
    if (first && before && first.state !== 'NEUTRAL' && before.state !== 'NEUTRAL') {
      return FALSE_START;
    }
    lock = findLock(frames, zoneStart, timing.windowMs, timing.confirmFrames);
  }

  const windowStartMs = -timing.earlyGraceMs;
  if (lock) {
    if (lock.onsetMs < windowStartMs) return FALSE_START;
    const until = lock.confirmedMs;
    const times = frames.map((f) => f.t).filter((t) => t >= windowStartMs && t <= until);
    if (hasGap([windowStartMs, ...times], timing.trackingGapMs)) return TRACKING_LOST;
    return { kind: 'DIRECTION', direction: lock.direction, onsetMs: lock.onsetMs };
  }

  const times = frames.map((f) => f.t).filter((t) => t >= windowStartMs);
  const lost =
    times.length < timing.minTrackedFrames ||
    hasGap([windowStartMs, ...times, drainEndMs], timing.trackingGapMs);
  return lost ? TRACKING_LOST : { kind: 'NEUTRAL', reason: 'NO_TURN' };
}

function findLock(
  frames: readonly { t: number; state: DirectionSample['state'] }[],
  from: number,
  lastOnsetMs: number,
  confirmFrames: number,
): Lock | null {
  let candidate: { direction: Direction; onsetMs: number; count: number } | null = null;
  for (let i = from; i < frames.length; i++) {
    const frame = frames[i];
    if (!frame) break;
    if (candidate) {
      if (frame.state === candidate.direction) candidate.count++;
      else candidate = null;
    } else if (frame.state !== 'NEUTRAL' && frames[i - 1]?.state === 'NEUTRAL') {
      // A candidate starts only straight after a NEUTRAL frame.
      if (frame.t > lastOnsetMs) return null;
      candidate = { direction: frame.state, onsetMs: frame.t, count: 1 };
    }
    if (candidate && candidate.count >= confirmFrames) {
      return { direction: candidate.direction, onsetMs: candidate.onsetMs, confirmedMs: frame.t };
    }
  }
  return null;
}

function hasGap(times: readonly number[], maxGapMs: number): boolean {
  return times.some((t, i) => i > 0 && t - (times[i - 1] ?? t) > maxGapMs);
}
