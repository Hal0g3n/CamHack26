// Instant replay: keeps the last ~1.6 s of webcam frames and plays the catch back in slow motion.
// Frames stay in memory on this device and are dropped when the match screen closes.
import { noooSound } from './blip';

const N = 50;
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
  /** Frames captured between `from` and `to` (performance.now() times), oldest first. */
  clip(from: number, to: number): Frame[];
  pause(paused: boolean): void;
  /** The newest frame captured at or before `t` (the LAG round's late self view). */
  frameAt(t: number): KillcamFrame | null;
}

export function createKillcam(video: HTMLVideoElement): Killcam {
  const ring: Frame[] = [];
  let next = 0;
  let paused = false;
  let lastVideoTime = -1;
  let lastT = 0;
  let raf = 0;
  const step = () => {
    raf = requestAnimationFrame(step);
    if (paused || video.readyState < 2 || video.currentTime === lastVideoTime) return;
    const t = performance.now();
    if (t - lastT < 30) return;
    lastVideoTime = video.currentTime;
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
  raf = requestAnimationFrame(step);
  return {
    stop: () => cancelAnimationFrame(raf),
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

/** Plays `frames` on `canvas` at about 0.4× with a slow zoom and broadcast-style captions. */
export function playReplay(
  canvas: HTMLCanvasElement,
  frames: Frame[],
  t0: number,
  captions: { finger: string; you: string },
  durationMs = 2400,
): Promise<void> {
  const ctx = canvas.getContext('2d');
  if (!ctx || frames.length < 6) return Promise.resolve();
  const cw = canvas.width;
  const ch = canvas.height;
  // Zoom towards the middle of the frame, where the face usually is.
  const target = { x: W * 0.2, y: H * 0.1, w: W * 0.6, h: H * 0.6 };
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
      const f = frames[Math.min(frames.length - 1, Math.floor(p * frames.length))]!;
      const z = 1 - (1 - Math.min(1, p * 1.3)) ** 3;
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
