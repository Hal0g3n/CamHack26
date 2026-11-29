// Turns a player's face photo into a goofy "caught off guard" picture.
// Photos are in the canonical face layout (face/align.ts).
import { EYE_LEFT_X, EYE_RIGHT_X, EYE_Y, MOUTH_Y } from '../../face/align';
import { makeover, propellerPhoto } from './makeovers';

const CAPTIONS = ['WAIT WHAT', 'HUH?!', 'NOOOO', "I WASN'T READY", 'BRO.', 'MY NECK!', 'RIGGED!', 'OH NO', 'WHY?!'];
const INK = '#1d1a39';
const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image failed to load'));
    img.src = src;
  });

type Mode = 'bulge' | 'pinch' | 'swirl';

function warp(src: ImageData, cx: number, cy: number, r: number, mode: Mode, s: number): ImageData {
  const { width: w, height: h, data: a } = src;
  const out = new ImageData(new Uint8ClampedArray(a), w, h);
  const o = out.data;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(w - 1, Math.floor(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(h - 1, Math.floor(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy);
      if (d >= r || d === 0) continue;
      const n = d / r;
      let sx: number;
      let sy: number;
      if (mode === 'swirl') {
        const g = s * (1 - n) ** 2;
        sx = cx + dx * Math.cos(g) - dy * Math.sin(g);
        sy = cy + dx * Math.sin(g) + dy * Math.cos(g);
      } else {
        const f = n ** s / n; // s > 1 magnifies (bulge), s < 1 shrinks (pinch)
        sx = cx + dx * f;
        sy = cy + dy * f;
      }
      const ix = Math.min(w - 1, Math.max(0, Math.floor(sx)));
      const iy = Math.min(h - 1, Math.max(0, Math.floor(sy)));
      const si = (iy * w + ix) * 4;
      const di = (y * w + x) * 4;
      o[di] = a[si]!;
      o[di + 1] = a[si + 1]!;
      o[di + 2] = a[si + 2]!;
    }
  }
  return out;
}

function googlyEye(x: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  x.save();
  x.fillStyle = '#fff';
  x.strokeStyle = INK;
  x.lineWidth = r * 0.18;
  x.beginPath();
  x.arc(cx, cy, r, 0, Math.PI * 2);
  x.fill();
  x.stroke();
  const a = rand(0, Math.PI * 2);
  const k = r * rand(0.25, 0.45);
  x.fillStyle = '#111';
  x.beginPath();
  x.arc(cx + Math.cos(a) * k, cy + Math.sin(a) * k, r * 0.45, 0, Math.PI * 2);
  x.fill();
  x.restore();
}

type Pt = { x: number; y: number };

/** A red clown nose. */
function clownNose(x: CanvasRenderingContext2D, at: Pt, r: number) {
  const g = x.createRadialGradient(at.x - r * 0.3, at.y - r * 0.3, r * 0.1, at.x, at.y, r);
  g.addColorStop(0, '#ff8a9a');
  g.addColorStop(1, '#e11d48');
  x.fillStyle = g;
  x.strokeStyle = INK;
  x.lineWidth = r * 0.14;
  x.beginPath();
  x.arc(at.x, at.y, r, 0, Math.PI * 2);
  x.fill();
  x.stroke();
}

/** Thick eyebrows: shocked (raised) or cross (slanted in). */
function eyebrows(x: CanvasRenderingContext2D, eyes: Pt[], er: number) {
  const cross = Math.random() < 0.5;
  x.strokeStyle = INK;
  x.lineWidth = er * 0.55;
  x.lineCap = 'round';
  for (const e of eyes) {
    const side = e.x < 200 ? -1 : 1;
    const y = e.y - er * rand(2.2, 2.8);
    x.beginPath();
    x.moveTo(e.x - er * 1.4 * -side, y + (cross ? -er * 0.5 : er * 0.3));
    x.quadraticCurveTo(e.x, y - er * (cross ? 0 : 0.9), e.x + er * 1.4 * -side, y + (cross ? er * 0.7 : er * 0.3));
    x.stroke();
  }
}

/** A tongue sticking out of the mouth. */
function tongue(x: CanvasRenderingContext2D, mouth: Pt, er: number) {
  x.fillStyle = '#ff6f91';
  x.strokeStyle = INK;
  x.lineWidth = er * 0.18;
  x.beginPath();
  x.moveTo(mouth.x - er * 1.1, mouth.y + er * 0.4);
  x.lineTo(mouth.x - er * 1.1, mouth.y + er * 1.6);
  x.arc(mouth.x, mouth.y + er * 1.6, er * 1.1, Math.PI, 0, true);
  x.lineTo(mouth.x + er * 1.1, mouth.y + er * 0.4);
  x.fill();
  x.stroke();
  x.beginPath();
  x.moveTo(mouth.x, mouth.y + er * 0.8);
  x.lineTo(mouth.x, mouth.y + er * 2.0);
  x.stroke();
}

/** A curly moustache under the nose. */
function moustache(x: CanvasRenderingContext2D, at: Pt, er: number) {
  x.fillStyle = INK;
  for (const side of [-1, 1]) {
    x.beginPath();
    x.moveTo(at.x, at.y);
    x.bezierCurveTo(at.x + side * er * 1.4, at.y - er * 0.9, at.x + side * er * 2.6, at.y + er * 0.4, at.x + side * er * 3.2, at.y - er * 0.7);
    x.bezierCurveTo(at.x + side * er * 2.9, at.y + er * 1.1, at.x + side * er * 1.2, at.y + er * 0.9, at.x, at.y + er * 0.45);
    x.fill();
  }
}

/** Spiral "dizzy" eyes. */
function spiralEye(x: CanvasRenderingContext2D, at: Pt, r: number) {
  x.fillStyle = '#fff';
  x.strokeStyle = INK;
  x.lineWidth = r * 0.16;
  x.beginPath();
  x.arc(at.x, at.y, r, 0, Math.PI * 2);
  x.fill();
  x.stroke();
  x.beginPath();
  for (let a = 0; a < Math.PI * 6; a += 0.2) {
    const k = (a / (Math.PI * 6)) * r * 0.85;
    const px = at.x + Math.cos(a) * k;
    const py = at.y + Math.sin(a) * k;
    if (a === 0) x.moveTo(px, py);
    else x.lineTo(px, py);
  }
  x.stroke();
}

/** A five-pointed star. */
function star(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string) {
  x.fillStyle = fill;
  x.strokeStyle = INK;
  x.lineWidth = r * 0.22;
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? r * 0.45 : r;
    x.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k);
  }
  x.closePath();
  x.fill();
  x.stroke();
}

/**
 * Two or three random gags on top of the warped face: a clown nose, eyebrows, a tongue, a
 * moustache, sweat, spiral eyes. `googly` eyes are drawn separately.
 */
function addGags(x: CanvasRenderingContext2D, S: number, eyes: Pt[], mouth: Pt, er: number, googly: boolean) {
  const nose = { x: S / 2, y: (eyes[0]!.y + mouth.y) / 2 + er * 0.4 };
  const gags: (() => void)[] = [
    () => clownNose(x, nose, er * rand(1.1, 1.5)),
    () => eyebrows(x, eyes, er),
    () => tongue(x, mouth, er),
    () => moustache(x, { x: S / 2, y: (nose.y + mouth.y) / 2 }, er),
  ];
  if (!googly) gags.push(() => eyes.forEach((e) => spiralEye(x, e, er * rand(1.5, 1.9))));
  const n = Math.random() < 0.5 ? 2 : 3;
  for (let i = 0; i < n && gags.length; i++) gags.splice(Math.floor(Math.random() * gags.length), 1)[0]!();
  // Sometimes dizzy stars round the head or a sweat drop (the face fills the square: no hats).
  const top = Math.random();
  const brow = eyes[0]!.y - er * 3.2;
  if (top < 0.3) {
    for (let i = 0; i < 5; i++) star(x, S / 2 + Math.cos(i * 1.3) * S * 0.34, brow - S * 0.02 + Math.sin(i * 1.3) * S * 0.05, rand(13, 18), '#ffd23f');
  } else if (top < 0.55) {
    const d = { x: S * 0.8, y: brow - S * 0.02 };
    x.fillStyle = '#7fd6ff';
    x.strokeStyle = INK;
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(d.x, d.y - 40);
    x.quadraticCurveTo(d.x + 24, d.y - 4, d.x + 22, d.y + 10);
    x.arc(d.x, d.y + 8, 22, 0, Math.PI);
    x.quadraticCurveTo(d.x - 24, d.y - 4, d.x, d.y - 40);
    x.fill();
    x.stroke();
  }
}

/**
 * Returns a JPEG data URL. Falls back to a plain card if the photo is missing. `faceOnly`
 * returns just the warped face (a square), for the wanted posters.
 */
export async function makeGoofy(
  photo: string,
  { faceOnly = false, keepColours = false }: { faceOnly?: boolean; keepColours?: boolean } = {},
): Promise<string> {
  const S = 400;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d', { willReadFrequently: true });
  const O = document.createElement('canvas');
  O.width = 520;
  O.height = 600;
  const o = O.getContext('2d');
  if (!x || !o) return '';
  x.fillStyle = '#ddd';
  x.fillRect(0, 0, S, S);
  if (photo) {
    try {
      const img = await loadImage(photo);
      x.filter = keepColours ? 'none' : pick(['saturate(1.6) contrast(1.15)', 'hue-rotate(28deg) saturate(1.9)', 'contrast(1.35) brightness(1.06)', 'saturate(2.2)']);
      x.drawImage(img, 0, 0, S, S);
      x.filter = 'none';
    } catch {
      // keep the grey card
    }
  }
  const eyes = [
    { x: EYE_LEFT_X * S, y: EYE_Y * S },
    { x: EYE_RIGHT_X * S, y: EYE_Y * S },
  ];
  const mouth = { x: 0.5 * S, y: MOUTH_Y * S };
  const er = 0.055 * S;
  let d = x.getImageData(0, 0, S, S);
  const googly = Math.random() < 0.35;
  if (!googly) for (const e of eyes) d = warp(d, e.x, e.y, er * rand(2.1, 2.9), 'bulge', rand(1.6, 2.7));
  const m = Math.random();
  if (m < 0.55) d = warp(d, mouth.x, mouth.y, er * rand(2.4, 3.3), 'bulge', rand(1.4, 2.1));
  else if (m < 0.85) d = warp(d, mouth.x, mouth.y, er * 3, 'pinch', 0.55);
  if (Math.random() < 0.5) d = warp(d, S / 2 + rand(-50, 50), S * 0.55, S * 0.36, 'swirl', rand(1, 1.8) * (Math.random() < 0.5 ? -1 : 1));
  x.putImageData(d, 0, 0);
  if (googly) for (const e of eyes) googlyEye(x, e.x, e.y, er * rand(1.6, 2.2));
  addGags(x, S, eyes, mouth, er, googly);
  if (Math.random() < 0.6) {
    x.fillStyle = 'rgba(255,80,110,.35)';
    for (const e of eyes) {
      x.beginPath();
      x.ellipse(e.x + (e.x < S / 2 ? -er * 0.6 : er * 0.6), e.y + er * 2.6, er * 1.4, er * 0.8, 0, 0, Math.PI * 2);
      x.fill();
    }
  }
  if (faceOnly) return c.toDataURL('image/jpeg', 0.86);
  // Card: colour burst, shock lines, tilted face, sweat drop, speech bubble, CAUGHT! stamp.
  o.fillStyle = pick(['#ff4f6d', '#2ec4b6', '#6c5ce7', '#ff9f1c']);
  o.fillRect(0, 0, 520, 600);
  o.save();
  o.translate(260, 330);
  o.fillStyle = 'rgba(255,255,255,.22)';
  for (let i = 0; i < 18; i += 2) {
    o.beginPath();
    o.moveTo(0, 0);
    o.arc(0, 0, 700, (i * Math.PI) / 9, ((i + 1) * Math.PI) / 9);
    o.fill();
  }
  o.strokeStyle = INK;
  o.lineWidth = 7;
  o.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rand(-0.1, 0.1);
    o.beginPath();
    o.moveTo(Math.cos(a) * 225, Math.sin(a) * 225);
    o.lineTo(Math.cos(a) * rand(255, 290), Math.sin(a) * rand(255, 290));
    o.stroke();
  }
  o.rotate(rand(-0.2, 0.2));
  const q = rand(0.86, 1.16);
  o.scale(q, (1 / q) * rand(0.96, 1.08));
  o.beginPath();
  o.arc(0, 0, 195, 0, Math.PI * 2);
  o.save();
  o.clip();
  o.drawImage(c, -200, -200, 400, 400);
  o.restore();
  o.lineWidth = 10;
  o.stroke();
  o.restore();
  o.fillStyle = '#7fd6ff';
  o.strokeStyle = INK;
  o.lineWidth = 5;
  o.beginPath();
  o.moveTo(430, 150);
  o.quadraticCurveTo(456, 196, 452, 212);
  o.arc(430, 210, 22, 0, Math.PI);
  o.quadraticCurveTo(406, 196, 430, 150);
  o.fill();
  o.stroke();
  const cap = pick(CAPTIONS);
  o.font = '400 34px Bungee, Impact, sans-serif';
  const tw = Math.min(o.measureText(cap).width, 380);
  o.fillStyle = '#fff';
  o.lineWidth = 5;
  o.beginPath();
  o.roundRect(24, 22, tw + 40, 62, 20);
  o.fill();
  o.stroke();
  o.beginPath();
  o.moveTo(70, 82);
  o.lineTo(96, 118);
  o.lineTo(112, 82);
  o.fill();
  o.stroke();
  o.fillRect(68, 76, 48, 10);
  o.fillStyle = INK;
  o.fillText(cap, 44, 67, 380);
  o.save();
  o.translate(150, 548);
  o.rotate(-0.08);
  o.font = '400 56px Bungee, Impact, sans-serif';
  o.lineWidth = 9;
  o.strokeStyle = INK;
  o.strokeText('CAUGHT!', 0, 0);
  o.fillStyle = '#ffd23f';
  o.fillText('CAUGHT!', 0, 0);
  o.restore();
  return O.toDataURL('image/jpeg', 0.86);
}

/** How often a catch makes a rare poster (half of them the propeller cap, half no edits). */
const RARE_CHANCE = 1 / 15;
/** How often a normal poster gets a whole-face makeover under its sticker gags. */
const MAKEOVER_CHANCE = 0.5;

/**
 * The face for a WANTED poster: usually sticker gags, half the time on top of a whole-face
 * makeover; now and then a rare one (`allowRare`), the plain photo with a propeller cap or with no
 * edits at all.
 */
export async function makePosterFace(
  base: string,
  { allowRare = true }: { allowRare?: boolean } = {},
): Promise<{ img: string; rare: 'cap' | 'plain' | null }> {
  if (base && allowRare && Math.random() < RARE_CHANCE) {
    if (Math.random() < 0.5) return { img: await propellerPhoto(base), rare: 'cap' };
    return { img: base, rare: 'plain' };
  }
  if (base && Math.random() < MAKEOVER_CHANCE) {
    return { img: await makeGoofy(await makeover(base), { faceOnly: true, keepColours: true }), rare: null };
  }
  return { img: await makeGoofy(base, { faceOnly: true }), rare: null };
}
