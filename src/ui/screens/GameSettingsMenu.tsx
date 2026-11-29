import type { ReactNode } from 'react';
import { DEFAULT_SOLO, SOLO_CHOICES, isDefaultSolo, type SoloOptions, type SoloSpeed } from '../../engine';
import { useFocusOnMount } from '../useFocusOnMount';
import { OptionRow } from './OptionsScreen';

const SPEED_NAMES: Record<SoloSpeed, string> = { chill: 'Chill', normal: 'Normal', fast: 'Fast' };

/**
 * The game settings popup, shared by solo and battle royale so a new setting reaches both
 * (docs/GAME_DESIGN.md §6.1.2). The screen behind it drives console navigation and closes it on
 * Esc or B.
 */
export function GameSettingsMenu({
  title,
  options,
  onChange,
  note,
  onStart,
  onClose,
}: {
  title: string;
  options: SoloOptions;
  onChange: (change: Partial<SoloOptions>) => void;
  note: ReactNode;
  onStart: () => void;
  onClose: () => void;
}) {
  const start = useFocusOnMount<HTMLButtonElement>();
  const custom = !isDefaultSolo(options);
  return (
    <div className="dl-overlay">
      <section className="dl-card dl-solomenu" role="dialog" aria-modal="true" aria-labelledby="game-menu-title">
        <div className="dl-screenhead">
          <button type="button" className="dl-btn sm dl-back" data-nav onClick={onClose}>
            <i className="dl-tri l" />
            Back
          </button>
          <h2 id="game-menu-title" className="dl-h2">
            {title}
          </h2>
        </div>
        <div className="dl-opts">
          <OptionRow
            row={{
              key: 'lives',
              label: 'Lives',
              values: SOLO_CHOICES.lives.map((n) => [n, String(n)] as const),
              value: options.lives,
              set: (lives) => onChange({ lives }),
            }}
          />
          <OptionRow
            row={{
              key: 'speed',
              label: 'Starting speed',
              values: (['chill', 'normal', 'fast'] as const).map((v) => [v, SPEED_NAMES[v]] as const),
              value: options.speed,
              set: (speed) => onChange({ speed }),
            }}
          />
          <OptionRow
            row={{
              key: 'directions',
              label: 'Directions',
              values: SOLO_CHOICES.directions.map((n) => [n, n === 2 ? 'Left / right' : 'All four'] as const),
              value: options.directions,
              set: (directions) => onChange({ directions }),
            }}
          />
          <OptionRow
            row={{
              key: 'unique',
              label: 'Unique rounds',
              values: [
                [false, 'Off'],
                [true, 'On'],
              ],
              value: options.unique,
              set: (unique) => onChange({ unique }),
            }}
          />
        </div>
        <p className="note dl-muted" role="status">
          {note}
        </p>
        <div className="dl-btns">
          <button ref={start} type="button" className="dl-btn go big" data-nav onClick={onStart}>
            Start
          </button>
          <button type="button" className="dl-btn" data-nav disabled={!custom} onClick={() => onChange(DEFAULT_SOLO)}>
            Defaults
          </button>
        </div>
      </section>
    </div>
  );
}
