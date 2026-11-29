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
}

/** Lives, caps, void limits and the Endless ramp. docs/GAME_DESIGN.md §2. */
export interface RulesConfig {
  readonly startingLives: number;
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
