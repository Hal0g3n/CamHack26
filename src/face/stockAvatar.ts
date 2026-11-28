// An original drawn face, for players who do not want to send a photo.
import { themeColours } from '../scene/colours';
import { CANONICAL_SIZE, createCanvas, createFaceAsset } from './compose';
import type { FaceAsset } from './FaceSource';

export function createStockAvatar(): FaceAsset {
  const colour = themeColours();
  const { canvas, ctx } = createCanvas();
  const at = (v: number) => v * CANONICAL_SIZE;
  const ellipse = (x: number, y: number, rx: number, ry: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(at(x), at(y), at(rx), at(ry), 0, 0, 2 * Math.PI);
    ctx.fill();
  };

  ctx.fillStyle = colour.cyan;
  ctx.fillRect(0, 0, CANONICAL_SIZE, CANONICAL_SIZE);
  ellipse(0.5, 0.52, 0.38, 0.42, colour.ink);
  ellipse(0.5, 0.52, 0.355, 0.395, colour.gold);
  // Eyes sit where captured faces put them.
  for (const x of [0.37, 0.63]) {
    ellipse(x, 0.45, 0.065, 0.08, colour.white);
    ellipse(x, 0.465, 0.032, 0.04, colour.ink);
    ellipse(x + 0.012, 0.448, 0.01, 0.012, colour.white);
  }
  for (const x of [0.27, 0.73]) ellipse(x, 0.6, 0.055, 0.032, colour.tangerine);
  ctx.strokeStyle = colour.ink;
  ctx.lineWidth = at(0.028);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(at(0.5), at(0.63), at(0.13), 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  return createFaceAsset(canvas, colour.gold);
}
