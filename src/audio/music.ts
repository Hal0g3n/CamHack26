import { useSessionStore, type Screen } from '../stores/sessionStore';
import { getAudioContext, getSfxOutput } from './audioContext';

/** Music level relative to the sound effects (mute and volume still apply on top). */
const MUSIC_GAIN = 0.35;
/** Fade in or out when entering or leaving play. */
const FADE_S = 0.6;

/** Screens with beats: music would mask the clicks and READY / SET / LOOK! cues. */
const PLAY_SCREENS: ReadonlySet<Screen> = new Set(['match', 'practice', 'versus', 'battle']);

/** Loops the menu music, fading it out on play screens. Returns a cleanup. */
export function bindMusic(): () => void {
  const el = new Audio(`${import.meta.env.BASE_URL}audio/music.mp3`);
  el.loop = true;
  el.preload = 'auto';

  const ctx = getAudioContext();
  const gain = ctx.createGain();
  gain.gain.value = 0;
  ctx.createMediaElementSource(el).connect(gain);
  gain.connect(getSfxOutput());

  let pauseTimer: ReturnType<typeof setTimeout> | undefined;

  const fadeTo = (target: number) => {
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(target, now + FADE_S);
  };

  const update = (screen: Screen) => {
    clearTimeout(pauseTimer);
    if (PLAY_SCREENS.has(screen)) {
      fadeTo(0);
      pauseTimer = setTimeout(() => el.pause(), FADE_S * 1000);
    } else {
      // Rejected until the first gesture; the gesture listener below retries.
      el.play().catch(() => undefined);
      fadeTo(MUSIC_GAIN);
    }
  };

  // Browsers block playback until a gesture.
  const onGesture = () => {
    if (!PLAY_SCREENS.has(useSessionStore.getState().screen)) {
      el.play()
        .then(removeGesture)
        .catch(() => undefined);
    }
  };
  const removeGesture = () => {
    window.removeEventListener('pointerdown', onGesture);
    window.removeEventListener('keydown', onGesture);
  };
  window.addEventListener('pointerdown', onGesture);
  window.addEventListener('keydown', onGesture);

  update(useSessionStore.getState().screen);
  const unsubscribe = useSessionStore.subscribe((state, previous) => {
    if (state.screen !== previous.screen) update(state.screen);
  });

  return () => {
    unsubscribe();
    removeGesture();
    clearTimeout(pauseTimer);
    el.pause();
    gain.disconnect();
  };
}
