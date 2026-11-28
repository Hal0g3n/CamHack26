export interface Point {
  x: number;
  y: number;
}
/** Canvas `setTransform` order: [a, b, c, d, e, f]. */
export type Matrix2D = [number, number, number, number, number, number];

// Canonical layout in 0–1 canvas coordinates (ARCHITECTURE §5.5).
const EYE_Y = 0.42;
const EYE_LEFT_X = 0.36;
const EYE_RIGHT_X = 0.64;
const OVAL_INSET = 0.04;
export const NOSE_OFFSET_LIMIT = 0.06;

export const applyMatrix = ([a, b, c, d, e, f]: Matrix2D, p: Point): Point => ({
  x: a * p.x + c * p.y + e,
  y: b * p.x + d * p.y + f,
});

/**
 * Similarity transform taking the two eye centres (source pixels, in either order) to their
 * canonical places. The eye with the smaller x goes left, so the image is never mirrored.
 */
export function eyeAlignTransform(eyeA: Point, eyeB: Point, size: number): Matrix2D {
  const [p, q] = eyeA.x <= eyeB.x ? [eyeA, eyeB] : [eyeB, eyeA];
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) throw new Error('Eye centres coincide');
  const span = (EYE_RIGHT_X - EYE_LEFT_X) * size;
  // Complex division: (span + 0i) / (dx + dy i).
  const a = (span * dx) / lengthSq;
  const b = (-span * dy) / lengthSq;
  const e = EYE_LEFT_X * size - (a * p.x - b * p.y);
  const f = EYE_Y * size - (b * p.x + a * p.y);
  return [a, b, -b, a, e, f];
}

/** Shrinks about the eye midpoint until every oval point is inside the inset square. */
export function fitOvalTransform(
  transform: Matrix2D,
  oval: readonly Point[],
  size: number,
): Matrix2D {
  const mid = { x: ((EYE_LEFT_X + EYE_RIGHT_X) / 2) * size, y: EYE_Y * size };
  const low = OVAL_INSET * size;
  const high = (1 - OVAL_INSET) * size;
  let k = 1;
  for (const point of oval) {
    const p = applyMatrix(transform, point);
    for (const [value, centre] of [
      [p.x, mid.x],
      [p.y, mid.y],
    ] as const) {
      if (value > high) k = Math.min(k, (high - centre) / (value - centre));
      if (value < low) k = Math.min(k, (low - centre) / (value - centre));
    }
  }
  const [a, b, c, d, e, f] = transform;
  return [a * k, b * k, c * k, d * k, mid.x + (e - mid.x) * k, mid.y + (f - mid.y) * k];
}
