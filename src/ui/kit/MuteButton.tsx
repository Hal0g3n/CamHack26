import { useSyncExternalStore } from 'react';
import { isAudioSuspended, subscribeAudioState } from '../../audio/audioContext';
import { useSettingsStore } from '../../stores/settingsStore';

/**
 * On every screen, above overlays. While the browser holds sound back, it also offers to enable
 * it: any tap or key press does (see `unlockAudioOnGesture`).
 */
export function MuteButton() {
  const mute = useSettingsStore((s) => s.mute);
  const setMute = useSettingsStore((s) => s.setMute);
  const suspended = useSyncExternalStore(subscribeAudioState, isAudioSuspended);
  return (
    <div className="fixed right-[max(0.75rem,env(safe-area-inset-right))] bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 flex flex-col items-end gap-2">
      {suspended && !mute && (
        <button
          type="button"
          className="min-h-12 rounded-pill border-4 border-ink bg-gold px-4 text-ink shadow-hard-sm"
        >
          Tap to enable sound
        </button>
      )}
      <button
        type="button"
        className="min-h-12 min-w-12 rounded-pill border-2 border-white bg-ink px-3"
        aria-pressed={mute}
        onClick={() => setMute(!mute)}
      >
        <span aria-hidden="true">{mute ? '🔇' : '🔊'}</span>
        <span className="sr-only">Mute sound</span>
      </button>
    </div>
  );
}
