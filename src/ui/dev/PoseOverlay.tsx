// Dev-only tracker readout (?dev=pose). No calibration: angles are relative to the camera and
// the default thresholds apply. The 3D scene runs beside it, for fps and latency checks.
import { useEffect, useRef, useState } from 'react';
import { performanceClock, timeoutScheduler } from '../../match/clock';
import type { InputHealth } from '../../input/DirectionInputProvider';
import { poseFromRotation } from '../../input/webcam/pose';
import { createWebcamHeadTracker } from '../../input/webcam/WebcamHeadTracker';
import GameCanvas from '../../scene/GameCanvas';
import { directionText } from '../describe';
import { CameraPermissionScreen } from '../screens/CameraPermissionScreen';
import { useCamera } from '../useCamera';

const LATENCY_SAMPLES = 240;
const P95 = 0.95;

function Readout({ stream }: { stream: MediaStream }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const arrowRef = useRef<HTMLParagraphElement>(null);
  const textRef = useRef<HTMLPreElement>(null);
  const [health, setHealth] = useState<InputHealth>('OK');

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    video.play().catch((e: unknown) => console.warn('Video did not start', e));
    const tracker = createWebcamHeadTracker({
      clock: performanceClock,
      scheduler: timeoutScheduler,
    });
    const latencies: number[] = [];
    const offHealth = tracker.onHealth(setHealth);
    const offFrame = tracker.onFrame((f) => {
      latencies.push(f.latencyMs);
      if (latencies.length > LATENCY_SAMPLES) latencies.shift();
      const sorted = [...latencies].sort((a, b) => a - b);
      const p95 = sorted[Math.floor(P95 * (sorted.length - 1))] ?? 0;
      // Written straight to the DOM: no per-frame React state.
      if (arrowRef.current) {
        arrowRef.current.textContent = !f.tracked
          ? 'no face'
          : f.state === 'NEUTRAL'
            ? '• NEUTRAL'
            : directionText(f.state);
      }
      if (textRef.current) {
        const roll = poseFromRotation(f.rotation).rollDeg;
        textRef.current.textContent = [
          `yaw     ${f.yawDeg.toFixed(1)}  (+ should be YOUR right)`,
          `pitch   ${f.pitchDeg.toFixed(1)}  (+ should be up)`,
          `roll    ${roll.toFixed(1)}`,
          `ny, np  ${f.ny.toFixed(2)}, ${f.np.toFixed(2)}`,
          `state   ${f.state}`,
          `fps     ${f.fps}  (2 s average)`,
          `latency ${f.latencyMs.toFixed(0)} ms, p95 ${p95.toFixed(0)} ms`,
        ].join('\n');
      }
    });
    void tracker.start();
    return () => {
      offFrame();
      offHealth();
      tracker.stop();
      video.srcObject = null;
    };
  }, [stream]);

  return (
    <main className="grid min-h-dvh gap-4 bg-cobalt p-4 text-white md:grid-cols-2">
      <div>
        <video ref={videoRef} className="w-full -scale-x-100" muted playsInline />
        <p ref={arrowRef} className="font-display text-5xl" />
        {/* NEEDS_CALIBRATION is expected here. */}
        <p>Health: {health}</p>
        <pre ref={textRef} className="mt-3 text-xl" />
      </div>
      <div className="h-96">
        <GameCanvas face={null} />
      </div>
    </main>
  );
}

export default function PoseOverlay() {
  const { state, cameras, start } = useCamera();
  if (state.step === 'live') return <Readout stream={state.stream} />;
  return (
    <div className="min-h-dvh bg-cobalt text-white">
      <CameraPermissionScreen
        status={state}
        cameras={cameras}
        onStart={(id) => void start(id)}
        onBack={() => window.location.assign(window.location.pathname)}
      />
    </div>
  );
}
