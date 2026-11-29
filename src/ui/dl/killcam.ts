// Instant replay: keeps the last ~2.4 s of webcam frames and plays the catch back in slow motion.
// Frames stay in memory on this device and are dropped when the match screen closes.
import { startFrameLoop } from '../../vision/frameLoop';
import { noooSound } from './blip';

const N = 72;
const W = 480;
const H = 360;

interface Frame {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  t: number;
}

export interface KillcamFrame {
  canvas: HTMLCanvasElement;
  t: number;
}

export interface Killcam {
  stop(): void;
  /** Frames captured between `from` and `to` (capture times, performance.now() clock), oldest first. */
  clip(from: number, to: number): Frame[];
  pause(paused: boolean): void;
  /** The newest frame captured at or before `t` (the LAG round's late self view). */
  frameAt(t: number): KillcamFrame | null;
}

export function createKillcam(video: HTMLVideoElement): Killcam {
  const ring: Frame[] = [];
  let next = 0;
  let paused = false;
  let lastT = 0;
  // Stamped with the camera's capture time, the clock the tracker and the round use, so a frame
  // lines up with the eye points and the head turn of the same moment.
  const step = (t: number) => {
    if (paused || video.readyState < 2) return;
    if (t - lastT < 30) return;
    lastT = t;
    let f = ring[next % N];
    if (!f) {
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      f = ring[next % N] = { canvas, ctx, t };
    }
    f.ctx.save();
    f.ctx.translate(W, 0);
    f.ctx.scale(-1, 1); // mirrored, like the self view
    f.ctx.drawImage(video, 0, 0, W, H);
    f.ctx.restore();
    f.t = t;
    next++;
  };
  const stopLoop = startFrameLoop(video, step);
  return {
    stop: stopLoop,
    clip: (from, to) => ring.filter((f) => f.t >= from && f.t <= to).sort((a, b) => a.t - b.t),
    pause: (p) => {
      paused = p;
    },
    frameAt: (t) => {
      let best: Frame | null = null;
      for (const f of ring) if (f.t <= t && (!best || f.t > best.t)) best = f;
      return best;
    },
  };
}

/**
 * Where the face is in one frame, as the mirrored frame shows it: the eye midpoint (0–1 of width and
 * height) and the eye spacing (as a fraction of the frame width).
 */
export interface ReplayFace {
  x: number;
  y: number;
  eyes: number;
}

/**
 * A crop for each frame that follows the face, smoothed so it glides. The crop size is set from
 * the most front-on frame, so turning the head does not zoom in. `null` without any face.
 */
function faceCrops(faces: (ReplayFace | null)[]): { x: number; y: number; w: number; h: number }[] | null {
  const known = faces
    .filter((f): f is ReplayFace => f !== null)
    .map((f) => ({ x: f.x * W, y: f.y * H, eyes: f.eyes * W }));
  if (!known.length) return null;
  const eyes = Math.max(...known.map((f) => f.eyes));
  const w = Math.min(W, Math.max(W * 0.35, eyes * 4.6));
  const h = (w * H) / W;
  // Fill gaps with the nearest known face, then smooth the centre.
  let last = known[0]!;
  const filled = faces.map((f) => (last = f ? { x: f.x * W, y: f.y * H, eyes: f.eyes * W } : last));
  return filled.map((_, i) => {
    let x = 0;
    let y = 0;
    let n = 0;
    for (let j = Math.max(0, i - 3); j <= Math.min(filled.length - 1, i + 3); j++) {
      x += filled[j]!.x;
      y += filled[j]!.y;
      n++;
    }
    const cx = x / n;
    const cy = y / n + eyes * 0.45; // a little below the eyes: the middle of the face
    return {
      x: Math.min(W - w, Math.max(0, cx - w / 2)),
      y: Math.min(H - h, Math.max(0, cy - h / 2)),
      w,
      h,
    };
  });
}

/**
 * Plays `frames` on `canvas` at about 0.4× with broadcast-style captions, zooming in on the face
 * (`faces`, one per frame) or, without one, the middle of the picture.
 */
export function playReplay(
  canvas: HTMLCanvasElement,
  frames: Frame[],
  t0: number,
  captions: { finger: string; you: string },
  durationMs = 2400,
  faces: (ReplayFace | null)[] = [],
): Promise<void> {
  const ctx = canvas.getContext('2d');
  if (!ctx || frames.length < 6) return Promise.resolve();
  const cw = canvas.width;
  const ch = canvas.height;
  const crops = faceCrops(faces);
  // Without a face: the middle of the frame.
  const middle = { x: W * 0.2, y: H * 0.15, w: W * 0.6, h: H * 0.6 };
  noooSound();
  const start = performance.now();
  return new Promise((resolve) => {
    const tag = (text: string, y: number, colour: string) => {
      ctx.font = '400 26px Bungee, Impact, sans-serif';
      const w = ctx.measureText(text).width + 28;
      ctx.fillStyle = colour;
      ctx.fillRect(16, y, w, 42);
      ctx.fillStyle = '#fff';
      ctx.fillText(text, 30, y + 31);
    };
    const draw = () => {
      const p = Math.min(1, (performance.now() - start) / durationMs);
      const i = Math.min(frames.length - 1, Math.floor(p * frames.length));
      const f = frames[i]!;
      const target = crops?.[i] ?? middle;
      const z = 1 - (1 - Math.min(1, p * 3)) ** 3; // on the face within the first third
      ctx.filter = 'contrast(1.12) saturate(1.15)';
      ctx.drawImage(f.canvas, target.x * z, target.y * z, W + (target.w - W) * z, H + (target.h - H) * z, 0, 0, cw, ch);
      ctx.filter = 'none';
      ctx.fillStyle = 'rgba(0,0,0,.09)';
      for (let y = 0; y < ch; y += 4) ctx.fillRect(0, y, cw, 1);
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillRect(0, 0, cw, 46);
      ctx.font = '400 22px Bungee, Impact, sans-serif';
      if (Math.floor(performance.now() / 350) % 2) {
        ctx.fillStyle = '#ff2d2d';
        ctx.beginPath();
        ctx.arc(26, 23, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.fillText('INSTANT REPLAY', 44, 31);
      ctx.textAlign = 'right';
      ctx.fillText('x0.4', cw - 16, 31);
      ctx.textAlign = 'left';
      if (f.t >= t0) tag(`FINGER: ${captions.finger}`, ch - 112, '#1d1a39');
      if (p > 0.72) tag(`YOU: ${captions.you}`, ch - 62, '#ff4f6d');
      if (p < 1) requestAnimationFrame(draw);
      else {
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.fillRect(0, 0, cw, ch);
        setTimeout(resolve, 90);
      }
    };
    draw();
  });
}
