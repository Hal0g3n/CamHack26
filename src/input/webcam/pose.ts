// The one adapter from MediaPipe's face matrix to player-frame angles (ARCHITECTURE §5.3).

/** A 3×3 rotation, row-major. */
export type Mat3 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface Pose {
  yawDeg: number; // + is the player's right
  pitchDeg: number; // + is up
  rollDeg: number;
}

/** A `Mat3` that is reused as an output buffer. */
export type MutableMat3 = [...Mat3];

export const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/**
 * Takes the rotation out of the 4×4 matrix and removes any scale.
 * Assumes column-major order. NOT YET VERIFIED on a camera: see card 2.4's human check.
 */
export function matrixToRotation(
  data: ArrayLike<number>,
  out: MutableMat3 = [...IDENTITY],
): MutableMat3 {
  for (let column = 0; column < 3; column++) {
    const x = data[column * 4] ?? 0;
    const y = data[column * 4 + 1] ?? 0;
    const z = data[column * 4 + 2] ?? 0;
    const length = Math.hypot(x, y, z) || 1;
    out[column] = x / length;
    out[3 + column] = y / length;
    out[6 + column] = z / length;
  }
  return out;
}

const degrees = (radians: number) => (radians * 180) / Math.PI;

/** Element (row, column) of transpose(neutral) * r. */
const relative = (neutral: Mat3, r: Mat3, row: 0 | 1 | 2, column: 0 | 1 | 2): number =>
  neutral[row]! * r[column]! +
  neutral[row + 3]! * r[column + 3]! +
  neutral[row + 6]! * r[column + 6]!;

export function poseFromRotation(
  r: Mat3,
  neutral: Mat3 = IDENTITY,
  out: Pose = { yawDeg: 0, pitchDeg: 0, rollDeg: 0 },
): Pose {
  // The forward vector and the first two parts of the up vector.
  const fx = relative(neutral, r, 0, 2);
  const fy = relative(neutral, r, 1, 2);
  const fz = relative(neutral, r, 2, 2);
  // Negated: in the unmirrored camera frame, the player's right is -x. Not yet verified.
  out.yawDeg = -degrees(Math.atan2(fx, fz));
  out.pitchDeg = degrees(Math.atan2(fy, Math.hypot(fx, fz)));
  out.rollDeg = degrees(Math.atan2(relative(neutral, r, 0, 1), relative(neutral, r, 1, 1)));
  return out;
}
