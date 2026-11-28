import { lazy, Suspense, useEffect, useState } from 'react';
import { unlockAudioOnGesture } from '../audio/audioContext';
import { bindGameSounds } from '../audio/gameSounds';
import type { GameCanvasProps } from '../scene/GameCanvas';
import { bindEndlessAnimation, playVictory } from '../scene/matchAnimation';
import { ArBackdrop } from '../scene/ArBackdrop';
import { useReducedMotion } from '../scene/useReducedMotion';
import { useMatchStore } from '../stores/matchStore';
import { useSessionStore } from '../stores/sessionStore';
import { useSettingsStore } from '../stores/settingsStore';
import { EndlessStartScreen } from '../ui/screens/EndlessStartScreen';
import { LiveRegion } from '../ui/kit/LiveRegion';
import { MuteButton } from '../ui/kit/MuteButton';
import { SettingsScreen } from '../ui/screens/SettingsScreen';
import { MatchScreen } from '../ui/screens/MatchScreen';
import { PracticeScreen } from '../ui/screens/PracticeScreen';
import { ResultsScreen } from '../ui/screens/ResultsScreen';
import { TitleScreen } from '../ui/screens/TitleScreen';
import { stopCamera } from '../vision/camera';
import { loadInput, type LoadedInput } from './inputMode';

const StylePage = import.meta.env.DEV ? lazy(() => import('../ui/dev/StylePage')) : null;
const AnimPanel = import.meta.env.DEV ? lazy(() => import('../ui/dev/AnimPanel')) : null;
const PoseOverlay = import.meta.env.DEV ? lazy(() => import('../ui/dev/PoseOverlay')) : null;
// Loaded later, so the title screen does not wait for three.js.
const GameCanvas = lazy(() => import('../scene/GameCanvas'));
// Their modules pull in three.js or the camera code.
const FaceCaptureScreen = lazy(() =>
  import('../ui/screens/FaceCaptureScreen').then((m) => ({ default: m.FaceCaptureScreen })),
);
const CalibrationScreen = lazy(() =>
  import('../ui/screens/CalibrationScreen').then((m) => ({ default: m.CalibrationScreen })),
);

const drive = {
  match: bindEndlessAnimation,
  results: playVictory,
};

function Scene({ className = 'h-72', ...props }: GameCanvasProps & { className?: string }) {
  return (
    <div
      className={`relative w-full overflow-hidden rounded-panel ${className}`}
      aria-hidden="true"
    >
      <Suspense fallback={null}>
        <GameCanvas {...props} />
      </Suspense>
    </div>
  );
}

/** `undefined` while loading, `null` if it failed. Also installs the keyboard stand-in face. */
function useInput() {
  const [state, setState] = useState<LoadedInput | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    loadInput().then(
      (loaded) => {
        if (!live) {
          loaded.face?.dispose();
          return;
        }
        // Never replaces a face the player captured.
        if (loaded.face && !useSessionStore.getState().ownFace) {
          useSessionStore.getState().setOwnFace(loaded.face);
        }
        setState(loaded);
      },
      (error: unknown) => {
        console.error('Input failed to load', error);
        if (live) setState(null);
      },
    );
    return () => {
      live = false;
    };
  }, []);
  return state;
}

/** Calibration as its own screen: unlike in a match, leaving it stops the tracker. */
function CalibrationRoute({ tracker }: { tracker: NonNullable<LoadedInput['tracker']> }) {
  const goTo = useSessionStore((s) => s.goTo);
  const [done] = useState(() => () => goTo('practice'));
  useEffect(() => () => tracker.stop(), [tracker]);
  return (
    <Suspense fallback={null}>
      <CalibrationScreen
        tracker={tracker}
        onDone={done}
        onBack={() => goTo(useSessionStore.getState().calibrated ? 'endlessStart' : 'title')}
      />
    </Suspense>
  );
}

function Screens() {
  const screen = useSessionStore((s) => s.screen);
  const face = useSessionStore((s) => s.ownFace);
  const calibrated = useSessionStore((s) => s.calibrated);
  const goTo = useSessionStore((s) => s.goTo);
  const newBest = useMatchStore((s) => s.newBest);
  const arBackdrop = useSettingsStore((s) => s.arBackdrop);
  const loaded = useInput();
  const input = loaded === undefined ? undefined : (loaded?.input ?? null);
  const tracker = loaded?.tracker ?? null;
  /** The webcam setup has a face photo and a calibration; the keyboard needs neither. */
  const setUp = !tracker || (face !== null && calibrated);

  // First-time setup: face photo, then calibration. Finished steps are skipped.
  const enterEndless = () => {
    if (setUp) goTo('endlessStart');
    else goTo(face ? 'calibration' : 'faceCapture');
  };
  // The camera stays open between the screens that use it.
  useEffect(() => {
    if (screen === 'title' || screen === 'results') stopCamera();
  }, [screen]);

  const start = <EndlessStartScreen input={input} />;

  switch (screen) {
    case 'title':
      return (
        <TitleScreen
          scene={<Scene face={face} />}
          onEndless={input === undefined ? undefined : enterEndless}
          onSettings={() => goTo('settings')}
        />
      );
    case 'settings':
      return <SettingsScreen />;
    case 'endlessStart':
      return start;
    case 'faceCapture':
      return (
        <Suspense fallback={null}>
          <FaceCaptureScreen
            preview={(captured) => <Scene face={captured} />}
            onDone={() => goTo(tracker && !calibrated ? 'calibration' : 'endlessStart')}
            onBack={() => goTo(setUp ? 'endlessStart' : 'title')}
          />
        </Suspense>
      );
    case 'practice':
      return input ? <PracticeScreen input={input} /> : start;
    case 'calibration':
      return tracker ? <CalibrationRoute tracker={tracker} /> : start;
    case 'match':
      // In Endless the AI's helmet wears the player's own face.
      return input ? (
        <MatchScreen
          input={input}
          tracker={tracker}
          scene={
            <Scene
              className="h-full"
              face={face}
              drive={drive.match}
              backdrop={arBackdrop && tracker ? <ArBackdrop input={input} /> : undefined}
            />
          }
          recalibration={
            tracker
              ? (props) => (
                  <Suspense fallback={null}>
                    <CalibrationScreen tracker={tracker} {...props} />
                  </Suspense>
                )
              : undefined
          }
        />
      ) : (
        start
      );
    case 'results':
      return (
        <ResultsScreen scene={<Scene face={face} drive={drive.results} confetti={newBest} />} />
      );
  }
}

function AnimPage({ Panel }: { Panel: NonNullable<typeof AnimPanel> }) {
  useInput(); // loads the stand-in face in keyboard mode
  return <Panel face={useSessionStore((st) => st.ownFace)} />;
}

export function App() {
  useEffect(() => unlockAudioOnGesture(), []);
  useEffect(() => bindGameSounds(), []);
  const reducedMotion = useReducedMotion();

  if (import.meta.env.DEV) {
    const page = new URLSearchParams(window.location.search).get('dev');
    if (page === 'style' || page === 'anim' || page === 'pose') {
      return (
        <Suspense fallback={null}>
          {page === 'style' && StylePage && <StylePage />}
          {page === 'anim' && AnimPanel && <AnimPage Panel={AnimPanel} />}
          {page === 'pose' && PoseOverlay && <PoseOverlay />}
        </Suspense>
      );
    }
  }

  return (
    <div
      className="relative min-h-dvh bg-cobalt font-body font-bold text-white"
      data-reduced-motion={reducedMotion}
    >
      <Screens />
      <MuteButton />
      <LiveRegion />
    </div>
  );
}
