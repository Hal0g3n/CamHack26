import { lazy, Suspense, useEffect, useState } from 'react';
import { unlockAudioOnGesture } from '../audio/audioContext';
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
// Loaded later, so the title screen does not wait for three.js.
const PlaceholderCube = lazy(() => import('../scene/PlaceholderCube'));

/** `undefined` while loading; `null` when this build has no input. */
function useInput() {
  const [input, setInput] = useState<DirectionInputProvider | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    loadInput().then(
      (loaded) => live && setInput(loaded),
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
  const input = useInput();
  const placeholder = (
    <div className="h-48 w-full" aria-hidden="true">
      <Suspense fallback={null}>
        <PlaceholderCube />
      </Suspense>
    </div>
  );

  switch (screen) {
    case 'title':
      return <TitleScreen placeholder={placeholder} />;
    case 'endlessStart':
      return <EndlessStartScreen input={input} />;
    case 'practice':
      return input ? <PracticeScreen input={input} /> : <EndlessStartScreen input={input} />;
    case 'match':
      return input ? (
        <MatchScreen input={input} placeholder={placeholder} />
      ) : (
        <EndlessStartScreen input={input} />
      );
    case 'results':
      return <ResultsScreen />;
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

export function App() {
  useEffect(() => unlockAudioOnGesture(), []);

  if (StylePage && new URLSearchParams(window.location.search).get('dev') === 'style') {
    return (
      <Suspense fallback={null}>
        <StylePage />
      </Suspense>
    );
  }

  return (
    <div className="relative min-h-dvh bg-cobalt pb-20 font-body font-bold text-white">
      <Screens />
      <MuteButton />
    </div>
  );
}
