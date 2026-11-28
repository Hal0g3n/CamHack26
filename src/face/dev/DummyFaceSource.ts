// Dev only (ARCHITECTURE §7.6). The marker must stay a load-time side effect.
import { CANONICAL_SIZE, createCanvas, createFaceAsset } from '../compose';
import type { FaceSource } from '../FaceSource';

console.info('__LOOKAWAY_DEV_ONLY__ DummyFaceSource');

const SKINS = ['#f2c29b', '#d99a6c', '#a86b45', '#f6d3b8', '#8a5638', '#e8b48a'];
const SHIRTS = ['#1e6fd9', '#c2185b', '#2e7d32', '#6a1b9a', '#ef6c00'];
const INITIALS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
const OVAL_POINTS = 36;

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
      ctx.fillStyle = skin;
      ctx.fillRect(0, 0, CANONICAL_SIZE, CANONICAL_SIZE);

      // Eyes sit where captured faces put them.
      for (const x of [0.36, 0.64]) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(at(x), at(0.42), at(0.07), at(0.05), 0, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = '#1b1b1b';
        ctx.beginPath();
        ctx.arc(at(x), at(0.42), at(0.028), 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.strokeStyle = '#5a2020';
      ctx.lineWidth = at(0.03);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(at(0.5), at(0.62), at(0.14), 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();

      // The initial also shows whether the texture is mirrored.
      ctx.fillStyle = SHIRTS[n % SHIRTS.length]!;
      ctx.font = `bold ${at(0.18)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(INITIALS[n % INITIALS.length]!, at(0.5), at(0.28));

      const oval = Array.from({ length: OVAL_POINTS }, (_, i): [number, number] => {
        const a = (i / OVAL_POINTS) * 2 * Math.PI;
        return [0.5 + 0.37 * Math.cos(a), 0.5 + 0.44 * Math.sin(a)];
      });
      return createFaceAsset(canvas, oval, skin);
    },
  };
}
