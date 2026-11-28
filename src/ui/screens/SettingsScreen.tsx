import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { GlossButton } from '../kit/GlossButton';
import { Page } from '../kit/Page';
import { Panel } from '../kit/Panel';

const MOTION = [
  { value: null, label: 'System' },
  { value: true, label: 'On' },
  { value: false, label: 'Off' },
] as const;

const CHECK = 'flex min-h-12 items-center gap-3 text-lg';

export function SettingsScreen() {
  const goTo = useSessionStore((s) => s.goTo);
  const { mute, volume, reducedMotion, arBackdrop } = useSettingsStore();
  const { setMute, setVolume, setReducedMotion, setArBackdrop } = useSettingsStore.getState();
  return (
    <Page title="Settings">
      <Panel className="flex w-full flex-col gap-2 text-left">
        <h2 className="font-display text-2xl">Sound</h2>
        <label className={CHECK}>
          <input
            type="checkbox"
            className="h-6 w-6 accent-tangerine"
            checked={mute}
            onChange={(e) => setMute(e.target.checked)}
          />
          Mute sound
        </label>
        <label className={CHECK}>
          Volume
          <input
            type="range"
            className="min-w-0 grow accent-tangerine"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            aria-valuetext={`${Math.round(volume * 100)}%`}
            onChange={(e) => setVolume(Number(e.target.value))}
          />
          <span className="w-12 text-right" aria-hidden="true">
            {Math.round(volume * 100)}%
          </span>
        </label>
      </Panel>
      <Panel className="w-full text-left">
        <fieldset>
          <legend className="font-display text-2xl">Reduced motion</legend>
          <div className="flex flex-wrap gap-6">
            {MOTION.map(({ value, label }) => (
              <label key={label} className={CHECK}>
                <input
                  type="radio"
                  name="reduced-motion"
                  className="h-6 w-6 accent-tangerine"
                  checked={reducedMotion === value}
                  onChange={() => setReducedMotion(value)}
                />
                {label}
              </label>
            ))}
          </div>
          <p>“System” follows your device. On removes shaking, spinning, bobbing and confetti.</p>
        </fieldset>
      </Panel>
      <Panel className="w-full text-left">
        <label className={CHECK}>
          <input
            type="checkbox"
            className="h-6 w-6 shrink-0 accent-tangerine"
            checked={arBackdrop}
            onChange={(e) => setArBackdrop(e.target.checked)}
          />
          AR backdrop: show your camera behind the helmet while you play
        </label>
        <p>The video stays on your device.</p>
      </Panel>
      <GlossButton variant="plain" onClick={() => goTo('title')}>
        Back
      </GlossButton>
    </Page>
  );
}
