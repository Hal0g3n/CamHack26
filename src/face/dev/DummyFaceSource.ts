// Dev only (ARCHITECTURE §7.6). The marker must stay a load-time side effect.
import { EYE_LEFT_X, EYE_RIGHT_X, EYE_Y, MOUTH_Y } from '../align';
import { CANONICAL_SIZE, createCanvas, createFaceAsset } from '../compose';
import type { FaceSource } from '../FaceSource';

console.info('__LOOKAWAY_DEV_ONLY__ DummyFaceSource');

const SKINS = ['#f2c29b', '#d99a6c', '#a86b45', '#f6d3b8', '#8a5638', '#e8b48a'];
const SHIRTS = ['#1e6fd9', '#c2185b', '#2e7d32', '#6a1b9a', '#ef6c00'];
const INITIALS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
const BACKGROUNDS = ['#b8c4d0', '#cfd8b8', '#d8c8dc', '#e0d2bc'];
const HAIR = '#3a2418';

/** A distinct cartoon face per call, so two tabs can be told apart. */
export function createDummyFaceSource(): FaceSource {
  // Starts at a different face in each tab.
  let count = crypto.getRandomValues(new Uint8Array(1))[0]!;

  return {
    async capture() {
      const n = count++;
      const skin = SKINS[n % SKINS.length]!;
      const { canvas, ctx } = createCanvas();
      const at = (v: number) => v * CANONICAL_SIZE;
      const ellipse = (x: number, y: number, rx: number, ry: number, colour: string) => {
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.ellipse(at(x), at(y), at(rx), at(ry), 0, 0, 2 * Math.PI);
        ctx.fill();
      };
      // Background, hair, then the head, framed like a captured photo.
      ctx.fillStyle = BACKGROUNDS[n % BACKGROUNDS.length]!;
      ctx.fillRect(0, 0, CANONICAL_SIZE, CANONICAL_SIZE);
      ellipse(0.5, 0.37, 0.43, 0.38, HAIR);
      ellipse(0.5, 0.53, 0.37, 0.45, skin);

      // Eyes sit where captured faces put them.
      for (const x of [EYE_LEFT_X, EYE_RIGHT_X]) {
        ellipse(x, EYE_Y, 0.075, 0.055, '#ffffff');
        ellipse(x, EYE_Y, 0.03, 0.03, '#1b1b1b');
      }
      ctx.strokeStyle = '#5a2020';
      ctx.lineWidth = at(0.03);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(at(0.5), at(MOUTH_Y - 0.08), at(0.15), 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();

      // The initial also shows whether the texture is mirrored.
      ctx.fillStyle = SHIRTS[n % SHIRTS.length]!;
      ctx.font = `bold ${at(0.165)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(INITIALS[n % INITIALS.length]!, at(0.5), at(0.27));
      return createFaceAsset(canvas, skin);
    },
  };
}
