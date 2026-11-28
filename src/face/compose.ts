import type { FaceAsset } from './FaceSource';
import type { Matrix2D } from './align';

export const CANONICAL_SIZE = 512;
// Feathering at the canonical size (ARCHITECTURE §5.5).
const INSET_PX = 6;
const BLUR_PX = 12;
const FALLBACK_STEPS = 8;

type Oval = FaceAsset['oval'];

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
 * Stage 1: the aligned face with everything outside the oval filled with skin colour, so the
 * background is gone. `transform` maps source pixels to canonical pixels.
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
  out.ctx.save();
  tracePolygon(out.ctx, oval, CANONICAL_SIZE);
  out.ctx.clip();
  out.ctx.drawImage(aligned.canvas, 0, 0);
  out.ctx.restore();

  aligned.canvas.width = 0; // it still holds the background
  return { canvas: out.canvas, skinColour };
}

/** The oval filled, then shrunk inwards by `insetPx`. */
function insetMask(oval: Oval, size: number, insetPx: number): HTMLCanvasElement {
  const { canvas, ctx } = createCanvas(size);
  tracePolygon(ctx, oval, size);
  ctx.fill();
  if (insetPx > 0) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = insetPx * 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  return canvas;
}

/** Stage 2: feathered alpha from the oval. Runs locally and, online, on the receiver. */
export function applyOvalAlpha(opaque: HTMLCanvasElement, oval: Oval): HTMLCanvasElement {
  const size = opaque.width;
  const scale = size / CANONICAL_SIZE;
  const mask = createCanvas(size);

  if ('filter' in CanvasRenderingContext2D.prototype) {
    mask.ctx.filter = `blur(${BLUR_PX * scale}px)`;
    mask.ctx.drawImage(insetMask(oval, size, INSET_PX * scale), 0, 0);
  } else {
    mask.ctx.globalCompositeOperation = 'lighter';
    mask.ctx.globalAlpha = 1 / FALLBACK_STEPS;
    for (let i = 0; i < FALLBACK_STEPS; i++) {
      const inset = (INSET_PX + (BLUR_PX * i) / (FALLBACK_STEPS - 1)) * scale;
      mask.ctx.drawImage(insetMask(oval, size, inset), 0, 0);
    }
  }

  const out = createCanvas(size);
  out.ctx.drawImage(opaque, 0, 0);
  out.ctx.globalCompositeOperation = 'destination-in';
  out.ctx.drawImage(mask.canvas, 0, 0);
  return out.canvas;
}

export function createFaceAsset(
  opaque: HTMLCanvasElement,
  oval: Oval,
  skinColour: string,
): FaceAsset {
  const texture = applyOvalAlpha(opaque, oval);
  return {
    opaque,
    texture,
    oval,
    skinColour,
    dispose() {
      // Releases the pixel memory without waiting for garbage collection.
      opaque.width = 0;
      texture.width = 0;
    },
  };
}
