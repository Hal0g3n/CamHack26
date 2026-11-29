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

/** 'WAIT': the OFFBEAT pause between beat 1 and T0 (Endless unique rounds). */
export type Beat = '3' | '2' | '1' | 'WAIT' | 'LOOK!';

/** When beat 1 is due; later beats move back by the OFFBEAT pause too. */
const beatOneMs = (t0Ms: number, timing: TimingConfig) => t0Ms - timing.offbeatPauseMs - timing.beatMs;

export const countdownStartMs = (t0Ms: number, timing: TimingConfig) =>
  beatOneMs(t0Ms, timing) - 2 * timing.beatMs;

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
  const one = beatOneMs(t0Ms, timing);
  if (now >= one + timing.beatMs) return 'WAIT';
  if (now >= one) return '1';
  if (now >= one - timing.beatMs) return '2';
  if (now >= countdownStartMs(t0Ms, timing)) return '3';
  return null;
}
