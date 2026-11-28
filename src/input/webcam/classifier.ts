// Normalised angles to a direction, with hysteresis (ARCHITECTURE §5.3).
import type { Direction, DirectionState } from '../../engine';
import type { TrackingConfig } from './config';

/** `+ny` is the player's right, `+np` is up; each is `angle / threshold` for that side. */
export interface NormalisedPose {
  ny: number;
  np: number;
}

export interface Classifier {
  /** Call once per tracked frame only. Untracked frames leave the state as it is. */
  step(pose: NormalisedPose): DirectionState;
  reset(): void;
}

const valueTowards = (direction: Direction, { ny, np }: NormalisedPose): number => {
  switch (direction) {
    case 'LEFT':
      return -ny;
    case 'RIGHT':
      return ny;
    case 'UP':
      return np;
    case 'DOWN':
      return -np;
  }
};

export function createClassifier({ enter, exit }: Pick<TrackingConfig, 'enter' | 'exit'>) {
  let state: DirectionState = 'NEUTRAL';

  /** The direction of the larger axis at or past `enter`; yaw wins a tie. */
  const entered = ({ ny, np }: NormalisedPose): Direction | null => {
    const yaw = Math.abs(ny);
    const pitch = Math.abs(np);
    if (Math.max(yaw, pitch) < enter) return null;
    if (yaw >= pitch) return ny > 0 ? 'RIGHT' : 'LEFT';
    return np > 0 ? 'UP' : 'DOWN';
  };

  const classifier: Classifier = {
    step(pose) {
      if (state === 'NEUTRAL') {
        state = entered(pose) ?? 'NEUTRAL';
      } else if (Math.abs(pose.ny) < exit && Math.abs(pose.np) < exit) {
        state = 'NEUTRAL';
      } else if (valueTowards(state, pose) < exit) {
        // A direct switch. The current direction is under `exit`, so it cannot be picked again.
        state = entered(pose) ?? state;
      }
      // Otherwise the direction stays: this is how a diagonal continues it.
      return state;
    },
    reset() {
      state = 'NEUTRAL';
    },
  };
  return classifier;
}
