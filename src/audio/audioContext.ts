import { useSettingsStore } from '../stores/settingsStore';

let context: AudioContext | null = null;
let master: GainNode | null = null;

/** The one shared AudioContext. */
export function getAudioContext(): AudioContext {
  context ??= new AudioContext();
  return context;
}

/** Every sound goes through here, so mute and volume apply to all of them. */
export function getSfxOutput(): AudioNode {
  if (!master) {
    const ctx = getAudioContext();
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    const apply = ({ mute, volume }: { mute: boolean; volume: number }) => {
      gain.gain.value = mute ? 0 : volume;
    };
    apply(useSettingsStore.getState());
    useSettingsStore.subscribe(apply);
    master = gain;
  }
  return master;
}

/** Whether the browser is holding sound back until a gesture. */
export function isAudioSuspended(): boolean {
  const { state } = getAudioContext();
  return state !== 'running' && state !== 'closed';
}

export function subscribeAudioState(onChange: () => void): () => void {
  const ctx = getAudioContext();
  ctx.addEventListener('statechange', onChange);
  return () => ctx.removeEventListener('statechange', onChange);
}

/** Resumes audio on user gestures (browsers block it until then). */
export function unlockAudioOnGesture(): () => void {
  const resume = () => {
    if (isAudioSuspended()) void getAudioContext().resume();
  };
  window.addEventListener('pointerdown', resume);
  window.addEventListener('keydown', resume);
  return () => {
    window.removeEventListener('pointerdown', resume);
    window.removeEventListener('keydown', resume);
  };
}
