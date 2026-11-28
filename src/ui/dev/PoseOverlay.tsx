// Dev-only pose readout (?dev=pose). Angles are relative to the camera, not to a calibration.
import { useEffect, useRef } from 'react';
import { matrixToRotation, poseFromRotation } from '../../input/webcam/pose';
import { detectFrame, type LoadedFaceLandmarker } from '../../vision/faceLandmarker';
import { startFrameLoop } from '../../vision/frameLoop';
import { CameraPermissionScreen } from '../screens/CameraPermissionScreen';
import { useCamera } from '../useCamera';

const FPS_WINDOW_MS = 1000;

function Readout({ stream, loaded }: { stream: MediaStream; loaded: LoadedFaceLandmarker }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const textRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    video.play().catch((e: unknown) => console.warn('Video did not start', e));
    const times: number[] = [];
    const stop = startFrameLoop(video, () => {
      if (!video.videoWidth) return;
      const now = performance.now();
      const result = detectFrame(loaded.landmarker, video, now);
      times.push(now);
      while (now - (times[0] ?? now) > FPS_WINDOW_MS) times.shift();
      const matrix = result.facialTransformationMatrixes[0];
      let angles = 'no face';
      if (matrix) {
        const pose = poseFromRotation(matrixToRotation(matrix.data));
        angles = `yaw   ${pose.yawDeg.toFixed(1)}  (+ should be YOUR right)\npitch ${pose.pitchDeg.toFixed(1)}  (+ should be up)\nroll  ${pose.rollDeg.toFixed(1)}`;
      }
      // Written straight to the DOM: no per-frame React state.
      if (textRef.current) textRef.current.textContent = `${angles}\nfps   ${times.length}`;
    });
    return () => {
      stop();
      video.srcObject = null;
    };
  }, [stream, loaded]);

  return (
    <main className="min-h-dvh bg-cobalt p-4 text-white">
      <video ref={videoRef} className="w-full max-w-xl -scale-x-100" muted playsInline />
      <pre ref={textRef} className="mt-3 text-2xl" />
    </main>
  );
}

export default function PoseOverlay() {
  const { state, cameras, start } = useCamera();
  if (state.step === 'live') return <Readout stream={state.stream} loaded={state.loaded} />;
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
