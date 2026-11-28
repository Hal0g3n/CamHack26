// Pure animation state machine (UI_AND_THEME §4.1): no React, Three or clock.
import type { Direction } from '../engine';
import { directionToFingerRotation, directionToRotation, type Rotation } from './directionRotation';

export type Clip =
  | 'idle'
  | 'windup'
  | 'point'
  | 'snap'
  | 'impact'
  | 'dizzy'
  | 'smug'
  | 'dodge'
  | 'miss'
  | 'ko'
  | 'victory';

export interface HeadPose {
  head: { x: number; y: number; z: number; rx: number; ry: number; rz: number };
  scale: { x: number; y: number; z: number };
  finger: { rx: number; ry: number; y: number };
  flash: number; // 0 to 1, magenta hit flash
  stars: boolean;
  sparkle: boolean;
  confetti: boolean;
}

export interface HeadAnimator {
  /** `point` and `snap` need `dir`. `idle` releases held poses and lets timed clips finish. */
  trigger(clip: Clip, dir?: Direction): void;
  /** Returns the same object every call; read it at once. */
  update(dtMs: number): HeadPose;
  setReducedMotion(reduced: boolean): void;
}

type TimedClip = 'windup' | 'impact' | 'smug' | 'dodge' | 'miss' | 'ko';
const DURATION_MS: Record<TimedClip, number> = {
  windup: 150,
  impact: 400,
  smug: 600,
  dodge: 400,
  miss: 500,
  ko: 1200,
};

// Settles in about 120 ms. A ratio below 1 overshoots; 1 does not.
const SPRING_OMEGA = 45;
const OVERSHOOT_RATIO = 0.55;
const SPRING_STEP_MS = 4;
const MAX_FRAME_MS = 100;

const BOB_UNITS = 0.06;
const BOB_HZ = 0.5;
const VICTORY_PERIOD_MS = 700;

function createSpring() {
  let value = 0;
  let velocity = 0;
  return {
    target: 0,
    step(dtS: number, ratio: number) {
      const accel =
        SPRING_OMEGA * SPRING_OMEGA * (this.target - value) - 2 * ratio * SPRING_OMEGA * velocity;
      velocity += accel * dtS;
      value += velocity * dtS;
    },
    get value() {
      return value;
    },
  };
}

export function createHeadAnimator({ reducedMotion = false } = {}): HeadAnimator {
  let reduced = reducedMotion;
  let timeMs = 0;
  let windups = 0;
  let dizzyMs: number | null = null;
  let victoryMs: number | null = null;
  const active = new Map<TimedClip, number>(); // clip -> elapsed ms
  const springs = {
    headX: createSpring(),
    headY: createSpring(),
    fingerX: createSpring(),
    fingerY: createSpring(),
  };
  const pose: HeadPose = {
    head: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 },
    scale: { x: 1, y: 1, z: 1 },
    finger: { rx: 0, ry: 0, y: 0 },
    flash: 0,
    stars: false,
    sparkle: false,
    confetti: false,
  };

  const aim = (x: 'headX' | 'fingerX', y: 'headY' | 'fingerY', r: Rotation) => {
    springs[x].target = r.x;
    springs[y].target = r.y;
  };
  const release = () => {
    aim('headX', 'headY', { x: 0, y: 0 });
    aim('fingerX', 'fingerY', { x: 0, y: 0 });
    dizzyMs = null;
    victoryMs = null;
  };

  return {
    trigger(clip, dir) {
      switch (clip) {
        case 'idle':
          windups = 0;
          active.delete('ko');
          release();
          break;
        case 'windup':
          release();
          windups = Math.min(windups + 1, 3);
          active.set('windup', 0);
          break;
        case 'point':
          if (dir) aim('fingerX', 'fingerY', directionToFingerRotation(dir));
          break;
        case 'snap':
          if (dir) aim('headX', 'headY', directionToRotation(dir));
          break;
        case 'dizzy':
          dizzyMs = 0;
          break;
        case 'victory':
          release();
          victoryMs = 0;
          break;
        default:
          active.set(clip, 0);
      }
    },
    setReducedMotion(value) {
      reduced = value;
    },
    update(dtMs) {
      const dt = Math.min(Math.max(dtMs, 0), MAX_FRAME_MS);
      timeMs += dt;
      const ratio = reduced ? 1 : OVERSHOOT_RATIO;
      for (let left = dt; left > 0; left -= SPRING_STEP_MS) {
        const step = Math.min(left, SPRING_STEP_MS) / 1000;
        for (const spring of Object.values(springs)) spring.step(step, ratio);
      }

      const { head, scale, finger } = pose;
      const bobPhase = (timeMs / 1000) * BOB_HZ * 2 * Math.PI;
      head.x = 0;
      head.y = reduced ? 0 : BOB_UNITS * Math.sin(bobPhase);
      head.z = 0;
      head.rx = springs.headX.value;
      head.ry = springs.headY.value;
      head.rz = reduced ? 0 : 0.03 * Math.sin(bobPhase * 0.5);
      scale.x = scale.y = scale.z = 1;
      finger.rx = springs.fingerX.value;
      finger.ry = springs.fingerY.value;
      finger.y = 0;
      pose.flash = 0;
      pose.stars = false;
      pose.sparkle = false;
      pose.confetti = false;

      for (const [clip, before] of active) {
        const elapsed = before + dt;
        const p = Math.min(elapsed / DURATION_MS[clip], 1);
        const swell = Math.sin(Math.PI * p); // 0 → 1 → 0
        // `ko` holds its last frame until the next idle.
        if (p >= 1 && clip !== 'ko') {
          active.delete(clip);
          continue;
        }
        active.set(clip, elapsed);
        switch (clip) {
          case 'windup':
            if (reduced) break;
            head.z -= 0.08 * windups * swell;
            scale.y -= 0.03 * windups * swell;
            scale.x += 0.02 * windups * swell;
            break;
          case 'impact':
            pose.flash = swell;
            if (reduced) break;
            head.z -= 0.5 * swell;
            scale.y -= 0.22 * Math.sin(2 * Math.PI * p);
            scale.x += 0.16 * Math.sin(2 * Math.PI * p);
            break;
          case 'smug':
            if (reduced) {
              head.rz += 0.2;
              break;
            }
            head.y += 0.25 * Math.abs(Math.sin(2 * Math.PI * p));
            head.rz += 0.2 * swell;
            break;
          case 'dodge':
            pose.sparkle = true;
            if (!reduced) head.x += 0.6 * swell;
            break;
          case 'miss': {
            pose.sparkle = true;
            // The droop waits for the finger to finish pointing.
            const droop = Math.sin(Math.PI * Math.max(0, (p - 0.25) / 0.75));
            finger.rx += 0.5 * droop;
            finger.y -= 0.25 * droop;
            if (!reduced) head.ry += 0.15 * Math.sin(4 * Math.PI * p) * (1 - p);
            break;
          }
          case 'ko':
            if (reduced) {
              scale.x = scale.y = scale.z = 1 - p;
              break;
            }
            head.y -= 4 * p * p;
            head.rz += 2 * Math.PI * p;
            head.rx += Math.PI * p;
            break;
        }
      }

      if (dizzyMs !== null) {
        dizzyMs += dt;
        pose.stars = true;
        if (!reduced) {
          head.ry += (dizzyMs / 1000) * 2 * Math.PI;
          head.rz += 0.12 * Math.sin(dizzyMs / 90);
        }
      }
      if (victoryMs !== null) {
        victoryMs += dt;
        if (!reduced) {
          const wave = Math.sin((victoryMs / VICTORY_PERIOD_MS) * 2 * Math.PI);
          head.y += 0.3 * Math.abs(wave);
          head.rz += 0.15 * wave;
          pose.confetti = true;
        }
      }
      return pose;
    },
  };
}
