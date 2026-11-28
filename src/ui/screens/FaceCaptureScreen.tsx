import { useEffect, useRef, useState } from 'react';
import { CaptureRejected, createCameraFaceSource } from '../../face/cameraFaceSource';
import type { FaceAsset } from '../../face/FaceSource';
import { DEFAULT_TRACKING } from '../../input/webcam/config';
import { useSessionStore } from '../../stores/sessionStore';
import type { LoadedFaceLandmarker } from '../../vision/faceLandmarker';
import { startFrameLoop } from '../../vision/frameLoop';
import { Button } from '../kit/Button';
import { Page } from '../kit/Page';
import { Panel } from '../kit/Panel';
import { Reticle } from '../kit/Reticle';
import { useCamera } from '../useCamera';
import { FacePhoto } from '../kit/FacePhoto';
import { CameraPermissionScreen } from './CameraPermissionScreen';

type Captured = FaceAsset & { offCentre: boolean };

function Viewfinder({
  stream,
  loaded,
  onCapture,
}: {
  stream: MediaStream;
  loaded: LoadedFaceLandmarker;
  onCapture: (face: Captured) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const snapRef = useRef<() => Promise<Captured>>(null);
  const [hint, setHint] = useState<string | null>('Starting the camera…');
  const [count, setCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    video.play().catch((e: unknown) => console.warn('Video did not start', e));
    const source = createCameraFaceSource(video, loaded);
    snapRef.current = () => source.capture();
    // React re-renders only when the hint text changes.
    const stop = startFrameLoop(video, () => {
      try {
        setHint(source.checkFrame(performance.now()));
      } catch (e) {
        console.error('Face check failed', e);
        setHint('Face tracking stopped. Go back and try again.');
      }
    });
    return () => {
      stop();
      snapRef.current = null;
      video.srcObject = null;
    };
  }, [stream, loaded]);

  useEffect(() => {
    if (count === null) return;
    const id = setTimeout(() => {
      if (count > 1) {
        setCount(count - 1);
        return;
      }
      setCount(null);
      snapRef.current?.().then(onCapture, (e: unknown) => {
        if (!(e instanceof CaptureRejected)) console.error('Capture failed', e);
        setError(e instanceof CaptureRejected ? e.message : 'The capture failed. Try again.');
      });
    }, DEFAULT_TRACKING.captureCountMs);
    return () => clearTimeout(id);
  }, [count, onCapture]);

  return (
    <>
      <div className="relative w-full">
        {/* Only the preview is mirrored. The captured texture is not. */}
        <video
          ref={videoRef}
          className="w-full -scale-x-100 rounded-2xl border-4 border-ink shadow-hard"
          muted
          playsInline
        />
        <Reticle aligned={hint === null} />
        {count !== null && (
          <p className="absolute inset-0 flex items-center justify-center font-display text-9xl text-white [text-shadow:6px_6px_0_var(--color-ink)]">
            {count}
          </p>
        )}
      </div>
      <Panel className="w-full">
        <p role="status">{hint ?? 'Hold it there!'}</p>
      </Panel>
      {error && <p role="alert">{error}</p>}
      <Button
        disabled={hint !== null || count !== null}
        onClick={() => {
          setError(null);
          setCount(3);
        }}
      >
        Take photo
      </Button>
    </>
  );
}

export function FaceCaptureScreen({
  onDone,
  onBack,
}: {
  onDone: () => void;
  onBack: () => void;
}) {
  const setOwnFace = useSessionStore((s) => s.setOwnFace);
  const { state, cameras, start } = useCamera();
  const [captured, setCaptured] = useState<Captured | null>(null);
  const unsaved = useRef<Captured | null>(null);

  // A photo that was never accepted is disposed on retake or on leaving.
  const hold = useRef((face: Captured | null) => {
    unsaved.current?.dispose();
    unsaved.current = face;
    setCaptured(face);
  });
  const [onCapture] = useState(() => (face: Captured) => hold.current(face));
  useEffect(
    () => () => {
      unsaved.current?.dispose();
      unsaved.current = null;
    },
    [],
  );

  if (state.step !== 'live') {
    return (
      <CameraPermissionScreen
        status={state}
        cameras={cameras}
        onStart={(id) => void start(id)}
        onBack={onBack}
      />
    );
  }

  return (
    <Page title="Your face">
      {captured ? (
        <>
          <FacePhoto face={captured} className="h-40 w-40" />
          {captured.offCentre && (
            <p role="status">Your face looks turned a little. A retake may look better.</p>
          )}
          <Button
            autoFocus
            onClick={() => {
              unsaved.current = null; // the session store owns it now
              setOwnFace(captured);
              onDone();
            }}
          >
            Use this face
          </Button>
          <Button variant="plain" onClick={() => hold.current(null)}>
            Retake
          </Button>
        </>
      ) : (
        <Viewfinder stream={state.stream} loaded={state.loaded} onCapture={onCapture} />
      )}
      <Button variant="plain" size="sm" onClick={onBack}>
        Back
      </Button>
    </Page>
  );
}
