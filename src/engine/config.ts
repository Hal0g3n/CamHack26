import type { MatchState } from './types';

/** Round timeline and judging. Meanings: docs/GAME_DESIGN.md §4. */
export interface TimingConfig {
  readonly readyHoldMs: number;
  readonly readyPromptMs: number;
  readonly localScheduleLeadMs: number;
  readonly beatMs: number;
  readonly earlyGraceMs: number;
  readonly windowMs: number;
  readonly lockInDrainMs: number;
  readonly lateFrameGraceMs: number;
  readonly confirmFrames: number;
  readonly trackingGapMs: number;
  readonly minTrackedFrames: number;
  readonly resolveRevealMs: number;
  /** Endless: the hand points at T0 + this, before the result at +450. */
  readonly attackRevealMs: number;
  readonly hitFeedbackMs: number;
  readonly roleSwapMs: number;
  readonly voidNoticeMs: number;
  readonly serverCommitDeadlineMs: number;
  /** Endless OFFBEAT: the pause between beat 1 and T0 for this round; 0 otherwise. */
  readonly offbeatPauseMs: number;
  readonly offbeatPauseMinMs: number;
  readonly offbeatPauseMaxMs: number;
  /** Endless: banners shown after scheduling, before beat 3. */
  readonly uniqueBannerMs: number;
  readonly speedUpBannerMs: number;
  /** Endless LAG: how late the self view runs. */
  readonly lagMs: number;
  /** Endless DESYNC: round sounds are late by this share of the beat. */
  readonly desyncBeatFraction: number;
}

/** Lives, caps, void limits and the Endless ramp. docs/GAME_DESIGN.md §2. */
export interface RulesConfig {
  readonly startingLives: number;
  /**
   * Versus: whether a hit keeps the attacker attacking. `false` is the Duel rule (2026-11-29, by
   * the project owner): roles swap every round, so the first to 3 catches wins.
   */
  readonly keepAttackOnHit: boolean;
  readonly roundCap: number;
  readonly voidConsecutiveLimit: number;
  readonly voidTotalLimit: number;
  readonly ramp: {
    readonly dodgesPerStep: number;
    readonly predictorStep: number;
    readonly predictorMax: number;
    readonly beatStepMs: number;
    readonly beatMinMs: number;
  };
  /** Endless unique rounds (GAME_DESIGN §6.1.1). */
  readonly unique: {
    readonly minResolvedRounds: number;
    readonly chance: number;
    readonly safePoints: number;
  };
}

export const DEFAULT_TIMING = {
  readyHoldMs: 500,
  readyPromptMs: 4000,
  localScheduleLeadMs: 200,
  beatMs: 600,
  earlyGraceMs: 100,
  windowMs: 300,
  lockInDrainMs: 150,
  lateFrameGraceMs: 100,
  confirmFrames: 2,
  trackingGapMs: 150,
  minTrackedFrames: 4,
  resolveRevealMs: 500,
  attackRevealMs: 150, // unused online (no preview); Endless uses ENDLESS_TIMING
  hitFeedbackMs: 1500,
  roleSwapMs: 1000,
  voidNoticeMs: 1200,
  serverCommitDeadlineMs: 1500,
  offbeatPauseMs: 0,
  offbeatPauseMinMs: 500,
  offbeatPauseMaxMs: 1100,
  uniqueBannerMs: 2500,
  speedUpBannerMs: 1800,
  lagMs: 950,
  desyncBeatFraction: 0.55,
} as const satisfies TimingConfig;

/**
 * Endless judges turns more leniently than Versus (project owner, 2026-11-29): onsets from −150 to
 * +400, confirmed by +550. The hand points when the window shuts, so it cannot be watched and dodged.
 */
export const ENDLESS_TIMING = {
  ...DEFAULT_TIMING,
  earlyGraceMs: 150,
  windowMs: 400,
  attackRevealMs: 400,
} as const satisfies TimingConfig;

export const DEFAULT_RULES = {
  startingLives: 3,
  keepAttackOnHit: false,
  roundCap: 40,
  voidConsecutiveLimit: 3,
  voidTotalLimit: 8,
  ramp: {
    dodgesPerStep: 5,
    predictorStep: 0.05,
    predictorMax: 0.75,
    beatStepMs: 25,
    beatMinMs: 450,
  },
  unique: {
    minResolvedRounds: 2,
    chance: 0.42,
    safePoints: 2,
  },
} as const satisfies RulesConfig;

/** Endless pre-game options (docs/GAME_DESIGN.md §6.1.2). */
export type SoloSpeed = 'chill' | 'normal' | 'fast';
export type SoloDirections = 2 | 4;
export interface SoloOptions {
  readonly lives: number;
  readonly speed: SoloSpeed;
  readonly directions: SoloDirections;
  /** Unique rounds (docs/GAME_DESIGN.md §6.1.1). */
  readonly unique: boolean;
}

export const SOLO_CHOICES = {
  lives: [1, 3, 5],
  /** Starting `beatMs` for each speed. The Endless ramp still applies on top. */
  speedBeatMs: { chill: 760, normal: 600, fast: 470 },
  directions: [2, 4],
} as const;

/** The defaults match the game as designed. Only runs with these count for best scores. */
export const DEFAULT_SOLO: SoloOptions = {
  lives: DEFAULT_RULES.startingLives,
  speed: 'normal',
  directions: 4,
  unique: true,
};

export const isDefaultSolo = (o: SoloOptions): boolean =>
  o.lives === DEFAULT_SOLO.lives &&
  o.speed === DEFAULT_SOLO.speed &&
  o.directions === DEFAULT_SOLO.directions &&
  o.unique === DEFAULT_SOLO.unique;

/** Rules and base timing for an Endless run with these options. */
export function soloConfig(
  o: SoloOptions,
  rules: RulesConfig = DEFAULT_RULES,
  timing: TimingConfig = ENDLESS_TIMING,
): { rules: RulesConfig; timing: TimingConfig } {
  return {
    rules: { ...rules, startingLives: o.lives },
    timing: { ...timing, beatMs: SOLO_CHOICES.speedBeatMs[o.speed] },
  };
}

export function difficultyStep(dodges: number, rules: RulesConfig = DEFAULT_RULES): number {
  return Math.floor(dodges / rules.ramp.dodgesPerStep);
}

export function predictorWeight(dodges: number, rules: RulesConfig = DEFAULT_RULES): number {
  return Math.min(rules.ramp.predictorStep * difficultyStep(dodges, rules), rules.ramp.predictorMax);
}

export function timingForRound(
  base: TimingConfig,
  state: Pick<MatchState, 'mode' | 'dodges'>,
  rules: RulesConfig = DEFAULT_RULES,
): TimingConfig {
  if (state.mode !== 'ENDLESS') return base;
  const beatMs = Math.max(
    base.beatMs - rules.ramp.beatStepMs * difficultyStep(state.dodges, rules),
    rules.ramp.beatMinMs,
  );
  return { ...base, beatMs };
}
