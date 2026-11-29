import type { KeyboardEvent, MouseEvent } from 'react';
import { useSettingsStore } from '../../stores/settingsStore';
import { blip } from '../dl/blip';
import { useConsoleNav } from '../dl/useConsoleNav';

interface Row<T> {
  key: string;
  label: string;
  values: readonly (readonly [T, string])[];
  value: T;
  set(v: T): void;
}

/** One option row: left/right (or click) cycles the value, like a console menu. */
function OptionRow<T>({ row, first }: { row: Row<T>; first?: boolean }) {
  const index = Math.max(0, row.values.findIndex(([v]) => v === row.value));
  const cycle = (d: number) => {
    const next = row.values[(index + d + row.values.length) % row.values.length];
    if (next) row.set(next[0]);
    blip('move');
  };
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      cycle(e.key === 'ArrowLeft' ? -1 : 1);
    }
  };
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    const d = (e.target as HTMLElement).dataset.d;
    cycle(d === '-1' ? -1 : 1);
  };
  return (
    <button type="button" className="dl-btn dl-opt" data-nav data-opt={row.key} data-first={first ? '' : undefined} onKeyDown={onKeyDown} onClick={onClick}>
      <span>{row.label}</span>
      <span className="ov">
        <i className="dl-tri l" data-d="-1" />
        <b>{row.values[index]?.[1]}</b>
        <i className="dl-tri r" data-d="1" />
      </span>
    </button>
  );
}

export function OptionsScreen({
  onBack,
  onRecalibrate,
  onPractice,
  onRetakePhoto,
  onAbout,
}: {
  onBack: () => void;
  /** Absent in keyboard mode. */
  onRecalibrate?: () => void;
  onPractice?: () => void;
  onRetakePhoto: () => void;
  onAbout?: () => void;
}) {
  useConsoleNav(onBack);
  const mute = useSettingsStore((s) => s.mute);
  const volume = useSettingsStore((s) => s.volume);
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);
  const setMute = useSettingsStore((s) => s.setMute);
  const setVolume = useSettingsStore((s) => s.setVolume);
  const setReducedMotion = useSettingsStore((s) => s.setReducedMotion);
  const uniqueRounds = useSettingsStore((s) => s.uniqueRounds);
  const setUniqueRounds = useSettingsStore((s) => s.setUniqueRounds);
  const volumes = [0.25, 0.5, 0.8, 1] as const;
  const nearest = volumes.reduce((a, b) => (Math.abs(b - volume) < Math.abs(a - volume) ? b : a));
  return (
    <main className="dl-main">
      <section className="dl-card">
        <div className="dl-screenhead">
          <button type="button" className="dl-btn sm dl-back" data-nav onClick={onBack}>
            <i className="dl-tri l" />
            Back
          </button>
          <h2 className="dl-h2">Options</h2>
        </div>
        <div className="dl-row">
          <div className="dl-opts">
            <OptionRow
              first
              row={{ key: 'sound', label: 'Sound', values: [[false, 'On'], [true, 'Off']], value: mute, set: setMute }}
            />
            <OptionRow
              row={{ key: 'volume', label: 'Volume', values: volumes.map((v) => [v, `${Math.round(v * 100)}%`] as const), value: nearest, set: setVolume }}
            />
            <OptionRow
              row={{
                key: 'motion',
                label: 'Motion',
                values: [[null, 'Follow device'], [true, 'Reduced'], [false, 'Full']],
                value: reducedMotion,
                set: setReducedMotion,
              }}
            />
            <OptionRow
              row={{
                key: 'unique',
                label: 'Unique rounds',
                values: [[true, 'On'], [false, 'Off']],
                value: uniqueRounds,
                set: setUniqueRounds,
              }}
            />
          </div>
          <div>
            <h3 className="dl-h2" style={{ fontSize: 20 }}>
              Your head and face
            </h3>
            <div className="dl-btns">
              {onRecalibrate && (
                <button type="button" className="dl-btn go" data-nav onClick={onRecalibrate}>
                  Recalibrate my head
                </button>
              )}
              {onPractice && (
                <button type="button" className="dl-btn" data-nav onClick={onPractice}>
                  Practice the beat
                </button>
              )}
              <button type="button" className="dl-btn" data-nav onClick={onRetakePhoto}>
                Retake my photo
              </button>
              {onAbout && (
                <button type="button" className="dl-btn" data-nav onClick={onAbout}>
                  About &amp; licences
                </button>
              )}
            </div>
            <p className="dl-muted" style={{ marginTop: 14 }}>
              Calibration learns how far you naturally turn, so small and big movers are judged fairly.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
