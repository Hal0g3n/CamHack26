// Whole-face makeovers for the WANTED posters, applied to the lined-up face before the sticker
// gags, plus the two rare posters: the plain photo with a propeller cap, and no edits at all.
const S = 400;
const INK = '#1d1a39';
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;

function canvas(): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d', { willReadFrequently: true });
  return x ? [c, x] : null;
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image failed to load'));
    img.src = src;
  });

type Makeover = (img: HTMLImageElement) => HTMLCanvasElement | null;

/** Comic print: strong colours under halftone dots, on a bright paper colour. */
const comic: Makeover = (img) => {
  const a = canvas();
  const b = canvas();
  if (!a || !b) return null;
  const [src, x] = a;
  x.filter = 'contrast(1.5) saturate(1.8)';
  x.drawImage(img, 0, 0, S, S);
  x.filter = 'none';
  const d = x.getImageData(0, 0, S, S).data;
  const [out, y] = b;
  y.fillStyle = pick(['#ffd23f', '#a9dcf7', '#ff9fb0', '#8fe0d6']);
  y.fillRect(0, 0, S, S);
  y.globalAlpha = 0.85;
  y.drawImage(src, 0, 0);
  y.globalAlpha = 1;
  const step = 9;
  y.fillStyle = INK;
  for (let py = 0; py < S; py += step) {
    for (let px = (py / step) % 2 ? step / 2 : 0; px < S; px += step) {
      const i = (Math.floor(py) * S + Math.floor(px)) * 4;
      const lum = (0.3 * d[i]! + 0.59 * d[i + 1]! + 0.11 * d[i + 2]!) / 255;
      const r = (1 - lum) * step * 0.62;
      if (r > 0.6) {
        y.beginPath();
        y.arc(px, py, r, 0, Math.PI * 2);
        y.fill();
      }
    }
  }
  return out;
};

/** Chunky pixel art with a small palette. */
const pixel: Makeover = (img) => {
  const n = Math.round(rand(26, 34));
  const small = document.createElement('canvas');
  small.width = small.height = n;
  const s = small.getContext('2d', { willReadFrequently: true });
  const a = canvas();
  if (!s || !a) return null;
  s.filter = 'contrast(1.3) saturate(1.5)';
  s.drawImage(img, 0, 0, n, n);
  const id = s.getImageData(0, 0, n, n);
  for (let i = 0; i < id.data.length; i += 4) {
    for (let k = 0; k < 3; k++) id.data[i + k] = Math.round(id.data[i + k]! / 64) * 64;
  }
  s.putImageData(id, 0, 0);
  const [out, x] = a;
  x.imageSmoothingEnabled = false;
  x.drawImage(small, 0, 0, S, S);
  return out;
};

/** Each output pixel reads from `from(x, y)` in the face. */
function remap(img: HTMLImageElement, from: (x: number, y: number) => [number, number]): HTMLCanvasElement | null {
  const a = canvas();
  const b = canvas();
  if (!a || !b) return null;
  a[1].drawImage(img, 0, 0, S, S);
  const src = a[1].getImageData(0, 0, S, S).data;
  const [out, x] = b;
  const id = x.createImageData(S, S);
  for (let py = 0; py < S; py++) {
    for (let px = 0; px < S; px++) {
      const [fx, fy] = from(px, py);
      const qx = Math.min(S - 1, Math.max(0, Math.round(fx)));
      const qy = Math.min(S - 1, Math.max(0, Math.round(fy)));
      const i = (py * S + px) * 4;
      const j = (qy * S + qx) * 4;
      id.data[i] = src[j]!;
      id.data[i + 1] = src[j + 1]!;
      id.data[i + 2] = src[j + 2]!;
      id.data[i + 3] = 255;
    }
  }
  x.putImageData(id, 0, 0);
  return out;
}

/** Fisheye (the nose comes right up to the lens) or pinhead (the middle shrinks). */
const lens =
  (power: number, radius: number): Makeover =>
  (img) => {
    const cx = S / 2;
    const cy = S * 0.52;
    const R = S * radius;
    return remap(img, (x, y) => {
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.hypot(dx, dy);
      if (r >= R || r === 0) return [x, y];
      const k = ((r / R) ** power * R) / r;
      return [cx + dx * k, cy + dy * k];
    });
  };

/** One half of the face, twice. */
const mirror: Makeover = (img) => {
  const left = Math.random() < 0.5;
  return remap(img, (x, y) => [left ? (x < S / 2 ? x : S - x) : x > S / 2 ? x : S - x, y]);
};

/** Squashed flat like a pancake, or stretched tall like a noodle. */
const squash: Makeover = (img) => {
  const a = canvas();
  if (!a) return null;
  const [out, x] = a;
  x.filter = 'blur(12px)';
  x.drawImage(img, -30, -30, S + 60, S + 60);
  x.filter = 'none';
  if (Math.random() < 0.5) x.drawImage(img, -S * 0.15, S * 0.22, S * 1.3, S * 0.56);
  else x.drawImage(img, S * 0.2, -S * 0.12, S * 0.6, S * 1.24);
  return out;
};

/** Colour channels pulled apart, slices shoved sideways, scanlines. */
const glitch: Makeover = (img) => {
  const a = canvas();
  if (!a) return null;
  const [out, x] = a;
  x.fillStyle = '#000';
  x.fillRect(0, 0, S, S);
  for (const [colour, dx] of [['#f00', -10], ['#0f0', 0], ['#00f', 10]] as const) {
    const t = canvas();
    if (!t) return null;
    t[1].drawImage(img, 0, 0, S, S);
    t[1].globalCompositeOperation = 'multiply';
    t[1].fillStyle = colour;
    t[1].fillRect(0, 0, S, S);
    x.globalCompositeOperation = 'lighter';
    x.drawImage(t[0], dx, 0);
  }
  x.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 7; i++) {
    const y = rand(0, S);
    const h = rand(6, 26);
    x.drawImage(out, 0, y, S, h, rand(-40, 40), y, S, h);
  }
  x.fillStyle = 'rgba(0,0,0,.18)';
  for (let y = 0; y < S; y += 4) x.fillRect(0, y, S, 2);
  return out;
};

/** An old mugshot: sepia, grain and a height chart behind. */
const mugshot: Makeover = (img) => {
  const a = canvas();
  if (!a) return null;
  const [out, x] = a;
  x.fillStyle = '#e9e2d0';
  x.fillRect(0, 0, S, S);
  x.strokeStyle = 'rgba(29,26,57,.45)';
  x.lineWidth = 2;
  x.fillStyle = 'rgba(29,26,57,.55)';
  x.font = '900 14px sans-serif';
  for (let y = 30, ft = 7; y < S; y += 40, ft--) {
    x.beginPath();
    x.moveTo(0, y);
    x.lineTo(S, y);
    x.stroke();
    x.fillText(`${ft}'`, 6, y - 6);
  }
  x.filter = 'sepia(1) contrast(1.3) brightness(1.05)';
  x.globalAlpha = 0.92;
  x.drawImage(img, 0, 0, S, S);
  x.globalAlpha = 1;
  x.filter = 'none';
  const id = x.getImageData(0, 0, S, S);
  for (let i = 0; i < id.data.length; i += 4) {
    const g = rand(-22, 22);
    for (let k = 0; k < 3; k++) id.data[i + k] = id.data[i + k]! + g;
  }
  x.putImageData(id, 0, 0);
  return out;
};

const MAKEOVERS: readonly Makeover[] = [comic, pixel, lens(1.9, 0.62), lens(0.3, 0.42), mirror, squash, glitch, mugshot];

/** A random whole-face makeover, as a JPEG data URL; the photo itself if it fails. */
export async function makeover(photo: string): Promise<string> {
  try {
    const out = pick(MAKEOVERS)(await loadImage(photo));
    return out ? out.toDataURL('image/jpeg', 0.9) : photo;
  } catch {
    return photo;
  }
}

/** A propeller cap, `w` wide, its brim centred on (0, 0). */
function propellerCap(x: CanvasRenderingContext2D, w: number) {
  x.strokeStyle = INK;
  x.lineWidth = w * 0.045;
  x.fillStyle = '#ff4f6d';
  x.beginPath();
  x.arc(0, 0, w * 0.5, Math.PI, 0);
  x.closePath();
  x.fill();
  x.stroke();
  x.fillStyle = '#ffd23f';
  x.beginPath();
  x.arc(0, 0, w * 0.5, Math.PI * 1.33, Math.PI * 1.67);
  x.lineTo(0, 0);
  x.closePath();
  x.fill();
  x.stroke();
  x.fillStyle = '#2ec4b6';
  x.beginPath();
  x.ellipse(w * 0.5, 0, w * 0.2, w * 0.06, 0.1, 0, Math.PI * 2);
  x.fill();
  x.stroke();
  x.fillStyle = INK;
  x.fillRect(-w * 0.03, -w * 0.66, w * 0.06, w * 0.17);
  for (const [side, colour] of [[-1, '#ff4f6d'], [1, '#6c5ce7']] as const) {
    x.fillStyle = colour;
    x.beginPath();
    x.ellipse(side * w * 0.24, -w * 0.68, w * 0.24, w * 0.07, side * 0.08, 0, Math.PI * 2);
    x.fill();
    x.stroke();
  }
  x.fillStyle = '#ffd23f';
  x.beginPath();
  x.arc(0, -w * 0.68, w * 0.05, 0, Math.PI * 2);
  x.fill();
  x.stroke();
}

/** Rare: the plain photo, zoomed out a little, with a propeller cap on the head. */
export async function propellerPhoto(photo: string): Promise<string> {
  const a = canvas();
  const b = canvas();
  if (!a || !b) return photo;
  let img: HTMLImageElement;
  try {
    img = await loadImage(photo);
  } catch {
    return photo;
  }
  const [out, x] = a;
  // A blurred copy fills the room the zoom-out makes; the photo fades into it at the edges.
  x.filter = 'blur(14px) brightness(0.9)';
  x.drawImage(img, -40, -40, S + 80, S + 80);
  x.filter = 'none';
  const k = 0.74;
  const [face, f] = b;
  f.drawImage(img, (S - S * k) / 2, S - S * k, S * k, S * k);
  f.globalCompositeOperation = 'destination-in';
  // Centred on the bottom edge, so the shoulders stay solid and the top corners fade out.
  const fade = f.createRadialGradient(S / 2, S, S * 0.56, S / 2, S, S * 0.76);
  fade.addColorStop(0, '#000');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  f.fillStyle = fade;
  f.fillRect(0, 0, S, S);
  x.drawImage(face, 0, 0);
  x.save();
  x.translate(S / 2 + 4, S * 0.36);
  x.rotate(rand(-0.16, 0.06));
  propellerCap(x, S * 0.42);
  x.restore();
  return out.toDataURL('image/jpeg', 0.9);
}
