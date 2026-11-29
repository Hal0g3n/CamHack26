import { getAudioContext, getSfxOutput } from './audioContext';
import { duckMusic } from './music';

/** The owner's win clips, played one after the other. */
const CLIPS = ['audio/yippee.m4a', 'audio/victory.mp3'] as const;

/**
 * Plays the win fanfare ("Yippee!", then the victory jingle) through the sound-effects output, so
 * mute and volume apply, with the menu music ducked meanwhile. Returns a function that stops it.
 */
export function playWinFanfare(): () => void {
  const ctx = getAudioContext();
  if (ctx.state !== 'running') return () => {};

  const out = ctx.createGain();
  out.connect(getSfxOutput());
  const els = CLIPS.map((path) => {
    const el = new Audio(`${import.meta.env.BASE_URL}${path}`);
    el.preload = 'auto';
    ctx.createMediaElementSource(el).connect(out);
    return el;
  });

  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    for (const el of els) el.pause();
    out.disconnect();
    duckMusic(false);
  };

  const playFrom = (i: number) => {
    const el = els[i];
    if (stopped) return;
    if (!el) {
      stop();
      return;
    }
    el.addEventListener('ended', () => playFrom(i + 1), { once: true });
    el.addEventListener('error', () => playFrom(i + 1), { once: true });
    el.play().catch(() => playFrom(i + 1));
  };

  duckMusic(true);
  playFrom(0);
  return stop;
}
