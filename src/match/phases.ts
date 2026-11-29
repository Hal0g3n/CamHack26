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

export type Beat = '3' | '2' | '1' | 'LOOK!';

/** OFFBEAT rounds wait longer before "LOOK!"; the beats before it move earlier by that much. */
const extraMs = (timing: TimingConfig) => timing.lastGapExtraMs ?? 0;

export const countdownStartMs = (t0Ms: number, timing: TimingConfig) =>
  t0Ms - 3 * timing.beatMs - extraMs(timing);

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
  if (now >= t0Ms - timing.beatMs - extraMs(timing)) return '1';
  if (now >= t0Ms - 2 * timing.beatMs - extraMs(timing)) return '2';
  if (now >= countdownStartMs(t0Ms, timing)) return '3';
  return null;
}
