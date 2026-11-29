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
  /** Lost flick: how far towards a threshold the last seen frame must be (1 is the threshold). */
  readonly exitLockMinLean: number;
  /** Lost flick: how much that must have grown since the frame before. */
  readonly exitLockMinRise: number;
  /** Lost flick: this many frames with no face must follow the last seen one. */
  readonly exitLockLostFrames: number;
  readonly trackingGapMs: number;
  readonly minTrackedFrames: number;
  readonly resolveRevealMs: number;
  /** Solo and battle royale: the hand starts pointing at T0 + this. Negative: before LOOK. */
  readonly attackRevealMs: number;
  readonly hitFeedbackMs: number;
  readonly roleSwapMs: number;
  /**
   * Online Versus: time between the schedule and READY, for a "you attack / you dodge" card so
   * both players are set before the countdown. 0 elsewhere.
   */
  readonly roundIntroMs: number;
  readonly voidNoticeMs: number;
  readonly serverCommitDeadlineMs: number;
  /** Endless OFFBEAT: the pause between SET and T0 for this round; 0 otherwise. */
  readonly offbeatPauseMs: number;
  readonly offbeatPauseMinMs: number;
  readonly offbeatPauseMaxMs: number;
  /** Endless: the unique-round banner, shown after scheduling, before READY. */
  readonly uniqueBannerMs: number;
  /** The speed-up banner, in beats: one "FASTER" per call, then silent beats before READY. */
  readonly speedUpCalls: number;
  readonly speedUpRestBeats: number;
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
  /** Endless: resolved rounds per batch. Points and tempo step up after each batch. */
  readonly batchSize: number;
  readonly ramp: {
    readonly dodgesPerStep: number;
    readonly predictorStep: number;
    readonly predictorMax: number;
    readonly beatStepMs: number;
    readonly beatMinMs: number;
  };
  /** Endless unique rounds (GAME_DESIGN §6.1.1): one in every `everyRounds` resolved rounds. */
  readonly unique: {
    /** A dodge in a unique round scores this many times the batch's points. */
    readonly multiplier: number;
    /** Resolved rounds per unique cycle; each cycle has one unique round, never its first. */
    readonly everyRounds: number;
  };
}

export const DEFAULT_TIMING = {
  readyHoldMs: 500,
  readyPromptMs: 4000,
  localScheduleLeadMs: 200,
  beatMs: 600,
  earlyGraceMs: 150,
  windowMs: 650,
  lockInDrainMs: 150,
  lateFrameGraceMs: 100,
  confirmFrames: 2,
  exitLockMinLean: 0.5,
  exitLockMinRise: 0.2,
  exitLockLostFrames: 3,
  trackingGapMs: 150,
  minTrackedFrames: 4,
  resolveRevealMs: 500,
  // Minus the finger's 0.16 s extension (`dl-finger`, dontlook.css): fully out on LOOK. Unused in 1v1 Duel.
  attackRevealMs: -160,
  hitFeedbackMs: 1500,
  roleSwapMs: 1000,
  roundIntroMs: 0,
  voidNoticeMs: 1200,
  serverCommitDeadlineMs: 1500,
  offbeatPauseMs: 0,
  offbeatPauseMinMs: 500,
  offbeatPauseMaxMs: 1100,
  uniqueBannerMs: 2500,
  speedUpCalls: 3,
  speedUpRestBeats: 1,
  desyncBeatFraction: 0.55,
} as const satisfies TimingConfig;

/**
 * Online Versus (1v1 Duel): a slower countdown and longer pauses between rounds, so both players
 * know their role and are ready before LOOK (2026-11-29, by the project owner). The judge window,
 * grace and drain are the same as everywhere else.
 */
export const VERSUS_TIMING = {
  ...DEFAULT_TIMING,
  beatMs: 900,
  roundIntroMs: 2000,
  resolveRevealMs: 1500,
  hitFeedbackMs: 1800,
  roleSwapMs: 1500,
} as const satisfies TimingConfig;

export const DEFAULT_RULES = {
  startingLives: 3,
  keepAttackOnHit: false,
  roundCap: 40,
  voidConsecutiveLimit: 3,
  voidTotalLimit: 8,
  batchSize: 3,
  ramp: {
    dodgesPerStep: 5,
    predictorStep: 0.05,
    predictorMax: 0.75,
    beatStepMs: 25,
    // A technical floor so the beat never reaches 0, not a difficulty cap (owner, 2026-11-29).
    beatMinMs: 100,
  },
  unique: {
    multiplier: 2,
    everyRounds: 5,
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
  timing: TimingConfig = DEFAULT_TIMING,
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
  return Math.min(
    rules.ramp.predictorStep * difficultyStep(dodges, rules),
    rules.ramp.predictorMax,
  );
}

/** Endless: the batch of the round that follows `resolvedRounds` resolved rounds, from 1. */
export function batchNumber(resolvedRounds: number, rules: RulesConfig = DEFAULT_RULES): number {
  return Math.floor(resolvedRounds / rules.batchSize) + 1;
}

/** Endless: what a dodge scores in that round (the batch number, doubled in a unique round). */
export function dodgePoints(
  resolvedRounds: number,
  unique: boolean,
  rules: RulesConfig = DEFAULT_RULES,
): number {
  return batchNumber(resolvedRounds, rules) * (unique ? rules.unique.multiplier : 1);
}

export function timingForRound(
  base: TimingConfig,
  state: Pick<MatchState, 'mode' | 'resolvedRounds'>,
  rules: RulesConfig = DEFAULT_RULES,
): TimingConfig {
  if (state.mode !== 'ENDLESS') return base;
  const beatMs = Math.max(
    base.beatMs - rules.ramp.beatStepMs * (batchNumber(state.resolvedRounds, rules) - 1),
    rules.ramp.beatMinMs,
  );
  return { ...base, beatMs };
}
