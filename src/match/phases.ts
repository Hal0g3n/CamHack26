import type { TimingConfig } from '../engine';

export type Phase =
  | 'LOBBY'
  | 'READY'
  | 'BEAT_COUNTDOWN'
  | 'ACTIVE_WINDOW'
  | 'LOCK_IN'
  | 'RESOLVE'
  | 'HIT_FEEDBACK'
  | 'ROLE_SWAP'
  | 'VOID'
  | 'PAUSED'
  | 'MATCH_OVER';

export type PreResultPhase = Extract<
  Phase,
  'READY' | 'BEAT_COUNTDOWN' | 'ACTIVE_WINDOW' | 'LOCK_IN'
>;

/** 'WAIT': the OFFBEAT pause between SET and T0 (Endless unique rounds). */
export type Beat = 'READY' | 'SET' | 'WAIT' | 'LOOK!';

/** When SET is due; the OFFBEAT pause moves READY and SET earlier. */
const setMs = (t0Ms: number, timing: TimingConfig) => t0Ms - timing.offbeatPauseMs - timing.beatMs;

export const countdownStartMs = (t0Ms: number, timing: TimingConfig) =>
  setMs(t0Ms, timing) - timing.beatMs;

/** Phase of a scheduled round before its result, derived from timestamps only. */
export function phaseAt(now: number, t0Ms: number, timing: TimingConfig): PreResultPhase {
  if (now < countdownStartMs(t0Ms, timing)) return 'READY';
  if (now < t0Ms) return 'BEAT_COUNTDOWN';
  if (now < t0Ms + timing.windowMs) return 'ACTIVE_WINDOW';
  return 'LOCK_IN';
}

/** The countdown cue on screen at `now`. "LOOK!" stays up once reached. */
export function beatAt(now: number, t0Ms: number, timing: TimingConfig): Beat | null {
  if (now >= t0Ms) return 'LOOK!';
  const set = setMs(t0Ms, timing);
  if (now >= set + timing.beatMs) return 'WAIT';
  if (now >= set) return 'SET';
  if (now >= countdownStartMs(t0Ms, timing)) return 'READY';
  return null;
}
