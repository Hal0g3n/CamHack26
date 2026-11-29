// The one face snapshot a battle royale player sends: a small JPEG of the same opaque face that
// Duel sends (docs/MULTIPLAYER.md §11). It is never a live frame.
import { THUMB_MAX_CHARS } from '../protocol/battle';

const SIZES = [128, 96, 64];

export function faceThumb(face: HTMLCanvasElement): string {
  for (const size of SIZES) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) break;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(face, 0, 0, size, size);
    const url = canvas.toDataURL('image/jpeg', 0.8);
    canvas.width = 0;
    if (url.startsWith('data:image/jpeg') && url.length <= THUMB_MAX_CHARS) return url;
  }
  throw new Error('The face thumbnail is too large');
}
