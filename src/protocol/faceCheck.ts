// Byte checks on a face before it is relayed or decoded (docs/MULTIPLAYER.md §6).
import { DEFAULT_NET } from './config';
import type { FaceMeta } from './messages';

interface Size {
  width: number;
  height: number;
}

const ascii = (b: Uint8Array, at: number, text: string) =>
  [...text].every((c, i) => b[at + i] === c.charCodeAt(0));

const byte = (b: Uint8Array, at: number) => b[at] ?? 0;
const le16 = (b: Uint8Array, at: number) => byte(b, at) | (byte(b, at + 1) << 8);
const le24 = (b: Uint8Array, at: number) => le16(b, at) | (byte(b, at + 2) << 16);
const be16 = (b: Uint8Array, at: number) => (byte(b, at) << 8) | byte(b, at + 1);

function webpSize(b: Uint8Array): Size | null {
  if (b.length < 30 || !ascii(b, 0, 'RIFF') || !ascii(b, 8, 'WEBP')) return null;
  if (ascii(b, 12, 'VP8 ')) {
    if (le24(b, 23) !== 0x2a019d) return null; // the key frame start code
    return { width: le16(b, 26) & 0x3fff, height: le16(b, 28) & 0x3fff };
  }
  if (ascii(b, 12, 'VP8L')) {
    if (b[20] !== 0x2f) return null;
    const bits = (le24(b, 21) | (byte(b, 24) << 24)) >>> 0;
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (ascii(b, 12, 'VP8X')) return { width: le24(b, 24) + 1, height: le24(b, 27) + 1 };
  return null;
}

function jpegSize(b: Uint8Array): Size | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let at = 2;
  while (at + 9 <= b.length) {
    if (b[at] !== 0xff) return null;
    const marker = byte(b, at + 1);
    if (marker === 0xff) {
      at += 1; // fill byte
      continue;
    }
    // SOF0 to SOF15, without the three other markers in that range.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: be16(b, at + 5), width: be16(b, at + 7) };
    }
    const length = be16(b, at + 2);
    if (length < 2) return null;
    at += 2 + length;
  }
  return null;
}

/** Whether the bytes are what `meta` says: size, type and a square image of the declared side. */
export function checkFaceBytes(bytes: Uint8Array, meta: FaceMeta): boolean {
  if (bytes.length !== meta.bytes || bytes.length > DEFAULT_NET.faceMaxBytes) return false;
  const size = meta.mime === 'image/webp' ? webpSize(bytes) : jpegSize(bytes);
  return size?.width === meta.size && size.height === meta.size;
}
