import { getAudioContext, getSfxOutput } from './audioContext';
import type { Sound } from './sfx';

/**
 * Plays `sound` now. Returns a function that silences it. Nothing is queued while audio is
 * suspended, as it would all play at once on resume.
 */
export function playSound(sound: Sound): () => void {
  const ctx = getAudioContext();
  if (ctx.state !== 'running') return () => {};
  const out = ctx.createGain();
  out.connect(getSfxOutput());
  sound(ctx, out, ctx.currentTime);
  return () => out.disconnect();
}
