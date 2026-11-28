import { lazy, Suspense, useEffect, useState } from 'react';
import { unlockAudioOnGesture } from '../audio/audioContext';
import type { GameCanvasProps } from '../scene/GameCanvas';
import type { HeadAnimator } from '../scene/headAnimator';
import { bindEndlessAnimation, playVictory } from '../scene/matchAnimation';
import type { DirectionInputProvider } from '../input/DirectionInputProvider';
import { useSessionStore } from '../stores/sessionStore';
import { useSettingsStore } from '../stores/settingsStore';
import { EndlessStartScreen } from '../ui/screens/EndlessStartScreen';
import { MatchScreen } from '../ui/screens/MatchScreen';
import { PracticeScreen } from '../ui/screens/PracticeScreen';
import { ResultsScreen } from '../ui/screens/ResultsScreen';
import { TitleScreen } from '../ui/screens/TitleScreen';
import { loadInput } from './inputMode';

const StylePage = import.meta.env.DEV ? lazy(() => import('../ui/dev/StylePage')) : null;
const AnimPanel = import.meta.env.DEV ? lazy(() => import('../ui/dev/AnimPanel')) : null;
const PoseOverlay = import.meta.env.DEV ? lazy(() => import('../ui/dev/PoseOverlay')) : null;
// Loaded later, so the title screen does not wait for three.js.
const GameCanvas = lazy(() => import('../scene/GameCanvas'));
// Their modules pull in three.js or the camera code.
const FaceCaptureScreen = lazy(() =>
  import('../ui/screens/FaceCaptureScreen').then((m) => ({ default: m.FaceCaptureScreen })),
);

const drive = {
  match: (animator: HeadAnimator) => bindEndlessAnimation(animator),
  results: (animator: HeadAnimator) => playVictory(animator),
};

function Scene({ className = 'h-72', ...props }: GameCanvasProps & { className?: string }) {
  return (
    <div className={`w-full overflow-hidden rounded-panel ${className}`} aria-hidden="true">
      <Suspense fallback={null}>
        <GameCanvas {...props} />
      </Suspense>
    </div>
  );
}

/** `input` is `undefined` while loading. Also installs the keyboard-mode stand-in face. */
function useInput() {
  const [input, setInput] = useState<DirectionInputProvider | null | undefined>(undefined);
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
        setInput(loaded.input);
      },
      (error: unknown) => {
        console.error('Input failed to load', error);
        if (live) setInput(null);
      },
    );
    return () => {
      live = false;
    };
  }, []);
  return input;
}

function Screens() {
  const screen = useSessionStore((s) => s.screen);
  const face = useSessionStore((s) => s.ownFace);
  const input = useInput();
  const start = <EndlessStartScreen input={input} />;

  switch (screen) {
    case 'title':
      return <TitleScreen scene={<Scene face={face} />} />;
    case 'endlessStart':
      return start;
    case 'faceCapture':
      return (
        <Suspense fallback={null}>
          <FaceCaptureScreen preview={(captured) => <Scene face={captured} />} />
        </Suspense>
      );
    case 'practice':
      return input ? <PracticeScreen input={input} /> : start;
    case 'match':
      // In Endless the AI's helmet wears the player's own face.
      return input ? (
        <MatchScreen input={input} scene={<Scene face={face} drive={drive.match} />} />
      ) : (
        start
      );
    case 'results':
      return <ResultsScreen scene={<Scene face={face} drive={drive.results} />} />;
  }
}

function MuteButton() {
  const mute = useSettingsStore((s) => s.mute);
  const setMute = useSettingsStore((s) => s.setMute);
  return (
    <button
      type="button"
      className="absolute right-3 bottom-3 min-h-12 rounded-pill border-2 border-white px-4"
      aria-pressed={mute}
      onClick={() => setMute(!mute)}
    >
      {mute ? '🔇 Sound off' : '🔊 Sound on'}
    </button>
  );
}

function AnimPage({ Panel }: { Panel: NonNullable<typeof AnimPanel> }) {
  useInput(); // loads the stand-in face in keyboard mode
  return <Panel face={useSessionStore((st) => st.ownFace)} />;
}

export function App() {
  useEffect(() => unlockAudioOnGesture(), []);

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
    <div className="relative min-h-dvh bg-cobalt pb-20 font-body font-bold text-white">
      <Screens />
      <MuteButton />
    </div>
  );
}
