/** Clock sync, heartbeats, limits and the face payload. Meanings: docs/MULTIPLAYER.md §10. */
export interface NetConfig {
  /** Both players must run the same one. Change it whenever messages or rules change. */
  readonly protocolBuild: string;
  readonly syncJoinSamples: number;
  readonly syncJoinIntervalMs: number; // also the spacing between rounds
  readonly syncBetweenRounds: number;
  readonly syncWindowSize: number;
  readonly syncMaxAgeMs: number;
  readonly maxOneWayClampMs: readonly [number, number];
  readonly scheduleMarginMs: number;
  readonly commitEarlyMarginMs: number;
  readonly rttSlowMs: number;
  readonly rttBadMs: number;
  readonly scheduleMissedWarnCount: number;
  readonly readyHintMs: number;
  readonly readyForfeitMs: number;
  readonly heartbeatMs: number;
  readonly silenceTimeoutMs: number;
  readonly joinTimeoutMs: number;
  readonly roomCodeLength: number;
  readonly roomCodeAlphabet: string;
  readonly roomCodeTries: number;
  readonly peerIdPrefix: string;
  readonly faceMaxBytes: number;
  readonly faceQualities: readonly number[];
  readonly faceSizes: readonly (256 | 384 | 512)[];
  readonly nameMaxChars: number;
  readonly maxTextFrameBytes: number;
  readonly maxInvalidMessages: number;
}

export const DEFAULT_NET = {
  protocolBuild: 'versus-4', // 2: Duel rule; 3: two-beat countdown, wider window; 4: slower Versus
  syncJoinSamples: 8,
  syncJoinIntervalMs: 100,
  syncBetweenRounds: 3,
  syncWindowSize: 20,
  syncMaxAgeMs: 60_000,
  maxOneWayClampMs: [50, 500],
  scheduleMarginMs: 200,
  commitEarlyMarginMs: 200,
  rttSlowMs: 150,
  rttBadMs: 400,
  scheduleMissedWarnCount: 2,
  readyHintMs: 10_000,
  readyForfeitMs: 30_000,
  heartbeatMs: 2000,
  silenceTimeoutMs: 6000,
  joinTimeoutMs: 15_000,
  // 4 letters, as in the Cham Cham Cham lobby (2026-11-29). 23^4 ≈ 280,000 codes.
  roomCodeLength: 4,
  roomCodeAlphabet: 'ABCDEFGHJKMNPQRSTUVWXYZ',
  roomCodeTries: 5,
  peerIdPrefix: 'camhack26-lookaway-',
  faceMaxBytes: 98_304,
  faceQualities: [0.85, 0.75, 0.6],
  faceSizes: [512, 384, 256],
  nameMaxChars: 16,
  maxTextFrameBytes: 4096,
  maxInvalidMessages: 5,
} as const satisfies NetConfig;
