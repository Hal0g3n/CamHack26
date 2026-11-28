// An original drawn face, for players who do not want to send a photo.
import { EYE_LEFT_X, EYE_RIGHT_X, EYE_Y, MOUTH_Y } from './align';
import { CANONICAL_SIZE, createCanvas, createFaceAsset } from './compose';
import type { FaceAsset } from './FaceSource';

// The values stay in theme.css. The full variable names are written out so that Tailwind keeps
// them in the built CSS.
const VARIABLES = {
  sky: '--color-sky',
  yellow: '--color-yellow',
  pop: '--color-pop',
  white: '--color-white',
  ink: '--color-ink',
} as const;

function themeColours(): Record<keyof typeof VARIABLES, string> {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(
    Object.entries(VARIABLES).map(([key, name]) => [key, style.getPropertyValue(name).trim()]),
  ) as Record<keyof typeof VARIABLES, string>;
}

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

  ctx.fillStyle = colour.sky;
  ctx.fillRect(0, 0, CANONICAL_SIZE, CANONICAL_SIZE);
  ellipse(0.5, 0.5, 0.45, 0.47, colour.ink);
  ellipse(0.5, 0.5, 0.425, 0.445, colour.yellow);
  // Eyes sit where captured faces put them.
  for (const x of [EYE_LEFT_X, EYE_RIGHT_X]) {
    ellipse(x, EYE_Y, 0.075, 0.092, colour.white);
    ellipse(x, EYE_Y + 0.017, 0.037, 0.046, colour.ink);
    ellipse(x + 0.014, EYE_Y - 0.002, 0.012, 0.014, colour.white);
  }
  for (const x of [0.23, 0.77]) ellipse(x, 0.58, 0.06, 0.036, colour.pop);
  ctx.strokeStyle = colour.ink;
  ctx.lineWidth = at(0.028);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(at(0.5), at(MOUTH_Y - 0.08), at(0.16), 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  return createFaceAsset(canvas, colour.yellow);
}
