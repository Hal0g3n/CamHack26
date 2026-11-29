import type { TimingConfig } from '../engine';
import { getAudioContext, getSfxOutput } from './audioContext';
import { countdownClick, lookStab, windowCloseClick, type Sound } from './sfx';

/** One sound per "FASTER": the countdown's own READY, SET and LOOK. */
const FASTER_SOUNDS: readonly Sound[] = [
  (ctx, out, when) => countdownClick(ctx, out, when, 'READY'),
  (ctx, out, when) => countdownClick(ctx, out, when, 'SET'),
  lookStab,
];

// A sound later than this is dropped, not played late.
const MAX_LATE_S = 0.05;

/** The audio-clock time at which a sound is heard at `performance.now()` time `tMs`. */
function toAudioTime(ctx: AudioContext, tMs: number): number {
  const stamp = ctx.getOutputTimestamp?.();
  if (stamp?.contextTime && stamp.performanceTime) {
    return stamp.contextTime + (tMs - stamp.performanceTime) / 1000;
  }
  // Schedule early by the output latency.
  return ctx.currentTime + (tMs - performance.now()) / 1000 - (ctx.outputLatency || 0);
}

export function createBeatScheduler(ctx: AudioContext) {
  return {
    /** Schedules one round's clicks on the audio clock. Returns a cancel function. */
    scheduleRoundBeats(
      t0Ms: number,
      timing: TimingConfig,
      delayMs = 0,
      fasterCallsMs: readonly number[] = [],
    ): () => void {
      const out = ctx.createGain(); // one per round, so a round can be silenced
      out.connect(getSfxOutput());
      const at = (offsetMs: number, play: (when: number) => void, lateMs = delayMs) => {
        const when = toAudioTime(ctx, t0Ms + offsetMs + lateMs);
        if (when >= ctx.currentTime - MAX_LATE_S) play(Math.max(when, ctx.currentTime));
      };
      // Never late: DESYNC delays only the countdown, which follows its card.
      fasterCallsMs.forEach((offsetMs, i) => {
        const sound = FASTER_SOUNDS[i % FASTER_SOUNDS.length]!;
        at(offsetMs, (w) => sound(ctx, out, w), 0);
      });
      // SET is followed by the OFFBEAT pause (0 in other rounds), then T0.
      const set = -timing.offbeatPauseMs - timing.beatMs;
      at(set - timing.beatMs, (w) => countdownClick(ctx, out, w, 'READY'));
      at(set, (w) => countdownClick(ctx, out, w, 'SET'));
      at(0, (w) => lookStab(ctx, out, w));
      at(timing.windowMs, (w) => windowCloseClick(ctx, out, w));
      return () => out.disconnect();
    },
  };
}

let shared: ReturnType<typeof createBeatScheduler> | null = null;

export function scheduleRoundBeats(
  t0Ms: number,
  timing: TimingConfig,
  delayMs = 0,
  fasterCallsMs: readonly number[] = [],
): () => void {
  shared ??= createBeatScheduler(getAudioContext());
  return shared.scheduleRoundBeats(t0Ms, timing, delayMs, fasterCallsMs);
}
