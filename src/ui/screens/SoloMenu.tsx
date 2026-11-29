import { isDefaultSolo } from '../../engine';
import { useSettingsStore } from '../../stores/settingsStore';
import { GameSettingsMenu } from './GameSettingsMenu';

/**
 * The small menu that opens from "Play solo", before the run starts. Its options are saved and
 * fixed for the whole run (docs/GAME_DESIGN.md §6.1.2). The home screen's console navigation drives
 * it: Esc or B closes it.
 */
export function SoloMenu({ onStart, onClose }: { onStart: () => void; onClose: () => void }) {
  const solo = useSettingsStore((s) => s.solo);
  const setSolo = useSettingsStore((s) => s.setSolo);
  return (
    <GameSettingsMenu
      title="Solo game"
      options={solo}
      onChange={setSolo}
      note={
        isDefaultSolo(solo)
          ? 'Default settings: this run counts for Top scores.'
          : "Custom settings: this run won't set a best score."
      }
      onStart={onStart}
      onClose={onClose}
    />
  );
}
