// The Liar round's spoken decoy (GAME_DESIGN §6.1.1). The countdown never relies on speech.
import type { Direction } from '../engine';
import { useSettingsStore } from '../stores/settingsStore';

/** Shouts `direction` with the browser's speech synthesis. Silent when muted or unsupported. */
export function sayDirection(direction: Direction): void {
  try {
    const { mute, volume } = useSettingsStore.getState();
    if (mute || typeof speechSynthesis === 'undefined') return;
    speechSynthesis.cancel();
    const words = new SpeechSynthesisUtterance(`${direction.toLowerCase()}!`);
    words.rate = 1.6;
    words.pitch = 1.2;
    words.volume = volume;
    speechSynthesis.speak(words);
  } catch {
    // Speech is a garnish: the chant on screen shows the same word.
  }
}

export function stopSpeaking(): void {
  try {
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
