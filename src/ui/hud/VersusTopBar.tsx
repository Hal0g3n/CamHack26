import type { Seat } from '../../engine';
import { useMatchStore } from '../../stores/matchStore';
import { RoleBadge } from '../kit/Badge';
import { Hearts } from '../kit/Hearts';
import { useRivalName } from '../useRivalName';

/** A side's lives. The heart breaks with the hit feedback, so it stays whole during the reveal. */
function useShownLives(seat: Seat) {
  return useMatchStore((s) => {
    const outcome = s.phase === 'RESOLVE' ? s.lastResult?.outcome : undefined;
    const falling = outcome?.kind === 'HIT' && outcome.lifeLostSeat === seat;
    return s.lives[seat] + (falling ? 1 : 0);
  });
}

function Side({ name, lives }: { name: string; lives: number }) {
  return (
    <div className="flex min-w-0 flex-col items-center rounded-2xl border-3 border-ink bg-card px-3 py-1 shadow-hard-sm">
      <span className="max-w-32 truncate font-display text-base">{name}</span>
      <Hearts lives={lives} />
    </div>
  );
}

/** Versus: both sides' lives and roles, and the round number. */
export function VersusTopBar() {
  const mySeat = useMatchStore((s) => s.mySeat);
  const rivalSeat: Seat = mySeat === 0 ? 1 : 0;
  const myLives = useShownLives(mySeat);
  const rivalLives = useShownLives(rivalSeat);
  const role = useMatchStore((s) => s.role);
  const roundId = useMatchStore((s) => s.roundId);
  const suddenDeath = useMatchStore((s) => s.suddenDeath);
  const rival = useRivalName();
  return (
    <header className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <Side name="YOU" lives={myLives} />
        <div className="text-center font-display">
          <p className="text-xl">Round {roundId}</p>
          {suddenDeath && <p className="text-sm text-pop">Sudden death!</p>}
        </div>
        <Side name={rival} lives={rivalLives} />
      </div>
      <div className="flex items-center justify-between gap-2 short:hidden">
        <RoleBadge role={role} />
        <RoleBadge role={role === 'ATTACKER' ? 'DEFENDER' : 'ATTACKER'} />
      </div>
      {/* Short screens have room for your own role only. */}
      <div className="hidden justify-center short:flex">
        <RoleBadge role={role} />
      </div>
    </header>
  );
}
