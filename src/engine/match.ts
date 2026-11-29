import { DEFAULT_RULES, dodgePoints, type RulesConfig } from './config';
import type {
  Direction,
  MatchMode,
  MatchOver,
  MatchState,
  Role,
  RoundOutcome,
  RoundReading,
  RoundResolution,
  Seat,
  SeatPair,
  VoidCause,
} from './types';

const SEATS = [0, 1] as const;
const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

export function createMatch(
  mode: MatchMode,
  firstAttacker: Seat,
  rules: RulesConfig = DEFAULT_RULES,
): MatchState {
  return {
    mode,
    roundId: 1,
    attackerSeat: mode === 'ENDLESS' ? 1 : firstAttacker,
    lives: [rules.startingLives, rules.startingLives],
    falseStartWarned: [false, false],
    voidConsecutive: [0, 0],
    voidTotal: [0, 0],
    resolvedRounds: 0,
    suddenDeath: false,
    score: 0,
    dodges: 0,
    over: null,
  };
}

export const roleOf = (state: MatchState, seat: Seat): Role =>
  state.attackerSeat === seat ? 'ATTACKER' : 'DEFENDER';

export const endMatch = (state: MatchState, over: MatchOver): MatchState => ({ ...state, over });

export const resumeAfterRecalibration = (state: MatchState): MatchState => ({
  ...state,
  voidConsecutive: [0, 0],
});

/** Void bookkeeping (GAME_DESIGN §5.2). */
export function applyVoid(
  state: MatchState,
  causes: VoidCause[],
  rules: RulesConfig = DEFAULT_RULES,
): RoundResolution {
  const bothTimedOut = SEATS.every((seat) =>
    causes.some((c) => c.seat === seat && c.reason === 'NET_TIMEOUT'),
  );
  const counted: SeatPair<boolean> = [false, false];
  for (const { seat, reason } of causes) {
    if (reason === 'DISCONNECT' || reason === 'FALSE_START_WARNING') continue;
    if (reason === 'NET_TIMEOUT' && bothTimedOut) continue;
    counted[seat] = true;
  }
  const add = (counts: SeatPair<number>): SeatPair<number> => [
    counts[0] + (counted[0] ? 1 : 0),
    counts[1] + (counted[1] ? 1 : 0),
  ];

  const next: MatchState = {
    ...state,
    roundId: state.roundId + 1,
    voidConsecutive: add(state.voidConsecutive),
    voidTotal: add(state.voidTotal),
  };
  let recalibrate = false;

  if (state.mode === 'ENDLESS') {
    recalibrate = counted[0] && next.voidConsecutive[0] >= rules.voidConsecutiveLimit;
  } else {
    const stalled = SEATS.filter(
      (seat) =>
        counted[seat] &&
        (next.voidConsecutive[seat] >= rules.voidConsecutiveLimit ||
          next.voidTotal[seat] >= rules.voidTotalLimit),
    );
    const [first] = stalled;
    if (stalled.length === 2) next.over = { winnerSeat: null, reason: 'ABANDONED' };
    else if (first !== undefined) next.over = { winnerSeat: other(first), reason: 'FORFEIT_STALL' };
  }

  return { state: next, outcome: { kind: 'VOID', causes }, recalibrate };
}

/** Applies GAME_DESIGN §3 in order. `readings` are by seat; `null` means no commit arrived. */
export function resolveRound(
  state: MatchState,
  readings: SeatPair<RoundReading | null>,
  rules: RulesConfig = DEFAULT_RULES,
  /**
   * Endless unique rounds (GAME_DESIGN §6.1.1): `unique` makes a dodge score more, and
   * `alsoPointed` is the second finger of MULTI-FINGER, which catches like the first.
   */
  opts: { unique?: boolean; alsoPointed?: Direction } = {},
): RoundResolution {
  if (state.over) throw new Error('resolveRound called on a finished match');

  // Rule 1: any void reading.
  const voids: VoidCause[] = [];
  for (const seat of SEATS) {
    const reading = readings[seat];
    if (reading === null) voids.push({ seat, reason: 'NET_TIMEOUT' });
    else if (reading.kind === 'VOID') voids.push({ seat, reason: reading.reason });
  }
  if (voids.length > 0) return applyVoid(state, voids, rules);

  // Rule 2: a side's first false start is a warning.
  const warnings = SEATS.filter((seat) => {
    const r = readings[seat];
    return r?.kind === 'NEUTRAL' && r.reason === 'FALSE_START' && !state.falseStartWarned[seat];
  });
  if (warnings.length > 0) {
    const falseStartWarned: SeatPair<boolean> = [...state.falseStartWarned];
    for (const seat of warnings) falseStartWarned[seat] = true;
    return applyVoid(
      { ...state, falseStartWarned },
      warnings.map((seat) => ({ seat, reason: 'FALSE_START_WARNING' as const })),
      rules,
    );
  }

  // Rules 3 to 5.
  const attacker = state.attackerSeat;
  const defender = other(attacker);
  const attack = readings[attacker];
  const defence = readings[defender];
  let kind: Exclude<RoundOutcome['kind'], 'VOID'>;
  if (attack?.kind !== 'DIRECTION') kind = 'FORFEIT';
  else if (defence?.kind !== 'DIRECTION') kind = 'HIT';
  else {
    const caught = defence.direction === attack.direction || defence.direction === opts.alsoPointed;
    kind = caught ? 'HIT' : 'SAFE';
  }

  const lifeLostSeat = kind === 'HIT' ? defender : null;
  const lives: SeatPair<number> = [...state.lives];
  if (lifeLostSeat !== null) lives[lifeLostSeat] -= 1;

  const endless = state.mode === 'ENDLESS';
  const dodged = endless && kind === 'SAFE';
  const next: MatchState = {
    ...state,
    roundId: state.roundId + 1,
    // Duel: roles swap every round, a hit included, unless `keepAttackOnHit` is set.
    attackerSeat: !endless && (kind !== 'HIT' || !rules.keepAttackOnHit) ? defender : attacker,
    lives,
    voidConsecutive: [0, 0],
    resolvedRounds: state.resolvedRounds + 1,
    score: state.score + (dodged ? dodgePoints(state.resolvedRounds, !!opts.unique, rules) : 0),
    dodges: state.dodges + (dodged ? 1 : 0),
  };

  // Match end, in the order of GAME_DESIGN §5.3. Endless: only lives.
  const out = SEATS.find((seat) => lives[seat] <= 0);
  if (!endless && state.suddenDeath && lifeLostSeat !== null) {
    next.over = { winnerSeat: other(lifeLostSeat), reason: 'SUDDEN_DEATH' };
  } else if (out !== undefined) {
    next.over = { winnerSeat: other(out), reason: 'LIVES' };
  } else if (!endless && next.resolvedRounds === rules.roundCap) {
    if (lives[0] === lives[1]) next.suddenDeath = true;
    else next.over = { winnerSeat: lives[0] > lives[1] ? 0 : 1, reason: 'ROUND_CAP' };
  }

  return { state: next, outcome: { kind, lifeLostSeat }, recalibrate: false };
}
