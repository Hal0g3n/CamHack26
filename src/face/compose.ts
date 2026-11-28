import type { FaceAsset } from './FaceSource';
import type { Matrix2D } from './align';

export const CANONICAL_SIZE = 512;

/** The face oval as an ordered loop in 0–1 canvas coordinates. */
type Oval = readonly (readonly [number, number])[];

export function createCanvas(width = CANONICAL_SIZE, height = width) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  if (!ctx) throw new Error('2D canvas is not available');
  return { canvas, ctx };
}

function tracePolygon(ctx: CanvasRenderingContext2D, oval: Oval, size: number) {
  ctx.beginPath();
  for (const [x, y] of oval) ctx.lineTo(x * size, y * size);
  ctx.closePath();
}

function meanColourInside(image: HTMLCanvasElement, oval: Oval): string {
  const size = image.width;
  const { ctx } = createCanvas(size);
  tracePolygon(ctx, oval, size);
  ctx.clip();
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, size, size);
  let r = 0;
  let g = 0;
  let b = 0;
  let weight = 0;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3]! / 255;
    r += data[i]! * alpha;
    g += data[i + 1]! * alpha;
    b += data[i + 2]! * alpha;
    weight += alpha;
  }
  const mean = (v: number) => Math.round(v / Math.max(weight, 1));
  return `rgb(${mean(r)}, ${mean(g)}, ${mean(b)})`;
}

/**
 * The aligned photo, with hair and background, over the face's mean skin colour, which shows only
 * where the camera frame ends. `transform` maps source pixels to canonical pixels.
 */
export function composeCanonical(
  source: CanvasImageSource,
  transform: Matrix2D,
  oval: Oval,
): { canvas: HTMLCanvasElement; skinColour: string } {
  const aligned = createCanvas();
  aligned.ctx.setTransform(...transform);
  aligned.ctx.drawImage(source, 0, 0);
  const skinColour = meanColourInside(aligned.canvas, oval);

  const out = createCanvas();
  out.ctx.fillStyle = skinColour;
  out.ctx.fillRect(0, 0, CANONICAL_SIZE, CANONICAL_SIZE);
  out.ctx.drawImage(aligned.canvas, 0, 0);

  aligned.canvas.width = 0; // releases the pixels at once
  return { canvas: out.canvas, skinColour };
}

export function createFaceAsset(opaque: HTMLCanvasElement, skinColour: string): FaceAsset {
  return {
    opaque,
    skinColour,
    dispose() {
      // Releases the pixel memory without waiting for garbage collection.
      opaque.width = 0;
    },
  };
}
