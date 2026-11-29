// The caught picture's base: the real camera frame from the moment of the catch, lined up like a
// profile photo (canonical layout, face/align.ts) so the goofy maker can find the eyes and mouth.
// It runs and stays on this device (ARCHITECTURE §3).
import { eyeAlignTransform, type Point } from './align';
import type { FacePoints } from '../input/webcam/WebcamHeadTracker';

const SIZE = 512;

/**
 * `frame` is a mirrored frame (as the self view shows it); `face` is from the unmirrored video.
 * Returns a JPEG data URL, or `null` if the eyes are too close together to line up.
 */
export function alignCaughtFrame(frame: HTMLCanvasElement, face: FacePoints): string | null {
  const { width: w, height: h } = frame;
  const mirrored = (p: Point): Point => ({ x: (1 - p.x) * w, y: p.y * h });
  const a = mirrored(face.eyeA);
  const b = mirrored(face.eyeB);
  if (Math.hypot(a.x - b.x, a.y - b.y) < 8) return null;
  const [m0, m1, m2, m3, m4, m5] = eyeAlignTransform(a, b, SIZE);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#ddd';
  ctx.fillRect(0, 0, SIZE, SIZE);
  // Exactly the profile photo's layout, so the goofy maker's eye and mouth places fit.
  ctx.setTransform(m0, m1, m2, m3, m4, m5);
  ctx.drawImage(frame, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const url = canvas.toDataURL('image/jpeg', 0.9);
  canvas.width = 0;
  return url;
}
