import type { TimingConfig } from '../engine';
import { useSettingsStore } from '../stores/settingsStore';
import { getAudioContext } from './audioContext';
import { countdownClick, lookStab, windowCloseClick } from './sfx';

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
  const master = ctx.createGain();
  master.connect(ctx.destination);
  const applyVolume = ({ mute, volume }: { mute: boolean; volume: number }) => {
    master.gain.value = mute ? 0 : volume;
  };
  applyVolume(useSettingsStore.getState());
  useSettingsStore.subscribe(applyVolume);

  return {
    /** Schedules one round's clicks on the audio clock. Returns a cancel function. */
    scheduleRoundBeats(t0Ms: number, timing: TimingConfig): () => void {
      const out = ctx.createGain(); // one per round, so a round can be silenced
      out.connect(master);
      const at = (offsetMs: number, play: (when: number) => void) => {
        const when = toAudioTime(ctx, t0Ms + offsetMs);
        if (when >= ctx.currentTime - MAX_LATE_S) play(Math.max(when, ctx.currentTime));
      };
      at(-3 * timing.beatMs, (w) => countdownClick(ctx, out, w, '3'));
      at(-2 * timing.beatMs, (w) => countdownClick(ctx, out, w, '2'));
      at(-timing.beatMs, (w) => countdownClick(ctx, out, w, '1'));
      at(0, (w) => lookStab(ctx, out, w));
      at(timing.windowMs, (w) => windowCloseClick(ctx, out, w));
      return () => out.disconnect();
    },
  };
}

let shared: ReturnType<typeof createBeatScheduler> | null = null;

export function scheduleRoundBeats(t0Ms: number, timing: TimingConfig): () => void {
  shared ??= createBeatScheduler(getAudioContext());
  return shared.scheduleRoundBeats(t0Ms, timing);
}
