// The face as sent online (docs/MULTIPLAYER.md §6).
import { DEFAULT_NET } from '../protocol/config';
import { checkFaceBytes } from '../protocol/faceCheck';
import type { FaceMeta } from '../protocol/messages';
import { CANONICAL_SIZE, createCanvas, createFaceAsset } from './compose';
import type { FaceAsset } from './FaceSource';

export interface EncodedFace {
  meta: FaceMeta;
  bytes: ArrayBuffer;
}

const toBlob = (canvas: HTMLCanvasElement, type: FaceMeta['mime'], quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/** WebP, or JPEG where WebP is not available, at the first quality and size under the cap. */
export async function encodeFace(face: HTMLCanvasElement): Promise<EncodedFace> {
  for (const size of DEFAULT_NET.faceSizes) {
    const { canvas, ctx } = createCanvas(size);
    ctx.drawImage(face, 0, 0, size, size);
    for (const quality of DEFAULT_NET.faceQualities) {
      let blob = await toBlob(canvas, 'image/webp', quality);
      // Some browsers silently return PNG.
      if (blob?.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', quality);
      const mime = blob?.type;
      if (!blob || (mime !== 'image/webp' && mime !== 'image/jpeg')) continue;
      if (blob.size > DEFAULT_NET.faceMaxBytes) continue;
      canvas.width = 0;
      return { meta: { size, mime, bytes: blob.size }, bytes: await blob.arrayBuffer() };
    }
    canvas.width = 0;
  }
  throw new Error('The face photo could not be made small enough to send.');
}

// The patch whose mean stands in for the skin colour: around the nose in the canonical layout.
const PATCH = { x: 0.4, y: 0.42, side: 0.2 };

/** Checks and decodes a received face. */
export async function decodeFace(bytes: ArrayBuffer, meta: FaceMeta): Promise<FaceAsset> {
  if (!checkFaceBytes(new Uint8Array(bytes), meta)) throw new Error('The face data is not valid');
  const bitmap = await createImageBitmap(new Blob([bytes], { type: meta.mime }));
  const { canvas, ctx } = createCanvas();
  ctx.drawImage(bitmap, 0, 0, CANONICAL_SIZE, CANONICAL_SIZE);
  bitmap.close();

  const mean = createCanvas(1);
  const at = (v: number) => v * CANONICAL_SIZE;
  mean.ctx.drawImage(canvas, at(PATCH.x), at(PATCH.y), at(PATCH.side), at(PATCH.side), 0, 0, 1, 1);
  const [r, g, b] = mean.ctx.getImageData(0, 0, 1, 1).data;
  return createFaceAsset(canvas, `rgb(${r}, ${g}, ${b})`);
}
