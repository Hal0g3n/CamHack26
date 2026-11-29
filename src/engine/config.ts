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
  /** Out-of-sync OFFBEAT rounds only: extra wait before the last CHAM ("LOOK!"). Absent = 0. */
  readonly lastGapExtraMs?: number;
  /** Out-of-sync DESYNC rounds only: every beat sound plays this much late. Absent = 0. */
  readonly audioDelayMs?: number;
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
  attackRevealMs: 150, // 300 ms before the result (project owner, 2026-11-29)
  hitFeedbackMs: 1500,
  roleSwapMs: 1000,
  voidNoticeMs: 1200,
  serverCommitDeadlineMs: 1500,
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
} as const satisfies RulesConfig;

/** Endless pre-game options (docs/GAME_DESIGN.md §6.1.1). */
export type SoloSpeed = 'chill' | 'normal' | 'fast';
export type SoloDirections = 2 | 4;
export interface SoloOptions {
  readonly lives: number;
  readonly speed: SoloSpeed;
  readonly directions: SoloDirections;
  readonly outOfSync: boolean;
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
  outOfSync: false,
};

export const isDefaultSolo = (o: SoloOptions): boolean =>
  o.lives === DEFAULT_SOLO.lives &&
  o.speed === DEFAULT_SOLO.speed &&
  o.directions === DEFAULT_SOLO.directions &&
  o.outOfSync === DEFAULT_SOLO.outOfSync;

/** Out-of-sync rounds (docs/GAME_DESIGN.md §6.1.2). */
export interface ChaosConfig {
  /** Rounds that must be resolved before the first out-of-sync round. */
  readonly afterRounds: number;
  /** Chance that a round is out of sync. */
  readonly chance: number;
  /** The banner shown before the countdown starts. */
  readonly bannerMs: number;
  /** LAG: how far behind the self view runs. */
  readonly lagMs: number;
  /** OFFBEAT: the extra wait before the last CHAM is drawn from this range. */
  readonly offbeatMinMs: number;
  readonly offbeatMaxMs: number;
  /** DESYNC: the sound runs late by this share of the beat. */
  readonly desyncBeatShare: number;
  /** Extra score for a dodge in an out-of-sync round (a dodge is normally +1). */
  readonly bonusScore: number;
}

export const DEFAULT_CHAOS = {
  afterRounds: 2,
  chance: 0.42,
  bannerMs: 1500,
  lagMs: 950,
  offbeatMinMs: 500,
  offbeatMaxMs: 1100,
  desyncBeatShare: 0.55,
  bonusScore: 1,
} as const satisfies ChaosConfig;

/** Rules and base timing for an Endless run with these options. */
export function soloConfig(
  o: SoloOptions,
  rules: RulesConfig = DEFAULT_RULES,
  timing: TimingConfig = DEFAULT_TIMING,
): { rules: RulesConfig; timing: TimingConfig } {
  return {
    rules: { ...rules, startingLives: o.lives },
    timing: { ...timing, beatMs: SOLO_CHOICES.speedBeatMs[o.speed] },
  };
}

export function difficultyStep(score: number, rules: RulesConfig = DEFAULT_RULES): number {
  return Math.floor(score / rules.ramp.dodgesPerStep);
}

export function predictorWeight(score: number, rules: RulesConfig = DEFAULT_RULES): number {
  return Math.min(rules.ramp.predictorStep * difficultyStep(score, rules), rules.ramp.predictorMax);
}

export function timingForRound(
  base: TimingConfig,
  state: Pick<MatchState, 'mode' | 'score'>,
  rules: RulesConfig = DEFAULT_RULES,
): TimingConfig {
  if (state.mode !== 'ENDLESS') return base;
  const beatMs = Math.max(
    base.beatMs - rules.ramp.beatStepMs * difficultyStep(state.score, rules),
    rules.ramp.beatMinMs,
  );
  return { ...base, beatMs };
}
