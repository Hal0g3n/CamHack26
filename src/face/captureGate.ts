// When a snapshot may be taken. Only angle magnitudes are used, so pose signs do not matter.
import type { TrackingConfig } from '../input/webcam/config';
import type { Pose } from '../input/webcam/pose';

export interface GateInput {
  pose: Pose;
  /** Eye midpoint as a fraction of the frame. */
  centre: { x: number; y: number };
  eyeDistancePx: number;
  meanLuma: number;
}

/** The hint to show, or `null` when capture is allowed. `null` input means no face. */
export function captureHint(
  input: GateInput | null,
  gate: TrackingConfig['captureGate'],
): string | null {
  if (!input) return 'No face found. Look at the camera.';
  const { pose, centre, eyeDistancePx, meanLuma } = input;
  if (meanLuma < gate.minMeanLuma) return 'Too dark. Find more light.';
  if (eyeDistancePx < gate.minEyeDistancePx) return 'Move closer.';
  if (
    Math.abs(centre.x - 0.5) > gate.maxCentreOffset ||
    Math.abs(centre.y - 0.5) > gate.maxCentreOffset
  ) {
    return 'Centre your face in the ring.';
  }
  if (Math.abs(pose.yawDeg) > gate.maxYawDeg) return 'Face straight ahead.';
  if (Math.abs(pose.pitchDeg) > gate.maxPitchDeg) return 'Level your chin.';
  if (Math.abs(pose.rollDeg) > gate.maxRollDeg) return 'Keep your head upright.';
  return null;
}
