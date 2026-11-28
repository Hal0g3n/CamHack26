// The online screens and the one room session behind them. Loaded lazily, with PeerJS and Zod.
import { createStockAvatar } from '../face/stockAvatar';
import { createOnlineSession, type OnlineSession, type RoomTarget } from '../match/onlineSession';
import { useOnlineStore } from '../stores/onlineStore';
import { useSessionStore } from '../stores/sessionStore';
import { LobbyScreen } from '../ui/screens/LobbyScreen';
import { cleanCode, OnlineScreen } from '../ui/screens/OnlineScreen';
import type { LoadedInput } from './inputMode';
import { Scene } from './Scene';

const initialCode = cleanCode(new URLSearchParams(window.location.search).get('room') ?? '');

let session: OnlineSession | null = null;

const goTo = (screen: Parameters<ReturnType<typeof useSessionStore.getState>['goTo']>[0]) =>
  useSessionStore.getState().goTo(screen);

function leaveRoom() {
  session?.leave();
  session = null;
  goTo('online');
}

function enterRoom(target: RoomTarget) {
  const { name, avatar, notice } = useOnlineStore.getState();
  const photo = useSessionStore.getState().ownFace;
  const stock = avatar === 'stock' || !photo ? createStockAvatar() : null;
  if (notice) useOnlineStore.setState({ notice: null });
  session?.leave();
  session = createOnlineSession({
    target,
    name: name.trim(),
    face: (stock ?? photo!).opaque,
    onLobby: () => goTo('lobby'),
    onMatch: () => {},
    onFailed: () => {
      session = null;
      goTo('online');
    },
  });
  session.start();
}

export function OnlineRoutes({ loaded }: { loaded: LoadedInput | null | undefined }) {
  const screen = useSessionStore((s) => s.screen);
  const rivalFace = useOnlineStore((s) => s.rivalFace);

  if (screen === 'lobby') {
    return (
      <LobbyScreen
        preview={<Scene face={rivalFace} showFinger={false} />}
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
