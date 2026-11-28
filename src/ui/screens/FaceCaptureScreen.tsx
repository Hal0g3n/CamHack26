import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CaptureRejected, createCameraFaceSource } from '../../face/cameraFaceSource';
import type { FaceAsset } from '../../face/FaceSource';
import { DEFAULT_TRACKING } from '../../input/webcam/config';
import { useSessionStore } from '../../stores/sessionStore';
import type { LoadedFaceLandmarker } from '../../vision/faceLandmarker';
import { startFrameLoop } from '../../vision/frameLoop';
import { GlossButton } from '../kit/GlossButton';
import { Page } from '../kit/Page';
import { Panel } from '../kit/Panel';
import { Reticle } from '../kit/Reticle';
import { useCamera } from '../useCamera';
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
          className="w-full -scale-x-100 rounded-panel border-4 border-ink"
          muted
          playsInline
        />
        <Reticle aligned={hint === null} />
        {count !== null && (
          <p className="display-outline absolute inset-0 flex items-center justify-center font-display text-9xl">
            {count}
          </p>
        )}
      </div>
      <Panel className="w-full">
        <p role="status">{hint ?? 'Hold it there!'}</p>
      </Panel>
      {error && <p role="alert">{error}</p>}
      <GlossButton
        disabled={hint !== null || count !== null}
        onClick={() => {
          setError(null);
          setCount(3);
        }}
      >
        Take photo
      </GlossButton>
    </>
  );
}

export function FaceCaptureScreen({
  preview,
  onDone,
  onBack,
}: {
  preview: (face: FaceAsset) => ReactNode;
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
          {preview(captured)}
          {captured.offCentre && (
            <p role="status">Your face looks turned a little. A retake may look better.</p>
          )}
          <GlossButton
            autoFocus
            onClick={() => {
              unsaved.current = null; // the session store owns it now
              setOwnFace(captured);
              onDone();
            }}
          >
            Use this face
          </GlossButton>
          <GlossButton variant="primary" onClick={() => hold.current(null)}>
            Retake
          </GlossButton>
        </>
      ) : (
        <Viewfinder stream={state.stream} loaded={state.loaded} onCapture={onCapture} />
      )}
      <GlossButton variant="plain" size="sm" onClick={onBack}>
        Back
      </GlossButton>
    </Page>
  );
}
