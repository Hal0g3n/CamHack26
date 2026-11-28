export interface Point {
  x: number;
  y: number;
}
/** Canvas `setTransform` order: [a, b, c, d, e, f]. */
export type Matrix2D = [number, number, number, number, number, number];

// Canonical layout in 0–1 canvas coordinates (ARCHITECTURE §5.5).
// The face fills most of the inscribed circle, which is the part that is stored and shown.
export const EYE_Y = 0.37;
export const EYE_LEFT_X = 0.34;
export const EYE_RIGHT_X = 0.66;
export const MOUTH_Y = 0.664;
const OVAL_INSET = 0.02;
// Points checked around the ellipse of the photo that the face plate shows.
const PLATE_EDGE_POINTS = 72;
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

const eyeMidpoint = (size: number): Point => ({
  x: ((EYE_LEFT_X + EYE_RIGHT_X) / 2) * size,
  y: EYE_Y * size,
});

/** The smallest zoom about the eye midpoint that keeps the plate's ellipse inside the frame. */
function frameCoverZoom(
  [a, b, c, d, e, f]: Matrix2D,
  frame: { width: number; height: number },
  size: number,
): number {
  const det = a * d - b * c;
  const toSource = ({ x, y }: Point): Point => ({
    x: (d * (x - e) - c * (y - f)) / det,
    y: (a * (y - f) - b * (x - e)) / det,
  });
  const mid = toSource(eyeMidpoint(size));
  let zoom = 0;
  for (let i = 0; i < PLATE_EDGE_POINTS; i++) {
    const angle = (i / PLATE_EDGE_POINTS) * 2 * Math.PI;
    const p = toSource({
      x: (0.5 + 0.5 * Math.cos(angle)) * size,
      y: (0.5 + 0.5 * Math.sin(angle)) * size,
    });
    for (const [value, centre, limit] of [
      [p.x, mid.x, frame.width],
      [p.y, mid.y, frame.height],
    ] as const) {
      if (value > centre) zoom = Math.max(zoom, (value - centre) / (limit - centre));
      if (value < centre) zoom = Math.max(zoom, (centre - value) / centre);
    }
  }
  return zoom;
}

/**
 * Zooms about the eye midpoint. Zooms in until the photo shown stays inside the source frame, but
 * never so far that an oval point leaves the inset square; that limit wins and may shrink.
 */
export function fitFaceTransform(
  transform: Matrix2D,
  oval: readonly Point[],
  frame: { width: number; height: number },
  size: number,
): Matrix2D {
  const mid = eyeMidpoint(size);
  const low = OVAL_INSET * size;
  const high = (1 - OVAL_INSET) * size;
  let maxZoom = Infinity;
  for (const point of oval) {
    const p = applyMatrix(transform, point);
    for (const [value, centre] of [
      [p.x, mid.x],
      [p.y, mid.y],
    ] as const) {
      if (value > centre) maxZoom = Math.min(maxZoom, (high - centre) / (value - centre));
      if (value < centre) maxZoom = Math.min(maxZoom, (low - centre) / (value - centre));
    }
  }
  const k = Math.min(maxZoom, Math.max(1, frameCoverZoom(transform, frame, size)));
  const [a, b, c, d, e, f] = transform;
  return [a * k, b * k, c * k, d * k, mid.x + (e - mid.x) * k, mid.y + (f - mid.y) * k];
}
