import { CANONICAL_SIZE, createCanvas } from './compose';
import type { FaceAsset } from './FaceSource';

/** Rebuilds a FaceAsset from a saved canonical face photo (a player's profile picture). */
export async function faceFromDataUrl(url: string): Promise<FaceAsset> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('Saved face failed to load'));
    i.src = url;
  });
  const { canvas, ctx } = createCanvas(CANONICAL_SIZE);
  ctx.drawImage(img, 0, 0, CANONICAL_SIZE, CANONICAL_SIZE);
  // Mean colour of a patch between the eyes and mouth, as the skin tone.
  const s = Math.round(CANONICAL_SIZE * 0.1);
  const { data } = ctx.getImageData(CANONICAL_SIZE / 2 - s / 2, CANONICAL_SIZE * 0.47, s, s);
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i]!;
    g += data[i + 1]!;
    b += data[i + 2]!;
  }
  const n = data.length / 4 || 1;
  const skinColour = `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
  // The saved circle is transparent outside; the face canvas must be opaque.
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = skinColour;
  ctx.fillRect(0, 0, CANONICAL_SIZE, CANONICAL_SIZE);
  return {
    opaque: canvas,
    skinColour,
    dispose: () => {
      canvas.width = canvas.height = 0;
    },
  };
}
