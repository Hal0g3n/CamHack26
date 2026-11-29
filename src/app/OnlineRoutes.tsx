// The online screens and the one room session behind them. Loaded lazily, with PeerJS and Zod.
import { lazy, Suspense } from 'react';
import { createStockAvatar } from '../face/stockAvatar';
import { createBattleSession, type BattleSession } from '../match/battleSession';
import {
  CLOSED_TEXT,
  createOnlineSession,
  type OnlineSession,
  type RoomTarget,
} from '../match/onlineSession';
import { useBattleStore } from '../stores/battleStore';
import { DEFAULT_NET } from '../protocol/config';
import { useOnlineStore } from '../stores/onlineStore';
import { currentProfile, useProfileStore } from '../stores/profileStore';
import { useSessionStore } from '../stores/sessionStore';
import { BattleLobbyScreen } from '../ui/screens/BattleLobbyScreen';
import { BattleScreen } from '../ui/screens/BattleScreen';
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
/** A player who chose the stock avatar shares no face, so sends no live video either. */
let sendsVideo = false;
let battle: BattleSession | null = null;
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
  if (battle) {
    battle.leave();
    battle = null;
    useOnlineStore.setState({ connecting: false });
  }
}

function leaveRoom() {
  endSession();
  goTo('online');
}

/** Battle royale: up to six players dodge the host's finger. */
function enterBattle(target: RoomTarget, face: HTMLCanvasElement, name: string) {
  battle = createBattleSession({
    target,
    name,
    face,
    wrapLink: devTools.wrapLink,
    onLobby: () => {
      useOnlineStore.setState({ connecting: false });
      goTo('battleLobby');
    },
    onBattle: () => goTo('battle'),
    onOver: () => goTo('battleLobby'),
    onFailed: () => {
      // The setup screen shows why.
      useOnlineStore.setState({ connecting: false, notice: useBattleStore.getState().notice });
      battle = null;
      goTo('online');
    },
  });
  // The setup screen shows "Connecting…" from the online store.
  useOnlineStore.setState({ connecting: true });
  battle.start();
}

function enterRoom(target: RoomTarget) {
  const { avatar, notice, mode } = useOnlineStore.getState();
  // Online uses the selected player's name, cut to what the protocol allows.
  const name = (currentProfile(useProfileStore.getState())?.name ?? '').trim().slice(0, DEFAULT_NET.nameMaxChars);
  const photo = useSessionStore.getState().ownFace;
  const stock = avatar === 'stock' || !photo ? createStockAvatar() : null;
  if (notice) useOnlineStore.setState({ notice: null });
  endSession();
  if (mode === 'battle') {
    enterBattle(target, (stock ?? photo!).opaque, name.trim());
    return;
  }
  sendsVideo = !stock;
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
  const battleHost = battle?.matchHost;

  if (screen === 'battle' && battleHost && loaded) {
    const { input, tracker } = loaded;
    return (
      <BattleScreen
        input={input}
        tracker={tracker}
        host={battleHost}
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
  if (screen === 'battleLobby' && battle) {
    return <BattleLobbyScreen onStart={(options) => battle?.startBattle(options)} onLeave={leaveRoom} />;
  }

  if (screen === 'versus' && host && loaded) {
    const { input, tracker } = loaded;
    return (
      <VersusScreen
        input={input}
        tracker={tracker}
        host={host}
        video={session?.video ?? null}
        sendsVideo={sendsVideo}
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
