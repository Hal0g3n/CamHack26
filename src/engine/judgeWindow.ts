import type { TimingConfig } from './config';
import type {
  Direction,
  DirectionSample,
  DirectionState,
  RoundReading,
  RoundWindow,
} from './types';

const TRACKING_LOST: RoundReading = { kind: 'VOID', reason: 'TRACKING_LOST' };
const FALSE_START: RoundReading = { kind: 'NEUTRAL', reason: 'FALSE_START' };

interface Frame {
  t: number;
  state: DirectionState;
  ny: number | undefined;
  np: number | undefined;
  /** Frames with no face that directly follow this one. */
  lostAfter: number;
}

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
  const frames: Frame[] = [];
  let lostAfter = 0; // frames with no face since the last tracked one
  for (const s of samples) {
    const t = s.tMs - w.t0Ms;
    if (t > drainEndMs) continue;
    if (s.tracked) {
      frames.push({ t, state: s.state, ny: s.ny, np: s.np, lostAfter: 0 });
      lostAfter = 0;
    } else {
      const last = frames[frames.length - 1];
      if (last) last.lostAfter = ++lostAfter;
    }
  }

  const zoneStart = frames.findIndex((f) => f.t >= -timing.beatMs);
  let lock: Lock | null = null;

  if (zoneStart >= 0) {
    // A turn already held as the false-start zone opens.
    const first = frames[zoneStart];
    const before = frames[zoneStart - 1];
    if (first && before && first.state !== 'NEUTRAL' && before.state !== 'NEUTRAL') {
      return FALSE_START;
    }
    lock = findLock(frames, zoneStart, timing);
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

function findLock(frames: readonly Frame[], from: number, timing: TimingConfig): Lock | null {
  let candidate: { direction: Direction; onsetMs: number; count: number } | null = null;
  for (let i = from; i < frames.length; i++) {
    const frame = frames[i];
    if (!frame) break;
    if (candidate) {
      if (frame.state === candidate.direction) candidate.count++;
      else candidate = null;
    } else if (frame.state !== 'NEUTRAL' && frames[i - 1]?.state === 'NEUTRAL') {
      // A candidate starts only straight after a NEUTRAL frame.
      if (frame.t > timing.windowMs) return null;
      candidate = { direction: frame.state, onsetMs: frame.t, count: 1 };
    }
    if (candidate && candidate.count >= timing.confirmFrames) {
      return { direction: candidate.direction, onsetMs: candidate.onsetMs, confirmedMs: frame.t };
    }
    const direction = lostFlick(frames[i - 1], frame, timing);
    if (direction) return { direction, onsetMs: frame.t, confirmedMs: frame.t };
  }
  return null;
}

/**
 * The lost-flick rule (GAME_DESIGN §4.1, rule 8): the direction of a turn that was under way when
 * the face was lost after `b`, or `null`. `a` is the tracked frame before `b`.
 */
function lostFlick(a: Frame | undefined, b: Frame, timing: TimingConfig): Direction | null {
  if (b.lostAfter < timing.exitLockLostFrames || b.t > timing.windowMs) return null;
  if (a?.state !== 'NEUTRAL' || b.t - a.t > timing.trackingGapMs) return null;
  if (a.ny === undefined || a.np === undefined || b.ny === undefined || b.np === undefined) {
    return null;
  }
  const yaw = Math.abs(b.ny) >= Math.abs(b.np); // the larger axis; yaw wins a tie
  const to = yaw ? b.ny : b.np;
  const sign = Math.sign(to);
  const lean = sign * to;
  const rise = lean - sign * (yaw ? a.ny : a.np);
  if (lean < timing.exitLockMinLean || rise < timing.exitLockMinRise) return null;
  const direction: Direction = yaw ? (sign > 0 ? 'RIGHT' : 'LEFT') : sign > 0 ? 'UP' : 'DOWN';
  return b.state === 'NEUTRAL' || b.state === direction ? direction : null;
}

function hasGap(times: readonly number[], maxGapMs: number): boolean {
  return times.some((t, i) => i > 0 && t - (times[i - 1] ?? t) > maxGapMs);
}
