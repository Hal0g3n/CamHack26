// Photos saved before the circular layout had the eyes at (0.37 / 0.63, 0.45) on a square.
import { useProfileStore } from '../stores/profileStore';
import { EYE_LEFT_X, EYE_RIGHT_X, EYE_Y } from './align';
import { CANONICAL_SIZE, circularPhotoUrl, createCanvas } from './compose';
import { faceFromDataUrl } from './fromDataUrl';

const OLD_EYE_Y = 0.45;
const OLD_EYE_SPAN = 0.26;

async function upgrade(photo: string): Promise<string> {
  const old = await faceFromDataUrl(photo);
  const { canvas, ctx } = createCanvas();
  const k = (EYE_RIGHT_X - EYE_LEFT_X) / OLD_EYE_SPAN;
  const mid = CANONICAL_SIZE / 2;
  // Zoom about the old eye midpoint, which moves to the new one.
  ctx.translate(mid, EYE_Y * CANONICAL_SIZE);
  ctx.scale(k, k);
  ctx.translate(-mid, -OLD_EYE_Y * CANONICAL_SIZE);
  ctx.drawImage(old.opaque, 0, 0);
  old.dispose();
  const url = circularPhotoUrl(canvas);
  canvas.width = 0;
  return url;
}

let running: Promise<void> | null = null;

/** Converts each saved square photo once. A photo that fails to load is left as it is. */
export function upgradeSquarePhotos(): Promise<void> {
  running ??= (async () => {
    for (const { id, photo, circle } of useProfileStore.getState().profiles) {
      if (!photo || circle) continue;
      try {
        const url = await upgrade(photo);
        // Not if the player retook the photo meanwhile.
        const now = useProfileStore.getState().profiles.find((p) => p.id === id);
        if (now?.photo === photo) useProfileStore.getState().setPhoto(id, url);
      } catch (e) {
        console.warn('Saved face was not converted', e);
      }
    }
  })().finally(() => {
    running = null;
  });
  return running;
}
