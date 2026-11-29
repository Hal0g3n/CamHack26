import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { unlockAudioOnGesture } from '../audio/audioContext';
import { bindGameSounds } from '../audio/gameSounds';
import { bindMusic } from '../audio/music';
import { circularPhotoUrl } from '../face/compose';
import { faceFromDataUrl } from '../face/fromDataUrl';
import { upgradeSquarePhotos } from '../face/upgradeSquarePhotos';
import { stepQualityDown } from '../ui/quality';
import { useReducedMotion } from '../ui/useReducedMotion';
import { useOnlineStore } from '../stores/onlineStore';
import { currentProfile, moveOldShamePictures, useProfileStore } from '../stores/profileStore';
import { useSessionStore, type Screen } from '../stores/sessionStore';
import { FloatingHeads } from '../ui/dl/FloatingHeads';
import { Legend } from '../ui/dl/Legend';
import { AboutScreen } from '../ui/screens/AboutScreen';
import { LiveRegion } from '../ui/kit/LiveRegion';
import { MuteButton } from '../ui/kit/MuteButton';
import { BootScreen } from '../ui/screens/BootScreen';
import { HomeScreen, type TrackingStatus } from '../ui/screens/HomeScreen';
import { MatchScreen } from '../ui/screens/MatchScreen';
import { NewPlayerScreen } from '../ui/screens/NewPlayerScreen';
import { OptionsScreen } from '../ui/screens/OptionsScreen';
import { PlayersScreen } from '../ui/screens/PlayersScreen';
import { PracticeScreen } from '../ui/screens/PracticeScreen';
import { ResultsScreen } from '../ui/screens/ResultsScreen';
import { ScoresScreen } from '../ui/screens/ScoresScreen';
import { ShameScreen } from '../ui/screens/ShameScreen';
import { SettingsScreen } from '../ui/screens/SettingsScreen';
import { SoloMenu } from '../ui/screens/SoloMenu';
import { stopCamera } from '../vision/camera';
import { loadInput, type LoadedInput } from './inputMode';

const StylePage = import.meta.env.DEV ? lazy(() => import('../ui/dev/StylePage')) : null;
const PoseOverlay = import.meta.env.DEV ? lazy(() => import('../ui/dev/PoseOverlay')) : null;
const OnlineRoutes = lazy(() =>
  import('./OnlineRoutes').then((m) => ({ default: m.OnlineRoutes })),
);
// Their modules pull in the camera code.
const FaceCaptureScreen = lazy(() =>
  import('../ui/screens/FaceCaptureScreen').then((m) => ({ default: m.FaceCaptureScreen })),
);
const CalibrationScreen = lazy(() =>
  import('../ui/screens/CalibrationScreen').then((m) => ({ default: m.CalibrationScreen })),
);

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
function CalibrationRoute({
  tracker,
  onDone,
  onBack,
  full,
}: {
  tracker: NonNullable<LoadedInput['tracker']>;
  onDone: () => void;
  onBack: () => void;
  full: boolean;
}) {
  // The calibration screen requires a stable onDone.
  const [done] = useState(() => onDone);
  useEffect(() => () => tracker.stop(), [tracker]);
  return (
    <Suspense fallback={null}>
      <CalibrationScreen tracker={tracker} onDone={done} onBack={onBack} full={full} />
    </Suspense>
  );
}

/** Loads the selected player's saved face as the session face (used by the photo preview). */
async function loadProfileFace(id: string) {
  const profile = useProfileStore.getState().profiles.find((p) => p.id === id);
  if (!profile?.photo) return;
  try {
    useSessionStore.getState().setOwnFace(await faceFromDataUrl(profile.photo));
  } catch (e) {
    console.warn('Saved face did not load', e);
  }
}

/** Saves the face just captured as the selected player's photo. */
function saveCapturedFace() {
  const face = useSessionStore.getState().ownFace;
  const { currentId, setPhoto } = useProfileStore.getState();
  if (face && currentId) setPhoto(currentId, circularPhotoUrl(face.opaque));
}

const MENU_SCREENS: readonly Screen[] = ['title', 'home', 'options', 'players', 'newPlayer', 'scores', 'shame', 'results', 'versusResults'];

function Screens() {
  const screen = useSessionStore((s) => s.screen);
  const calibrated = useSessionStore((s) => s.calibrated);
  const goTo = useSessionStore((s) => s.goTo);
  const mode = useSessionStore((s) => s.mode);
  const setMode = useSessionStore((s) => s.setMode);
  const profiles = useProfileStore((s) => s.profiles);
  const currentId = useProfileStore((s) => s.currentId);
  const me = useMemo(() => currentProfile({ profiles, currentId }), [profiles, currentId]);
  const loaded = useInput();
  const input = loaded === undefined ? undefined : (loaded?.input ?? null);
  const tracker = loaded?.tracker ?? null;
  // Slow tracking also drops the decorative effects. The inference rate is never lowered.
  useEffect(
    () =>
      loaded?.input.onHealth((health) => {
        if (health === 'LOW_FPS') stepQualityDown();
      }),
    [loaded],
  );
  /** Where to go after the face photo and calibration steps. */
  const [after, setAfter] = useState<Screen>('home');
  /** Only Options → "Recalibrate my head" redoes every step; other routes just centre the face. */
  const [fullCalibration, setFullCalibration] = useState(false);
  /** The solo pre-game menu, open over the (inert) home tiles. Only its own buttons close it. */
  const [soloMenu, setSoloMenu] = useState(false);

  // Older Hall of Shame pictures move out of localStorage into IndexedDB, once.
  useEffect(() => void moveOldShamePictures(), []);
  // The selected player's saved face becomes the session face on start-up.
  useEffect(() => {
    void upgradeSquarePhotos().then(() => {
      if (currentId && !useSessionStore.getState().ownFace) return loadProfileFace(currentId);
    });
  }, [currentId]);

  // The camera stays open between the screens that use it, and closes on the menus.
  useEffect(() => {
    if (MENU_SCREENS.includes(screen)) stopCamera();
  }, [screen]);

  /** First-time setup (name, face photo, calibration), then `target`. Finished steps are skipped. */
  const setUpThen = (target: Screen) => {
    setMode('ENDLESS');
    setAfter(target);
    setFullCalibration(false);
    if (!me) goTo('newPlayer');
    else if (input?.capabilities.needsCamera && !me.photo) goTo('faceCapture');
    else if (tracker && !calibrated) goTo('calibration');
    else goTo(target);
  };
  const afterPhoto = () => {
    saveCapturedFace();
    // Online (Versus) setup goes back to the Online screen, with the photo as the avatar.
    if (mode === 'VERSUS') useOnlineStore.setState({ avatar: 'photo' });
    const done = mode === 'VERSUS' ? 'online' : after;
    setFullCalibration(false);
    goTo(tracker && !calibrated ? 'calibration' : done);
  };
  /**
   * Online uses the selected player's name and photo. Like Play, missing steps come first (new
   * player, photo, calibration); they then return to the online screen.
   */
  const enterOnline = (mode: 'duel' | 'battle') => {
    setMode('VERSUS');
    setFullCalibration(false);
    useOnlineStore.setState({ mode, name: me?.name ?? '', avatar: 'photo' });
    if (!me) goTo('newPlayer');
    else if (input?.capabilities.needsCamera && !me.photo) goTo('faceCapture');
    else if (tracker && !calibrated) goTo('calibration');
    else goTo('online');
  };
  // The main menu's head-tracking pill. No pill in keyboard mode.
  const tracking: TrackingStatus | undefined =
    input === undefined ? 'loading' : input === null ? 'failed' : !tracker ? undefined : calibrated ? 'ready' : 'calibrate';
  /** The pill runs the full calibration, like Options → "Recalibrate my head", then comes home. */
  const calibrateFromHome = () => {
    setMode('ENDLESS');
    setAfter('home');
    setFullCalibration(true);
    goTo('calibration');
  };
  const pick = (id: string) => {
    useProfileStore.getState().select(id);
    void loadProfileFace(id);
    goTo('home');
  };
  const toHome = () => goTo('home');

  switch (screen) {
    case 'title':
      return <BootScreen onStart={() => goTo(profiles.length ? 'home' : 'newPlayer')} />;
    case 'home':
    case 'endlessStart':
      return (
        <>
          <HomeScreen
            onPlay={input === undefined ? undefined : () => setSoloMenu(true)}
            onOnline={() => enterOnline('duel')}
            onBattle={() => enterOnline('battle')}
            onShame={() => goTo('shame')}
            tracking={tracking}
            onCalibrate={calibrateFromHome}
            // With the menu open, Esc and B close it instead of leaving home.
            onBack={soloMenu ? () => setSoloMenu(false) : () => goTo('title')}
            onOptions={() => goTo('options')}
            onPlayers={() => goTo('players')}
            onScores={() => goTo('scores')}
            covered={soloMenu}
            message={input === null ? 'Input did not load. Reload the page.' : null}
          />
          {soloMenu && (
            <SoloMenu
              onClose={() => setSoloMenu(false)}
              onStart={() => {
                setSoloMenu(false);
                setUpThen('match');
              }}
            />
          )}
        </>
      );
    case 'options':
      return (
        <OptionsScreen
          onBack={toHome}
          onRecalibrate={
            tracker
              ? () => {
                  setAfter('options');
                  setFullCalibration(true);
                  goTo('calibration');
                }
              : undefined
          }
          onPractice={input ? () => goTo('practice') : undefined}
          onAbout={() => goTo('about')}
          onRetakePhoto={() => {
            setAfter('options');
            goTo('faceCapture');
          }}
        />
      );
    case 'players':
      return (
        <PlayersScreen
          onBack={toHome}
          onPicked={pick}
          onNewPlayer={() => goTo('newPlayer')}
          onShame={() => goTo('shame')}
          onRetakePhoto={() => {
            setAfter('players');
            goTo('faceCapture');
          }}
        />
      );
    case 'newPlayer':
      return (
        <NewPlayerScreen
          onBack={profiles.length ? toHome : undefined}
          onCreate={(name) => {
            useProfileStore.getState().addProfile(name);
            setAfter('home');
            if (input?.capabilities.needsCamera === false) {
              saveCapturedFace(); // keyboard mode: the stand-in face becomes the photo
              goTo('home');
            } else goTo('faceCapture');
          }}
        />
      );
    case 'shame':
      return <ShameScreen onBack={toHome} />;
    case 'scores':
      return <ScoresScreen onBack={toHome} onPicked={pick} />;
    case 'about':
      return (
        <AboutScreen />
      );
    case 'faceCapture':
      return (
        <Suspense fallback={null}>
          <FaceCaptureScreen
            onDone={afterPhoto}
            onBack={toHome}
          />
        </Suspense>
      );
    case 'practice':
      // Its "Skip practice" button goes to endlessStart, which is the home menu.
      return input ? (
        <PracticeScreen input={input} />
      ) : (
        <HomeScreen onPlay={undefined} onBack={toHome} onOptions={toHome} onPlayers={toHome} onScores={toHome} />
      );
    case 'calibration':
      return tracker ? (
        <CalibrationRoute
          tracker={tracker}
          full={fullCalibration}
          onDone={() => {
            setFullCalibration(false);
            goTo(useSessionStore.getState().mode === 'VERSUS' ? 'online' : after);
          }}
          onBack={() => {
            setFullCalibration(false);
            toHome();
          }}
        />
      ) : (
        <HomeScreen onPlay={() => goTo('match')} onBack={toHome} onOptions={() => goTo('options')} onPlayers={() => goTo('players')} onScores={() => goTo('scores')} />
      );
    case 'match':
      return input ? (
        <MatchScreen
          input={input}
          tracker={tracker}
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
        <HomeScreen onPlay={undefined} onBack={toHome} onOptions={toHome} onPlayers={toHome} onScores={toHome} />
      );
    case 'results':
      return <ResultsScreen onAgain={() => goTo('match')} onHome={toHome} onShame={() => goTo('shame')} />;
    case 'settings':
      return (
        <SettingsScreen />
      );
    case 'online':
    case 'lobby':
    case 'versus':
    case 'versusResults':
    case 'battleLobby':
    case 'battle':
      return (
        <Suspense fallback={null}>
          <OnlineRoutes loaded={loaded} />
        </Suspense>
      );
  }
}

/** The title bar, floating heads and controls legend around the menus. */
function Chrome() {
  const screen = useSessionStore((s) => s.screen);
  const profiles = useProfileStore((s) => s.profiles);
  const photos = useMemo(() => profiles.map((p) => p.photo).filter(Boolean), [profiles]);
  // The start screen has its own heads, drifting inside its card.
  const heads = screen === 'home' || screen === 'endlessStart';
  return (
    <>
      {heads && <FloatingHeads photos={photos} />}
      {/* Versus fills the whole window. Home has its own logo. */}
      {screen !== 'title' && screen !== 'versus' && screen !== 'battle' && !heads && (
        <header className="dl-header">
          <h1 className="dl-h1">Caught lacking!</h1>
        </header>
      )}
      {screen !== 'title' && screen !== 'match' && screen !== 'versus' && screen !== 'battle' && <Legend />}
    </>
  );
}

export function App() {
  useEffect(() => unlockAudioOnGesture(), []);
  useEffect(() => bindGameSounds(), []);
  useEffect(() => bindMusic(), []);
  const reducedMotion = useReducedMotion();

  if (import.meta.env.DEV) {
    const page = new URLSearchParams(window.location.search).get('dev');
    if (page === 'style' || page === 'pose') {
      return (
        <Suspense fallback={null}>
          {page === 'style' && StylePage && <StylePage />}
          {page === 'pose' && PoseOverlay && <PoseOverlay />}
        </Suspense>
      );
    }
  }

  return (
    <div className="dl-root" data-reduced-motion={reducedMotion}>
      <Chrome />
      <Screens />
      <MuteButton />
      <LiveRegion />
    </div>
  );
}
