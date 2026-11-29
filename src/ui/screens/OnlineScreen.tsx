import { useState } from 'react';
import { DEFAULT_BATTLE } from '../../engine';
import { DEFAULT_NET } from '../../protocol/config';
import { useOnlineStore } from '../../stores/onlineStore';
import { useSessionStore } from '../../stores/sessionStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useConsoleNav } from '../dl/useConsoleNav';
import { FacePhoto } from '../kit/FacePhoto';
import { BATTLE_PRIVACY, ONLINE_PRIVACY } from '../privacyText';

/** A typed or pasted room code, reduced to the characters codes use. */
export const cleanCode = (text: string) =>
  [...text.toUpperCase()]
    .filter((c) => DEFAULT_NET.roomCodeAlphabet.includes(c))
    .join('')
    .slice(0, DEFAULT_NET.roomCodeLength);

const MODE_TEXT = {
  duel: {
    title: '1v1 Duel',
    rules:
      'Two players, two computers. Each round one of you points by turning your head on the last CHAM, and the other tries to look a different way. Roles swap every round. First to 3 catches wins.',
    privacy: ONLINE_PRIVACY,
    host: 'You get a code to send your opponent',
  },
  battle: {
    title: 'Battle royale',
    rules: `Up to ${DEFAULT_BATTLE.maxPlayers} players, each on their own computer and camera. Everyone starts with ${DEFAULT_BATTLE.startingLives} lives. Look where the finger points, freeze, or lose your face and you lose one. Lose them all and you're out. Last one standing wins. If everyone is caught in the same round, nobody loses a life.`,
    privacy: BATTLE_PRIVACY,
    host: 'You get a code to send your friends',
  },
} as const;

/**
 * Setup before a room, for both online games: the notice, a name, a face and calibration; then
 * Host or Join. Laid out like the Cham Cham Cham lobby: a big Host card beside a Join box.
 */
export function OnlineScreen({
  inputReady,
  needsCalibration,
  initialCode,
  onHost,
  onJoin,
  onCancel,
}: {
  inputReady: boolean;
  /** The webcam is the input, so it has to be calibrated first. */
  needsCalibration: boolean;
  initialCode: string;
  onHost: () => void;
  onJoin: (code: string) => void;
  onCancel: () => void;
}) {
  const goTo = useSessionStore((s) => s.goTo);
  const ownFace = useSessionStore((s) => s.ownFace);
  const hasPhoto = ownFace !== null;
  const calibrated = useSessionStore((s) => s.calibrated);
  // Calibrated before (saved thresholds): later visits only centre the face.
  const hasThresholds = useSettingsStore((s) => s.calibration !== null);
  const { name, avatar, notice, connecting, mode } = useOnlineStore();
  const text = MODE_TEXT[mode];
  const [code, setCode] = useState(initialCode);
  const choice = avatar ?? (hasPhoto ? 'photo' : null);
  const calibrationDone = !needsCalibration || calibrated;
  const ready =
    inputReady &&
    !connecting &&
    calibrationDone &&
    choice !== null &&
    (choice === 'stock' || hasPhoto);
  const codeComplete = code.length === DEFAULT_NET.roomCodeLength;
  const back = connecting ? onCancel : () => goTo('home');
  useConsoleNav(back);

  let missing = '';
  if (!inputReady) missing = 'Loading the camera…';
  else if (choice === null || (choice === 'photo' && !hasPhoto)) missing = 'Take your face photo or pick the stock avatar first.';
  else if (!calibrationDone) missing = hasThresholds ? 'Centre your face first.' : 'Calibrate your head first.';

  return (
    <main className="dl-main">
      <section className="dl-card">
        <div className="dl-screenhead">
          <button type="button" className="dl-btn sm dl-back" data-nav onClick={back}>
            <i className="dl-tri l" />
            {connecting ? 'Cancel' : 'Back'}
          </button>
          <h2 className="dl-h2">{text.title}</h2>
        </div>
        {notice && (
          <p role="alert" className="dl-err" style={{ fontSize: 18 }}>
            {notice}
          </p>
        )}
        <div className="dl-setup">
          <div style={{ display: 'grid', gap: 12 }}>
            <label style={{ fontWeight: 800 }}>
              Your name (optional)
              <input
                className="dl-input"
                data-nav
                value={name}
                maxLength={DEFAULT_NET.nameMaxChars}
                autoComplete="off"
                onChange={(e) => useOnlineStore.setState({ name: e.target.value })}
              />
            </label>
            <div className="dl-faceopts" role="group" aria-label="Your face">
              <b>Your face:</b>
              {(['photo', 'stock'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className="dl-btn sm"
                  data-nav
                  aria-pressed={choice === value}
                  onClick={() => useOnlineStore.setState({ avatar: value })}
                >
                  {value === 'photo' ? 'My photo' : 'Stock avatar'}
                </button>
              ))}
              {choice === 'photo' && (
                <button type="button" className="dl-btn sm" data-nav disabled={connecting} onClick={() => goTo('faceCapture')}>
                  {hasPhoto ? 'Retake photo' : 'Take your photo'}
                </button>
              )}
              {needsCalibration && (
                <button
                  type="button"
                  className={`dl-btn sm${calibrated ? '' : ' go'}`}
                  data-nav
                  disabled={connecting}
                  onClick={() => goTo('calibration')}
                >
                  {calibrated ? 'Re-centre' : hasThresholds ? 'Centre my face' : 'Calibrate'}
                </button>
              )}
            </div>
          </div>
          {choice === 'photo' && ownFace && <FacePhoto face={ownFace} className="h-24 w-24" />}
        </div>
        <div className="dl-bchoices">
          <button type="button" className="dl-btn dl-bbig" data-nav data-first disabled={!ready} onClick={onHost}>
            Host a room
            <span>{text.host}</span>
          </button>
          <form
            className="dl-bjoin"
            onSubmit={(e) => {
              e.preventDefault();
              if (ready && codeComplete) onJoin(code);
            }}
          >
            <label htmlFor="room-code" style={{ fontWeight: 800 }}>
              Join a friend&apos;s room
            </label>
            <input
              id="room-code"
              className="dl-input"
              data-nav
              value={code}
              placeholder={'A'.repeat(DEFAULT_NET.roomCodeLength)}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setCode(cleanCode(e.target.value))}
            />
            <button type="submit" className="dl-btn go" data-nav disabled={!ready || !codeComplete}>
              Join
            </button>
          </form>
        </div>
        <p role="status" style={{ fontWeight: 900, minHeight: '1.5em' }}>
          {connecting ? 'Connecting…' : missing}
        </p>
        <p className="dl-muted">{text.rules}</p>
        <p className="dl-muted">{text.privacy}</p>
      </section>
    </main>
  );
}
