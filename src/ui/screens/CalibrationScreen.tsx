// Calibration steps 1–5 (ARCHITECTURE §5.4). Practice, step 6, is its own screen.
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createCameraFaceSource } from '../../face/cameraFaceSource';
import { DIRECTIONS, type Direction } from '../../engine';
import {
  SIDE_OF,
  clampRange,
  computeThresholds,
  createHoldStill,
  createNeutralHold,
  createTurnCapture,
  defaultThresholds,
  isPeakBigEnough,
  type Thresholds,
} from '../../input/webcam/calibration';
import { DEFAULT_TRACKING } from '../../input/webcam/config';
import type { TrackerFrame, WebcamHeadTracker } from '../../input/webcam/WebcamHeadTracker';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import type { LoadedFaceLandmarker } from '../../vision/faceLandmarker';
import { startFrameLoop } from '../../vision/frameLoop';
import { directionText } from '../describe';
import { HealthNotice } from '../HealthNotice';
import { Button } from '../kit/Button';
import { DirectionArrow } from '../kit/DirectionArrow';
import { Page } from '../kit/Page';
import { Panel } from '../kit/Panel';
import { setDirectionArrow } from '../kit/setDirectionArrow';
import { Reticle } from '../kit/Reticle';
import { useCamera } from '../useCamera';
import { useFocusOnMount } from '../useFocusOnMount';
import { CameraPermissionScreen } from './CameraPermissionScreen';

const cfg = DEFAULT_TRACKING;
const TURN_ORDER: readonly Direction[] = ['LEFT', 'RIGHT', 'UP', 'DOWN'];

type Step = 'framing' | 'neutral' | 'turns' | 'test';

const angleTowards = (direction: Direction, { yawDeg, pitchDeg }: TrackerFrame) =>
  ({ LEFT: -yawDeg, RIGHT: yawDeg, UP: pitchDeg, DOWN: -pitchDeg })[direction];

/** The detected direction, written straight to the DOM. */
function LiveArrow({ tracker }: { tracker: WebcamHeadTracker }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(
    () =>
      tracker.onFrame((f) => {
        if (!ref.current) return;
        setDirectionArrow(ref.current, f.tracked ? f.state : null, f.tracked ? f.state : 'No face');
      }),
    [tracker],
  );
  return (
    <p>
      <span className="sr-only">Detected: </span>
      <DirectionArrow ref={ref} direction={null} label="…" />
    </p>
  );
}

function StepCard({ title, children }: { title: ReactNode; children?: ReactNode }) {
  // A new step takes the focus, as the button that led to it is gone.
  const ref = useFocusOnMount<HTMLDivElement>();
  return (
    <Panel ref={ref} tabIndex={-1} className="flex w-full flex-col items-center gap-2">
      <p className="font-display text-2xl">{title}</p>
      {children}
    </Panel>
  );
}

function FramingStep({
  videoRef,
  loaded,
  onHint,
  onNext,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  loaded: LoadedFaceLandmarker;
  onHint: (aligned: boolean) => void;
  onNext: () => void;
}) {
  const [hint, setHint] = useState<string | null>('Starting the camera…');

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const source = createCameraFaceSource(video, loaded);
    // React re-renders only when the hint text changes.
    return startFrameLoop(video, () => {
      try {
        const next = source.checkFraming(performance.now());
        setHint(next);
        onHint(next === null);
      } catch (e) {
        console.error('Face check failed', e);
        setHint('Face tracking stopped. Go back and try again.');
      }
    });
  }, [videoRef, loaded, onHint]);

  return (
    <>
      <StepCard title="1 · Get in the frame">
        <p role="status">{hint ?? 'Looking good!'}</p>
      </StepCard>
      <Button disabled={hint !== null} onClick={onNext}>
        Next
      </Button>
    </>
  );
}

function NeutralStep({ tracker, onDone }: { tracker: WebcamHeadTracker; onDone: () => void }) {
  const progressRef = useRef<HTMLProgressElement>(null);
  const [unsteady, setUnsteady] = useState(false);

  useEffect(() => {
    const hold = createNeutralHold(cfg);
    const off = tracker.onFrame((f) => {
      const result = hold.step(f);
      if (result.kind === 'DONE') {
        off();
        tracker.setNeutral(result.neutral);
        onDone();
        return;
      }
      if (result.kind === 'UNSTEADY') setUnsteady(true);
      if (progressRef.current) {
        progressRef.current.value = result.kind === 'HOLDING' ? result.progress : 0;
      }
    });
    return off;
  }, [tracker, onDone]);

  return (
    <>
      <StepCard title="2 · Look at the screen and hold still">
        <progress ref={progressRef} max={1} value={0} aria-label="Holding still" />
        <p role="status">{unsteady ? 'You moved. Hold still and try again.' : ''}</p>
      </StepCard>
    </>
  );
}

function TurnsStep({
  tracker,
  onDone,
}: {
  tracker: WebcamHeadTracker;
  onDone: (peaks: Thresholds) => void;
}) {
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(0); // a new attempt restarts the same direction
  const [tooSmall, setTooSmall] = useState(false);
  const peaks = useRef<Thresholds>(defaultThresholds(cfg));
  const forceRef = useRef(() => {});
  const direction = TURN_ORDER[index] ?? 'DOWN';

  useEffect(() => {
    const turn = createTurnCapture(cfg);
    const finish = (peakDeg: number) => {
      off();
      forceRef.current = () => {};
      const side = SIDE_OF[direction];
      if (!isPeakBigEnough(side, peakDeg, cfg)) {
        setTooSmall(true);
        setAttempt((n) => n + 1);
        return;
      }
      peaks.current = { ...peaks.current, [side]: peakDeg };
      setTooSmall(false);
      if (index + 1 < TURN_ORDER.length) setIndex(index + 1);
      else onDone(peaks.current);
    };
    const off = tracker.onFrame((f) => {
      if (!f.tracked) return;
      const { done, peakDeg } = turn.step(angleTowards(direction, f));
      if (done) finish(peakDeg);
    });
    forceRef.current = () => finish(turn.peakDeg());
    return off;
  }, [tracker, direction, index, attempt, onDone]);

  return (
    <>
      <StepCard
        title={`3 · Turn ${directionText(direction)}, then come back (${index + 1} of ${TURN_ORDER.length})`}
      >
        <DirectionArrow direction={direction} />
        <p>Turn as far as is comfortable.</p>
        <p role="status">
          {tooSmall
            ? 'That turn was too small. Turn a little further. If that is hard, raise or lower your camera.'
            : ''}
        </p>
      </StepCard>
      <LiveArrow tracker={tracker} />
      <Button onClick={() => forceRef.current()}>Done turning</Button>
    </>
  );
}

const SLIDER_LABELS: Record<Direction, string> = {
  UP: 'Up',
  DOWN: 'Down',
  LEFT: 'Left',
  RIGHT: 'Right',
};

function TestStep({
  tracker,
  onPass,
  onFull,
}: {
  tracker: WebcamHeadTracker;
  onPass: () => void;
  onFull: () => void;
}) {
  const [thresholds, setThresholds] = useState(() => tracker.getThresholds());
  const [hits, setHits] = useState(0);
  const [round, setRound] = useState(0); // retuning restarts the test
  const progressRef = useRef<HTMLProgressElement>(null);
  const target = TURN_ORDER[hits];

  useEffect(() => {
    if (!target) return;
    const off = tracker.onFrame((f) => {
      if (f.tracked && f.state === target) {
        off();
        setHits((n) => n + 1);
      }
    });
    return off;
  }, [tracker, target, round]);

  useEffect(() => {
    if (target) return;
    const hold = createHoldStill(cfg);
    const off = tracker.onFrame((f) => {
      const progress = hold.step(f);
      if (progressRef.current) progressRef.current.value = progress;
      if (progress >= 1) {
        off();
        onPass();
      }
    });
    return off;
  }, [tracker, target, round, onPass]);

  const retune = (direction: Direction, degrees: number) => {
    const next = { ...thresholds, [SIDE_OF[direction]]: degrees };
    tracker.setThresholds(next);
    setThresholds(next);
    setHits(0);
    setRound((n) => n + 1);
  };

  return (
    <>
      <StepCard title="4 · Test it">
        <p role="status" className="font-display text-xl">
          {target ? `Turn ${directionText(target)}` : 'Now face front and hold still'}
        </p>
        {target && <DirectionArrow direction={target} />}
        <p>
          {hits} of {TURN_ORDER.length} directions
        </p>
        {!target && <progress ref={progressRef} max={1} value={0} aria-label="Holding still" />}
      </StepCard>
      <LiveArrow tracker={tracker} />
      <fieldset className="flex w-full flex-col gap-1 dl-card p-3">
        <legend>
          Retune if a direction is hard to hit (lower) or fires by itself (higher). This restarts
          the test.
        </legend>
        {DIRECTIONS.map((direction) => {
          const side = SIDE_OF[direction];
          const [min, max] = clampRange(side, cfg);
          return (
            <label key={side} className="flex items-center gap-2">
              <span className="w-16 text-left">{SLIDER_LABELS[direction]}</span>
              <input
                type="range"
                className="grow"
                min={min}
                max={max}
                step={0.5}
                value={thresholds[side]}
                onChange={(e) => retune(direction, Number(e.target.value))}
              />
              <span className="w-14 text-right">{thresholds[side].toFixed(1)}°</span>
            </label>
          );
        })}
      </fieldset>
      <Button onClick={onFull}>Full recalibration</Button>
    </>
  );
}

function Steps({
  tracker,
  stream,
  loaded,
  onDone,
  onBack,
  backLabel,
  full,
}: {
  tracker: WebcamHeadTracker;
  stream: MediaStream;
  loaded: LoadedFaceLandmarker;
  onDone: () => void;
  onBack: () => void;
  backLabel: string;
  full: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [step, setStep] = useState<Step>('framing');
  // Without saved thresholds, or when asked, every step runs. Otherwise only neutral is confirmed.
  const [fullRun] = useState(() => full || useSettingsStore.getState().calibration === null);
  const [aligned, setAligned] = useState(false);
  const passed = useRef(false);

  // The preview. Only it is mirrored.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    video.play().catch((e: unknown) => console.warn('Video did not start', e));
    return () => {
      video.srcObject = null;
    };
  }, [stream]);

  // Leaving before a pass puts the earlier calibration back.
  useEffect(() => {
    const neutral = tracker.getNeutral();
    const thresholds = tracker.getThresholds();
    tracker.setThresholds(useSettingsStore.getState().calibration ?? thresholds);
    passed.current = false;
    void tracker.start();
    return () => {
      if (passed.current) return;
      tracker.setNeutral(neutral);
      tracker.setThresholds(thresholds);
    };
  }, [tracker, stream]);

  const [handlers] = useState(() => ({
    framed: () => setStep('neutral'),
    turned: (peaks: Thresholds) => {
      tracker.setThresholds(computeThresholds(peaks, cfg));
      setStep('test');
    },
    passed: () => {
      passed.current = true;
      useSettingsStore.getState().setCalibration(tracker.getThresholds());
      useSessionStore.getState().setCalibrated();
      onDone();
    },
    centred: () => {
      passed.current = true;
      useSessionStore.getState().setCalibrated();
      onDone();
    },
  }));
  const neutralDone = useCallback(
    () => (fullRun ? setStep('turns') : handlers.centred()),
    [fullRun, handlers],
  );

  return (
    <Page title={fullRun ? 'Calibration' : 'Centre your face'}>
      <div className="relative w-full max-w-sm">
        <video
          ref={videoRef}
          className="w-full -scale-x-100 rounded-2xl border-4 border-ink shadow-hard"
          muted
          playsInline
        />
        {step === 'framing' && <Reticle aligned={aligned} />}
      </div>
      <HealthNotice input={tracker} hideNeedsCalibration />
      {step === 'framing' && (
        <FramingStep
          videoRef={videoRef}
          loaded={loaded}
          onHint={setAligned}
          onNext={handlers.framed}
        />
      )}
      {step === 'neutral' && <NeutralStep tracker={tracker} onDone={neutralDone} />}
      {step === 'turns' && <TurnsStep tracker={tracker} onDone={handlers.turned} />}
      {step === 'test' && (
        <TestStep tracker={tracker} onPass={handlers.passed} onFull={() => setStep('turns')} />
      )}
      <Button variant="plain" size="sm" onClick={onBack}>
        {backLabel}
      </Button>
    </Page>
  );
}

/**
 * Used as its own screen and over a paused match. It starts the tracker but never stops it:
 * the screen that owns the tracker does that. `onDone` must be a stable function.
 *
 * With saved thresholds it only centres the face (framing and neutral). It runs every step when
 * nothing is saved yet, or when `full` (Options → "Recalibrate my head").
 */
export function CalibrationScreen({
  tracker,
  onDone,
  onBack,
  backLabel = 'Back',
  full = false,
}: {
  tracker: WebcamHeadTracker;
  onDone: () => void;
  onBack: () => void;
  backLabel?: string;
  full?: boolean;
}) {
  const { state, cameras, start } = useCamera();
  if (state.step !== 'live') {
    return (
      <CameraPermissionScreen
        title={full || useSettingsStore.getState().calibration === null ? 'Calibration' : 'Centre your face'}
        reason="We use your camera to read which way you turn your head."
        status={state}
        cameras={cameras}
        onStart={(id) => void start(id)}
        onBack={onBack}
      />
    );
  }
  return (
    <Steps
      key={state.stream.id}
      tracker={tracker}
      stream={state.stream}
      loaded={state.loaded}
      onDone={onDone}
      onBack={onBack}
      backLabel={backLabel}
      full={full}
    />
  );
}
