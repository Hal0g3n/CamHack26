let context: AudioContext | null = null;

/** The one shared AudioContext. */
export function getAudioContext(): AudioContext {
  context ??= new AudioContext();
  return context;
}

/** Resumes audio on user gestures (browsers block it until then). */
export function unlockAudioOnGesture(): () => void {
  const resume = () => {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  };
  window.addEventListener('pointerdown', resume);
  window.addEventListener('keydown', resume);
  return () => {
    window.removeEventListener('pointerdown', resume);
    window.removeEventListener('keydown', resume);
  };
}
