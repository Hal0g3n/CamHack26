import { useMatchStore } from '../../stores/matchStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { RoleBadge } from '../kit/Badge';
import { Hearts } from '../kit/Hearts';
import { ScoreCounter } from '../kit/ScoreCounter';
import { TempoMeter } from '../kit/TempoMeter';

/** Endless: lives, score and best, tempo, and the role below them. */
export function TopBar() {
  // The heart breaks with the hit feedback, so it stays whole during the reveal.
  const lives = useMatchStore(
    (s) => s.lives[0] + (s.phase === 'RESOLVE' && s.lastResult?.outcome.kind === 'HIT' ? 1 : 0),
  );
  const score = useMatchStore((s) => s.score);
  const beatMs = useMatchStore((s) => s.beatMs);
  const beat = useMatchStore((s) => s.beat);
  const role = useMatchStore((s) => s.role);
  const best = useSettingsStore((s) => s.bestScore);
  return (
    <header className="flex flex-col items-center gap-2 short:flex-row">
      <div className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 short:order-last short:w-auto short:grow">
        <div className="flex items-center gap-2 rounded-full border-3 border-ink bg-card px-3 py-1">
          <span className="font-display text-xl">YOU</span>
          <Hearts lives={lives} />
        </div>
        <ScoreCounter score={score} best={Math.max(best, score)} />
        <TempoMeter beatMs={beatMs} pulseKey={beat} />
      </div>
      <RoleBadge role={role} />
    </header>
  );
}
