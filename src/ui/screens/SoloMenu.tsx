import { DEFAULT_SOLO, SOLO_CHOICES, isDefaultSolo, type SoloSpeed } from '../../engine';
import { useSettingsStore } from '../../stores/settingsStore';
import { useFocusOnMount } from '../useFocusOnMount';
import { OptionRow } from './OptionsScreen';

const SPEED_NAMES: Record<SoloSpeed, string> = { chill: 'Chill', normal: 'Normal', fast: 'Fast' };

/**
 * The small menu that opens from "Play solo", before the run starts. Its options are saved and
 * fixed for the whole run (docs/GAME_DESIGN.md §6.1.1). The home screen's console navigation drives
 * it: Esc or B closes it.
 */
export function SoloMenu({ onStart, onClose }: { onStart: () => void; onClose: () => void }) {
  const solo = useSettingsStore((s) => s.solo);
  const setSolo = useSettingsStore((s) => s.setSolo);
  const start = useFocusOnMount<HTMLButtonElement>();
  const custom = !isDefaultSolo(solo);
  return (
    <div className="dl-overlay">
      <section className="dl-card dl-solomenu" role="dialog" aria-modal="true" aria-labelledby="solo-menu-title">
        <div className="dl-screenhead">
          <button type="button" className="dl-btn sm dl-back" data-nav onClick={onClose}>
            <i className="dl-tri l" />
            Back
          </button>
          <h2 id="solo-menu-title" className="dl-h2">
            Solo game
          </h2>
        </div>
        <div className="dl-opts">
          <OptionRow
            row={{
              key: 'lives',
              label: 'Lives',
              values: SOLO_CHOICES.lives.map((n) => [n, String(n)] as const),
              value: solo.lives,
              set: (lives) => setSolo({ lives }),
            }}
          />
          <OptionRow
            row={{
              key: 'speed',
              label: 'Starting speed',
              values: (['chill', 'normal', 'fast'] as const).map((v) => [v, SPEED_NAMES[v]] as const),
              value: solo.speed,
              set: (speed) => setSolo({ speed }),
            }}
          />
          <OptionRow
            row={{
              key: 'directions',
              label: 'Directions',
              values: SOLO_CHOICES.directions.map((n) => [n, n === 2 ? 'Left / right' : 'All four'] as const),
              value: solo.directions,
              set: (directions) => setSolo({ directions }),
            }}
          />
          <OptionRow
            row={{
              key: 'outOfSync',
              label: 'Out-of-sync rounds',
              values: [
                [false, 'Off'],
                [true, 'On'],
              ],
              value: solo.outOfSync,
              set: (outOfSync) => setSolo({ outOfSync }),
            }}
          />
        </div>
        <p className="note dl-muted" role="status">
          {custom
            ? "Custom settings: this run won't set a best score."
            : 'Default settings: this run counts for Top scores.'}
        </p>
        <div className="dl-btns">
          <button ref={start} type="button" className="dl-btn go big" data-nav onClick={onStart}>
            Start
          </button>
          <button type="button" className="dl-btn" data-nav disabled={!custom} onClick={() => setSolo(DEFAULT_SOLO)}>
            Defaults
          </button>
        </div>
      </section>
    </div>
  );
}
