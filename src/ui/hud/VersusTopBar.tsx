import type { Role, Seat } from '../../engine';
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

/** A player's card with their lives, and their role under it. */
function Side({ name, lives, role }: { name: string; lives: number; role: Role }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1.5">
      <div className="flex min-w-0 flex-col items-center rounded-2xl border-3 border-ink bg-card px-4 py-1 shadow-hard-sm">
        <span className="max-w-36 truncate font-display text-base">{name}</span>
        <Hearts lives={lives} />
      </div>
      <RoleBadge role={role} />
    </div>
  );
}

/** Versus: both sides' lives and roles, and the round number between them. */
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
    <header className="flex items-start justify-between gap-2">
      <Side name="YOU" lives={myLives} role={role} />
      <div className="self-center text-center font-display">
        <p className="text-[clamp(1.5rem,4vw,2.75rem)] leading-none">Round {roundId}</p>
        {suddenDeath && <p className="text-sm text-pop">Sudden death!</p>}
      </div>
      <Side name={rival} lives={rivalLives} role={role === 'ATTACKER' ? 'DEFENDER' : 'ATTACKER'} />
    </header>
  );
}
