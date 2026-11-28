import type { DirectionSample, Role, RoundReading, RoundWindow } from '../engine';
import type { CameraProblem } from '../vision/camera';

export type InputHealth = 'OK' | 'NO_FACE' | 'LOW_FPS' | 'NEEDS_CALIBRATION' | 'ERROR';

/** Why the health is `ERROR`. */
export type InputFault = CameraProblem | 'unplugged' | 'model' | 'tracking';

export interface DirectionInputProvider {
  readonly id: string;
  readonly capabilities: { roles: Role[]; needsCamera: boolean; needsCalibration: boolean };
  start(): Promise<void>;
  stop(): void;
  onSample(cb: (s: DirectionSample) => void): () => void;
  /** Notified on each change, and again for each new failure. */
  onHealth(cb: (h: InputHealth) => void): () => void;
  /** The latest failure, while the health is `ERROR`. */
  fault?(): InputFault;
  readRound(w: RoundWindow, signal: AbortSignal): Promise<RoundReading>;
}

export type InputByRole = Record<Role, DirectionInputProvider>;
