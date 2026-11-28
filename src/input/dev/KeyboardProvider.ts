// Dev only (ARCHITECTURE §7.6). The marker below must stay a load-time side effect:
// scripts/check-dev-exclusion.mjs fails the build if it reaches dist/.
import { DIRECTIONS, type Direction, type DirectionSample } from '../../engine';
import type { Clock, Scheduler } from '../../match/clock';
import type { DirectionInputProvider } from '../DirectionInputProvider';
import { readRoundFromBuffer } from '../readRound';
import { SampleBuffer } from '../sampleBuffer';

console.info('__LOOKAWAY_DEV_ONLY__ KeyboardProvider');

const FRAME_MS = 16;
// Synthetic turn timing relative to T0.
const ARMED_FROM_MS = 100;
const ARMED_FOR_MS = 200;
const FALSE_START_FROM_MS = -300;
const FALSE_START_FOR_MS = 100;

const KEYS: Record<string, Direction> = {
  ArrowUp: 'UP',
  ArrowDown: 'DOWN',
  ArrowLeft: 'LEFT',
  ArrowRight: 'RIGHT',
};

export function createKeyboardProvider({
  clock,
  scheduler,
  bot = false,
}: {
  clock: Clock;
  scheduler: Scheduler;
  /** `?bot=random`: arms a random arrow each round. */
  bot?: boolean;
}): DirectionInputProvider {
  const buffer = new SampleBuffer();
  const listeners = new Set<(s: DirectionSample) => void>();
  let running = false;
  let cancelFrame = () => {};

  let t0Ms: number | null = null; // the round being read
  let armed: Direction | null = null; // pressed before T0, replayed after it
  let held: Direction | null = null; // pressed after T0, live while held
  let falseStart: { direction: Direction | null } | null = null; // F
  let dropTracking = false; // T

  const stateAt = (now: number) => {
    if (t0Ms !== null) {
      const t = now - t0Ms;
      if (falseStart && t >= FALSE_START_FROM_MS && t < FALSE_START_FROM_MS + FALSE_START_FOR_MS) {
        if (!falseStart.direction) {
          falseStart.direction = armed ?? 'LEFT';
          armed = null;
        }
        return falseStart.direction;
      }
      if (armed && t >= ARMED_FROM_MS && t < ARMED_FROM_MS + ARMED_FOR_MS) return armed;
    }
    return held ?? 'NEUTRAL';
  };

  const frame = () => {
    const now = clock.now();
    const sample: DirectionSample = { tMs: now, tracked: true, state: stateAt(now) };
    buffer.push(sample);
    for (const cb of [...listeners]) cb(sample);
    if (running) cancelFrame = scheduler.at(now + FRAME_MS, frame);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const direction = KEYS[e.key];
    if (direction) {
      e.preventDefault();
      if (e.repeat) return;
      if (t0Ms === null || clock.now() < t0Ms) armed = direction;
      else held = direction;
    } else if (e.key.toLowerCase() === 'f' && !e.repeat) {
      falseStart = { direction: null };
    } else if (e.key.toLowerCase() === 't' && !e.repeat) {
      dropTracking = true;
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (KEYS[e.key] === held) held = null;
  };
  const onBlur = () => {
    held = null;
  };

  const onSample = (cb: (s: DirectionSample) => void) => {
    listeners.add(cb);
    return () => void listeners.delete(cb);
  };

  return {
    id: 'keyboard',
    capabilities: { roles: ['ATTACKER', 'DEFENDER'], needsCamera: false, needsCalibration: false },
    async start() {
      if (running) return;
      running = true;
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', onBlur);
      frame();
    },
    stop() {
      running = false;
      cancelFrame();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      armed = held = falseStart = null;
      dropTracking = false;
      t0Ms = null;
    },
    onSample,
    onHealth(cb) {
      cb('OK');
      return () => {};
    },
    async readRound(w, signal) {
      t0Ms = w.t0Ms;
      if (bot) armed = DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)]!;
      try {
        const reading = await readRoundFromBuffer(
          { buffer, onSample, clock, scheduler },
          w,
          signal,
        );
        if (!dropTracking) return reading;
        // T: every frame of this round counts as untracked, which judgeWindow reads as lost.
        return { kind: 'VOID', reason: 'TRACKING_LOST' };
      } finally {
        if (t0Ms === w.t0Ms) {
          // Shortcuts are used up by the round they applied to.
          if (!signal.aborted) dropTracking = false;
          if (falseStart?.direction) falseStart = null;
          armed = null;
          t0Ms = null;
        }
      }
    },
  };
}
