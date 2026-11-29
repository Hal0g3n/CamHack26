// Battle royale (docs/GAME_DESIGN.md §6.4): every player dodges the same finger, picked by the
// host's referee. Pure: no DOM, clock or Math.random.
import { DEFAULT_TIMING } from './config';
import type { Rng } from './rng';
import { DIRECTIONS, type Direction, type RoundReading } from './types';

/** Numbers for battle royale. */
export interface BattleConfig {
  readonly maxPlayers: number;
  readonly minPlayers: number;
  readonly startingLives: number;
  /** The beat gets faster after every this many rounds. */
  readonly speedUpEveryRounds: number;
  readonly beatStepMs: number;
  readonly beatMinMs: number;
  /** A round is scheduled once every player still in is ready, or after this long. */
  readonly readyLimitMs: number;
}

export const DEFAULT_BATTLE = {
  maxPlayers: 6,
  minPlayers: 2,
  startingLives: 3,
  speedUpEveryRounds: 3,
  beatStepMs: 25,
  // A technical floor so the beat never reaches 0, not a difficulty cap (owner, 2026-11-29).
  beatMinMs: 100,
  readyLimitMs: 8000,
} as const satisfies BattleConfig;

export type BattleSeat = number; // 0 is the host; up to maxPlayers − 1

export interface BattlePlayerState {
  seat: BattleSeat;
  lives: number;
  alive: boolean;
}

export interface BattleOutcome {
  seat: BattleSeat;
  reading: RoundReading | null; // null: no commit arrived
  caught: boolean;
  livesAfter: number;
}

export interface BattleResolution {
  players: BattlePlayerState[];
  outcomes: BattleOutcome[];
  /** Every player still in was caught, so nobody lost a life. */
  saved: boolean;
  /** Set when at most one player is left. `null` winner: nobody is left. */
  over: { winnerSeat: BattleSeat | null } | null;
}

export const newBattle = (
  seats: readonly BattleSeat[],
  config: BattleConfig = DEFAULT_BATTLE,
): BattlePlayerState[] => seats.map((seat) => ({ seat, lives: config.startingLives, alive: true }));

/** The beat for a 1-based round number: faster every few rounds, down to the minimum. */
export function battleBeatMs(round: number, config: BattleConfig = DEFAULT_BATTLE): number {
  const step = Math.floor((round - 1) / config.speedUpEveryRounds);
  return Math.max(DEFAULT_TIMING.beatMs - config.beatStepMs * step, config.beatMinMs);
}

/** The finger's direction. Uniform, one draw; fixed when the round is scheduled (fair AI). */
export function battleArrow(rng: Rng): Direction {
  const r = rng.next();
  return DIRECTIONS[Math.min(DIRECTIONS.length - 1, Math.floor(r * DIRECTIONS.length))]!;
}

/**
 * A player is caught unless they turned a different way. A freeze, a false start, a lost face and a
 * missing commit all count as caught (owner's decision, 2026-11-29). If every player still in is
 * caught, nobody loses a life.
 */
export function resolveBattleRound(
  players: readonly BattlePlayerState[],
  arrow: Direction,
  readings: ReadonlyMap<BattleSeat, RoundReading>,
): BattleResolution {
  const alive = players.filter((p) => p.alive);
  const caughtOf = (seat: BattleSeat) => {
    const r = readings.get(seat);
    return r?.kind !== 'DIRECTION' || r.direction === arrow;
  };
  const caughtSeats = new Set(alive.filter((p) => caughtOf(p.seat)).map((p) => p.seat));
  const saved = alive.length > 1 && caughtSeats.size === alive.length;
  const next = players.map((p) => {
    if (!p.alive || saved || !caughtSeats.has(p.seat)) return { ...p };
    const lives = Math.max(0, p.lives - 1);
    return { ...p, lives, alive: lives > 0 };
  });
  const outcomes = alive.map((p) => ({
    seat: p.seat,
    reading: readings.get(p.seat) ?? null,
    caught: caughtSeats.has(p.seat),
    livesAfter: next.find((n) => n.seat === p.seat)!.lives,
  }));
  return { players: next, outcomes, saved, over: battleOver(next) };
}

/** At most one player left ends the battle. */
export function battleOver(players: readonly BattlePlayerState[]): BattleResolution['over'] {
  const left = players.filter((p) => p.alive);
  if (left.length > 1) return null;
  return { winnerSeat: left[0]?.seat ?? null };
}

/** A player leaves or drops mid-battle: they are out. */
export const knockOut = (players: readonly BattlePlayerState[], seat: BattleSeat) =>
  players.map((p) => (p.seat === seat ? { ...p, lives: 0, alive: false } : p));
