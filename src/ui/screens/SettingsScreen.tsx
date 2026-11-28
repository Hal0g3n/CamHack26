import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { Button } from '../kit/Button';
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
  const { mute, volume, reducedMotion } = useSettingsStore();
  const { setMute, setVolume, setReducedMotion } = useSettingsStore.getState();
  return (
    <Page title="Settings">
      <Panel className="flex w-full flex-col gap-2 text-left">
        <h2 className="font-display text-xl">Sound</h2>
        <label className={CHECK}>
          <input
            type="checkbox"
            className="h-6 w-6"
            checked={mute}
            onChange={(e) => setMute(e.target.checked)}
          />
          Mute sound
        </label>
        <label className={CHECK}>
          Volume
          <input
            type="range"
            className="min-w-0 grow"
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
          <legend className="font-display text-xl">Reduced motion</legend>
          <div className="flex flex-wrap gap-6">
            {MOTION.map(({ value, label }) => (
              <label key={label} className={CHECK}>
                <input
                  type="radio"
                  name="reduced-motion"
                  className="h-6 w-6"
                  checked={reducedMotion === value}
                  onChange={() => setReducedMotion(value)}
                />
                {label}
              </label>
            ))}
          </div>
          <p>“System” follows your device. On removes shaking, spinning and bobbing.</p>
        </fieldset>
      </Panel>
      <Button variant="plain" onClick={() => goTo('title')}>
        Back
      </Button>
    </Page>
  );
}
