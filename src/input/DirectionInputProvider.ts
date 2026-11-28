import type { DirectionSample, Role, RoundReading, RoundWindow } from '../engine';

export type InputHealth = 'OK' | 'NO_FACE' | 'LOW_FPS' | 'NEEDS_CALIBRATION' | 'ERROR';

export interface DirectionInputProvider {
  readonly id: string;
  readonly capabilities: { roles: Role[]; needsCamera: boolean; needsCalibration: boolean };
  start(): Promise<void>;
  stop(): void;
  onSample(cb: (s: DirectionSample) => void): () => void;
  onHealth(cb: (h: InputHealth) => void): () => void;
  readRound(w: RoundWindow, signal: AbortSignal): Promise<RoundReading>;
}

export type InputByRole = Record<Role, DirectionInputProvider>;
