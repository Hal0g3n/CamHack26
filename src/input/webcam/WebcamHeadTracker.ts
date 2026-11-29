// Webcam head tracking (ARCHITECTURE §3, §5). Frames, landmarks and pose stay on the device.
import type { DirectionSample, DirectionState } from '../../engine';
import type { Clock, Scheduler } from '../../match/clock';
import { CameraError, openCamera, stopCamera } from '../../vision/camera';
import { detectFrame, loadFaceLandmarker } from '../../vision/faceLandmarker';
import { startFrameLoop } from '../../vision/frameLoop';
import type { DirectionInputProvider, InputFault, InputHealth } from '../DirectionInputProvider';
import { readRoundFromBuffer } from '../readRound';
import { SampleBuffer } from '../sampleBuffer';
import { defaultThresholds, type Thresholds } from './calibration';
import { createClassifier, type NormalisedPose } from './classifier';
import { DEFAULT_TRACKING, type TrackingConfig } from './config';
import { createOneEuroFilter } from './oneEuro';
import {
  IDENTITY,
  matrixToRotation,
  poseFromRotation,
  type Mat3,
  type MutableMat3,
  type Pose,
} from './pose';

/** One processed video frame. The same object is reused, so read it at once. */
export interface TrackerFrame {
  tMs: number; // capture time
  tracked: boolean;
  /** Camera-relative, unsmoothed. Stale when not tracked, as are the angles below. */
  rotation: MutableMat3;
  /** Smoothed, relative to neutral, after drift correction. */
  yawDeg: number;
  pitchDeg: number;
  ny: number;
  np: number;
  /** The classifier's state; kept across untracked frames. */
  state: DirectionState;
  fps: number;
  latencyMs: number; // from the frame being available to this sample
  /**
   * Eye centres and mouth in 0–1 video coordinates (not mirrored), or `null` when untracked.
   * Only the caught picture uses them, on this device (ARCHITECTURE §3: never sent or logged).
   */
  face: FacePoints | null;
}

/** Points on the unmirrored video frame, 0–1. */
export interface FacePoints {
  eyeA: { x: number; y: number };
  eyeB: { x: number; y: number };
}

type Landmark = { x: number; y: number };
const avg = (a: Landmark | undefined, b: Landmark | undefined) =>
  a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null;
/** Eye corners of the Face Landmarker mesh: 33 and 133 (one eye), 362 and 263 (the other). */
function facePoints(landmarks: readonly Landmark[] | undefined): FacePoints | null {
  if (!landmarks) return null;
  const eyeA = avg(landmarks[33], landmarks[133]);
  const eyeB = avg(landmarks[362], landmarks[263]);
  return eyeA && eyeB ? { eyeA, eyeB } : null;
}

export interface WebcamHeadTracker extends DirectionInputProvider {
  /**
   * Opens the camera and starts tracking, or moves to a reopened stream. Never rejects: a
   * failure is reported through `onHealth`.
   */
  start(): Promise<void>;
  onFrame(cb: (f: TrackerFrame) => void): () => void;
  /** `null` goes back to uncalibrated. Also restarts smoothing, classifier and drift. */
  setNeutral(neutral: Mat3 | null): void;
  getNeutral(): Mat3 | null;
  setThresholds(thresholds: Thresholds): void;
  getThresholds(): Thresholds;
  /** Slow neutral correction. Turn on during `READY` only. */
  setDriftEnabled(enabled: boolean): void;
}

/** How often health is checked, so that a stalled camera is also noticed. */
const HEALTH_CHECK_MS = 250;
const FRAME_TIMES = 256; // more than any camera sends in one fps window

class ModelLoadError extends Error {}

export function createWebcamHeadTracker({
  clock,
  scheduler,
  cfg = DEFAULT_TRACKING,
}: {
  clock: Clock;
  scheduler: Scheduler;
  cfg?: TrackingConfig;
}): WebcamHeadTracker {
  const buffer = new SampleBuffer();
  const sampleListeners = new Set<(s: DirectionSample) => void>();
  const frameListeners = new Set<(f: TrackerFrame) => void>();
  const healthListeners = new Set<(h: InputHealth) => void>();

  const yawFilter = createOneEuroFilter(cfg.oneEuro);
  const pitchFilter = createOneEuroFilter(cfg.oneEuro);
  const classifier = createClassifier(cfg);

  let neutral: Mat3 | null = null;
  let thresholds: Thresholds = defaultThresholds(cfg);
  const yawShare = (deg: number) => deg / (deg >= 0 ? thresholds.right : thresholds.left);
  const pitchShare = (deg: number) => deg / (deg >= 0 ? thresholds.up : thresholds.down);
  let driftEnabled = false;
  let driftYaw = 0;
  let driftPitch = 0;
  let lastTrackedFrameMs: number | null = null; // capture time

  // Reused, so the frame path allocates nothing of its own.
  const pose: Pose = { yawDeg: 0, pitchDeg: 0, rollDeg: 0 };
  const normalisedPose: NormalisedPose = { ny: 0, np: 0 };
  const sample: DirectionSample = { tMs: 0, tracked: false, state: 'NEUTRAL' };
  const frame: TrackerFrame = {
    tMs: 0,
    tracked: false,
    rotation: [...IDENTITY],
    yawDeg: 0,
    pitchDeg: 0,
    ny: 0,
    np: 0,
    state: 'NEUTRAL',
    fps: 0,
    latencyMs: 0,
    face: null,
  };

  const frameTimes = new Float64Array(FRAME_TIMES); // processing times, as a ring
  let frameCount = 0;
  let loopStartMs = 0;
  let faceSeenMs = 0;

  let wanted = false; // between start() and stop()
  let generation = 0; // makes an older, slower start() give up
  let failure: InputFault | null = null;
  let attached: { stream: MediaStream; detach: () => void } | null = null;
  let health: InputHealth = 'NEEDS_CALIBRATION';
  let cancelHealthCheck = () => {};

  const framesInWindow = (now: number) => {
    let count = 0;
    const size = Math.min(frameCount, FRAME_TIMES);
    for (let i = 1; i <= size; i++) {
      if (now - frameTimes[(frameCount - i) % FRAME_TIMES]! > cfg.fpsWindowMs) break;
      count++;
    }
    return count;
  };

  const currentHealth = (now: number): InputHealth => {
    if (failure) return 'ERROR';
    if (!neutral) return 'NEEDS_CALIBRATION';
    if (attached) {
      if (now - faceSeenMs > cfg.noFaceMs) return 'NO_FACE';
      const full = now - loopStartMs >= cfg.fpsWindowMs;
      if (full && framesInWindow(now) < (cfg.minFps * cfg.fpsWindowMs) / 1000) return 'LOW_FPS';
    }
    return 'OK';
  };

  const reportHealth = () => {
    for (const cb of healthListeners) cb(health);
  };

  const updateHealth = () => {
    const next = currentHealth(clock.now());
    if (next === health) return;
    health = next;
    reportHealth();
  };

  const watchHealth = () => {
    updateHealth();
    cancelHealthCheck = scheduler.at(clock.now() + HEALTH_CHECK_MS, watchHealth);
  };

  const resetSignal = () => {
    yawFilter.reset();
    pitchFilter.reset();
    classifier.reset();
    lastTrackedFrameMs = null;
    frame.state = 'NEUTRAL';
  };

  /** Moves the drift offset towards the head, capped in speed and in total. */
  const correctDrift = (yawDeg: number, pitchDeg: number, elapsedMs: number) => {
    const dYaw = yawDeg - driftYaw;
    const dPitch = pitchDeg - driftPitch;
    const distance = Math.hypot(dYaw, dPitch);
    if (distance === 0) return;
    // A long gap must not turn into one large step.
    const maxStep = (cfg.driftMaxDegPerS * Math.min(elapsedMs, cfg.neutralGapMs)) / 1000;
    const share = Math.min(maxStep / distance, 1);
    driftYaw += dYaw * share;
    driftPitch += dPitch * share;
    const total = Math.hypot(driftYaw, driftPitch);
    if (total > cfg.driftMaxDeg) {
      driftYaw *= cfg.driftMaxDeg / total;
      driftPitch *= cfg.driftMaxDeg / total;
    }
  };

  const process = (matrix: ArrayLike<number> | null, tMs: number, availableMs: number) => {
    frame.tMs = tMs;
    frame.tracked = matrix !== null;
    if (matrix) {
      matrixToRotation(matrix, frame.rotation);
      // Before calibration, angles are relative to the camera.
      poseFromRotation(frame.rotation, neutral ?? IDENTITY, pose);
      const yaw = yawFilter.filter(pose.yawDeg, tMs);
      const pitch = pitchFilter.filter(pose.pitchDeg, tMs);
      frame.yawDeg = yaw - driftYaw;
      frame.pitchDeg = pitch - driftPitch;
      frame.ny = yawShare(frame.yawDeg);
      frame.np = pitchShare(frame.pitchDeg);
      normalisedPose.ny = frame.ny;
      normalisedPose.np = frame.np;
      frame.state = classifier.step(normalisedPose);
      if (
        driftEnabled &&
        neutral &&
        lastTrackedFrameMs !== null &&
        Math.abs(frame.ny) < cfg.exit &&
        Math.abs(frame.np) < cfg.exit
      ) {
        correctDrift(yaw, pitch, tMs - lastTrackedFrameMs);
      }
      lastTrackedFrameMs = tMs;
    }

    const now = clock.now();
    if (matrix) faceSeenMs = now;
    frameTimes[frameCount % FRAME_TIMES] = now;
    frameCount++;
    frame.fps = Math.round((framesInWindow(now) * 1000) / cfg.fpsWindowMs);
    frame.latencyMs = now - availableMs;

    sample.tMs = tMs;
    sample.tracked = frame.tracked;
    sample.state = matrix ? frame.state : 'NEUTRAL';
    // Unsmoothed: smoothing lags at the start of a flick.
    sample.ny = matrix ? yawShare(pose.yawDeg - driftYaw) : undefined;
    sample.np = matrix ? pitchShare(pose.pitchDeg - driftPitch) : undefined;
    buffer.push(sample); // before the listeners, as readRound requires
    for (const cb of sampleListeners) cb(sample);
    for (const cb of frameListeners) cb(frame);
    updateHealth();
  };

  const detach = () => {
    attached?.detach();
    attached = null;
  };

  const fail = (reason: InputFault, message: string, error?: unknown) => {
    console.error(message, error ?? '');
    detach();
    const again = failure !== null; // a failed retry: the health stays `ERROR`
    failure = reason;
    updateHealth();
    if (again) reportHealth();
  };

  const attach = async (mine: number) => {
    // The camera is awaited first, so that its problem is the one reported.
    const loading = loadFaceLandmarker();
    loading.catch(() => {}); // awaited below
    const stream = await openCamera();
    const { landmarker } = await loading.catch((error: unknown) => {
      throw new ModelLoadError('Face tracking did not load', { cause: error });
    });
    if (mine !== generation || attached?.stream === stream) return;
    detach();

    // In the document but unseen: some browsers send no frame callbacks otherwise.
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('aria-hidden', 'true');
    video.style.cssText =
      'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    document.body.append(video);
    video.srcObject = stream;

    const track = stream.getVideoTracks()[0];
    const onEnded = () => {
      stopCamera();
      fail('unplugged', 'The camera stopped');
    };
    track?.addEventListener('ended', onEnded);

    let stopLoop = () => {};
    const attachment = {
      stream,
      detach() {
        stopLoop();
        track?.removeEventListener('ended', onEnded);
        video.srcObject = null;
        video.remove();
      },
    };
    attached = attachment;
    failure = null;
    resetSignal();
    frameCount = 0;
    loopStartMs = faceSeenMs = clock.now();

    try {
      await video.play();
    } catch (error) {
      if (attached === attachment) fail('unknown', 'The camera video did not start', error);
      return;
    }
    // A later start() keeps this attachment, so only a detach cancels the loop.
    if (attached !== attachment) return;
    stopLoop = startFrameLoop(video, (captureMs, availableMs) => {
      if (!video.videoWidth) return;
      try {
        const result = detectFrame(landmarker, video, clock.now());
        frame.face = facePoints(result.faceLandmarks[0]);
        process(result.facialTransformationMatrixes[0]?.data ?? null, captureMs, availableMs);
      } catch (error) {
        fail('tracking', 'Face tracking stopped', error);
      }
    });
  };

  const onSample = (cb: (s: DirectionSample) => void) => {
    sampleListeners.add(cb);
    return () => void sampleListeners.delete(cb);
  };

  return {
    id: 'webcam-head',
    capabilities: { roles: ['ATTACKER', 'DEFENDER'], needsCamera: true, needsCalibration: true },
    async start() {
      if (!wanted) {
        wanted = true;
        watchHealth();
      }
      const mine = ++generation;
      try {
        await attach(mine);
      } catch (error) {
        if (mine !== generation) return;
        const reason =
          error instanceof CameraError
            ? error.problem
            : error instanceof ModelLoadError
              ? 'model'
              : 'tracking';
        fail(reason, 'Head tracking did not start', error);
      }
    },
    stop() {
      wanted = false;
      generation++;
      cancelHealthCheck();
      detach(); // the camera itself is closed by the app shell
      failure = null;
      driftEnabled = false;
      resetSignal();
      updateHealth();
    },
    onSample,
    onFrame(cb) {
      frameListeners.add(cb);
      return () => void frameListeners.delete(cb);
    },
    onHealth(cb) {
      healthListeners.add(cb);
      cb(health);
      return () => void healthListeners.delete(cb);
    },
    fault: () => failure ?? 'tracking',
    readRound(w, signal) {
      return readRoundFromBuffer({ buffer, onSample, clock, scheduler }, w, signal);
    },
    setNeutral(value) {
      neutral = value ? [...value] : null;
      driftYaw = driftPitch = 0;
      resetSignal();
      updateHealth();
    },
    getNeutral: () => neutral,
    setThresholds(value) {
      thresholds = { ...value };
    },
    getThresholds: () => thresholds,
    setDriftEnabled(enabled) {
      driftEnabled = enabled;
    },
  };
}
