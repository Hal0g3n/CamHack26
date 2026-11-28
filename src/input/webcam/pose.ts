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

export const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/**
 * Takes the rotation out of the 4×4 matrix and removes any scale.
 * Assumes column-major order. NOT YET VERIFIED on a camera: see card 2.4's human check.
 */
export function matrixToRotation(data: ArrayLike<number>): Mat3 {
  const column = (c: number): [number, number, number] => {
    const x = data[c * 4] ?? 0;
    const y = data[c * 4 + 1] ?? 0;
    const z = data[c * 4 + 2] ?? 0;
    const length = Math.hypot(x, y, z) || 1;
    return [x / length, y / length, z / length];
  };
  const [a, b, c] = [column(0), column(1), column(2)];
  return [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]];
}

const degrees = (radians: number) => (radians * 180) / Math.PI;

export function poseFromRotation(r: Mat3, neutral: Mat3 = IDENTITY): Pose {
  // Element (row, column) of transpose(neutral) * r.
  const rel = (row: 0 | 1 | 2, column: 0 | 1 | 2) =>
    neutral[row]! * r[column]! +
    neutral[row + 3]! * r[column + 3]! +
    neutral[row + 6]! * r[column + 6]!;
  const forward = { x: rel(0, 2), y: rel(1, 2), z: rel(2, 2) };
  const up = { x: rel(0, 1), y: rel(1, 1) };
  return {
    // Negated: in the unmirrored camera frame, the player's right is -x. Not yet verified.
    yawDeg: -degrees(Math.atan2(forward.x, forward.z)),
    pitchDeg: degrees(Math.atan2(forward.y, Math.hypot(forward.x, forward.z))),
    rollDeg: degrees(Math.atan2(up.x, up.y)),
  };
}
