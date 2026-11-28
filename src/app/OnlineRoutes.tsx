// The online screens and the one room session behind them. Loaded lazily, with PeerJS and Zod.
import { lazy, Suspense } from 'react';
import { createStockAvatar } from '../face/stockAvatar';
import {
  CLOSED_TEXT,
  createOnlineSession,
  type OnlineSession,
  type RoomTarget,
} from '../match/onlineSession';
import { useOnlineStore } from '../stores/onlineStore';
import { useSessionStore } from '../stores/sessionStore';
import { LobbyScreen } from '../ui/screens/LobbyScreen';
import { cleanCode, OnlineScreen } from '../ui/screens/OnlineScreen';
import { VersusResultsScreen } from '../ui/screens/VersusResultsScreen';
import { VersusScreen } from '../ui/screens/VersusScreen';
import { loadOnlineDevTools, type OnlineDevTools } from './devOnline';
import type { LoadedInput } from './inputMode';

// Its module pulls in the camera code.
const CalibrationScreen = lazy(() =>
  import('../ui/screens/CalibrationScreen').then((m) => ({ default: m.CalibrationScreen })),
);

const initialCode = cleanCode(new URLSearchParams(window.location.search).get('room') ?? '');

let session: OnlineSession | null = null;
let stopBot = () => {};
let devTools: OnlineDevTools = {};
// Empty in production. Loaded with this module, well before anyone can press Host or Join.
void loadOnlineDevTools().then((tools) => (devTools = tools));

const goTo = (screen: Parameters<ReturnType<typeof useSessionStore.getState>['goTo']>[0]) =>
  useSessionStore.getState().goTo(screen);

function endSession() {
  stopBot();
  session?.leave();
  session = null;
}

function leaveRoom() {
  endSession();
  goTo('online');
}

function enterRoom(target: RoomTarget) {
  const { name, avatar, notice } = useOnlineStore.getState();
  const photo = useSessionStore.getState().ownFace;
  const stock = avatar === 'stock' || !photo ? createStockAvatar() : null;
  if (notice) useOnlineStore.setState({ notice: null });
  endSession();
  session = createOnlineSession({
    target,
    name: name.trim(),
    face: (stock ?? photo!).opaque,
    wrapLink: devTools.wrapLink,
    onLobby: () => goTo('lobby'),
    onMatch: () => goTo('versus'),
    onFailed: () => {
      stopBot();
      session = null;
      goTo('online');
    },
  });
  stopBot =
    devTools.startBot?.({
      lobbyReady: () => session?.lobbyReady(),
      rematch: () => session?.rematch(),
    }) ?? (() => {});
  session.start();
}

function exitToHome() {
  endSession();
  goTo('home');
}

export function OnlineRoutes({ loaded }: { loaded: LoadedInput | null | undefined }) {
  const screen = useSessionStore((s) => s.screen);
  const host = session?.matchHost;

  if (screen === 'versus' && host && loaded) {
    const { input, tracker } = loaded;
    return (
      <VersusScreen
        input={input}
        tracker={tracker}
        host={host}
        recalibration={
          tracker
            ? (props) => (
                <Suspense fallback={null}>
                  <CalibrationScreen tracker={tracker} {...props} />
                </Suspense>
              )
            : undefined
        }
        onLeave={leaveRoom}
      />
    );
  }
  if (screen === 'versusResults') {
    return (
      <VersusResultsScreen
        closedText={CLOSED_TEXT}
        onRematch={() => session?.rematch()}
        onNewRoom={leaveRoom}
        onExit={exitToHome}
      />
    );
  }

  if (screen === 'lobby') {
    return (
      <LobbyScreen
        onReady={() => session?.lobbyReady()}
        onLeave={leaveRoom}
      />
    );
  }
  return (
    <OnlineScreen
      inputReady={Boolean(loaded)}
      needsCalibration={loaded?.input.capabilities.needsCalibration ?? false}
      initialCode={initialCode}
      onHost={() => enterRoom({ kind: 'host' })}
      onJoin={(code) => enterRoom({ kind: 'join', code })}
      onCancel={leaveRoom}
    />
  );
}
